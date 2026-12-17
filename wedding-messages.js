function cleanDisplayName(name) {
  return String(name || '').replace(/[\r\n\t]+/g, ' ').replace(/\*/g, '').trim() || 'Our Honoured Guest';
}

function greeting(name) {
  return `Dear *${cleanDisplayName(name)}*,`;
}

function weddingDetails() {
  return [
    '🗓️ *Date:* Wednesday, 13th January 2027 (6 Shaban 1448 H)',
    '🕰️ *Time:* 7:15 PM',
    '📍 *Venue:* H.K Bethak',
    '🏢 *Seating:* Gents – 1st Floor | Ladies – 3rd Floor'
  ].join('\n');
}

function guestCounts(gents, ladies) {
  return `Gents (مرد): ${gents}\nLadies (بيراو): ${ladies}`;
}

function invitationText(name, gents, ladies, link) {
  return [
    'From: *MURTAZA SHABBIR GHASIA*',
    `Dear *${cleanDisplayName(name)}*`,
    '𝑳𝒊𝒌𝒆 𝒃𝒖𝒕𝒕𝒆𝒓𝒇𝒍𝒊𝒆𝒔 𝒔𝒑𝒓𝒆𝒂𝒅𝒊𝒏𝒈 𝒕𝒉𝒆𝒊𝒓 𝒘𝒊𝒏𝒈𝒔 𝒊𝒏𝒕𝒐 𝒂 𝒃𝒆𝒂𝒖𝒕𝒊𝒇𝒖𝒍 𝒏𝒆𝒘 𝒃𝒆𝒈𝒊𝒏𝒏𝒊𝒏𝒈, 𝒐𝒖𝒓 𝒉𝒆𝒂𝒓𝒕𝒔 𝒇𝒍𝒖𝒕𝒕𝒆𝒓 𝒘𝒊𝒕𝒉 𝒋𝒐𝒚 𝒂𝒔 𝒘𝒆 𝒊𝒏𝒗𝒊𝒕𝒆 𝒚𝒐𝒖 𝒕𝒐 𝒃𝒆 𝒂 𝒑𝒂𝒓𝒕 𝒐𝒇 𝒐𝒖𝒓 𝒔𝒑𝒆𝒄𝒊𝒂𝒍 𝒄𝒆𝒍𝒆𝒃𝒓𝒂𝒕𝒊𝒐𝒏. 🦋',
    '*👰Zᴀɪɴᴀʙ Wᴇᴅꜱ Mᴜʟʟᴀ Qᴜꜱᴀɪ🤵*',
    "🗓️Date: *13th January Wednesday '2027*",
    `⭐ Invites:\n\n*Gents ( ${gents} )*\n\n*Ladies ( ${ladies} )*`,
    `✨ *Open your personal invitation & RSVP:*\n\n${link}`,
    '*From MURTAZA SHABBIR BHAI GHASIA & Family*✨\n+91 96876 28226',
    'Izan Qubool Kari Aap Zaroor Padharjo. Shukran!',
    '🪻 *Kindly confirm your presence on RSVP* 🪻'
  ].join('\n\n');
}

function reminderText(name) {
  return [
    greeting(name),
    'Just a gentle reminder for the wedding of *Zainab weds Mulla Qusai* on *Wednesday, 13th January 2027 at 7:15 PM* at *H.K Bethak*. ✨',
    'We look forward to celebrating with you. Aap Zaroor Padharjo!'
  ].join('\n\n');
}

function thankYouText(name, attending, gents, ladies) {
  if (attending) {
    const parts = [
      greeting(name),
      'Shukran for confirming your RSVP for the wedding of *Zainab weds Mulla Qusai*! ✨'
    ];
    if (gents !== undefined && ladies !== undefined) {
      parts.push(`*Confirmed guests*\n${guestCounts(gents, ladies)}`);
    }
    parts.push('We look forward to welcoming you with joy.\n*Zainab & Mulla Qusai*');
    return parts.join('\n\n');
  }
  return [
    greeting(name),
    'Shukran for letting us know. We will miss your presence at the wedding of *Zainab weds Mulla Qusai*.',
    'Please remember us in your duas.\n*Zainab & Mulla Qusai*'
  ].join('\n\n');
}

function postWeddingThankYouText(name) {
  return [
    greeting(name),
    'Shukran from the bottom of our hearts for gracing our wedding celebration with your presence and duas. ✨',
    'May Allah grant you barakah and happiness always.',
    'With love & gratitude,\n*Zainab & Mulla Qusai*'
  ].join('\n\n');
}

function publicSiteOrigin(value) {
  const match = /^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)\/?$/i.exec(String(value || '').trim());
  if (!match || /(?:^|\.)(?:google\.com|googleusercontent\.com|localhost|local)$/i.test(match[1]) || /^\d+(?:\.\d+){3}$/.test(match[1])) return '';
  return 'https://' + match[1].toLowerCase();
}

const DEFAULT_SHEET_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbyHWMTczPqpbYYxEsYcLBo_VfbAN7EGwXzARqweFx8fUC6LMLB_IbosJnb0_P4OmkDdkQ/exec';
const RETIRED_SHEET_ID = 'AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ';

function resolveSheetWebAppUrl(overrideUrl) {
  const candidates = [overrideUrl, process.env.GOOGLE_SHEET_WEBAPP_URL, DEFAULT_SHEET_WEBAPP_URL];
  for (const candidate of candidates) {
    const url = String(candidate || '').trim();
    if (url && !url.includes(RETIRED_SHEET_ID)) return url;
  }
  return DEFAULT_SHEET_WEBAPP_URL;
}

async function dispatchSheetInvitation(webAppUrl, payload) {
  const response = await fetch(webAppUrl, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok || data.success !== true) throw Error(data.error || 'Could not confirm the invitation.');
  return data;
}

const { createHash, timingSafeEqual } = require('crypto');

const DEFAULT_OPENWA_BASE_URL = 'http://72.60.96.183:2886';
const DEFAULT_OPENWA_API_KEY = 'owa_k1_c55d4ca25c4d0166369ecd94a1b9a971248329b93fb4fbf990c2b855ba11656e';
const DEFAULT_OPENWA_SESSION = 'e35e85d9-b29a-43bf-9873-85a9356a4bc9';

function getWaConfig() {
  const base = (process.env.OPENWA_BASE_URL || DEFAULT_OPENWA_BASE_URL).trim().replace(/\/+$/, '');
  return {
    baseUrl: base + '/api',
    apiKey: (process.env.OPENWA_API_KEY || DEFAULT_OPENWA_API_KEY).trim(),
    instanceId: (process.env.OPENWA_SESSION || DEFAULT_OPENWA_SESSION).trim()
  };
}

function isAuthorizedHost(req) {
  const hostKey = (process.env.WEDDING_ADMIN_KEY || '').trim();
  if (!hostKey) return true;
  const givenKey = String(req.headers['x-host-key'] || '');
  const digest = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(hostKey), digest(givenKey));
}

module.exports = {
  getWaConfig,
  isAuthorizedHost,
  dispatchSheetInvitation,
  publicSiteOrigin,
  invitationText,
  reminderText,
  thankYouText,
  postWeddingThankYouText,
  DEFAULT_SHEET_WEBAPP_URL,
  RETIRED_SHEET_ID,
  resolveSheetWebAppUrl
};
