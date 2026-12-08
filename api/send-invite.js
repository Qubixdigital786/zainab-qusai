const {resolveSheetWebAppUrl, publicSiteOrigin, dispatchSheetInvitation} = require('../wedding-messages');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({error: 'Use POST.'});
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  const token = body.token || body.id;
  if (!token) return res.status(400).json({error: 'Select a guest.'});
  try {
    const data = await dispatchSheetInvitation(resolveSheetWebAppUrl(req.headers['x-sheet-url']), {
      action: 'send_invite', token, siteUrl: publicSiteOrigin(body.siteUrl)
    });
    return res.status(200).json(data);
  } catch (err) {
    return res.status(502).json({error: err.message});
  }
};
