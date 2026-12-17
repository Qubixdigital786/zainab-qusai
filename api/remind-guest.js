const { createHash, timingSafeEqual } = require('crypto');
const { reminderText, resolveSheetWebAppUrl } = require('../wedding-messages');

const WA_CONFIG = {
  baseUrl: (process.env.OPENWA_BASE_URL || '').replace(/\/+$/, '') + '/api',
  apiKey: process.env.OPENWA_API_KEY || '',
  instanceId: process.env.OPENWA_SESSION || ''
};

const SHEET_WEBAPP_URL = resolveSheetWebAppUrl();

function cleanPhoneNumber(phone) {
  let cleaned = String(phone || '').replace(/[^\d]/g, '');
  if (cleaned.length === 10) cleaned = '91' + cleaned;
  return cleaned;
}

async function sendWhatsApp(phone, text, requestKey) {
  if (!WA_CONFIG.apiKey || WA_CONFIG.baseUrl === '/api' || !WA_CONFIG.instanceId) throw new Error('Configure OPENWA_BASE_URL, OPENWA_SESSION and OPENWA_API_KEY on the server.');
  const cleaned = cleanPhoneNumber(phone);
  if (!cleaned) throw new Error('Invalid phone number');
  const res = await fetch(`${WA_CONFIG.baseUrl}/sessions/${WA_CONFIG.instanceId}/messages/send-text`, {
    method: 'POST',
    headers: {
      'X-API-Key': WA_CONFIG.apiKey,
      ...(requestKey ? { 'Idempotency-Key': requestKey } : {}),
      'X-Requested-With': 'OpenWA-Dashboard',
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({ chatId: `${cleaned}@c.us`, text })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false || data.error) {
    throw new Error(data.message || data.error || `WhatsApp gateway HTTP ${res.status}`);
  }
  return data;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, X-Host-Key');
  if (req.method === 'OPTIONS') return res.status(200).end();
  const hostKey = process.env.WEDDING_ADMIN_KEY || '';
  const givenKey = String(req.headers['x-host-key'] || '');
  const digest = value => createHash('sha256').update(value).digest();
  if (!hostKey || !timingSafeEqual(digest(hostKey), digest(givenKey))) {
    return res.status(401).json({ error: 'A valid host key is required.' });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const token = body.token || body.id;
  const requestId = body.requestId || ('reminder-' + Date.now());
  if (!token) return res.status(400).json({ error: 'Select a guest.' });

  const webAppUrl = resolveSheetWebAppUrl(req.headers['x-sheet-url']);

  try {
    // Fast path: if guest phone & name are provided, send directly via OpenWA (<0.5s)
    if (body.phone && body.name) {
      await sendWhatsApp(body.phone, reminderText(body.name), `${token}:${requestId}`);
      return res.status(200).json({ success: true, sentCount: 1, status: 'Sent' });
    }

    // Try Google Apps Script endpoint
    const url = new URL(webAppUrl);
    url.search = new URLSearchParams({ action: 'remind_guest', token, requestId });
    const response = await fetch(url);
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.success === true && Number.isInteger(data.sentCount)) {
      return res.status(200).json(data);
    }
    if (data.error) throw new Error(data.error);

    // Fallback: Look up guest from Sheet & send directly via OpenWA
    const listResp = await fetch(`${webAppUrl}?action=get_guests`);
    const listData = await listResp.json();
    const guest = (listData.guests || []).find(g => g.token === token || g.id === token);
    if (!guest || !guest.phone) throw new Error('Guest or WhatsApp number not found.');
    if (guest.rsvpStatus === 'No') throw new Error('This guest has declined.');

    await sendWhatsApp(guest.phone, reminderText(guest.name), `${token}:${requestId}`);
    return res.status(200).json({ success: true, sentCount: 1, status: 'Sent' });
  } catch (err) {
    const msg = err.message || 'WhatsApp reminder failed';
    const disconnected = /not connected|not ready|qr_ready|reachout|timelock|blocked|409/i.test(msg);
    return res.status(disconnected ? 409 : 502).json({ success: false, disconnected, error: msg });
  }
};
