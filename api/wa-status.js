// Vercel Serverless Function: Check WhatsApp Gateway Status
const WA_CONFIG = {
  baseUrl: (process.env.OPENWA_BASE_URL || '').replace(/\/+$/, '') + '/api',
  apiKey: process.env.OPENWA_API_KEY || '',
  instanceId: process.env.OPENWA_SESSION || ''
};

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (!WA_CONFIG.apiKey || WA_CONFIG.baseUrl === '/api' || !WA_CONFIG.instanceId) return res.status(200).json({ connected: false, error: 'Configure OPENWA_BASE_URL, OPENWA_SESSION and OPENWA_API_KEY on the server.' });
  try {
    const response = await fetch(`${WA_CONFIG.baseUrl}/sessions/${WA_CONFIG.instanceId}`, {
      headers: {
        'X-API-Key': WA_CONFIG.apiKey,
        'X-Requested-With': 'OpenWA-Dashboard',
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      return res.status(200).json({ connected: false, error: `Gateway returned HTTP ${response.status}` });
    }

    const data = await response.json();
    const restriction = data.restriction || null;
    let statusMsg = data.status || 'Offline';
    if (restriction && restriction.kind === 'reachout_timelock') {
      const until = restriction.expiresAt
        ? new Date(restriction.expiresAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
        : '24h';
      statusMsg = `Blocked until ${until} IST`;
    }
    return res.status(200).json({
      connected: data.status === 'ready' && !restriction,
      status: statusMsg,
      rawStatus: data.status,
      restriction,
      phone: data.phone,
      pushName: data.pushName
    });
  } catch (err) {
    return res.status(200).json({ connected: false, error: err.message });
  }
}
