"""Wedding invitation service. Run one instance behind the public HTTPS proxy."""
import datetime as dt
import hmac
import hashlib
import json
import logging
import mimetypes
import os
import re
import secrets
import sqlite3
import tempfile
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from openpyxl import Workbook

ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get("WEDDING_DATA", ROOT / "data")).resolve()
BOOK = ROOT / "Wedding-Guests.xlsx"
HOST_KEY = ""
SITE = os.environ.get("WEDDING_PUBLIC_URL", "http://localhost:8090").rstrip("/")
GATEWAY = os.environ.get("OPENWA_BASE_URL", "http://72.60.96.183:2886").rstrip("/")
SESSION = os.environ.get("OPENWA_SESSION", "e602dbbd-ac7e-42db-81f5-0a18bd7cb75f")
WA_KEY = os.environ.get("OPENWA_API_KEY", "owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e")
SHEET_URL = os.environ.get("WEDDING_SHEET_WEBHOOK", "")
SHEET_SECRET = os.environ.get("WEDDING_SHEET_SECRET", "")
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
DAY = dt.date(2027, 1, 13)
EVENT = "Wednesday, 13 January 2027 at 7:15 PM, H.K. Bethak"
export_lock = threading.Lock()


class Problem(Exception):
    def __init__(self, status, message):
        self.status, self.message = status, message


@contextmanager
def database():
    db = sqlite3.connect(DATA / "guests.sqlite3", timeout=15)
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize():
    DATA.mkdir(parents=True, exist_ok=True)
    with database() as db:
        db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS guest(
          token TEXT PRIMARY KEY, phone TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
          g INTEGER, l INTEGER, attendance TEXT DEFAULT 'Pending', reply_name TEXT DEFAULT '',
          rg INTEGER, rl INTEGER, note TEXT DEFAULT '', revision INTEGER DEFAULT 0,
          created TEXT, updated TEXT);
        CREATE TABLE IF NOT EXISTS message(
          id TEXT PRIMARY KEY, guest TEXT, kind TEXT, body TEXT, state TEXT DEFAULT 'queued',
          attempts INTEGER DEFAULT 0, first_try REAL, due REAL DEFAULT 0, receipt TEXT DEFAULT '');
        CREATE TABLE IF NOT EXISTS sync(dirty INTEGER);
        CREATE TABLE IF NOT EXISTS sheet_pending(token TEXT PRIMARY KEY);
        CREATE TRIGGER IF NOT EXISTS sheet_new AFTER INSERT ON guest BEGIN
          INSERT OR IGNORE INTO sheet_pending VALUES(NEW.token); END;
        CREATE TRIGGER IF NOT EXISTS sheet_edit AFTER UPDATE ON guest BEGIN
          INSERT OR IGNORE INTO sheet_pending VALUES(NEW.token); END;
        INSERT INTO sync SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM sync);
        """)


def stamp():
    return dt.datetime.now(IST).isoformat(timespec="seconds")


def invitation_link(token):
    return SITE + "/#invite=" + token


def queue(db, key, token, kind, body):
    db.execute("INSERT OR IGNORE INTO message(id,guest,kind,body) VALUES(?,?,?,?)",
               (key, token, kind, body))


def string(data, field, limit, required=True):
    value = data.get(field, "")
    if not isinstance(value, str) or len(value) > limit or (required and not value.strip()) or re.search(r"[\x00-\x08\x0b-\x0c\x0e-\x1f]", value):
        raise Problem(400, "Please check the " + field + " field.")
    return value.strip()


def count(data, field):
    value = data.get(field)
    if type(value) is not int or not 0 <= value <= 25:
        raise Problem(400, "Guest counts must be whole numbers from 0 to 25.")
    return value


def create_invite(data):
    name = string(data, "name", 100)
    phone = re.sub(r"[\s()-]", "", string(data, "phone", 32))
    if re.fullmatch(r"[6-9]\d{9}", phone):
        phone = "+91" + phone
    if not re.fullmatch(r"\+?[1-9][0-9]{7,14}", phone):
        raise Problem(400, "Enter the WhatsApp number with its country code.")
    phone = "+" + phone.lstrip("+")
    g, l = count(data, "gents"), count(data, "ladies")
    if not g + l:
        raise Problem(400, "Add at least one invitee.")
    with database() as db:
        db.execute("BEGIN IMMEDIATE")
        existing = db.execute("SELECT * FROM guest WHERE phone=?", (phone,)).fetchone()
        if existing:
            if (existing["name"], existing["g"], existing["l"]) != (name, g, l):
                raise Problem(409, "An invitation with different details already uses this number.")
            token = existing["token"]
        else:
            token = secrets.token_urlsafe(32)
            db.execute("INSERT INTO guest(token,phone,name,g,l,created,updated) VALUES(?,?,?,?,?,?,?)",
                       (token, phone, name, g, l, stamp(), stamp()))
            body = (f"Dear {name},\nYou are warmly invited to the wedding of Mulla Qusai and Zainab.\n"
                    f"{EVENT}.\nYour invitation is for {g} gents and {l} ladies.\n"
                    f"View your invitation and RSVP here: {invitation_link(token)}")
            queue(db, token + "-invite", token, "Invitation", body)
            db.execute("UPDATE sync SET dirty=1")
        state = db.execute("SELECT state FROM message WHERE id=?", (token + "-invite",)).fetchone()[0]
    return {"url": invitation_link(token), "messageStatus": state}


def guest_record(db, token):
    row = db.execute("SELECT * FROM guest WHERE token=?", (token,)).fetchone()
    if not row:
        raise Problem(404, "This invitation link could not be found.")
    return row


def update_reply(token, data):
    name = string(data, "name", 100)
    note = string(data, "message", 1500, False)
    attending = data.get("attending")
    if attending not in ("Yes", "No"):
        raise Problem(400, "Choose whether you will attend.")
    g, l = (count(data, "gents"), count(data, "ladies")) if attending == "Yes" else (0, 0)
    with database() as db:
        db.execute("BEGIN IMMEDIATE")
        row = guest_record(db, token)
        if attending == "Yes" and (g + l == 0 or g > row["g"] or l > row["l"]):
            raise Problem(400, "Choose attendance counts within your invitation.")
        if (name, attending, g, l, note) == tuple(row[k] for k in ("reply_name","attendance","rg","rl","note")):
            return {"saved": True, "revision": row["revision"]}
        if data.get("revision") != row["revision"]:
            raise Problem(409, "This RSVP was updated elsewhere. Refresh to see the latest reply.")
        rev = row["revision"] + 1
        db.execute("UPDATE guest SET reply_name=?,attendance=?,rg=?,rl=?,note=?,updated=?,revision=? WHERE token=?",
                   (name, attending, g, l, note, stamp(), rev, token))
        thanks = (f"We look forward to seeing you. Confirmed: {g} gents and {l} ladies."
                  if attending == "Yes" else "We will miss you and appreciate your duas.")
        queue(db, token + "-reply-" + str(rev), token, "Thank you",
              f"Shukran, {name}! We received your RSVP for Qusai and Zainab’s wedding. {thanks}")
        db.execute("UPDATE sync SET dirty=1")
    return {"saved": True, "revision": rev}


def export_book():
    # Serialize the snapshot and replacement. A failed write stays dirty for the worker.
    with export_lock, database() as db:
        db.execute("BEGIN IMMEDIATE")
        if not db.execute("SELECT dirty FROM sync").fetchone()[0] and BOOK.exists():
            return
        wb = Workbook()
        sheet = wb.active
        sheet.title = "Invitations"
        sheet.append(["Guest / family", "WhatsApp", "Invited gents", "Invited ladies", "RSVP",
                      "Reply from", "Attending gents", "Attending ladies", "Wishes", "Created (IST)", "Updated (IST)"])
        for row in db.execute("SELECT name,phone,g,l,attendance,reply_name,rg,rl,note,created,updated FROM guest ORDER BY created,rowid"):
            sheet.append(tuple(row))
        delivery = wb.create_sheet("WhatsApp")
        delivery.append(["Guest", "Message", "Gateway status", "Provider message ID"])
        for row in db.execute("SELECT g.name,m.kind,m.state,m.receipt FROM message m JOIN guest g ON g.token=m.guest ORDER BY m.rowid"):
            delivery.append(tuple(row))
        for tab in wb:
            tab.freeze_panes = "A2"
            tab.auto_filter.ref = tab.dimensions
            for col in tab.columns:
                tab.column_dimensions[col[0].column_letter].width = min(55, max(16, max(len(str(c.value or "")) for c in col)+2))
                for cell in col:
                    if isinstance(cell.value, str):
                        cell.data_type = "s"
        with tempfile.NamedTemporaryFile(dir=DATA, suffix=".xlsx", delete=False) as tmp:
            temporary = Path(tmp.name)
        try:
            wb.save(temporary)
            os.replace(temporary, BOOK)
            db.execute("UPDATE sync SET dirty=0")
        finally:
            temporary.unlink(missing_ok=True)


def reminder_window(now):
    return now.date() == DAY and 9 <= now.hour < 12


def schedule(db, now):
    if reminder_window(now):
        for row in db.execute("SELECT token,name FROM guest WHERE attendance!='No'"):
            queue(db, row["token"]+"-morning", row["token"], "Reminder",
                  f"Good morning, {row['name']}! Today is Qusai and Zainab’s wedding. "
                  f"We look forward to welcoming you at H.K. Bethak at 7:15 PM. {invitation_link(row['token'])}")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def send_message(job):
    url = f"{GATEWAY}/api/sessions/{SESSION}/messages/send-text"
    body = json.dumps({"chatId": job["phone"][1:]+"@c.us", "text": job["body"]}).encode()
    request = Request(url, data=body, headers={"Content-Type":"application/json","X-API-Key":WA_KEY,
                                               "Idempotency-Key":job["id"]})
    with build_opener(NoRedirect()).open(request, timeout=12) as response:
        result = json.load(response)
    receipt = result.get("messageId") if isinstance(result, dict) else None
    if not isinstance(receipt, str) or not receipt:
        raise ValueError("Unconfirmed gateway response")
    return receipt


def dispatch(now):
    with database() as db:
        db.execute("BEGIN IMMEDIATE")
        schedule(db, now)
        job = db.execute("""SELECT m.*,g.phone,g.attendance FROM message m JOIN guest g ON g.token=m.guest
                            WHERE m.state='queued' AND due<=? ORDER BY m.rowid LIMIT 1""",(now.timestamp(),)).fetchone()
        if not job or not (WA_KEY and GATEWAY):
            return False
        if job["kind"]=="Reminder" and (job["attendance"]=="No" or not reminder_window(now)):
            db.execute("UPDATE message SET state='skipped' WHERE id=?", (job["id"],))
            db.execute("UPDATE sync SET dirty=1")
            return True
        first = job["first_try"] or now.timestamp()
        if now.timestamp()-first >= 23*3600:
            db.execute("UPDATE message SET state='needs review' WHERE id=?", (job["id"],))
            db.execute("UPDATE sync SET dirty=1")
            return True
        db.execute("UPDATE message SET attempts=attempts+1,first_try=?,due=? WHERE id=?",
                   (first,now.timestamp()+60,job["id"]))
    state, receipt = "accepted", ""
    try:
        receipt = send_message(job)
    except HTTPError as exc:
        state = "queued" if exc.code in (408,409,429) or exc.code>=500 else "needs review"
    except (OSError, ValueError):
        state = "queued"
    with database() as db:
        delay = min(3600, 30 * 2**min(job["attempts"],7))
        db.execute("UPDATE message SET state=?,receipt=?,due=? WHERE id=?", (state,receipt,time.time()+delay,job["id"]))
        db.execute("UPDATE sync SET dirty=1")
    return True


def worker():
    while True:
        try:
            worked = dispatch(dt.datetime.now(IST))
            export_book()
        except Exception:
            logging.exception("Wedding service background task failed")
            worked = False
        time.sleep(1 if worked else 5)


def sync_google_sheet():
    with database() as db:
        batch = db.execute("SELECT g.* FROM sheet_pending p JOIN guest g ON g.token=p.token ORDER BY p.rowid LIMIT 50").fetchall()
    if not batch:
        return False
    rows = [[hashlib.sha256(r["token"].encode()).hexdigest(),r["name"],r["phone"],r["g"],r["l"],
             r["attendance"],r["reply_name"],r["rg"],r["rl"],r["note"],r["created"],r["updated"],r["revision"]] for r in batch]
    body = json.dumps({"rows":rows,"issued":int(time.time())},ensure_ascii=False)
    signature = hmac.new(SHEET_SECRET.encode(),body.encode(),"sha256").hexdigest()
    request = Request(SHEET_URL, data=json.dumps({"body":body,"signature":signature}).encode(),
                      headers={"Content-Type":"application/json"})
    from urllib.request import urlopen
    with urlopen(request,timeout=20) as response:
        result = json.load(response)
    if result.get("saved") != len(rows):
        raise ValueError("Spreadsheet synchronization was not acknowledged")
    with database() as db:
        for r in batch:
            db.execute("DELETE FROM sheet_pending WHERE token=? AND EXISTS(SELECT 1 FROM guest WHERE token=? AND revision=?)",
                       (r["token"],r["token"],r["revision"]))
    return True


def sheet_worker():
    with database() as db:
        db.execute("INSERT OR IGNORE INTO sheet_pending SELECT token FROM guest")
    while True:
        try:
            delay = 1 if sync_google_sheet() else 5
        except (ValueError,OSError,sqlite3.Error):
            logging.warning("Spreadsheet sync pending. Check the deployment URL and shared signing secret.")
            delay = 60
        time.sleep(delay)


def authorize(env):
    # Host access key removed per user request - open direct access
    pass


def payload(env):
    if env.get("CONTENT_TYPE","").split(";")[0] != "application/json":
        raise Problem(415, "Expected JSON.")
    size = int(env.get("CONTENT_LENGTH") or 0)
    if not 0 < size <= 16000:
        raise Problem(400, "Invalid request size.")
    data = json.loads(env["wsgi.input"].read(size))
    if not isinstance(data,dict):
        raise Problem(400, "Invalid request.")
    return data


def route(env):
    path, method = env["PATH_INFO"], env["REQUEST_METHOD"]
    if path == "/api/host/invites" and method == "POST":
        authorize(env)
        result = create_invite(payload(env))
        return "application/json", json.dumps(result).encode()
    if path == "/api/host/workbook" and method == "GET":
        authorize(env)
        export_book()
        return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", BOOK.read_bytes()
    if path == "/api/guest" and method in ("POST","GET"):
        token = env.get("HTTP_AUTHORIZATION","").removeprefix("Bearer ")
        if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
            raise Problem(403, "Open your personal invitation link.")
        if method == "POST":
            result = update_reply(token,payload(env))
        else:
            with database() as db:
                row = guest_record(db,token)
                result = {k:row[k] for k in ("name","g","l","attendance","reply_name","rg","rl","note","revision")}
        return "application/json", json.dumps(result).encode()
    if method == "GET" and (path in ("/","/index.html","/admin.html") or
                             re.fullmatch(r"/(?:css|js|assets|fonts)/[\w .@()-]+",path)):
        file = ROOT / (path[1:] or "index.html")
        if file.is_file():
            return mimetypes.guess_type(file.name)[0] or "application/octet-stream", file.read_bytes()
    raise Problem(404, "Page not found.")


def application(env, start):
    from http import HTTPStatus
    code = 200
    try:
        mime, body = route(env)
    except (ValueError, Problem, OSError, sqlite3.Error) as exc:
        code = exc.status if isinstance(exc,Problem) else (400 if isinstance(exc,ValueError) else 503)
        mime = "application/json"
        body = json.dumps({"error": exc.message if isinstance(exc,Problem) else "Request could not be completed. Please try again."}).encode()
    headers = [("Content-Type",mime),("Content-Length",str(len(body))),("Referrer-Policy","no-referrer"),
               ("X-Content-Type-Options","nosniff"),("Cache-Control","no-store" if env["PATH_INFO"].startswith("/api/") else "no-cache")]
    if mime.endswith("spreadsheetml.sheet"):
        headers.append(("Content-Disposition",'attachment; filename="Wedding-Guests.xlsx"'))
    start(f"{code} {HTTPStatus(code).phrase}",headers)
    return [body]


if __name__ == "__main__":
    from waitress import serve
    initialize()
    export_book()
    threading.Thread(target=worker, daemon=True).start()
    port = int(os.environ.get("PORT", "8090"))
    print(f"Wedding server running on http://localhost:{port}")
    serve(application, host=os.environ.get("WEDDING_BIND", "0.0.0.0"), port=port)
