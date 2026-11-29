const SHEET_WEBAPP_URL = process.env.GOOGLE_SHEET_WEBAPP_URL || 'https://script.google.com/macros/s/AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ/exec';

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
    const resp = await fetch(webAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'edit_guest',
        token: body.token,
        ...(Object.hasOwn(body, 'name') ? { name: body.name } : {}),
        ...(Object.hasOwn(body, 'phone') ? { phone: body.phone } : {}),
        ...(Object.hasOwn(body, 'gents') ? { g: body.gents } : {}),
        ...(Object.hasOwn(body, 'ladies') ? { l: body.ladies } : {}),
        ...(Object.hasOwn(body, 'attended') ? { attended: body.attended } : {})
      })
    });
    const data = await resp.json();
    if (!resp.ok || data.success === false) throw new Error(data.error || 'Could not update guest.');
    return res.status(200).json(data);
  } catch (err) {
    return res.status(502).json({ success: false, error: err.message });
  }
};
