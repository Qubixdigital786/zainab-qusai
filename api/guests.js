// Vercel Serverless Function: Guest Directory & Invitation Dispatcher
const WA_CONFIG = {
  baseUrl: 'http://72.60.96.183:2886/api',
  apiKey: 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e',
  instanceId: 'e602dbbd-ac7e-42db-81f5-0a18bd7cb75f'
};

const SHEET_WEBAPP_URL = process.env.GOOGLE_SHEET_WEBAPP_URL || 'https://script.google.com/macros/s/AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ/exec';

function cleanPhoneNumber(phone) {
  if (!phone) return '';
  let cleaned = String(phone).replace(/[^\d]/g, '');
  if (cleaned.length === 10) cleaned = '91' + cleaned;
  return cleaned;
}

async function sendWhatsApp(phone, text) {
  const cleaned = cleanPhoneNumber(phone);
  if (!cleaned) throw new Error('Invalid phone number');

  const res = await fetch(`${WA_CONFIG.baseUrl}/sessions/${WA_CONFIG.instanceId}/messages/send-text`, {
    method: 'POST',
    headers: {
      'X-API-Key': WA_CONFIG.apiKey,
      'X-Requested-With': 'OpenWA-Dashboard',
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      chatId: `${cleaned}@c.us`,
      text: text
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `WhatsApp gateway HTTP ${res.status}`);
  return data;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const webAppUrl = req.headers['x-sheet-url'] || SHEET_WEBAPP_URL;

  // 1. GET: Fetch guests from Google Spreadsheet
  if (req.method === 'GET') {
    if (webAppUrl) {
      try {
        const resp = await fetch(`${webAppUrl}?action=get_guests`, { headers: { 'Accept': 'application/json' } });
        const data = await resp.json();
        return res.status(200).json(data);
      } catch (err) {
        return res.status(500).json({ error: 'Failed fetching from Google Spreadsheet: ' + err.message });
      }
    }
    // Fallback if sheet URL not yet configured
    return res.status(200).json({
      guests: [],
      stats: { totalGuests: 0, totalAllocated: 0, invitesSent: 0, attending: 0, declined: 0, pending: 0, totalConfirmed: 0 },
      note: 'Configure GOOGLE_SHEET_WEBAPP_URL to sync directly with your Google Spreadsheet.'
    });
  }

  // 2. POST: Create invite & save in Google Spreadsheet
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (!body.name || !body.phone) {
      return res.status(400).json({ error: 'Guest name and WhatsApp number are required.' });
    }

    const siteBase = (body.siteUrl || (req.headers.host ? `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}` : 'https://e-invite-wedding.vercel.app')).replace(/\/+$/, '');
    const cleaned = cleanPhoneNumber(body.phone);
    const gents = Math.max(0, parseInt(body.gents || body.g || 2, 10));
    const ladies = Math.max(0, parseInt(body.ladies || body.l || 2, 10));

    let sheetResult = null;
    let inviteUrl = '';

    if (webAppUrl) {
      try {
        const resp = await fetch(webAppUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create_invite',
            name: body.name.trim(),
            phone: '+' + cleaned,
            g: gents,
            l: ladies,
            siteUrl: siteBase
          })
        });
        sheetResult = await resp.json();
        if (sheetResult.url) {
          const tokenMatch = sheetResult.url.match(/invite=([a-f0-9]+)/i);
          if (tokenMatch) {
            inviteUrl = `${siteBase}/?invite=${tokenMatch[1]}&to=${encodeURIComponent(body.name.trim())}`;
          }
        }
      } catch (e) {
        sheetResult = { error: e.message };
      }
    }

    if (!inviteUrl) {
      const fallbackToken = Math.random().toString(36).substring(2) + Date.now().toString(36);
      inviteUrl = `${siteBase}/?invite=${fallbackToken}&to=${encodeURIComponent(body.name.trim())}&g=${gents}&l=${ladies}`;
    }

    // Official WhatsApp Invitation Message
    const inviteMsg = `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
بعد السلام الجميل

Dear *${body.name.trim()}*,

With the raza and barakaat of al-Dai al-Ajal Syedna Aali Qadr Mufaddal Saifuddin (TUS), we cordially invite you and your family to celebrate the auspicious Wedding Celebration of:

✨ *Zainab weds Mulla Qusai* ✨
*(في شادي قُصَيّ و زَيْنَب)*

📅 *Date:* Wednesday, 13th January 2027
📍 *Venue:* H.K Bethak
⏰ *Time:* Waqt Maghrib baad 7:15 PM
   • *Gents:* 1st Floor
   • *Ladies:* 3rd Floor

👥 *Invited Members for your family:*
   • Gents (مرد): *${gents}*
   • Ladies (بيراو): *${ladies}*

Please open your personal digital wedding invitation and confirm your RSVP here:
👉 ${inviteUrl}

آپ نا يهان مردوما (${gents}) انے بيراو ما (${ladies})
مع الأكرام خوشي نا جمن نو اذن پيش كريے چھے

Warmest Regards,
*Murtaza Ghasia & Family*`;

    let waResult = null;
    try {
      waResult = await sendWhatsApp(cleaned, inviteMsg);
    } catch (err) {
      waResult = { error: err.message };
    }

    return res.status(200).json({
      success: true,
      url: inviteUrl,
      guest: {
        name: body.name.trim(),
        phone: '+' + cleaned,
        gentsAllocated: gents,
        ladiesAllocated: ladies,
        inviteUrl
      },
      waResult,
      sheetResult
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
