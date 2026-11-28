// Vercel Serverless Function: Trigger Morning Reminders
const WA_CONFIG = {
  baseUrl: 'http://72.60.96.183:2886/api',
  apiKey: 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e',
  instanceId: 'e602dbbd-ac7e-42db-81f5-0a18bd7cb75f'
};

const SHEET_WEBAPP_URL = process.env.GOOGLE_SHEET_WEBAPP_URL || 'https://script.google.com/macros/s/AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ/exec';

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const webAppUrl = req.headers['x-sheet-url'] || SHEET_WEBAPP_URL;

  if (webAppUrl) {
    try {
      const resp = await fetch(`${webAppUrl}?action=remind`);
      const data = await resp.json();
      return res.status(200).json(data);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(200).json({
    success: false,
    message: 'Google Spreadsheet Web App URL required to fetch confirmed attending guests.'
  });
}
