const { invitationText, resolveSheetWebAppUrl } = require('../wedding-messages');

const WA_CONFIG = {
  baseUrl: (process.env.OPENWA_BASE_URL || 'http://72.60.96.183:2886').replace(/\/+$/, '') + '/api',
  apiKey: process.env.OPENWA_API_KEY || 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e',
  instanceId: process.env.OPENWA_SESSION || 'e35e85d9-b29a-43bf-9873-85a9356a4bc9'
};

const SHEET_WEBAPP_URL = resolveSheetWebAppUrl();

function cleanPhoneNumber(phone) {
  let cleaned = String(phone || '').replace(/[^\d]/g, '');
  if (cleaned.length === 10) cleaned = '91' + cleaned;
  return cleaned;
}

async function resolveWhatsAppChatId(cleaned) {
  try {
    const checkRes = await fetch(`${WA_CONFIG.baseUrl}/sessions/${WA_CONFIG.instanceId}/contacts/check/${cleaned}`, {
      headers: {
        'X-API-Key': WA_CONFIG.apiKey,
        'X-Requested-With': 'OpenWA-Dashboard',
        'Accept': 'application/json'
      }
    });
    const checkData = await checkRes.json().catch(() => ({}));
    if (checkRes.status === 409) {
      throw new Error(checkData.message || 'Session is not connected.');
    }
    if (checkRes.ok && checkData && checkData.exists === false) {
      throw new Error('NOT_ON_WHATSAPP: Number is not registered on WhatsApp.');
    }
    if (checkRes.ok && checkData && checkData.whatsappId) {
      return checkData.whatsappId;
    }
  } catch (e) {
    if (/NOT_ON_WHATSAPP|not connected|not ready|qr_ready|reachout|timelock|blocked/i.test(e.message)) {
      throw e;
    }
  }
  return `${cleaned}@c.us`;
}

async function sendWhatsApp(phone, text) {
  const cleaned = cleanPhoneNumber(phone);
  if (!cleaned) throw new Error('Invalid phone number');
  const chatId = await resolveWhatsAppChatId(cleaned);
  const res = await fetch(`${WA_CONFIG.baseUrl}/sessions/${WA_CONFIG.instanceId}/messages/send-text`, {
    method: 'POST',
    headers: {
      'X-API-Key': WA_CONFIG.apiKey,
      'X-Requested-With': 'OpenWA-Dashboard',
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({ chatId, text })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false || data.error) {
    throw new Error(data.message || data.error || `WhatsApp gateway HTTP ${res.status}`);
  }
  return data;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const webAppUrl = resolveSheetWebAppUrl(req.headers['x-sheet-url']);
  const token = body.token || body.id;
  if (!token) return res.status(400).json({ error: 'Guest token is required.' });

  const siteBase = (body.siteUrl || (req.headers.host ? `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}` : 'https://qusai-zainab.vercel.app')).replace(/\/+$/, '');

  try {
    let guest = null;
    if (body.phone && body.name) {
      guest = {
        token,
        name: body.name,
        phone: body.phone,
        gentsAllocated: body.gentsAllocated ?? 2,
        ladiesAllocated: body.ladiesAllocated ?? 2
      };
    } else {
      // Fallback lookup if caller didn't supply guest details
      const listResp = await fetch(`${webAppUrl}?action=get_guests`);
      const listData = await listResp.json();
      guest = (listData.guests || []).find(g => g.token === token || g.id === token);
    }
    if (!guest || !guest.phone) {
      return res.status(404).json({ error: 'Guest or WhatsApp number not found.' });
    }

    const inviteUrl = `${siteBase}/?invite=${encodeURIComponent(guest.token || guest.id || token)}`;
    const inviteMsg = invitationText(guest.name, guest.gentsAllocated ?? 2, guest.ladiesAllocated ?? 2, inviteUrl);
    const waResult = await sendWhatsApp(guest.phone, inviteMsg);

    // If caller handles Sheet sync in background, return immediately
    if (!body.skipSheetSync) {
      try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 3000);
        await fetch(webAppUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({ action: 'send_invite', token: guest.token || guest.id || token, siteUrl: siteBase, skipWhatsApp: true })
        }).finally(() => clearTimeout(t));
      } catch (_) {}
    }

    return res.status(200).json({ success: true, status: 'Sent', url: inviteUrl, waResult });
  } catch (err) {
    const msg = err.message || 'WhatsApp send failed';
    const invalidWhatsApp = msg.startsWith('NOT_ON_WHATSAPP:');
    const disconnected = !invalidWhatsApp && /not connected|not ready|qr_ready|reachout|timelock|blocked|409/i.test(msg);
    const status = invalidWhatsApp ? 422 : (disconnected ? 409 : 502);
    return res.status(status).json({ success: false, disconnected, invalidWhatsApp, error: msg.replace(/^NOT_ON_WHATSAPP:\s*/, '') });
  }
};
