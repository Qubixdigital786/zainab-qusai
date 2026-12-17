const {invitationText, resolveSheetWebAppUrl} = require('../wedding-messages');
// Vercel Serverless Function: Guest Directory & Invitation Dispatcher
const SHEET_WEBAPP_URL = resolveSheetWebAppUrl();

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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');

  if (req.method === 'OPTIONS') return res.status(200).end();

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
        const capabilityUrl = new URL(webAppUrl);
        capabilityUrl.searchParams.set('action', 'messaging_capabilities');
        const capability = await fetch(capabilityUrl).then(r => r.json());
        if (capability.safeNoWhatsapp !== true) return res.status(503).json({ error: 'Update and redeploy the Apps Script before saving; the old deployment may send WhatsApp messages.' });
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
        let waStatus = 'Paused';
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
          waStatus = 'Paused';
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
        status: 'Paused',
        needsAppsScriptUpdate: true,
        guest: { name: body.name.trim(), phone: '+' + cleaned, gentsAllocated: gents, ladiesAllocated: ladies, inviteUrl },
        sheetResult
      });
    }
    return res.status(503).json({ error: 'Configure the updated Apps Script to save invitations.' });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
