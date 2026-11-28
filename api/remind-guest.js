const SHEET_WEBAPP_URL = process.env.GOOGLE_SHEET_WEBAPP_URL || 'https://script.google.com/macros/s/AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ/exec';

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({error:'Use POST.'});
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  if (!body.token || !body.requestId) return res.status(400).json({error:'Select a guest.'});
  try {
    const url = new URL(SHEET_WEBAPP_URL);
    url.search = new URLSearchParams({action:'remind_guest', token:body.token, requestId:body.requestId});
    const response = await fetch(url);
    const data = await response.json();
    if (!response.ok || data.success !== true || data.sentCount !== 1) throw Error(data.error || 'The reminder was not confirmed.');
    return res.status(200).json(data);
  } catch (err) { return res.status(502).json({error:err.message}); }
};
