const { reminderText } = require('../wedding-messages');

const WA_CONFIG = {
  baseUrl: (process.env.OPENWA_BASE_URL || 'http://72.60.96.183:2886').replace(/\/+$/, '') + '/api',
  apiKey: process.env.OPENWA_API_KEY || 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e',
  instanceId: process.env.OPENWA_SESSION || 'e602dbbd-ac7e-42db-81f5-0a18bd7cb75f'
};

const SHEET_WEBAPP_URL = process.env.GOOGLE_SHEET_WEBAPP_URL || 'https://script.google.com/macros/s/AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ/exec';

function cleanPhoneNumber(phone) {
  let cleaned = String(phone || '').replace(/[^\d]/g, '');
  if (cleaned.length === 10) cleaned = '91' + cleaned;
  return cleaned;
}

async function sendWhatsApp(phone, text, requestKey) {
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
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const token = body.token || body.id;
  const requestId = body.requestId || ('reminder-' + Date.now());
  if (!token) return res.status(400).json({ error: 'Select a guest.' });

  const webAppUrl = req.headers['x-sheet-url'] || SHEET_WEBAPP_URL;

  try {
    // Try Google Apps Script endpoint first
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

    const siteBase = (body.siteUrl || (req.headers.host ? `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}` : 'https://e-invite-wedding.vercel.app')).replace(/\/+$/, '');
    const link = `${siteBase}/?invite=${encodeURIComponent(guest.token || guest.id)}`;
    await sendWhatsApp(guest.phone, reminderText(guest.name, link), `${token}:${requestId}`);
    return res.status(200).json({ success: true, sentCount: 1, status: 'Sent' });
  } catch (err) {
    return res.status(502).json({ success: false, error: err.message });
  }
};
