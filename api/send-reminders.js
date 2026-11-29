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
  const webAppUrl = req.headers['x-sheet-url'] || SHEET_WEBAPP_URL;

  try {
    const resp = await fetch(`${webAppUrl}?action=remind`);
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data.success === true && Number.isInteger(data.sentCount)) {
      return res.status(200).json(data);
    }

    // Fallback: Fetch attending guests and dispatch directly
    const listResp = await fetch(`${webAppUrl}?action=get_guests`);
    const listData = await listResp.json();
    const confirmed = (listData.guests || []).filter(g => (g.rsvpStatus === 'Yes' || String(g.rsvpStatus).includes('قبول')) && g.phone);
    const siteBase = (body.siteUrl || (req.headers.host ? `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}` : 'https://e-invite-wedding.vercel.app')).replace(/\/+$/, '');
    const requestId = body.requestId || ('batch-rem-' + Date.now());
    let sentCount = 0;
    let failedCount = 0;
    for (const guest of confirmed) {
      try {
        const link = `${siteBase}/?invite=${encodeURIComponent(guest.token || guest.id)}`;
        await sendWhatsApp(guest.phone, reminderText(guest.name, link), `${guest.token || guest.id}:${requestId}`);
        sentCount++;
      } catch {
        failedCount++;
      }
    }
    return res.status(200).json({ success: true, total: confirmed.length, sentCount, failedCount });
  } catch (err) {
    return res.status(502).json({ success: false, error: err.message });
  }
};
