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

function pickVariant(seedStr, options) {
  let h = 0;
  const s = String(seedStr || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return options[h % options.length];
}

function invitationText(name, gents, ladies, link) {
  const displayName = cleanDisplayName(name);
  const intro = pickVariant(displayName + link, [
    'With immense joy and heartfelt warmth, we invite you to celebrate our special occasion. 🦋',
    'Like butterflies spreading their wings into a beautiful new beginning, we warmly invite you to join our celebration. 🦋',
    'With the blessings of our elders, we joyfully invite you and your family to grace our wedding celebration. 🦋'
  ]);
  const closing = pickVariant(link + displayName, [
    'Izan Qubool Kari Aap Zaroor Padharjo. Shukran!',
    'Aap Zaroor Padharjo — your presence and duas mean the world to us. Shukran!',
    'Kindly grace the occasion with your presence. Izan Qubool Kari Padharjo!'
  ]);
  return [
    'From: *MURTAZA SHABBIR GHASIA*',
    `Dear *${displayName}*`,
    intro,
    '*Zainab weds Mulla Qusai*',
    "🗓️ Date: *Wednesday, 13th January 2027*",
    `⭐ Invites:\n• Gents (مرد): *${gents}*\n• Ladies (بيراو): *${ladies}*`,
    `✨ *Open your personal invitation & RSVP:*\n\n${link}`,
    '*From MURTAZA SHABBIR BHAI GHASIA & Family*\n+91 96876 28226',
    closing,
    '🪻 *Kindly confirm your presence on RSVP* 🪻'
  ].join('\n\n');
}

function warmupInvitationText(name, gents, ladies) {
  const displayName = cleanDisplayName(name);
  const open = pickVariant(displayName, [
    `Assalamu Alaikum *${displayName}*,`,
    `Baad Afzalus Salam *${displayName}*,`,
    `Dear *${displayName}*,`
  ]);
  return [
    open,
    'From *Murtaza Shabbir Bhai Ghasia & Family* — with heartfelt joy, we invite you to the wedding of *Zainab & Mulla Qusai* on *Wednesday, 13th January 2027* at *H.K Bethak*.',
    `Invited: *${gents} Gents* & *${ladies} Ladies*.`,
    'Please save this number and reply *Yes* (or *Salam*) so we can send your personal digital RSVP card link. Shukran!'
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

const DEFAULT_SHEET_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbw1Ik-E5F9Gdio3Zt2viBqOR3RBDDlX__HSe57T3bGMc06KkS1VozqzNDFEXcEu8Jjq3g/exec';
const RETIRED_SHEET_ID = 'AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ';
const RETIRED_SHEET_IDS = [
  RETIRED_SHEET_ID,
  'AKfycbyHWMTczPqpbYYxEsYcLBo_VfbAN7EGwXzARqweFx8fUC6LMLB_IbosJnb0_P4OmkDdkQ'
];

function resolveSheetWebAppUrl(overrideUrl) {
  const candidates = [overrideUrl, process.env.GOOGLE_SHEET_WEBAPP_URL, DEFAULT_SHEET_WEBAPP_URL];
  for (const candidate of candidates) {
    const url = String(candidate || '').trim();
    if (url && !RETIRED_SHEET_IDS.some(id => url.includes(id))) return url;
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
const DEFAULT_OPENWA_SESSION = '4201860d-5bf9-4716-80a4-b5db27ffc9f8';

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
  warmupInvitationText,
  reminderText,
  thankYouText,
  postWeddingThankYouText,
  DEFAULT_SHEET_WEBAPP_URL,
  RETIRED_SHEET_ID,
  resolveSheetWebAppUrl
};
