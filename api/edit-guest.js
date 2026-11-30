const SHEET_WEBAPP_URL = process.env.GOOGLE_SHEET_WEBAPP_URL || 'https://script.google.com/macros/s/AKfycbyHWMTczPqpbYYxEsYcLBo_VfbAN7EGwXzARqweFx8fUC6LMLB_IbosJnb0_P4OmkDdkQ/exec';

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (!body.token) return res.status(400).json({ error: 'Guest token is required.' });

  const webAppUrl = req.headers['x-sheet-url'] || SHEET_WEBAPP_URL;
  try {
    const url = new URL(webAppUrl);
    const params = new URLSearchParams({ action: 'edit_guest', token: body.token });
    if (Object.hasOwn(body, 'name')) params.set('name', body.name);
    if (Object.hasOwn(body, 'phone')) params.set('phone', body.phone);
    if (Object.hasOwn(body, 'gents')) params.set('g', String(body.gents));
    if (Object.hasOwn(body, 'ladies')) params.set('l', String(body.ladies));
    if (Object.hasOwn(body, 'attended')) params.set('attended', String(body.attended));
    url.search = params.toString();

    const resp = await fetch(url);
    const data = await resp.json();
    if (!resp.ok || data.success !== true) {
      throw new Error(data.error || 'Update Google Apps Script deployment to enable editing guests.');
    }
    return res.status(200).json(data);
  } catch (err) {
    return res.status(502).json({ success: false, error: err.message });
  }
};
