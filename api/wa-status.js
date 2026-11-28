// Vercel Serverless Function: Check WhatsApp Gateway Status
const WA_CONFIG = {
  baseUrl: 'http://72.60.96.183:2886/api',
  apiKey: 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e',
  instanceId: 'e602dbbd-ac7e-42db-81f5-0a18bd7cb75f'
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
    return res.status(200).json({
      connected: data.status === 'ready',
      status: data.status,
      phone: data.phone,
      pushName: data.pushName
    });
  } catch (err) {
    return res.status(200).json({ connected: false, error: err.message });
  }
}
