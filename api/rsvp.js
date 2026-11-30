const {thankYouText} = require('../wedding-messages');
// Vercel Serverless Function: Guest RSVP & WhatsApp Thank You
const WA_CONFIG = {
  baseUrl: 'http://72.60.96.183:2886/api',
  apiKey: 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e',
  instanceId: 'e602dbbd-ac7e-42db-81f5-0a18bd7cb75f'
};

const SHEET_WEBAPP_URL = process.env.GOOGLE_SHEET_WEBAPP_URL || 'https://script.google.com/macros/s/AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ/exec';

function cleanPhoneNumber(phone) {
  if (!phone) return '';
  let cleaned = String(phone).replace(/[^\d]/g, '');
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
    body: JSON.stringify({
      chatId: `${cleaned}@c.us`,
      text: text
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `WhatsApp gateway HTTP ${res.status}`);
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
  const webAppUrl = req.headers['x-sheet-url'] || SHEET_WEBAPP_URL;
  const authHeader = req.headers['authorization'] || '';
  const token = body.token || authHeader.replace(/^Bearer\s+/i, '').trim() || (req.query && req.query.token) || '';

  const name = (body.name || 'Honoured Guest').trim();
  const attending = body.attending === 'No' ? 'No' : 'Yes';
  const gents = attending === 'No' ? 0 : Math.max(0, parseInt(body.gents || 0, 10));
  const ladies = attending === 'No' ? 0 : Math.max(0, parseInt(body.ladies || 0, 10));
  const message = (body.message || '').trim();
  const phone = body.phone ? cleanPhoneNumber(body.phone) : '';

  let sheetResult = null;
  if (webAppUrl) {
    try {
      const resp = await fetch(webAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      });
      sheetResult = await resp.json();
    } catch (e) {
      sheetResult = { error: e.message };
    }
  }

  if (webAppUrl) {
    if (!sheetResult?.saved) return res.status(502).json({error:sheetResult?.error || 'RSVP could not be confirmed.'});
    if (!sheetResult.skipWhatsAppAck) {
      return res.status(200).json(sheetResult);
    }
  }
  // Thank You WhatsApp Message
  let waResult = null;
  const targetPhone = phone || (sheetResult && sheetResult.phone ? cleanPhoneNumber(sheetResult.phone) : '');
  
  if (targetPhone) {
    const thankMsg = thankYouText(name, attending === 'Yes', gents, ladies);

    try {
      waResult = await sendWhatsApp(targetPhone, thankMsg);
    } catch (e) {
      waResult = { error: e.message };
    }
  }

  return res.status(200).json({
    saved: true,
    sheetResult,
    waResult
  });
}
