// Vercel Serverless Function: Read Guest Data & Handle RSVP
const rsvpHandler = require('./rsvp.js');
const { resolveSheetWebAppUrl } = require('../wedding-messages');

const SHEET_WEBAPP_URL = resolveSheetWebAppUrl();

// Fast in-memory token -> phone lookup cache across warm serverless invocations
const tokenPhoneMap = new Map();

async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'POST') {
    return rsvpHandler(req, res);
  }

  if (req.method === 'GET') {
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim() || (req.query && req.query.token) || '';
    const webAppUrl = resolveSheetWebAppUrl(req.headers['x-sheet-url']);

    if (webAppUrl && token) {
      try {
        const resp = await fetch(`${webAppUrl}?action=read_guest&token=${encodeURIComponent(token)}`);
        const data = await resp.json();
        if (data && data.phone) {
          tokenPhoneMap.set(token, data.phone);
        }
        return res.status(200).json(data);
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }

    return res.status(200).json({
      name: 'Our Honoured Guest',
      phone: '',
      g: 2,
      l: 2,
      attendance: '',
      reply_name: '',
      rg: null,
      rl: null,
      note: '',
      revision: 0
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

handler.tokenPhoneMap = tokenPhoneMap;
module.exports = handler;
