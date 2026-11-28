// Vercel Serverless Function: Guest RSVP & WhatsApp Thank You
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
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const webAppUrl = req.headers['x-sheet-url'] || SHEET_WEBAPP_URL;
  const authHeader = req.headers['authorization'] || '';
  const token = body.token || authHeader.replace(/^Bearer\s+/i, '').trim() || (req.query && req.query.token) || '';

  const name = (body.name || 'Honoured Guest').trim();
  const attending = body.attending === 'No' ? 'No' : 'Yes';
  const gents = attending === 'No' ? 0 : Math.max(0, parseInt(body.gents || 0, 10));
  const ladies = attending === 'No' ? 0 : Math.max(0, parseInt(body.ladies || 0, 10));
  const message = (body.message || '').trim();
  const phone = body.phone ? cleanPhoneNumber(body.phone) : '';

  let sheetResult = null;
  if (webAppUrl) {
    try {
      const resp = await fetch(webAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'rsvp',
          token: token,
          name: name,
          attending: attending,
          gents: gents,
          ladies: ladies,
          message: message,
          phone: phone ? '+' + phone : ''
        })
      });
      sheetResult = await resp.json();
    } catch (e) {
      sheetResult = { error: e.message };
    }
  }

  // Thank You WhatsApp Message
  let waResult = null;
  const targetPhone = phone || (sheetResult && sheetResult.phone ? cleanPhoneNumber(sheetResult.phone) : '');
  
  if (targetPhone) {
    const thankMsg = attending === 'Yes'
      ? `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
بعد السلام الجميل

Dear *${name}*,

✓ *Shukran! Your RSVP has been confirmed with joy!*

We are delighted that you will be joining us for the Wedding Celebration of *Zainab weds Mulla Qusai*.

👥 *Confirmed Attendees:*
   • Gents (مرد): *${gents}*
   • Ladies (بيراو): *${ladies}*

📅 *Date:* Wednesday, 13th January 2027
📍 *Venue:* H.K Bethak
⏰ *Time:* Waqt Maghrib baad 7:15 PM
${message ? `\n💬 *Your Dua/Note:* "${message}"\n` : ''}
We eagerly look forward to welcoming you and your family!

Warmest Regards,
*Murtaza Ghasia & Family*`
      : `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
بعد السلام الجميل

Dear *${name}*,

Shukran for letting us know. You will be dearly missed at the celebration in person. We cherish your sincere prayers, dua, and blessings for *Zainab weds Mulla Qusai*.
${message ? `\n💬 *Your Dua/Note:* "${message}"\n` : ''}
Warmest Regards,
*Murtaza Ghasia & Family*`;

    try {
      waResult = await sendWhatsApp(targetPhone, thankMsg);
    } catch (e) {
      waResult = { error: e.message };
    }
  }

  return res.status(200).json({
    saved: true,
    sheetResult,
    waResult
  });
}
