const { createHash, timingSafeEqual } = require('crypto');
const {invitationText, resolveSheetWebAppUrl} = require('../wedding-messages');
// Vercel Serverless Function: Guest Directory & Invitation Dispatcher
const WA_CONFIG = {
  baseUrl: (process.env.OPENWA_BASE_URL || '').replace(/\/+$/, '') + '/api',
  apiKey: process.env.OPENWA_API_KEY || '',
  instanceId: process.env.OPENWA_SESSION || ''
};

const SHEET_WEBAPP_URL = resolveSheetWebAppUrl();

function cleanPhoneNumber(phone) {
  if (!phone) return '';
  let cleaned = String(phone).replace(/[^\d]/g, '');
  if (cleaned.length === 10) cleaned = '91' + cleaned;
  return cleaned;
}

async function sendWhatsApp(phone, text) {
  if (!WA_CONFIG.apiKey || WA_CONFIG.baseUrl === '/api' || !WA_CONFIG.instanceId) throw new Error('Configure OPENWA_BASE_URL, OPENWA_SESSION and OPENWA_API_KEY on the server.');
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
  if (!res.ok || data.success === false || data.error) {
    throw new Error(data.message || data.error || `WhatsApp gateway HTTP ${res.status}`);
  }
  return data;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, X-Host-Key');

  if (req.method === 'OPTIONS') return res.status(200).end();
  const hostKey = process.env.WEDDING_ADMIN_KEY || '';
  const givenKey = String(req.headers['x-host-key'] || '');
  const digest = value => createHash('sha256').update(value).digest();
  if (!hostKey || !timingSafeEqual(digest(hostKey), digest(givenKey))) {
    return res.status(401).json({ error: 'A valid host key is required.' });
  }

  const webAppUrl = resolveSheetWebAppUrl(req.headers['x-sheet-url']);

  // 1. GET: Fetch guests from Google Spreadsheet
  if (req.method === 'GET') {
    if (webAppUrl) {
      try {
        const resp = await fetch(`${webAppUrl}?action=get_guests`, { headers: { 'Accept': 'application/json' } });
        const data = await resp.json();
        return res.status(200).json(data);
      } catch (err) {
        return res.status(500).json({ error: 'Failed fetching from Google Spreadsheet: ' + err.message });
      }
    }
    return res.status(200).json({
      guests: [],
      stats: { totalGuests: 0, totalAllocated: 0, invitesSent: 0, attending: 0, declined: 0, pending: 0, totalConfirmed: 0 },
      note: 'Configure GOOGLE_SHEET_WEBAPP_URL to sync directly with your Google Spreadsheet.'
    });
  }

  // 1b. DELETE: Remove guest from Google Spreadsheet
  if (req.method === 'DELETE') {
    const token = (req.query && (req.query.token || req.query.id)) || '';
    if (!token) return res.status(400).json({ error: 'Guest token is required.' });
    if (webAppUrl) {
      try {
        const resp = await fetch(webAppUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'delete_guest', token })
        });
        const data = await resp.json();
        return res.status(200).json(data);
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }
    return res.status(400).json({ error: 'Google Spreadsheet Web App URL required.' });
  }

  // 2. POST: Create invite & save in Google Spreadsheet
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (!body.name || !body.phone) {
      return res.status(400).json({ error: 'Guest name and WhatsApp number are required.' });
    }

    const siteBase = (body.siteUrl || (req.headers.host ? `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}` : 'https://qusai-zainab.vercel.app')).replace(/\/+$/, '');
    const cleaned = cleanPhoneNumber(body.phone);
    const gents = Math.max(0, parseInt(body.gents ?? body.g ?? 2, 10));
    const ladies = Math.max(0, parseInt(body.ladies ?? body.l ?? 2, 10));

    let sheetResult = null;
    let inviteUrl = '';

    if (webAppUrl) {
      try {
        const resp = await fetch(webAppUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create_invite',
            name: body.name.trim(),
            phone: '+' + cleaned,
            g: gents,
            l: ladies,
            siteUrl: siteBase,
            skipWhatsApp: true
          })
        });
        sheetResult = await resp.json();
        if (sheetResult.token) {
          inviteUrl = `${siteBase}/?invite=${encodeURIComponent(sheetResult.token)}`;
        } else if (sheetResult.url) {
          const tokenMatch = sheetResult.url.match(/invite=([a-f0-9]+)/i);
          if (tokenMatch) {
            inviteUrl = `${siteBase}/?invite=${tokenMatch[1]}`;
          }
        }
      } catch (e) {
        sheetResult = { error: e.message };
      }
    }

    if (webAppUrl) {
      if (!sheetResult || sheetResult.error || !inviteUrl) {
        return res.status(502).json({ error: sheetResult?.error || 'Invitation could not be confirmed.' });
      }
      if (sheetResult.skipWhatsAppAck) {
        const inviteMsg = invitationText(body.name.trim(), gents, ladies, inviteUrl);
        let waResult = null;
        let waStatus = 'Sent';
        try {
          waResult = await sendWhatsApp(cleaned, inviteMsg);
          if (sheetResult.token) {
            fetch(webAppUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'send_invite', token: sheetResult.token, siteUrl: siteBase, skipWhatsApp: true })
            }).catch(() => {});
          }
        } catch (err) {
          waResult = { error: err.message };
          waStatus = 'Failed';
        }
        return res.status(200).json({
          success: true,
          url: inviteUrl,
          status: waStatus,
          guest: { name: body.name.trim(), phone: '+' + cleaned, gentsAllocated: gents, ladiesAllocated: ladies, inviteUrl },
          waResult,
          sheetResult
        });
      }
      // Old Apps Script deployment executed create_invite without skipWhatsAppAck
      return res.status(200).json({
        success: true,
        url: inviteUrl,
        status: sheetResult.status || 'Sent',
        needsAppsScriptUpdate: true,
        guest: { name: body.name.trim(), phone: '+' + cleaned, gentsAllocated: gents, ladiesAllocated: ladies, inviteUrl },
        sheetResult
      });
    }
    if (!inviteUrl) {
      const fallbackToken = Math.random().toString(36).substring(2) + Date.now().toString(36);
      inviteUrl = `${siteBase}/?invite=${fallbackToken}`;
    }

    // Official WhatsApp Invitation Message
    const inviteMsg = invitationText(body.name.trim(), gents, ladies, inviteUrl);

    let waResult = null;
    try {
      waResult = await sendWhatsApp(cleaned, inviteMsg);
    } catch (err) {
      waResult = { error: err.message };
    }

    return res.status(200).json({
      success: true,
      url: inviteUrl,
      guest: {
        name: body.name.trim(),
        phone: '+' + cleaned,
        gentsAllocated: gents,
        ladiesAllocated: ladies,
        inviteUrl
      },
      waResult,
      sheetResult
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
