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
const gatewayOrigin = (process.env.OPENWA_BASE_URL || '').replace(/\/+$/, '');
const WA_CONFIG = {
  baseUrl: gatewayOrigin ? (gatewayOrigin.endsWith('/api') ? gatewayOrigin : gatewayOrigin + '/api') : '',
  apiKey: process.env.OPENWA_API_KEY || '',
  instanceId: process.env.OPENWA_SESSION || ''
};

const {invitationText, reminderText, thankYouText, postWeddingThankYouText, publicSiteOrigin, resolveSheetWebAppUrl} = require('./wedding-messages');

// Event Details
const SHEET_WEBAPP_URL = resolveSheetWebAppUrl();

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
  return JSON.parse(fs.readFileSync(GUESTS_FILE, 'utf8'));
}

function updateGuest(token, apply) {
  const guests = loadGuests();
  const guest = guests.find(g => g.token === token || g.id === token);
  if (!guest) throw Error('Guest not found.');
  apply(guest);
  saveGuestsAndExportExcel(guests);
  return guest;
}

function saveGuestsAndExportExcel(guests) {
  // 1. Save JSON
  fs.writeFileSync(GUESTS_FILE + '.tmp', JSON.stringify(guests, null, 2), 'utf8');
  fs.renameSync(GUESTS_FILE + '.tmp', GUESTS_FILE);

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
    'Token ID',
    'Attended wedding',
    'Post-wedding thank-you'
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
      g.token || g.id || '',
      g.attended ? 'Yes' : '',
      g.postWeddingThankYouSent ? 'Sent' : ''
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

async function sendWhatsAppMessage(phone, text, requestKey) {
  if (!WA_CONFIG.apiKey || !WA_CONFIG.baseUrl || !WA_CONFIG.instanceId) throw Error('Set OPENWA_BASE_URL, OPENWA_API_KEY and OPENWA_SESSION on the wedding server.');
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
      ...(requestKey ? {'Idempotency-Key': requestKey} : {}),
      'X-Requested-With': 'OpenWA-Dashboard',
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false || body.error) {
    throw new Error(body.message || (typeof body.error === 'string' && body.error) || `WhatsApp API error ${res.status}`);
  }

  return body;
}

async function checkWhatsAppStatus() {
  try {
    if (!WA_CONFIG.apiKey || !WA_CONFIG.baseUrl || !WA_CONFIG.instanceId) return { connected: false, error: 'OpenWA configuration is incomplete.' };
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

function getInvitationMessage(guest, host) {
  const base = host ? String(host).replace(/\/+$/, '') : '';
  const origin = publicSiteOrigin(base) || 'https://qusai-zainab.vercel.app';
  const link = `${origin}/?invite=${encodeURIComponent(guest.token)}`;
  return invitationText(guest.name, guest.gentsAllocated, guest.ladiesAllocated, link);
}
function getThankYouMessage(guest, status, gents, ladies) {
  return thankYouText(guest.replyName || guest.name, status === 'Yes', gents, ladies);
}
const morningStart = Date.parse('2027-01-13T07:00:00+05:30');
const morningEnd = Date.parse('2027-01-13T12:00:00+05:30');
const weddingOver = Date.parse('2027-01-14T00:00:00+05:30');
const autoThanksStart = Date.parse('2027-01-14T09:00:00+05:30');
const activeMessages = new Map();

async function sendGuestFollowup(token, thanks, requestId, scheduled = false) {
  const guest = loadGuests().find(g => g.token === token || g.id === token);
  if (!guest || !guest.phone) throw Error('Select a guest with a WhatsApp number.');
  const now = Date.now();
  if (scheduled && thanks && now < autoThanksStart) throw Error('Auto post-wedding thank-yous open on 14 January 2027 at 9:00 AM IST.');
  if (!thanks && guest.rsvpStatus === 'No') throw Error('This guest has declined.');
  if (scheduled && thanks && !guest.attended) throw Error('Attendance has not been marked.');
  const eventMorning = now >= morningStart && now < morningEnd;
  const key = thanks ? 'wedding-thanks' : (eventMorning ? 'event-morning' : (requestId || ('manual-' + Date.now())));
  if (!key || !/^[a-zA-Z0-9_-]{1,120}$/.test(key)) throw Error('Invalid reminder request ID.');
  if ((thanks && guest.postWeddingThankYouSent) || (!thanks && (guest.reminderRequests || []).includes(key))) {
    return {success:true, sentCount:0, status:'Already sent'};
  }
  const dispatchKey = guest.token + ':' + key;
  if (activeMessages.has(dispatchKey)) {
    await activeMessages.get(dispatchKey);
    return {success:true, sentCount:0, status:'Already sent'};
  }
  const dispatch = (async () => {
    if (thanks && !guest.attended) updateGuest(guest.token, current => { current.attended = true; });
    const message = thanks ? postWeddingThankYouText(guest.name) : reminderText(guest.name);
    await sendWhatsAppMessage(guest.phone, message, dispatchKey);
    updateGuest(guest.token, current => {
      if (thanks) {
        current.postWeddingThankYouSent = true;
      } else {
        current.reminderRequests = [...(current.reminderRequests || []), key];
        current.reminderSent = true;
      }
    });
  })();
  activeMessages.set(dispatchKey, dispatch);
  try {
    await dispatch;
    return {success:true, sentCount:1, status:'Sent'};
  } finally {
    activeMessages.delete(dispatchKey);
  }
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
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.mpeg': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav'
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
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100 || !body.phone) {
      return sendJson(res, 400, { error: 'Guest name and WhatsApp number are required.' });
    }

    const guests = loadGuests();
    const host = publicSiteOrigin(body.siteUrl) || 'https://qusai-zainab.vercel.app';
    const cleanedPhone = cleanPhoneNumber(body.phone);
    const gCount = Number(body.gents ?? body.g ?? 2);
    const lCount = Number(body.ladies ?? body.l ?? 2);
    if (!/^[1-9]\d{7,14}$/.test(cleanedPhone) || ![gCount, lCount].every(n => Number.isInteger(n) && n >= 0 && n <= 25) || !(gCount + lCount)) {
      return sendJson(res, 400, {error:'Enter a valid phone number and guest counts from 0 to 25, with at least one guest.'});
    }

    let guest = guests.find(x => cleanPhoneNumber(x.phone) === cleanedPhone);
    if (guest && body.importOnly === true) {
      return sendJson(res, 200, {success:true, skipped:true, status:'Already exists', url:guest.inviteUrl, guest});
    }
    const token = guest?.token || crypto.randomBytes(16).toString('hex');

    if (!guest) {
      const id = 'g_' + crypto.randomUUID();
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
      guest.inviteUrl = `${host}/?invite=${token}`;
      guests.push(guest);
    } else {
      guest.name = body.name.trim();
      guest.gentsAllocated = gCount;
      guest.ladiesAllocated = lCount;
      guest.updatedAt = new Date().toISOString();
      guest.inviteUrl = `${host}/?invite=${guest.token}`;
    }

    // Auto-save in Excel
    saveGuestsAndExportExcel(guests);

    // Auto-send WhatsApp invitation message immediately
    let waResult = null;
    try {
      const msg = getInvitationMessage(guest, host);
      waResult = await sendWhatsAppMessage(guest.phone, msg, body.importOnly ? 'invite:' + token : undefined);
      updateGuest(guest.token, current => {
        current.inviteSent = true;
        current.inviteSentAt = new Date().toISOString();
      });
    } catch (err) {
      waResult = { error: err.message };
    }

    return sendJson(res, 200, {
      success: true,
      url: guest.inviteUrl,
      status: waResult.error ? 'Failed' : 'Sent',
      messageStatus: waResult.error ? 'Failed' : 'Sent',
      guest: loadGuests().find(g => g.token === token),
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

    const host = publicSiteOrigin(body.siteUrl) || 'https://qusai-zainab.vercel.app';
    const msg = getInvitationMessage(guest, host);

    try {
      const waResult = await sendWhatsAppMessage(guest.phone, msg);
      updateGuest(guest.token, current => {
        current.inviteSent = true;
        current.inviteSentAt = new Date().toISOString();
      });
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
      phone: guest.phone || '',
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
      const id = 'g_' + crypto.randomUUID();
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

    const targetPhone = guest.phone || (body.phone ? cleanPhoneNumber(body.phone) : '');
    const tyMsg = getThankYouMessage(guest, attending, gentsVal, ladiesVal, message);

    // Run WhatsApp dispatch and Google Sheet live sync concurrently for instant delivery
    let waPromise = null;
    if (targetPhone) {
      waPromise = sendWhatsAppMessage(targetPhone, tyMsg)
        .then(res => {
          updateGuest(guest.token, current => {
            if (current.revision === guest.revision) current.thankYouSent = true;
          });
          guest.thankYouSent = true;
          return res;
        })
        .catch(err => ({ error: err.message }));
    }

    let sheetPromise = null;
    if (SHEET_WEBAPP_URL) {
      sheetPromise = fetch(SHEET_WEBAPP_URL, {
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
          phone: targetPhone ? '+' + cleanPhoneNumber(targetPhone) : '',
          skipWhatsApp: true
        })
      })
      .then(r => r.json())
      .catch(sheetErr => {
        console.warn('[Sheet-Sync] RSVP sync note:', sheetErr.message);
        return null;
      });
    }

    const [thankYouResult, sheetResult] = await Promise.all([
      waPromise ? waPromise : Promise.resolve(null),
      sheetPromise ? sheetPromise : Promise.resolve({ saved: true })
    ]);

    // Fallback if targetPhone wasn't known upfront
    let finalThankYou = thankYouResult;
    if (!finalThankYou && sheetResult?.phone) {
      const fallbackPhone = cleanPhoneNumber(sheetResult.phone);
      if (fallbackPhone) {
        try {
          finalThankYou = await sendWhatsAppMessage(fallbackPhone, tyMsg);
          guest.thankYouSent = true;
        } catch (err) {
          finalThankYou = { error: err.message };
        }
      }
    }

    return sendJson(res, 200, {
      saved: true,
      revision: guest.revision,
      thankYouSent: guest.thankYouSent || Boolean(finalThankYou && !finalThankYou.error),
      thankYouResult: finalThankYou
    });
  }

  if (pathname === '/api/edit-guest' && req.method === 'POST') {
    const body = await parseBody(req);
    const hasName = Object.hasOwn(body, 'name');
    const hasPhone = Object.hasOwn(body, 'phone');
    const hasGents = Object.hasOwn(body, 'gents') || Object.hasOwn(body, 'g');
    const hasLadies = Object.hasOwn(body, 'ladies') || Object.hasOwn(body, 'l');
    const hasAttended = Object.hasOwn(body, 'attended');
    if (!body.token || (!hasName && !hasPhone && !hasGents && !hasLadies && !hasAttended)) {
      return sendJson(res, 400, {error:'Select a guest and enter at least one field to update.'});
    }
    if (hasName && (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100)) {
      return sendJson(res, 400, {error:'Guest name must be 1 to 100 characters.'});
    }
    if (hasAttended && typeof body.attended !== 'boolean') {
      return sendJson(res, 400, {error:'Invalid attended status.'});
    }
    let cleanedPhone = null;
    if (hasPhone) {
      cleanedPhone = cleanPhoneNumber(body.phone);
      if (!/^[1-9]\d{7,14}$/.test(cleanedPhone)) {
        return sendJson(res, 400, {error:'Enter a valid WhatsApp number with country code.'});
      }
    }
    const gVal = hasGents ? Number(body.gents ?? body.g) : null;
    const lVal = hasLadies ? Number(body.ladies ?? body.l) : null;
    if ((hasGents && (!Number.isInteger(gVal) || gVal < 0 || gVal > 25)) ||
        (hasLadies && (!Number.isInteger(lVal) || lVal < 0 || lVal > 25))) {
      return sendJson(res, 400, {error:'Guest counts must be whole numbers from 0 to 25.'});
    }
    try {
      const existingGuests = loadGuests();
      const target = existingGuests.find(g => g.token === body.token || g.id === body.token);
      if (!target) return sendJson(res, 404, {error:'Guest not found.'});
      if (cleanedPhone && existingGuests.some(g => g.token !== target.token && cleanPhoneNumber(g.phone) === cleanedPhone)) {
        return sendJson(res, 409, {error:'Another guest already uses this WhatsApp number.'});
      }
      const nextG = hasGents ? gVal : target.gentsAllocated;
      const nextL = hasLadies ? lVal : target.ladiesAllocated;
      if (nextG + nextL < 1) {
        return sendJson(res, 400, {error:'At least 1 guest (Gents or Ladies) is required.'});
      }
      const host = publicSiteOrigin(body.siteUrl) || 'https://qusai-zainab.vercel.app';
      const guest = updateGuest(target.token, current => {
        if (hasName) current.name = body.name.trim();
        if (cleanedPhone) current.phone = cleanedPhone;
        if (hasGents) current.gentsAllocated = gVal;
        if (hasLadies) current.ladiesAllocated = lVal;
        if (hasAttended) current.attended = body.attended;
        if (host) current.inviteUrl = `${host}/?invite=${current.token}`;
        current.updatedAt = new Date().toISOString();
      });
      let autoThankYou = null;
      if (hasAttended && body.attended === true && Date.now() >= autoThanksStart && !guest.postWeddingThankYouSent && guest.phone) {
        try {
          autoThankYou = await sendGuestFollowup(guest.token, true, 'auto-attended', true);
        } catch (err) {
          autoThankYou = { error: err.message };
        }
      }
      return sendJson(res, 200, {success:true, guest: loadGuests().find(g => g.token === guest.token), autoThankYou});
    } catch (err) { return sendJson(res, 400, {error:err.message}); }
  }

  if (['/api/remind-guest', '/api/thank-guest'].includes(pathname) && req.method === 'POST') {
    const {token, requestId} = await parseBody(req);
    try {
      return sendJson(res, 200, await sendGuestFollowup(token, pathname === '/api/thank-guest', requestId));
    } catch (err) { return sendJson(res, 400, {success:false, error:err.message}); }
  }

  if ((pathname === '/api/send-reminders' || pathname === '/api/host/remind') && req.method === 'POST') {
    const body = await parseBody(req);
    const requestId = body.requestId || crypto.randomUUID();
    const confirmed = loadGuests().filter(g => g.rsvpStatus === 'Yes' && g.phone);
    let sentCount = 0;
    let failedCount = 0;
    for (const guest of confirmed) {
      try {
        sentCount += (await sendGuestFollowup(guest.token, false, requestId)).sentCount;
      } catch { failedCount++; }
    }
    return sendJson(res, 200, {success:true, total:confirmed.length, sentCount, failedCount});
  }

  if (pathname === '/api/send-thank-yous' && req.method === 'POST') {
    const body = await parseBody(req);
    const requestId = body.requestId || 'wedding-thanks';
    const eligible = loadGuests().filter(g => g.phone && !g.postWeddingThankYouSent && (g.attended || (body.includeConfirmed === true && g.rsvpStatus === 'Yes')));
    let sentCount = 0;
    let failedCount = 0;
    for (const guest of eligible) {
      try {
        sentCount += (await sendGuestFollowup(guest.token, true, requestId)).sentCount;
      } catch { failedCount++; }
    }
    return sendJson(res, 200, {success:true, total:eligible.length, sentCount, failedCount});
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

async function checkScheduledMessages() {
  const now = Date.now();
  const thanks = now >= autoThanksStart;
  if (!thanks && (now < morningStart || now >= morningEnd)) return;
  const guests = loadGuests().filter(g => g.phone && (thanks
    ? g.attended && !g.postWeddingThankYouSent
    : g.rsvpStatus === 'Yes' && !(g.reminderRequests || []).includes('event-morning')));
  for (const guest of guests) {
    try { await sendGuestFollowup(guest.token, thanks, 'event-morning', true); }
    catch (err) { console.warn('Scheduled WhatsApp message:', err.message); }
  }
}

if (require.main === module) {
  setInterval(checkScheduledMessages, 5 * 60 * 1000);
  checkScheduledMessages();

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
}

module.exports = { server, loadGuests, saveGuestsAndExportExcel, sendGuestFollowup, checkScheduledMessages };
