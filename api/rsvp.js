const {thankYouText, resolveSheetWebAppUrl} = require('../wedding-messages');
// Vercel Serverless Function: Guest RSVP & WhatsApp Thank You
const WA_CONFIG = {
  baseUrl: (process.env.OPENWA_BASE_URL || '').replace(/\/+$/, '') + '/api',
  apiKey: process.env.OPENWA_API_KEY || '',
  instanceId: process.env.OPENWA_SESSION || ''
};

const SHEET_WEBAPP_URL = resolveSheetWebAppUrl();

// In-memory deduplication cache (10-minute window) to prevent duplicate confirmation messages
const sentConfirmations = new Map();
const DEDUP_WINDOW_MS = 10 * 60 * 1000;

function wasRecentlyConfirmed(sig) {
  const ts = sentConfirmations.get(sig);
  if (!ts) return false;
  if (Date.now() - ts < DEDUP_WINDOW_MS) return true;
  sentConfirmations.delete(sig);
  return false;
}

function markConfirmed(sig) {
  sentConfirmations.set(sig, Date.now());
  if (sentConfirmations.size > 500) {
    const cutoff = Date.now() - DEDUP_WINDOW_MS;
    for (const [k, v] of sentConfirmations.entries()) {
      if (v < cutoff) sentConfirmations.delete(k);
    }
  }
}

function cleanPhoneNumber(phone) {
  if (!phone) return '';
  let cleaned = String(phone).replace(/[^\d]/g, '');
  if (cleaned.length === 10) cleaned = '91' + cleaned;
  return cleaned;
}

async function sendWhatsApp(phone, text, idempotencyKey) {
  if (!WA_CONFIG.apiKey || WA_CONFIG.baseUrl === '/api' || !WA_CONFIG.instanceId) throw new Error('Configure OPENWA_BASE_URL, OPENWA_SESSION and OPENWA_API_KEY on the server.');
  const cleaned = cleanPhoneNumber(phone);
  if (!cleaned) throw new Error('Invalid phone number');

  const res = await fetch(`${WA_CONFIG.baseUrl}/sessions/${WA_CONFIG.instanceId}/messages/send-text`, {
    method: 'POST',
    headers: {
      'X-API-Key': WA_CONFIG.apiKey,
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      'X-Requested-With': 'OpenWA-Dashboard',
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      chatId: `${cleaned}@c.us`,
      text: text
    })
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

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  // RSVP requests are public: do not let callers choose the sheet used to verify recipients.
  const webAppUrl = resolveSheetWebAppUrl();
  const authHeader = req.headers['authorization'] || '';
  const token = body.token || authHeader.replace(/^Bearer\s+/i, '').trim() || (req.query && req.query.token) || '';

  const name = (body.name || 'Honoured Guest').trim();
  const attending = body.attending === 'No' ? 'No' : 'Yes';
  const gents = attending === 'No' ? 0 : Math.max(0, parseInt(body.gents || 0, 10));
  const ladies = attending === 'No' ? 0 : Math.max(0, parseInt(body.ladies || 0, 10));
  const message = (body.message || '').trim();

  // Resolve the recipient only from the configured sheet using the invitation token.
  let verifiedPhone = '';
  if (token) {
    try {
      const lookup = new URL(webAppUrl);
      lookup.searchParams.set('action', 'read_guest');
      lookup.searchParams.set('token', token);
      const response = await fetch(lookup);
      const guest = await response.json();
      if (!response.ok || guest.error || !guest.name) return res.status(400).json({ error: 'Invitation not found.' });
      verifiedPhone = cleanPhoneNumber(guest.phone);
    } catch (_) {
      return res.status(502).json({ error: 'Could not verify your invitation.' });
    }
  }

  let sheetResult;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(webAppUrl, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ action: 'rsvp', token, name, attending, gents, ladies, message,
          phone: token ? '' : (body.phone || ''), skipWhatsApp: true })
      });
      sheetResult = await response.json();
      if (!response.ok || !sheetResult.saved) throw Error(sheetResult.error || 'RSVP could not be confirmed.');
    } finally { clearTimeout(timer); }
  } catch (err) {
    return res.status(502).json({ error: err.name === 'AbortError' ? 'RSVP save timed out; please check before retrying.' : err.message });
  }

  // Only a verified invitation can trigger a message, and only after the save succeeded.
  let waResult = { skipped: true, reason: 'no verified invitation phone' };
  const confirmSig = `${token}:${attending}:${gents}:${ladies}:${name}`;
  if (verifiedPhone && token && !wasRecentlyConfirmed(confirmSig) && body.lastSavedSignature !== confirmSig) {
    markConfirmed(confirmSig);
    try {
      waResult = await sendWhatsApp(verifiedPhone, thankYouText(name, attending === 'Yes', gents, ladies),
        `rsvp-${token}-${attending}-${gents}-${ladies}-${Math.floor(Date.now() / DEDUP_WINDOW_MS)}`);
    } catch (err) {
      sentConfirmations.delete(confirmSig);
      waResult = { error: err.message };
    }
  }

  return res.status(200).json({
    saved: true,
    sheetResult,
    waResult
  });
}
