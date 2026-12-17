const { createHash, timingSafeEqual } = require('crypto');
const { postWeddingThankYouText, resolveSheetWebAppUrl } = require('../wedding-messages');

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
  const webAppUrl = resolveSheetWebAppUrl(req.headers['x-sheet-url']);
  const includeConfirmed = body.includeConfirmed === true ? '1' : '0';

  try {
    const resp = await fetch(`${webAppUrl}?action=send_thank_yous&includeConfirmed=${includeConfirmed}`);
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data.success === true && Number.isInteger(data.sentCount)) {
      return res.status(200).json(data);
    }

    const listResp = await fetch(`${webAppUrl}?action=get_guests`);
    const listData = await listResp.json();
    const eligible = (listData.guests || []).filter(g => g.phone && !g.postWeddingThankYouSent && (g.attended || (body.includeConfirmed === true && (g.rsvpStatus === 'Yes' || String(g.rsvpStatus).includes('قبول')))));
    let sentCount = 0;
    let failedCount = 0;
    for (const guest of eligible) {
      try {
        await sendWhatsApp(guest.phone, postWeddingThankYouText(guest.name), `${guest.token || guest.id}:wedding-thanks`);
        sentCount++;
      } catch {
        failedCount++;
      }
    }
    return res.status(200).json({ success: true, total: eligible.length, sentCount, failedCount });
  } catch (err) {
    return res.status(502).json({ success: false, error: err.message });
  }
};
