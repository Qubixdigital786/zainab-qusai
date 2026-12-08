const {resolveSheetWebAppUrl, publicSiteOrigin, dispatchSheetInvitation} = require('../wedding-messages');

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

    try {
      const data = await dispatchSheetInvitation(webAppUrl, {
        action: 'create_invite', name: body.name.trim(), phone: body.phone,
        g: body.gents ?? body.g ?? 2, l: body.ladies ?? body.l ?? 2,
        siteUrl: publicSiteOrigin(body.siteUrl), importOnly: body.importOnly === true
      });
      return res.status(200).json(data);
    } catch (error) {
      return res.status(502).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
