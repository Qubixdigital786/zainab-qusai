// Vercel Serverless Function: Check WhatsApp Gateway Status
const WA_CONFIG = {
  baseUrl: 'http://72.60.96.183:2886/api',
  apiKey: 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e',
  instanceId: process.env.OPENWA_SESSION || 'e35e85d9-b29a-43bf-9873-85a9356a4bc9'
};

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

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
