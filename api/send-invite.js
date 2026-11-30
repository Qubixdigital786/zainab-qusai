const { invitationText } = require('../wedding-messages');

const WA_CONFIG = {
  baseUrl: (process.env.OPENWA_BASE_URL || 'http://72.60.96.183:2886').replace(/\/+$/, '') + '/api',
  apiKey: process.env.OPENWA_API_KEY || 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e',
  instanceId: process.env.OPENWA_SESSION || 'e602dbbd-ac7e-42db-81f5-0a18bd7cb75f'
};

const SHEET_WEBAPP_URL = process.env.GOOGLE_SHEET_WEBAPP_URL || 'https://script.google.com/macros/s/AKfycbyHWMTczPqpbYYxEsYcLBo_VfbAN7EGwXzARqweFx8fUC6LMLB_IbosJnb0_P4OmkDdkQ/exec';

function cleanPhoneNumber(phone) {
  let cleaned = String(phone || '').replace(/[^\d]/g, '');
  if (cleaned.length === 10) cleaned = '91' + cleaned;
  return cleaned;
}

async function sendWhatsApp(phone, text) {
  const cleaned = cleanPhoneNumber(phone);
  if (!cleaned) throw new Error('Invalid phone number');
  const res = await fetch(`${WA_CONFIG.baseUrl}/sessions/${WA_CONFIG.instanceId}/messages/send-text`, {
    method: 'POST',
    headers: {
      'X-API-Key': WA_CONFIG.apiKey,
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
  const token = body.token || body.id;
  if (!token) return res.status(400).json({ error: 'Guest token is required.' });

  const siteBase = (body.siteUrl || (req.headers.host ? `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}` : 'https://qusai-zainab.vercel.app')).replace(/\/+$/, '');

  try {
    // Look up guest from Sheet & send directly via OpenWA using actual site URL + clean message template
    const listResp = await fetch(`${webAppUrl}?action=get_guests`);
    const listData = await listResp.json();
    const guest = (listData.guests || []).find(g => g.token === token || g.id === token);
    if (!guest || !guest.phone) {
      return res.status(404).json({ error: 'Guest or WhatsApp number not found.' });
    }

    const inviteUrl = `${siteBase}/?invite=${encodeURIComponent(guest.token || guest.id)}`;
    const inviteMsg = invitationText(guest.name, guest.gentsAllocated ?? 2, guest.ladiesAllocated ?? 2, inviteUrl);
    const waResult = await sendWhatsApp(guest.phone, inviteMsg);

    // Best-effort mark invite sent in Sheet without letting old Apps Script send another message
    try {
      await fetch(webAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_invite', token: guest.token || guest.id, siteUrl: siteBase, skipWhatsApp: true })
      });
    } catch (_) {}

    return res.status(200).json({ success: true, status: 'Sent', url: inviteUrl, waResult });
  } catch (err) {
    return res.status(502).json({ success: false, error: err.message });
  }
};
