/**
 * Qusai & Zainab Wedding Invitation & WhatsApp RSVP Server
 * - Serves Invitation Website & Admin Dashboard
 * - Auto-saves & auto-updates Excel (.xlsx & .csv)
 * - OpenWA WhatsApp API integration (Direct, Instant, No Host Key)
 * - Automated RSVP Thank You messages
 * - Automated & One-Click Event Morning Reminders
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const zlib = require('zlib');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const GUESTS_FILE = path.join(DATA_DIR, 'guests.json');
const EXCEL_FILE = path.join(__dirname, 'Wedding-Guests.xlsx');
const CSV_FILE = path.join(DATA_DIR, 'wedding_rsvps.csv');

// OpenWA Gateway Credentials
const WA_CONFIG = {
  baseUrl: 'http://72.60.96.183:2886/api',
  apiKey: 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e',
  instanceId: 'e602dbbd-ac7e-42db-81f5-0a18bd7cb75f'
};

// Event Details
const SHEET_WEBAPP_URL = process.env.GOOGLE_SHEET_WEBAPP_URL || 'https://script.google.com/macros/s/AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ/exec';

const EVENT_INFO = {
  dateEn: 'Wednesday, 13th January 2027',
  dateHijri: 'يوم الأربعاء ٦ شعبان الكريم ١٤٤٨ هـ',
  time: 'Waqt Maghrib baad 7:15 PM',
  venue: 'H.K Bethak, Begumpura',
  gentsFloor: '1st Floor',
  ladiesFloor: '3rd Floor',
  mapsLink: 'https://maps.google.com/?q=H.K+Bethak'
};

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Ensure guests.json exists
if (!fs.existsSync(GUESTS_FILE)) {
  fs.writeFileSync(GUESTS_FILE, JSON.stringify([], null, 2), 'utf8');
}

// -------------------------------------------------------------
// Excel (.xlsx) Zero-Dependency Generator
// -------------------------------------------------------------
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let crc = 0 ^ (-1);
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ buf[i]) & 0xFF];
  }
  return (crc ^ (-1)) >>> 0;
}

function createZip(entries) {
  const fileRecords = [];
  const centralDirRecords = [];
  let offset = 0;

  for (const entry of entries) {
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const crc = crc32(data);
    const compressed = zlib.deflateRawSync(data);

    const lfh = Buffer.alloc(30 + nameBuf.length);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0, 6);
    lfh.writeUInt16LE(8, 8);
    lfh.writeUInt16LE(0, 10);
    lfh.writeUInt16LE(0, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(compressed.length, 18);
    lfh.writeUInt32LE(data.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);
    nameBuf.copy(lfh, 30);
    fileRecords.push(lfh, compressed);

    const cdh = Buffer.alloc(46 + nameBuf.length);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0, 8);
    cdh.writeUInt16LE(8, 10);
    cdh.writeUInt16LE(0, 12);
    cdh.writeUInt16LE(0, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(compressed.length, 20);
    cdh.writeUInt32LE(data.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);
    nameBuf.copy(cdh, 46);
    centralDirRecords.push(cdh);
    offset += lfh.length + compressed.length;
  }

  const cdOffset = offset;
  let cdSize = 0;
  for (const cdh of centralDirRecords) cdSize += cdh.length;

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdSize, 12);
  eocd.writeUInt32LE(cdOffset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...fileRecords, ...centralDirRecords, eocd]);
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getColLetter(idx) {
  let letter = '';
  while (idx >= 0) {
    letter = String.fromCharCode((idx % 26) + 65) + letter;
    idx = Math.floor(idx / 26) - 1;
  }
  return letter;
}

function buildXlsxBuffer(rows, sheetName = 'Wedding RSVPs') {
  let sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>`;

  rows.forEach((row, rIdx) => {
    const rowNum = rIdx + 1;
    sheetXml += `<row r="${rowNum}">`;
    row.forEach((cell, cIdx) => {
      const colLetter = getColLetter(cIdx);
      const cellRef = `${colLetter}${rowNum}`;
      const isNum = typeof cell === 'number' && !isNaN(cell);
      if (isNum) {
        sheetXml += `<c r="${cellRef}"><v>${cell}</v></c>`;
      } else {
        sheetXml += `<c r="${cellRef}" t="inlineStr"><is><t>${escapeXml(cell)}</t></is></c>`;
      }
    });
    sheetXml += `</row>`;
  });

  sheetXml += `</sheetData></worksheet>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  return createZip([
    { name: '[Content_Types].xml', data: contentTypesXml },
    { name: '_rels/.rels', data: relsXml },
    { name: 'xl/workbook.xml', data: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
    { name: 'xl/worksheets/sheet1.xml', data: sheetXml }
  ]);
}

// -------------------------------------------------------------
// Database & Excel Synchronizer
// -------------------------------------------------------------
function loadGuests() {
  try {
    const raw = fs.readFileSync(GUESTS_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return [];
  }
}

function saveGuestsAndExportExcel(guests) {
  // 1. Save JSON
  fs.writeFileSync(GUESTS_FILE, JSON.stringify(guests, null, 2), 'utf8');

  // 2. Prepare tabular data
  const headers = [
    'Family name',
    'WhatsApp number',
    'Invited gents',
    'Invited ladies',
    'RSVP Status',
    'Reply name',
    'Attending gents',
    'Attending ladies',
    'Total Attending',
    'Wishes / Dua Note',
    'Last updated (IST)',
    'Invitation message',
    'Latest thank-you',
    'Morning reminder',
    'Personal invitation link',
    'Token ID'
  ];

  const rows = [headers];

  guests.forEach(g => {
    const totalAttending = g.rsvpStatus === 'Yes' ? ((Number(g.confirmedGents) || 0) + (Number(g.confirmedLadies) || 0)) : 0;

    rows.push([
      g.name || '',
      g.phone || '',
      Number(g.gentsAllocated) || 0,
      Number(g.ladiesAllocated) || 0,
      g.rsvpStatus === 'Yes' ? 'Attending (قبول چھے)' : (g.rsvpStatus === 'No' ? 'Declined (معذرت)' : 'Pending'),
      g.replyName || g.name || '',
      g.rsvpStatus === 'Yes' ? (Number(g.confirmedGents) || 0) : 0,
      g.rsvpStatus === 'Yes' ? (Number(g.confirmedLadies) || 0) : 0,
      totalAttending,
      g.message || '',
      g.updatedAt || g.createdAt || '',
      g.inviteSent ? 'Sent' : 'Pending',
      g.thankYouSent ? 'Sent' : 'Pending',
      g.reminderSent ? 'Sent' : 'Pending',
      g.inviteUrl || '',
      g.token || g.id || ''
    ]);
  });

  // 3. Write Excel (.xlsx) to Wedding-Guests.xlsx
  try {
    const xlsxBuffer = buildXlsxBuffer(rows, 'Wedding RSVPs');
    fs.writeFileSync(EXCEL_FILE, xlsxBuffer);
    // Also save in data dir as backup
    fs.writeFileSync(path.join(DATA_DIR, 'wedding_rsvps.xlsx'), xlsxBuffer);
  } catch (err) {
    console.error('Error writing Excel file:', err);
  }

  // 4. Write CSV with UTF-8 BOM
  try {
    const csvContent = '\uFEFF' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    fs.writeFileSync(CSV_FILE, csvContent, 'utf8');
  } catch (err) {
    console.error('Error writing CSV file:', err);
  }
}

// -------------------------------------------------------------
// WhatsApp API Client
// -------------------------------------------------------------
function cleanPhoneNumber(phone) {
  if (!phone) return '';
  let cleaned = String(phone).replace(/[^\d]/g, '');
  if (cleaned.length === 10) {
    cleaned = '91' + cleaned;
  }
  return cleaned;
}

async function sendWhatsAppMessage(phone, text) {
  const cleaned = cleanPhoneNumber(phone);
  if (!cleaned) throw new Error('Invalid phone number');

  const chatId = `${cleaned}@c.us`;
  const urlStr = `${WA_CONFIG.baseUrl}/sessions/${WA_CONFIG.instanceId}/messages/send-text`;

  const payload = {
    chatId: chatId,
    text: text
  };

  const res = await fetch(urlStr, {
    method: 'POST',
    headers: {
      'X-API-Key': WA_CONFIG.apiKey,
      'X-Requested-With': 'OpenWA-Dashboard',
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.message || `WhatsApp API error ${res.status}`);
  }

  return body;
}

async function checkWhatsAppStatus() {
  try {
    const res = await fetch(`${WA_CONFIG.baseUrl}/sessions/${WA_CONFIG.instanceId}`, {
      headers: {
        'X-API-Key': WA_CONFIG.apiKey,
        'X-Requested-With': 'OpenWA-Dashboard',
        'Accept': 'application/json'
      }
    });
    if (!res.ok) return { connected: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    return {
      connected: data.status === 'ready',
      status: data.status,
      phone: data.phone,
      pushName: data.pushName
    };
  } catch (err) {
    return { connected: false, error: err.message };
  }
}

// Message Templates
function getInvitationMessage(guest, hostBaseUrl) {
  const inviteUrl = guest.inviteUrl;
  return `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
بعد السلام الجميل

Dear *${guest.name}*,

With the raza and barakaat of al-Dai al-Ajal Syedna Aali Qadr Mufaddal Saifuddin (TUS), we cordially invite you and your family to celebrate the auspicious Wedding Celebration of:

✨ *Zainab weds Mulla Qusai* ✨
*(في شادي قُصَيّ و زَيْنَب)*

📅 *Date:* ${EVENT_INFO.dateEn}
📍 *Venue:* ${EVENT_INFO.venue}
⏰ *Time:* ${EVENT_INFO.time}
   • *Gents:* ${EVENT_INFO.gentsFloor}
   • *Ladies:* ${EVENT_INFO.ladiesFloor}

👥 *Invited Members for your family:*
   • Gents (مرد): *${guest.gentsAllocated}*
   • Ladies (بيراو): *${guest.ladiesAllocated}*

Please open your personal digital wedding invitation and confirm your RSVP here:
👉 ${inviteUrl}

آپ نا يهان مردوما (${guest.gentsAllocated}) انے بيراوما (${guest.ladiesAllocated})
مع الأكرام خوشي نا جمن نو اذن پيش كريے چھے

Warmest Regards,
*Murtaza Ghasia & Family*`;
}

function getThankYouMessage(guest, status, confirmedGents, confirmedLadies, message) {
  if (status === 'Yes') {
    let noteTxt = message ? `\n💬 *Your Dua/Note:* "${message}"\n` : '';
    return `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
بعد السلام الجميل

Dear *${guest.name}*,

✓ *Shukran! Your RSVP has been confirmed with joy!*

We are delighted that you will be joining us for the Wedding Celebration of *Zainab weds Mulla Qusai*.

👥 *Confirmed Attendees:*
   • Gents (مرد): *${confirmedGents}*
   • Ladies (بيراو): *${confirmedLadies}*

📅 *Date:* ${EVENT_INFO.dateEn}
📍 *Venue:* ${EVENT_INFO.venue}
⏰ *Time:* ${EVENT_INFO.time}
${noteTxt}
We eagerly look forward to welcoming you and your family!

Warmest Regards,
*Murtaza Ghasia & Family*`;
  } else {
    let noteTxt = message ? `\n💬 *Your Dua/Note:* "${message}"\n` : '';
    return `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
بعد السلام الجميل

Dear *${guest.name}*,

Shukran for letting us know. You will be dearly missed at the celebration in person. We cherish your sincere prayers, dua, and blessings for *Zainab weds Mulla Qusai*.
${noteTxt}
Warmest Regards,
*Murtaza Ghasia & Family*`;
  }
}

function getMorningReminderMessage(guest) {
  return `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
بعد السلام الجميل

🌸 *Mubarak Day Greetings, ${guest.name}!* 🌸

Today is the auspicious wedding celebration of *Zainab weds Mulla Qusai*!

📍 *Venue:* ${EVENT_INFO.venue}
⏰ *Time:* Tonight, ${EVENT_INFO.time}
   • *Gents:* ${EVENT_INFO.gentsFloor}
   • *Ladies:* ${EVENT_INFO.ladiesFloor}
🗺️ *Directions:* ${EVENT_INFO.mapsLink}

We look forward to celebrating this joyous milestone together with you!

Warmest Regards,
*Murtaza Ghasia & Family*`;
}

// Helper: HTTP Parser
function parseBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Allow-Private-Network': 'true'
  });
  res.end(JSON.stringify(data));
}

// MIME types for static files
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
      'Access-Control-Allow-Private-Network': 'true'
    });
    return res.end();
  }

  // 1. API: WhatsApp Gateway Status
  if (pathname === '/api/wa-status' && req.method === 'GET') {
    const status = await checkWhatsAppStatus();
    return sendJson(res, 200, status);
  }

  // 2. API: Get All Guests & Statistics
  if (pathname === '/api/guests' && req.method === 'GET') {
    const guests = loadGuests();
    const stats = {
      totalGuests: guests.length,
      totalAllocated: guests.reduce((sum, g) => sum + (Number(g.gentsAllocated) || 0) + (Number(g.ladiesAllocated) || 0), 0),
      invitesSent: guests.filter(g => g.inviteSent).length,
      attending: guests.filter(g => g.rsvpStatus === 'Yes').length,
      declined: guests.filter(g => g.rsvpStatus === 'No').length,
      pending: guests.filter(g => !g.rsvpStatus || g.rsvpStatus === 'Pending').length,
      confirmedGents: guests.filter(g => g.rsvpStatus === 'Yes').reduce((sum, g) => sum + (Number(g.confirmedGents) || 0), 0),
      confirmedLadies: guests.filter(g => g.rsvpStatus === 'Yes').reduce((sum, g) => sum + (Number(g.confirmedLadies) || 0), 0)
    };
    stats.totalConfirmed = stats.confirmedGents + stats.confirmedLadies;
    return sendJson(res, 200, { guests, stats });
  }

  // 3. API: Add / Create Guest & Auto-Send WhatsApp Invitation
  if ((pathname === '/api/guests' || pathname === '/api/host/invites') && req.method === 'POST') {
    const body = await parseBody(req);
    if (!body.name || !body.phone) {
      return sendJson(res, 400, { error: 'Guest name and WhatsApp number are required.' });
    }

    const guests = loadGuests();
    const host = body.siteUrl ? body.siteUrl.replace(/\/+$/, '') : (req.headers.host ? `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host}` : `http://localhost:${PORT}`);
    const cleanedPhone = cleanPhoneNumber(body.phone);
    const gCount = Math.max(0, parseInt(body.gents || body.g || 2, 10));
    const lCount = Math.max(0, parseInt(body.ladies || body.l || 2, 10));

    let guest = guests.find(x => x.phone === cleanedPhone);
    const token = guest?.token || crypto.randomBytes(16).toString('hex');

    if (!guest) {
      const id = 'g_' + Date.now().toString(36);
      guest = {
        id,
        token,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        name: body.name.trim(),
        phone: cleanedPhone,
        gentsAllocated: gCount,
        ladiesAllocated: lCount,
        inviteSent: false,
        inviteSentAt: null,
        rsvpStatus: 'Pending',
        replyName: '',
        confirmedGents: 0,
        confirmedLadies: 0,
        message: '',
        revision: 0,
        thankYouSent: false,
        reminderSent: false
      };
      guest.inviteUrl = `${host}/#invite=${token}`;
      guests.push(guest);
    } else {
      guest.name = body.name.trim();
      guest.gentsAllocated = gCount;
      guest.ladiesAllocated = lCount;
      guest.updatedAt = new Date().toISOString();
      guest.inviteUrl = `${host}/#invite=${guest.token}`;
    }

    // Auto-save in Excel
    saveGuestsAndExportExcel(guests);

    // Auto-send WhatsApp invitation message immediately
    let waResult = null;
    try {
      const msg = getInvitationMessage(guest, host);
      waResult = await sendWhatsAppMessage(guest.phone, msg);
      guest.inviteSent = true;
      guest.inviteSentAt = new Date().toISOString();
      saveGuestsAndExportExcel(guests);
    } catch (err) {
      waResult = { error: err.message };
    }

    return sendJson(res, 200, {
      success: true,
      url: guest.inviteUrl,
      messageStatus: guest.inviteSent ? 'Sent' : 'Pending',
      guest,
      waResult
    });
  }

  // 4. API: Delete Guest
  if (pathname.startsWith('/api/guests/') && req.method === 'DELETE') {
    const id = pathname.replace('/api/guests/', '');
    let guests = loadGuests();
    guests = guests.filter(g => g.id !== id && g.token !== id);
    saveGuestsAndExportExcel(guests);
    return sendJson(res, 200, { success: true });
  }

  // 5. API: Send WhatsApp Invite for a specific guest
  if (pathname === '/api/send-invite' && req.method === 'POST') {
    const body = await parseBody(req);
    const guests = loadGuests();
    const guest = guests.find(g => g.id === body.id || g.token === body.id || (body.phone && g.phone === cleanPhoneNumber(body.phone)));

    if (!guest) {
      return sendJson(res, 404, { error: 'Guest not found' });
    }

    const host = body.siteUrl ? body.siteUrl.replace(/\/+$/, '') : (req.headers.host ? `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host}` : `http://localhost:${PORT}`);
    const msg = getInvitationMessage(guest, host);

    try {
      const waResult = await sendWhatsAppMessage(guest.phone, msg);
      guest.inviteSent = true;
      guest.inviteSentAt = new Date().toISOString();
      saveGuestsAndExportExcel(guests);
      return sendJson(res, 200, { success: true, waResult });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // 6. API: Read Guest Data by Token (GET /api/guest)
  if (pathname === '/api/guest' && req.method === 'GET') {
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim() || (parsedUrl.query.token || '');
    const guests = loadGuests();
    const guest = guests.find(g => g.token === token || g.id === token);

    if (!guest) {
      return sendJson(res, 404, { error: 'Invitation not found' });
    }

    return sendJson(res, 200, {
      name: guest.name,
      g: guest.gentsAllocated,
      l: guest.ladiesAllocated,
      attendance: guest.rsvpStatus === 'Yes' ? 'Yes' : (guest.rsvpStatus === 'No' ? 'No' : ''),
      reply_name: guest.replyName || guest.name,
      rg: guest.rsvpStatus === 'Yes' ? guest.confirmedGents : null,
      rl: guest.rsvpStatus === 'Yes' ? guest.confirmedLadies : null,
      note: guest.message || '',
      revision: guest.revision || 0
    });
  }

  // 7. API: Guest Updates RSVP (POST /api/guest or POST /api/rsvp)
  if ((pathname === '/api/guest' || pathname === '/api/rsvp') && req.method === 'POST') {
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const body = await parseBody(req);
    const guests = loadGuests();

    let guest = null;
    if (token) guest = guests.find(g => g.token === token || g.id === token);
    if (!guest && body.token) guest = guests.find(g => g.token === body.token);
    if (!guest && body.id) guest = guests.find(g => g.id === body.id);
    if (!guest && body.name) guest = guests.find(g => g.name.toLowerCase() === body.name.trim().toLowerCase());

    const attending = body.attending === 'No' ? 'No' : 'Yes';
    const maxGents = guest ? guest.gentsAllocated : 25;
    const maxLadies = guest ? guest.ladiesAllocated : 25;

    // Strict clamping: User can only decrease or keep count, not increase
    const gentsVal = attending === 'No' ? 0 : Math.min(maxGents, Math.max(0, parseInt(body.gents || 0, 10)));
    const ladiesVal = attending === 'No' ? 0 : Math.min(maxLadies, Math.max(0, parseInt(body.ladies || 0, 10)));
    const message = (body.message || '').trim();
    const replyName = (body.name || (guest ? guest.name : '')).trim();

    if (!guest) {
      const id = 'g_' + Date.now().toString(36);
      guest = {
        id,
        token: crypto.randomBytes(16).toString('hex'),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        name: replyName || 'Honoured Guest',
        phone: body.phone ? cleanPhoneNumber(body.phone) : '',
        gentsAllocated: gentsVal,
        ladiesAllocated: ladiesVal,
        inviteSent: false,
        inviteSentAt: null,
        rsvpStatus: attending,
        replyName: replyName,
        confirmedGents: gentsVal,
        confirmedLadies: ladiesVal,
        message: message,
        revision: 1,
        thankYouSent: false,
        reminderSent: false
      };
      guests.push(guest);
    } else {
      guest.rsvpStatus = attending;
      guest.replyName = replyName;
      guest.confirmedGents = gentsVal;
      guest.confirmedLadies = ladiesVal;
      guest.message = message;
      guest.revision = (guest.revision || 0) + 1;
      guest.updatedAt = new Date().toISOString();
      if (body.phone && !guest.phone) guest.phone = cleanPhoneNumber(body.phone);
    }

    // Auto-update Excel (.xlsx & .csv)
    saveGuestsAndExportExcel(guests);

    // Sync directly to Google Spreadsheet live database
    if (SHEET_WEBAPP_URL) {
      try {
        await fetch(SHEET_WEBAPP_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'rsvp',
            token: token || guest?.token || '',
            name: replyName,
            attending: attending,
            gents: gentsVal,
            ladies: ladiesVal,
            message: message,
            phone: guest?.phone ? '+' + cleanPhoneNumber(guest.phone) : ''
          })
        });
      } catch (sheetErr) {
        console.warn('[Sheet-Sync] RSVP sync note:', sheetErr.message);
      }
    }

    // Auto-send WhatsApp Thank You message
    let thankYouResult = null;
    if (guest.phone) {
      try {
        const tyMsg = getThankYouMessage(guest, attending, gentsVal, ladiesVal, message);
        thankYouResult = await sendWhatsAppMessage(guest.phone, tyMsg);
        guest.thankYouSent = true;
        saveGuestsAndExportExcel(guests);
      } catch (err) {
        thankYouResult = { error: err.message };
      }
    }

    return sendJson(res, 200, {
      saved: true,
      revision: guest.revision,
      thankYouSent: guest.thankYouSent,
      thankYouResult
    });
  }

  // 8. API: Send Morning Reminders (POST /api/send-reminders or /api/host/remind)
  if ((pathname === '/api/send-reminders' || pathname === '/api/host/remind') && req.method === 'POST') {
    const guests = loadGuests();
    const confirmed = guests.filter(g => g.rsvpStatus === 'Yes' && g.phone);

    const results = [];
    for (const g of confirmed) {
      try {
        const msg = getMorningReminderMessage(g);
        await sendWhatsAppMessage(g.phone, msg);
        g.reminderSent = true;
        results.push({ id: g.id, name: g.name, phone: g.phone, success: true });
      } catch (err) {
        results.push({ id: g.id, name: g.name, phone: g.phone, success: false, error: err.message });
      }
    }

    saveGuestsAndExportExcel(guests);
    return sendJson(res, 200, {
      total: confirmed.length,
      sentCount: results.filter(r => r.success).length,
      results
    });
  }

  // 9. API: Download Excel (.xlsx)
  if ((pathname === '/api/download-excel' || pathname === '/api/host/workbook') && req.method === 'GET') {
    const guests = loadGuests();
    saveGuestsAndExportExcel(guests);
    if (fs.existsSync(EXCEL_FILE)) {
      const fileData = fs.readFileSync(EXCEL_FILE);
      res.writeHead(200, {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="Wedding-Guests.xlsx"',
        'Content-Length': fileData.length
      });
      return res.end(fileData);
    }
  }

  // 10. API: Download CSV
  if (pathname === '/api/download-csv' && req.method === 'GET') {
    const guests = loadGuests();
    saveGuestsAndExportExcel(guests);
    if (fs.existsSync(CSV_FILE)) {
      const fileData = fs.readFileSync(CSV_FILE);
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="Wedding-Guests.csv"',
        'Content-Length': fileData.length
      });
      return res.end(fileData);
    }
  }

  // Static File Serving
  let filePath = pathname === '/' ? '/index.html' : pathname;
  if (filePath === '/admin') filePath = '/admin.html';

  const fullPath = path.join(__dirname, filePath);

  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    const fileContent = fs.readFileSync(fullPath);
    res.writeHead(200, { 'Content-Type': contentType });
    return res.end(fileContent);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('404 Not Found');
});

// Auto morning reminder timer (checks on 13th Jan 2027)
function checkScheduledMorningReminders() {
  const now = new Date();
  const isWeddingDay = (
    now.getFullYear() === 2027 &&
    now.getMonth() === 0 &&
    now.getDate() === 13
  );

  if (isWeddingDay && now.getHours() >= 7 && now.getHours() <= 11) {
    const guests = loadGuests();
    const needReminder = guests.filter(g => g.rsvpStatus === 'Yes' && g.phone && !g.reminderSent);
    if (needReminder.length > 0) {
      console.log(`[Auto-Reminder] Sending morning reminders to ${needReminder.length} guests...`);
      for (const g of needReminder) {
        const msg = getMorningReminderMessage(g);
        sendWhatsAppMessage(g.phone, msg)
          .then(() => {
            g.reminderSent = true;
            saveGuestsAndExportExcel(guests);
          })
          .catch(e => console.error(`Failed sending reminder to ${g.name}:`, e.message));
      }
    }
  }
}

setInterval(checkScheduledMorningReminders, 15 * 60 * 1000);

// Export initial Excel file on boot
saveGuestsAndExportExcel(loadGuests());

server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`  Wedding Invitation & WhatsApp RSVP Server running!`);
  console.log(`  URL: http://localhost:${PORT}`);
  console.log(`  Admin Dashboard: http://localhost:${PORT}/admin`);
  console.log(`  OpenWA Gateway: ${WA_CONFIG.baseUrl}`);
  console.log(`  Instance ID: ${WA_CONFIG.instanceId}`);
  console.log(`  Excel File: ${EXCEL_FILE}`);
  console.log(`====================================================`);
});
