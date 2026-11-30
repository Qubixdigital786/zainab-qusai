import sys, tempfile, unittest, threading, json, datetime
from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest.mock import patch
from openpyxl import load_workbook

sys.path.insert(0, str(Path.cwd()))
import wedding_server as w

class Gateway(BaseHTTPRequestHandler):
    calls = []
    def do_POST(self):
        assert self.path == "/api/sessions/test-session/messages/send-text"
        assert self.headers["X-API-Key"] == "test-only"
        body = json.load(__import__("io").BytesIO(self.rfile.read(int(self.headers["Content-Length"]))))
        self.calls.append((self.headers["Idempotency-Key"],body))
        self.send_response(200); self.end_headers()
        self.wfile.write(b'{"messageId":"simulated"}')
    def log_message(self,*a): pass

class Workflow(unittest.TestCase):
    def test_invite_edit_excel_reminder(self):
        with tempfile.TemporaryDirectory() as temp, HTTPServer(("127.0.0.1",0),Gateway) as gateway:
            threading.Thread(target=gateway.serve_forever,daemon=True).start()
            d=Path(temp)
            with patch.multiple(w, DATA=d,BOOK=d/"guests.xlsx",SITE="https://wedding.example", WA_KEY="test-only",
                                GATEWAY="http://127.0.0.1:"+str(gateway.server_port),SESSION="test-session"):
                w.initialize()
                data={"name":"Family A","gents":2,"ladies":3,"phone":"+919000000001"}
                saved=w.create_invite(data)
                self.assertEqual(w.create_invite(data),saved)
                token=saved["url"].split("=")[1]
                before=datetime.datetime(2027,1,12,12,tzinfo=w.IST)
                self.assertTrue(w.dispatch(before))
                self.assertIn("2 gents and 3 ladies",Gateway.calls[-1][1]["text"])
                reply={"name":"Family A","attending":"Yes","gents":1,"ladies":2,"message":"=sample","revision":0}
                self.assertEqual(w.update_reply(token,reply)["revision"],1)
                self.assertEqual(w.update_reply(token,reply)["revision"],1)
                w.dispatch(before)
                self.assertIn("Confirmed: 1 gents and 2 ladies",Gateway.calls[-1][1]["text"])
                w.create_invite({**data,"name":"Family B","phone":"+919000000002"})
                with w.database() as db: token2=db.execute("select token from guest where name='Family B'").fetchone()[0]
                w.update_reply(token2,{**reply,"attending":"No"})
                while w.dispatch(before): pass
                self.assertFalse(w.dispatch(before.replace(day=13,hour=8)))
                self.assertTrue(w.dispatch(before.replace(day=13,hour=9)))
                self.assertFalse(w.dispatch(before.replace(day=13,hour=9)))
                self.assertEqual(Gateway.calls[-1][1]["chatId"], "919000000001@c.us")
                self.assertEqual(len(Gateway.calls),5)
                self.assertEqual(len(set(k for k,_ in Gateway.calls)),5)
                w.export_book()
                book=load_workbook(w.BOOK)
                self.assertEqual(book.active.max_row,3)
                self.assertEqual(book.active["G2"].value,1)
                self.assertEqual(book.active["I2"].data_type,"s")
                self.assertEqual(book.active["E3"].value,"No")
                self.assertTrue(all(row[2]=="accepted" for row in list(book["WhatsApp"].values)[1:]))
                book.close()
            gateway.shutdown()
unittest.main()
