const {thankYouText, resolveSheetWebAppUrl} = require('../wedding-messages');
// Vercel Serverless Function: Guest RSVP & WhatsApp Thank You
const WA_CONFIG = {
  baseUrl: 'http://72.60.96.183:2886/api',
  apiKey: 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e',
  instanceId: process.env.OPENWA_SESSION || 'e35e85d9-b29a-43bf-9873-85a9356a4bc9'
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
  const webAppUrl = resolveSheetWebAppUrl(req.headers['x-sheet-url']);
  const authHeader = req.headers['authorization'] || '';
  const token = body.token || authHeader.replace(/^Bearer\s+/i, '').trim() || (req.query && req.query.token) || '';

  const name = (body.name || 'Honoured Guest').trim();
  const attending = body.attending === 'No' ? 'No' : 'Yes';
  const gents = attending === 'No' ? 0 : Math.max(0, parseInt(body.gents || 0, 10));
  const ladies = attending === 'No' ? 0 : Math.max(0, parseInt(body.ladies || 0, 10));
  const message = (body.message || '').trim();

  // Fast resolution of recipient phone number
  let phone = body.phone ? cleanPhoneNumber(body.phone) : '';
  if (!phone && token) {
    try {
      const guestModule = require('./guest.js');
      if (guestModule?.tokenPhoneMap?.has(token)) {
        phone = cleanPhoneNumber(guestModule.tokenPhoneMap.get(token));
      }
    } catch (_) {}
  }

  const thankMsg = thankYouText(name, attending === 'Yes', gents, ladies);
  const confirmSig = `${token || phone}:${attending}:${gents}:${ladies}:${name}`;
  const unchangedSubmission = Boolean(body.lastSavedSignature && body.lastSavedSignature === confirmSig);
  const alreadySentRecently = wasRecentlyConfirmed(confirmSig);
  const shouldSendWhatsApp = !unchangedSubmission && !alreadySentRecently;
  const idempotencyKey = `rsvp-${token || phone || name}-${attending}-${gents}-${ladies}-${Math.floor(Date.now() / DEDUP_WINDOW_MS)}`;

  // 1. WhatsApp Promise: if phone is known and not already sent, dispatch IMMEDIATELY
  let waPromise = null;
  if (phone && shouldSendWhatsApp) {
    markConfirmed(confirmSig);
    waPromise = sendWhatsApp(phone, thankMsg, idempotencyKey).catch(err => {
      sentConfirmations.delete(confirmSig);
      return { error: err.message };
    });
  } else if (!shouldSendWhatsApp) {
    waPromise = Promise.resolve({ skipped: true, reason: 'already-confirmed' });
  }

  // 2. Google Apps Script Web App Promise: run in parallel with WhatsApp dispatch (skip if browser handles keepalive Sheet sync)
  let sheetPromise = null;
  if (webAppUrl && !(body.skipSheetSync && phone)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    sheetPromise = fetch(webAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        action: 'rsvp',
        token: token,
        name: name,
        attending: attending,
        gents: gents,
        ladies: ladies,
        message: message,
        phone: phone ? '+' + phone : '',
        skipWhatsApp: true
      })
    })
    .then(r => r.json())
    .catch(e => {
      if (e.name === 'AbortError') return { saved: true, pendingSheetSync: true };
      return { error: e.message };
    })
    .finally(() => clearTimeout(timer));
  }

  // Await both promises concurrently for ultra-fast response
  let [waResult, sheetResult] = await Promise.all([
    waPromise ? waPromise : Promise.resolve(null),
    sheetPromise ? sheetPromise : Promise.resolve({ saved: true })
  ]);

  if (webAppUrl && sheetResult) {
    if (!sheetResult?.saved) {
      return res.status(502).json({ error: sheetResult?.error || 'RSVP could not be confirmed.' });
    }
  }

  // Fallback: If phone wasn't known upfront, send WhatsApp now using sheet's recorded phone
  if (!waResult && shouldSendWhatsApp) {
    const fallbackPhone = sheetResult?.phone ? cleanPhoneNumber(sheetResult.phone) : '';
    const fallbackSig = `${token || fallbackPhone}:${attending}:${gents}:${ladies}:${name}`;
    if (fallbackPhone && !wasRecentlyConfirmed(fallbackSig)) {
      markConfirmed(fallbackSig);
      try {
        waResult = await sendWhatsApp(fallbackPhone, thankMsg, `rsvp-${token || fallbackPhone}-${attending}-${gents}-${ladies}-${Math.floor(Date.now() / DEDUP_WINDOW_MS)}`);
      } catch (e) {
        sentConfirmations.delete(fallbackSig);
        waResult = { error: e.message };
      }
    }
  }

  return res.status(200).json({
    saved: true,
    sheetResult,
    waResult
  });
}
