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

function reminderText(name, link) {
  const parts = [
    greeting(name),
    'A warm reminder for the wedding celebration of *Zainab weds Mulla Qusai*. ✨',
    weddingDetails()
  ];
  if (link) {
    parts.push(`📍 *Invitation & Venue Directions:*\n${link}`);
  }
  parts.push('We look forward to celebrating with you. Aap Zaroor Padharjo!');
  return parts.join('\n\n');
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

module.exports = { invitationText, reminderText, thankYouText, postWeddingThankYouText };
