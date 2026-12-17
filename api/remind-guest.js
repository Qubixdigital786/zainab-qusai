// Automated WhatsApp delivery is paused until an official, consent-based integration is configured.
module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  return res.status(503).json({ success: false, error: 'Automated WhatsApp sending is paused. Use manual sharing until an official integration is configured.' });
};
