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

function invitationText(name, gents, ladies, link) {
  return [
    greeting(name),
    'With immense joy and heartfelt warmth, we invite you to celebrate the wedding of',
    '💍 *Zainab weds Mulla Qusai*',
    weddingDetails(),
    `👥 *Invited Guests:*\n• Gents: ${gents}\n• Ladies: ${ladies}`,
    `✨ *Open your personal invitation & RSVP:*\n${link}`,
    'Izan Qubool Kari Aap Zaroor Padharjo.\nShukran!'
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
      parts.push(`👥 *Confirmed Guests:*\n• Gents: ${gents}\n• Ladies: ${ladies}`);
    }
    parts.push(weddingDetails());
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

module.exports = {
  invitationText,
  reminderText,
  thankYouText,
  postWeddingThankYouText,
  DEFAULT_SHEET_WEBAPP_URL,
  RETIRED_SHEET_ID,
  resolveSheetWebAppUrl
};
