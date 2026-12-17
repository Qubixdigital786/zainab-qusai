const {thankYouText, resolveSheetWebAppUrl} = require('../wedding-messages');
// Vercel Serverless Function: Guest RSVP & WhatsApp Thank You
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

async function sendWhatsApp() {
  throw new Error('Automated WhatsApp sending is paused.');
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
  if (!webAppUrl) return res.status(503).json({ error: 'Configure the updated Apps Script to save RSVPs.' });
  try {
        const capabilityUrl = new URL(webAppUrl);
        capabilityUrl.searchParams.set('action', 'messaging_capabilities');
        const capability = await fetch(capabilityUrl).then(r => r.json());
        if (capability.safeNoWhatsapp !== true) return res.status(503).json({ error: 'Update and redeploy the Apps Script before saving; the old deployment may send WhatsApp messages.' });
  } catch (_) {
    return res.status(503).json({ error: 'Could not verify the Apps Script messaging safety version.' });
  }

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
  if (webAppUrl) {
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
      if (e.name === 'AbortError') return { error: 'RSVP save timed out; please check before retrying.' };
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
