function invitationText(name, gents, ladies, link) {
  return [
    `Dear *${name}*,`,
    'With immense joy and heartfelt warmth, we invite you to celebrate our wedding with us. Your presence and blessings will make the day even more special. ✨',
    '*ZAINAB* weds *MULLA QUSAI*',
    '🗓️ *Wednesday, 13th January 2027*\n📍 *HK Bethak*\n🕰️ *7:15 pm*',
    `Your invitation is for *${gents} gents* and *${ladies} ladies*.\nPlease RSVP here: ${link}`,
    'Izan Qubool Kari Aap Zaroor Padharjo. Shukran!'
  ].join('\n\n');
}

function reminderText(name) {
  return [
    `Dear *${name}*,`,
    'A gentle reminder for the wedding of *ZAINAB* and *MULLA QUSAI*. We look forward to celebrating with you. ✨',
    '🗓️ *Wednesday, 13th January 2027*\n📍 *HK Bethak*\n🕰️ *7:15 pm*',
    'Aap Zaroor Padharjo. Shukran!'
  ].join('\n\n');
}

function thankYouText(name, attending) {
  const reply = attending
    ? 'Shukran for confirming! We look forward to celebrating with you. ✨'
    : 'Shukran for letting us know. We will miss you and would love for you to remember us in your duas.';
  return `Dear *${name}*,\n\n${reply}\n\n*Zainab & Mulla Qusai*`;
}

module.exports = {invitationText, reminderText, thankYouText};
