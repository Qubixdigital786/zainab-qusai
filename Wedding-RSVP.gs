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

// Paste into Code.gs in the wedding spreadsheet. See SETUP at the end.
const WEDDING = {
  book: '1YYw743wlpqMC51LZeq349Gia0wmdMmLfJLasjW9QPI8',
  siteUrl: 'https://qusai-zainab.vercel.app', // Wedding Website URL (or localhost:3000)
  artwork: '1Qa5k7v6zF4w87gLEiD_CVNalq_cDAj9t',
  tab: 'Wedding RSVPs',
  day: '2027-01-13',
  zone: 'Asia/Kolkata',
  event: 'Wednesday, 13 January 2027 · Venue: H.K. Bethak · Time: 7:15 PM'
};

const COLUMNS = [
  'Family name', 'WhatsApp number', 'Invited gents', 'Invited ladies', 'RSVP',
  'Reply name', 'Attending gents', 'Attending ladies', 'Wishes', 'Last updated (IST)',
  'Invitation message', 'Latest thank-you', 'Morning reminder', 'Private invitation ID', 'Revision', 'Message queue',
  'Attended wedding', 'Post-wedding thank-you'
];

const COL = {
  name: 0, phone: 1, g: 2, l: 3, attending: 4, reply: 5, rg: 6, rl: 7, note: 8, updated: 9,
  sent: 10, thanked: 11, reminded: 12, token: 13, revision: 14, queue: 15,
  attended: 16, postThanked: 17
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('💍 Wedding')
    .addItem('⚡ Setup / Auto-Create Sheet Template', 'setupWedding')
    .addItem('✉️ Create & Send WhatsApp Invitation', 'showWeddingAdmin_')
    .addItem('☀️ Send Morning Reminders Now (Manual)', 'sendManualMorningReminders_')
    .addItem('💐 Send Post-Wedding Thank-You (Manual)', 'sendManualPostWeddingThankYous_')
    .addItem('🌐 Configure Wedding Website URL', 'setWeddingSiteUrl_')
    .addSeparator()
    .addItem('📥 Export Spreadsheet Backup (.xlsx)', 'showExcelLink_')
    .addToUi();
}

function setupWedding() {
  withLock_(() => {
    const book = SpreadsheetApp.openById(WEDDING.book);
    const tab = book.getSheetByName(WEDDING.tab) || book.insertSheet(WEDDING.tab);
    if (!tab.getLastRow()) {
      tab.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]);
      tab.getRange(1, 1, 1, COLUMNS.length)
        .setBackground('#512b48')
        .setFontColor('#ffffff')
        .setFontWeight('bold')
        .setFontSize(11);
      tab.setFrozenRows(1);
      tab.setColumnWidth(1, 180);
      tab.setColumnWidth(2, 160);
      tab.setColumnWidth(5, 120);
      tab.setColumnWidths(10, 4, 150);
      tab.hideColumns(14, 3);
    } else {
      checkHeaders_(tab);
    }

    if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'processWeddingMessages_')) {
      ScriptApp.newTrigger('processWeddingMessages_').timeBased().everyMinutes(5).create();
    }
  });

  SpreadsheetApp.getUi().alert('✓ Wedding RSVP sheet template configured successfully! 5-minute message processing trigger is active.');
}

function checkHeaders_(tab) {
  if (!tab || JSON.stringify(tab.getRange(1, 1, 1, COLUMNS.length).getValues()[0]) !== JSON.stringify(COLUMNS)) {
    tab.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]);
    tab.getRange(1, 1, 1, COLUMNS.length).setBackground('#512b48').setFontColor('#ffffff').setFontWeight('bold');
    tab.setFrozenRows(1);
  }
  return tab;
}

function tab_() {
  return checkHeaders_(SpreadsheetApp.openById(WEDDING.book).getSheetByName(WEDDING.tab));
}

function withLock_(work) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    return work();
  } finally {
    try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  }
}

function nowText_() {
  return Utilities.formatDate(new Date(), WEDDING.zone, 'yyyy-MM-dd HH:mm:ss');
}

function number_(value) {
  if (!Number.isInteger(value) || value < 0 || value > 25) throw Error('Enter whole guest counts from 0 to 25.');
  return value;
}

function text_(value, limit, required) {
  if (typeof value !== 'string' || value.length > limit || (required && !value.trim())) throw Error('Please check the name and wishes fields.');
  return value.trim();
}

function phone_(value) {
  let n = String(value || '').replace(/[\s()-]/g, '');
  if (/^[6-9]\d{9}$/.test(n)) n = '91' + n;
  n = n.replace(/^\+/, '');
  if (!/^[1-9]\d{7,14}$/.test(n)) throw Error('Enter a valid WhatsApp number with country code (e.g. +91 9876543210).');
  return '+' + n;
}

function writeRow_(sheet, index, row) {
  const cells = row.map(v => typeof v === 'string' && /^[=+@'-]/.test(v) ? "'" + v : v);
  sheet.getRange(index, 1, 1, COLUMNS.length).setValues([cells]);
}

function locate_(sheet, token) {
  const t = String(token || '').trim();
  if (sheet.getLastRow() < 2) throw Error('Invalid invitation link.');
  const fallbackMatch = /^g_(\d+)$/.exec(t);
  if (fallbackMatch) {
    const idx = Number(fallbackMatch[1]) + 1;
    if (idx < 2 || idx > sheet.getLastRow()) throw Error('Invitation not found.');
    const row = sheet.getRange(idx, 1, 1, COLUMNS.length).getValues()[0];
    if (!row[COL.token] && (row[COL.name] || row[COL.phone])) {
      row[COL.token] = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
      sheet.getRange(idx, COL.token + 1).setValue(row[COL.token]);
    }
    return { idx, row };
  }
  if (!/^[a-f0-9]{64}$/.test(t)) throw Error('Invalid invitation link.');
  const found = sheet.getRange(2, COL.token + 1, sheet.getLastRow() - 1, 1).createTextFinder(t).matchEntireCell(true).findNext();
  if (!found) throw Error('Invitation not found.');
  const idx = found.getRow();
  return { idx, row: sheet.getRange(idx, 1, 1, COLUMNS.length).getValues()[0] };
}

function getTargetSiteUrl_() {
  const prop = PropertiesService.getScriptProperties().getProperty('WEDDING_SITE_URL');
  if (prop && prop.trim() && !prop.includes('script.google.com')) return prop.trim().replace(/\/+$/, '');
  if (WEDDING.siteUrl && WEDDING.siteUrl.trim() && !WEDDING.siteUrl.includes('script.google.com')) return WEDDING.siteUrl.trim().replace(/\/+$/, '');
  return 'https://qusai-zainab.vercel.app';
}

function setWeddingSiteUrl_() {
  const current = getTargetSiteUrl_();
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt('Configure Wedding Website URL', 'Enter your live website URL (e.g. https://your-wedding.vercel.app or http://localhost:3000):\nCurrent: ' + current, ui.ButtonSet.OK_CANCEL);
  if (resp.getSelectedButton() === ui.Button.OK) {
    const val = resp.getResponseText().trim().replace(/\/+$/, '');
    if (val) {
      PropertiesService.getScriptProperties().setProperty('WEDDING_SITE_URL', val);
      ui.alert('✓ Saved! All WhatsApp invitations will now link directly to: ' + val);
    }
  }
}

function link_(token, guestName, customSiteUrl) {
  const base = customSiteUrl ? customSiteUrl.replace(/\/+$/, '') : getTargetSiteUrl_();
  return base + '/?invite=' + encodeURIComponent(token);
}

function showExcelLink_() {
  const url = 'https://docs.google.com/spreadsheets/d/' + WEDDING.book + '/export?format=xlsx';
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput('<p style="font-family:sans-serif;font-size:15px;"><a target="_blank" href="' + url + '">📥 Click here to Download Current Excel Guest List (.xlsx)</a></p>').setHeight(80),
    'Download Excel Workbook'
  );
}

function getSelectedWeddingGuest_() {
  const sheet = SpreadsheetApp.getActiveSheet();
  if (!sheet || sheet.getName() !== WEDDING.tab) return null;
  const range = SpreadsheetApp.getActiveRange();
  if (!range) return null;
  const rowNum = range.getRow();
  if (rowNum < 2 || rowNum > sheet.getLastRow()) return { rowNum: 0 };
  const row = sheet.getRange(rowNum, 1, 1, COLUMNS.length).getValues()[0];
  const name = String(row[COL.name] || '').trim();
  const phone = String(row[COL.phone] || '').trim();
  const g = Number(row[COL.g]);
  const l = Number(row[COL.l]);
  const token = String(row[COL.token] || '').trim();
  if (!name && !phone) return { rowNum: 0 };

  let waDirectUrl = '';
  let inviteUrl = '';
  if (token && phone) {
    inviteUrl = link_(token, name);
    const digits = phone.replace(/[^\d]/g, '');
    const msg = invitationText(name, isNaN(g) ? 0 : g, isNaN(l) ? 0 : l, inviteUrl);
    if (digits) waDirectUrl = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(msg);
  }

  return {
    rowNum,
    name,
    phone,
    g: isNaN(g) ? 2 : g,
    l: isNaN(l) ? 2 : l,
    token,
    inviteUrl,
    waDirectUrl
  };
}

function showWeddingAdmin_() {
  const initialGuest = getSelectedWeddingGuest_();
  const initialJson = JSON.stringify(initialGuest || null).replace(/</g, '\\u003c');
  const html = `
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; font-size: 14px; color: #3c2438; padding: 14px; background: #fffcf8; }
      label { display: block; font-weight: 600; margin-top: 12px; margin-bottom: 4px; font-size: 13px; color: #512b48; }
      input, button, a.btn-wa { font: inherit; padding: 9px 12px; width: 100%; box-sizing: border-box; border: 1.5px solid #cbbaa8; border-radius: 8px; }
      input:focus { border-color: #512b48; outline: none; }
      .row { display: flex; gap: 10px; }
      .col { flex: 1; }
      button { color: white; background: #512b48; border: 0; font-weight: 600; margin-top: 14px; cursor: pointer; }
      button:hover { background: #3b1d34; }
      .btn-wa { display: block; text-align: center; text-decoration: none; background: #1e7039; color: #fff; border: 0; font-weight: 600; margin-top: 10px; cursor: pointer; }
      .btn-wa:hover { background: #15562b; }
      .row-bar { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 7px 10px; background: #f6efe7; border: 1px solid #dfd0c0; border-radius: 8px; font-size: 12px; color: #512b48; margin-bottom: 6px; }
      .mini-btn { width: auto; margin: 0; padding: 4px 8px; font-size: 11px; background: #fff; color: #512b48; border: 1px solid #cbbaa8; border-radius: 6px; }
      .mini-btn:hover { background: #efe4d7; }
      .hint { font-size: 12px; color: #7f677d; margin-top: 3px; }
      #status { margin-top: 12px; font-weight: 600; font-size: 13px; }
      a { color: #512b48; font-weight: 600; word-break: break-all; }
    </style>
    <div class="row-bar">
      <span id="row-badge">Click any row in sheet to auto-fill</span>
      <span style="display:flex;gap:4px;">
        <button type="button" class="mini-btn" id="reload-row-btn" title="Reload selected sheet row">🔄</button>
        <button type="button" class="mini-btn" id="clear-form-btn" title="Clear form for new guest">Clear</button>
      </span>
    </div>
    <form id="form">
      <label>Guest / Family Name</label>
      <input name="family" id="family-input" required maxlength="100" placeholder="e.g. Murtaza Bhai &amp; Family">
      
      <label>WhatsApp Number</label>
      <input name="phone" id="phone-input" type="tel" value="+91 " required placeholder="+91 9876543210">
      <p class="hint">Auto-prefixes +91 (India). Change prefix if international.</p>
      
      <div class="row">
        <div class="col">
          <label>Gents Invited (مرد)</label>
          <input name="g" id="g-input" type="number" min="0" max="25" value="2" required>
        </div>
        <div class="col">
          <label>Ladies Invited (بيراو)</label>
          <input name="l" id="l-input" type="number" min="0" max="25" value="2" required>
        </div>
      </div>
      
      <button id="submit-btn" type="submit">💾 Save &amp; Send WhatsApp Invitation</button>
      <button id="wa-manual-btn" type="button" class="btn-wa">💬 Open in WhatsApp (Manual)</button>
    </form>
    <p id="status" role="status"></p>
    <p><a id="link" target="_blank"></a></p>
    <script>
      const familyEl = document.getElementById('family-input');
      const phoneEl = document.getElementById('phone-input');
      const gEl = document.getElementById('g-input');
      const lEl = document.getElementById('l-input');
      const badgeEl = document.getElementById('row-badge');
      const statusEl = document.getElementById('status');
      const linkEl = document.getElementById('link');
      const waManualBtn = document.getElementById('wa-manual-btn');

      let lastRowNum = 0;
      let currentGuest = null;
      let isPolling = false;

      function applyRowData(g) {
        if (!g || !g.rowNum) return;
        currentGuest = g;
        lastRowNum = g.rowNum;
        familyEl.value = g.name || '';
        phoneEl.value = g.phone ? (String(g.phone).startsWith('+') ? g.phone : '+' + g.phone) : '+91 ';
        gEl.value = g.g ?? 2;
        lEl.value = g.l ?? 2;
        badgeEl.textContent = '✓ Row #' + g.rowNum + ' loaded';
        if (g.inviteUrl) {
          linkEl.href = g.inviteUrl;
          linkEl.textContent = '👉 Open & Preview Personal Invitation';
        } else {
          linkEl.textContent = '';
        }
        statusEl.textContent = '';
      }

      const initial = ${initialJson};
      if (initial && initial.rowNum) applyRowData(initial);

      function pollSelectedRow(force) {
        if (isPolling) return;
        isPolling = true;
        google.script.run
          .withSuccessHandler(g => {
            isPolling = false;
            if (!g || !g.rowNum) return;
            if (force || g.rowNum !== lastRowNum) {
              applyRowData(g);
            }
          })
          .withFailureHandler(() => { isPolling = false; })
          .getSelectedWeddingGuest_();
      }

      setInterval(() => pollSelectedRow(false), 1400);

      document.getElementById('reload-row-btn').addEventListener('click', () => pollSelectedRow(true));
      document.getElementById('clear-form-btn').addEventListener('click', () => {
        currentGuest = null;
        familyEl.value = '';
        phoneEl.value = '+91 ';
        gEl.value = 2;
        lEl.value = 2;
        badgeEl.textContent = 'New guest mode (click any row to load)';
        linkEl.textContent = '';
        statusEl.textContent = '';
      });

      phoneEl.addEventListener('input', function() {
        if (!this.value.startsWith('+')) {
          this.value = '+91 ' + this.value.replace(/[^0-9]/g, '');
        }
      });

      waManualBtn.addEventListener('click', function() {
        if (currentGuest && currentGuest.waDirectUrl && familyEl.value.trim() === (currentGuest.name || '').trim()) {
          window.open(currentGuest.waDirectUrl, '_blank', 'noopener');
          return;
        }
        waManualBtn.disabled = true;
        statusEl.textContent = 'Preparing personalized WhatsApp link...';
        statusEl.style.color = '#512b48';
        google.script.run
          .withFailureHandler(err => {
            statusEl.textContent = 'Error: ' + err.message;
            statusEl.style.color = '#9c2727';
            waManualBtn.disabled = false;
          })
          .withSuccessHandler(v => {
            waManualBtn.disabled = false;
            const digits = phoneEl.value.replace(/[^\\d]/g, '');
            const url = v.waDirectUrl || ('https://wa.me/' + digits + '?text=' + encodeURIComponent(v.url));
            window.open(url, '_blank', 'noopener');
            statusEl.textContent = '✓ Opened in WhatsApp!';
            statusEl.style.color = '#1e7039';
          })
          .createWeddingInviteDirect({
            name: familyEl.value,
            phone: phoneEl.value,
            g: +gEl.value,
            l: +lEl.value,
            skipWhatsApp: true
          });
      });

      document.getElementById('form').onsubmit = function(e) {
        e.preventDefault();
        const f = this.elements;
        const b = document.getElementById('submit-btn');
        b.disabled = true;
        statusEl.textContent = 'Saving in sheet & sending WhatsApp invitation...';
        statusEl.style.color = '#512b48';
        linkEl.textContent = '';
        google.script.run
          .withFailureHandler(err => {
            statusEl.textContent = 'Error: ' + err.message;
            statusEl.style.color = '#9c2727';
            b.disabled = false;
          })
          .withSuccessHandler(v => {
            statusEl.textContent = '✓ Saved in Sheet! WhatsApp: ' + v.status;
            statusEl.style.color = '#1e7039';
            linkEl.href = v.url;
            linkEl.textContent = '👉 Open & Preview Personal Invitation';
            b.disabled = false;
          })
          .createWeddingInviteDirect({
            name: f.family.value,
            phone: f.phone.value,
            g: +f.g.value,
            l: +f.l.value
          });
      };
    </script>
  `;
  SpreadsheetApp.getUi().showSidebar(HtmlService.createHtmlOutput(html).setTitle('Create Wedding Invitation'));
}

function addMessage_(row, type, text, suffix) {
  const queue = JSON.parse(row[COL.queue] || '[]');
  queue.push({ id: row[COL.token] + '-' + suffix, type, text, first: 0, next: 0, tries: 0 });
  row[COL.queue] = JSON.stringify(queue);
  row[COL[type]] = 'Queued';
}

function createWeddingInviteDirect(details) {
  const name = text_(details.name, 100, true);
  const phone = phone_(details.phone);
  const g = number_(details.g);
  const l = number_(details.l);
  if (!(g + l)) throw Error('Invite at least one person.');

  const siteUrlParam = (details.siteUrl || '').trim();
  if (siteUrlParam && !siteUrlParam.includes('script.google.com')) {
    try { PropertiesService.getScriptProperties().setProperty('WEDDING_SITE_URL', siteUrlParam); } catch(_) {}
  }

  return withLock_(() => {
    const sheet = tab_();
    const records = sheet.getDataRange().getValues();
    const oldIndex = records.slice(1).findIndex(r => String(r[COL.phone]) === phone);
    if (oldIndex !== -1) {
      const idx = oldIndex + 2;
      const row = records[oldIndex + 1];
      row[COL.name] = name;
      row[COL.g] = g;
      row[COL.l] = l;
      row[COL.updated] = nowText_();
      const token = row[COL.token];
      const url = link_(token, name, siteUrlParam);
      if (details.skipWhatsApp) {
        if (!row[COL.sent]) row[COL.sent] = 'Pending';
        writeRow_(sheet, idx, row);
        const waMsg = invitationText(name, g, l, url);
        const waDirectUrl = 'https://wa.me/' + phone.replace(/[^\d]/g, '') + '?text=' + encodeURIComponent(waMsg);
        return { url, token, waDirectUrl, status: 'Pending', updated: true, skipWhatsAppAck: true };
      }
      const inviteMsg = invitationText(name, g, l, url);
      try {
        sendSingleMessage_(phone, inviteMsg);
        row[COL.sent] = 'Sent';
      } catch(_) {}
      writeRow_(sheet, idx, row);
      return { url, token, status: 'Sent', updated: true };
    }

    const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    const url = link_(token, name, siteUrlParam);
    const row = [name, phone, g, l, 'Pending', '', '', '', '', nowText_(), '', '', '', token, 0, '[]', '', ''];

    if (details.skipWhatsApp) {
      row[COL.sent] = 'Pending';
      writeRow_(sheet, sheet.getLastRow() + 1, row);
      const waMsg = invitationText(name, g, l, url);
      const waDirectUrl = 'https://wa.me/' + phone.replace(/[^\d]/g, '') + '?text=' + encodeURIComponent(waMsg);
      return { url, token, waDirectUrl, status: 'Pending', skipWhatsAppAck: true };
    }

    const inviteMsg = invitationText(name, g, l, url);

    addMessage_(row, 'sent', inviteMsg, 'invite');
    writeRow_(sheet, sheet.getLastRow() + 1, row);

    // Attempt instant dispatch
    try {
      sendSingleMessage_(phone, inviteMsg);
      row[COL.sent] = 'Sent';
      row[COL.queue] = '[]';
      writeRow_(sheet, sheet.getLastRow(), row);
      return { url, token, status: 'Sent via WhatsApp' };
    } catch (e) {
      return { url, token, status: 'Queued (Trigger will send)' };
    }
  });
}

function readWeddingInvite(token) {
  const sheet = tab_();
  const { row: r } = locate_(sheet, token);
  return {
    name: r[COL.name],
    phone: r[COL.phone],
    g: r[COL.g],
    l: r[COL.l],
    attendance: r[COL.attending],
    reply_name: r[COL.reply],
    rg: r[COL.rg] === '' ? null : r[COL.rg],
    rl: r[COL.rl] === '' ? null : r[COL.rl],
    note: r[COL.note],
    revision: r[COL.revision]
  };
}

function saveWeddingReply(token, data) {
  const name = text_(data.name, 100, true);
  const note = text_(data.message, 1500, false);
  const yes = data.attending === 'Yes';
  if (!yes && data.attending !== 'No') throw Error('Choose whether you will attend.');
  const g = yes ? number_(data.gents) : 0;
  const l = yes ? number_(data.ladies) : 0;

  return withLock_(() => {
    const sheet = tab_();
    const { idx, row } = locate_(sheet, token);
    // User can only decrease or keep count, not increase
    if (yes && (!(g + l) || g > row[2] || l > row[3])) {
      throw Error('Guest count cannot exceed allocated invitation (' + row[2] + ' Gents, ' + row[3] + ' Ladies).');
    }

    const fields = [data.attending, name, g, l, note];
    if (JSON.stringify(row.slice(4, 9)) === JSON.stringify(fields)) {
      return { revision: row[14], saved: true };
    }

    row.splice(4, 5, ...fields);
    row[9] = nowText_();
    row[14]++;

    const thankMsg = thankYouText(name, yes, g, l);

    addMessage_(row, 'thanked', thankMsg, 'reply-' + row[14]);
    writeRow_(sheet, idx, row);

    try {
      sendSingleMessage_(row[COL.phone], thankMsg);
      row[COL.thanked] = 'Sent';
      row[COL.queue] = JSON.stringify(JSON.parse(row[COL.queue]).filter(job => job.id !== row[COL.token] + '-reply-' + row[COL.revision]));
      writeRow_(sheet, idx, row);
    } catch (_) {}

    return { revision: row[14], saved: true };
  });
}

function gateway_() {
  const props = PropertiesService.getScriptProperties();
  const key = (props.getProperty('OPENWA_API_KEY') || '').trim();
  const origin = (props.getProperty('OPENWA_BASE_URL') || '').trim().replace(/\/+$/, '');
  const instance = (props.getProperty('OPENWA_SESSION') || '').trim();
  if (!key || !origin || !instance) {
    throw Error('Configure OPENWA_API_KEY, OPENWA_BASE_URL and OPENWA_SESSION in Apps Script properties.');
  }
  return { key, origin, instance, url: origin + '/api/sessions/' + encodeURIComponent(instance) + '/messages/send-text' };
}

function sendSingleMessage_(phone, text) {
  const gateway = gateway_();
  const cleaned = String(phone).replace(/[^\d]/g, '');
  const response = UrlFetchApp.fetch(gateway.url, {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    headers: {
      'X-API-Key': gateway.key,
      'X-Requested-With': 'OpenWA-Dashboard'
    },
    payload: JSON.stringify({ chatId: cleaned + '@c.us', text: text.replace(/\\n/g, '\n') })
  });
  const code = response.getResponseCode();
  if (code < 200 || code >= 300) throw Error('WhatsApp gateway returned HTTP ' + code);
  return code;
}

function sendManualMorningReminders_(interactive = true) {
  const sheet = tab_();
  const records = sheet.getDataRange().getValues();
  let count = 0;

  for (let i = 1; i < records.length; i++) {
    const row = records[i];
    if (row[COL.attending] === 'Yes' && row[COL.phone]) {
      const reminder = reminderText(row[COL.name]);

      try {
        if (count > 0) Utilities.sleep(4500 + Math.floor(Math.random() * 3000));
        sendSingleMessage_(row[COL.phone], reminder);
        row[COL.reminded] = 'Sent (' + nowText_() + ')';
        count++;
      } catch (err) {
        row[COL.reminded] = 'Failed: ' + err.message;
      }
      writeRow_(sheet, i + 1, row);
    }
  }

  if (interactive) SpreadsheetApp.getUi().alert('Reminders sent to ' + count + ' attending guests.');
  return count;
}

function sendPostWeddingThankYous_(includeConfirmed, interactive) {
  const res = withLock_(() => {
    const sheet = tab_();
    const records = sheet.getDataRange().getValues();
    let count = 0;
    let failed = 0;
    for (let i = 1; i < records.length; i++) {
      const row = records[i];
      const alreadySent = String(row[COL.postThanked] || '').startsWith('Sent');
      const isAttended = row[COL.attended] === 'Yes' || row[COL.attended] === true;
      const isConfirmed = includeConfirmed && row[COL.attending] === 'Yes';
      if (!alreadySent && row[COL.phone] && (isAttended || isConfirmed)) {
        try {
          if (count > 0) Utilities.sleep(4500 + Math.floor(Math.random() * 3000));
          sendSingleMessage_(row[COL.phone], postWeddingThankYouText(row[COL.name]));
          row[COL.attended] = 'Yes';
          row[COL.postThanked] = 'Sent (' + nowText_() + ')';
          count++;
        } catch (err) {
          row[COL.postThanked] = 'Failed: ' + err.message;
          failed++;
        }
        writeRow_(sheet, i + 1, row);
      }
    }
    return { success: true, sentCount: count, failedCount: failed };
  });
  if (interactive) SpreadsheetApp.getUi().alert('Post-wedding thank-yous sent to ' + res.sentCount + ' guests.');
  return res;
}

function sendManualPostWeddingThankYous_() {
  return sendPostWeddingThankYous_(false, true);
}

function editGuestRecord_(data) {
  const token = data.token || data.id;
  if (!token) throw Error('Guest token is required.');
  return withLock_(() => {
    const sheet = tab_();
    const { idx, row } = locate_(sheet, token);
    if (typeof data.name === 'string' && data.name.trim()) {
      row[COL.name] = text_(data.name, 100, true);
    }
    if (data.phone) {
      row[COL.phone] = phone_(data.phone);
    }
    if (data.g !== undefined && data.g !== null && data.g !== '') {
      row[COL.g] = number_(parseInt(data.g, 10));
    }
    if (data.l !== undefined && data.l !== null && data.l !== '') {
      row[COL.l] = number_(parseInt(data.l, 10));
    }
    if (!(Number(row[COL.g]) + Number(row[COL.l]))) {
      throw Error('Invite at least one guest.');
    }
    if (typeof data.attended === 'boolean') {
      row[COL.attended] = data.attended ? 'Yes' : '';
    }
    row[COL.updated] = nowText_();
    writeRow_(sheet, idx, row);

    if (data.attended === true && inPostWeddingThanks_(new Date()) && !String(row[COL.postThanked] || '').startsWith('Sent') && row[COL.phone]) {
      try {
        sendSingleMessage_(row[COL.phone], postWeddingThankYouText(row[COL.name]));
        row[COL.postThanked] = 'Sent (' + nowText_() + ')';
        writeRow_(sheet, idx, row);
      } catch (_) {}
    }

    return {
      success: true,
      guest: {
        id: row[COL.token],
        token: row[COL.token],
        name: row[COL.name],
        phone: row[COL.phone],
        gentsAllocated: Number(row[COL.g]) || 0,
        ladiesAllocated: Number(row[COL.l]) || 0,
        attended: row[COL.attended] === 'Yes',
        postWeddingThankYouSent: String(row[COL.postThanked] || '').startsWith('Sent')
      }
    };
  });
}

function getSchedule_() {
  const props = PropertiesService.getScriptProperties();
  return {
    weddingDate: props.getProperty('WEDDING_DATE') || WEDDING.day,
    reminder1Date: props.getProperty('REMINDER_1_DATE') || '2026-12-29',
    reminder2Date: props.getProperty('REMINDER_2_DATE') || '2027-01-10',
    thankYouDate: props.getProperty('THANK_YOU_DATE') || '2027-01-14',
    sendHour: Number(props.getProperty('SEND_HOUR') || 9),
    autoThankConfirmed: props.getProperty('AUTO_THANK_CONFIRMED') === 'true'
  };
}

function saveSchedule_(data) {
  const props = PropertiesService.getScriptProperties();
  const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '').trim());
  if (isDate(data.reminder1Date)) props.setProperty('REMINDER_1_DATE', String(data.reminder1Date).trim());
  if (isDate(data.reminder2Date)) props.setProperty('REMINDER_2_DATE', String(data.reminder2Date).trim());
  if (isDate(data.thankYouDate)) props.setProperty('THANK_YOU_DATE', String(data.thankYouDate).trim());
  if (data.sendHour !== undefined && !isNaN(Number(data.sendHour))) {
    props.setProperty('SEND_HOUR', String(Math.max(0, Math.min(23, Number(data.sendHour)))));
  }
  if (typeof data.autoThankConfirmed === 'boolean' || data.autoThankConfirmed === 'true' || data.autoThankConfirmed === 'false') {
    props.setProperty('AUTO_THANK_CONFIRMED', String(data.autoThankConfirmed === true || data.autoThankConfirmed === 'true'));
  }
  return { success: true, schedule: getSchedule_() };
}

function inMorning_(date) {
  const sched = getSchedule_();
  const stamp = Utilities.formatDate(date, WEDDING.zone, 'yyyy-MM-dd HH');
  const today = stamp.slice(0, 10);
  const hour = +stamp.slice(-2);
  return (today >= sched.reminder1Date && today <= sched.weddingDate && hour >= sched.sendHour);
}

function inPostWeddingThanks_(date) {
  const sched = getSchedule_();
  const stamp = Utilities.formatDate(date, WEDDING.zone, 'yyyy-MM-dd HH');
  const today = stamp.slice(0, 10);
  const hour = +stamp.slice(-2);
  return today > sched.thankYouDate || (today === sched.thankYouDate && hour >= sched.sendHour);
}

function processWeddingMessages_() {
  withLock_(() => {
    const end = Date.now() + 220000;
    const sheet = tab_();
    const date = new Date();
    const sched = getSchedule_();
    const stamp = Utilities.formatDate(date, WEDDING.zone, 'yyyy-MM-dd HH');
    const today = stamp.slice(0, 10);
    const hour = +stamp.slice(-2);

    const isR1Active = today >= sched.reminder1Date && today < sched.reminder2Date && hour >= sched.sendHour;
    const isR2Active = today >= sched.reminder2Date && today <= sched.weddingDate && hour >= sched.sendHour;
    const isPostThanks = inPostWeddingThanks_(date);

    const records = sheet.getDataRange().getValues();
    let sentThisRun = 0;
    const MAX_PER_RUN = 10; // Anti-ban cap: max 10 automated messages per 5-minute window

    for (let i = 1; i < records.length && Date.now() < end && sentThisRun < MAX_PER_RUN; i++) {
      const row = records[i];
      if (!row[COL.token]) continue;
      let dirty = false;

      // Discard stale reply jobs if confirmation was already sent via Vercel API
      let queue = [];
      try { queue = JSON.parse(row[COL.queue] || '[]'); } catch (_) { queue = []; }
      if (queue.length && String(row[COL.thanked] || '').startsWith('Sent')) {
        const filtered = queue.filter(j => !String(j.id || '').includes('-reply-'));
        if (filtered.length !== queue.length) {
          queue = filtered;
          row[COL.queue] = JSON.stringify(queue);
          dirty = true;
        }
      }

      const remStatus = String(row[COL.reminded] || '');
      if (row[COL.attending] === 'Yes' && row[COL.phone]) {
        if (isR1Active && !remStatus.includes('R1') && !remStatus.startsWith('Sent')) {
          row[COL.queue] = JSON.stringify(queue);
          addMessage_(row, 'reminded', reminderText(row[COL.name]), 'r1');
          queue = JSON.parse(row[COL.queue] || '[]');
          dirty = true;
        } else if (isR2Active && !remStatus.includes('R2')) {
          row[COL.queue] = JSON.stringify(queue);
          addMessage_(row, 'reminded', reminderText(row[COL.name]), 'r2');
          queue = JSON.parse(row[COL.queue] || '[]');
          dirty = true;
        }
      }

      const postStatus = String(row[COL.postThanked] || '');
      const eligibleThanks = (row[COL.attended] === 'Yes' || row[COL.attended] === true || (sched.autoThankConfirmed && row[COL.attending] === 'Yes'));
      if (isPostThanks && eligibleThanks && !postStatus.startsWith('Sent') && row[COL.phone]) {
        row[COL.queue] = JSON.stringify(queue);
        addMessage_(row, 'postThanked', postWeddingThankYouText(row[COL.name]), 'wedding-thanks');
        queue = JSON.parse(row[COL.queue] || '[]');
        dirty = true;
      }

      if (!queue.length) {
        if (dirty) writeRow_(sheet, i + 1, row);
        continue;
      }

      const job = queue[0];
      try {
        if (sentThisRun > 0) Utilities.sleep(4500 + Math.floor(Math.random() * 3500));
        const resCode = sendSingleMessage_(row[COL.phone], job.text);
        if (resCode >= 200 && resCode < 300) {
          queue.shift();
          sentThisRun++;
          if (job.id && job.id.endsWith('-r1')) {
            row[COL.reminded] = 'R1 Sent (' + nowText_() + ')';
          } else if (job.id && job.id.endsWith('-r2')) {
            row[COL.reminded] = (remStatus.includes('R1') ? 'R1 + ' : '') + 'R2 Sent (' + nowText_() + ')';
          } else {
            row[COL[job.type]] = 'Sent (' + nowText_() + ')';
          }
        } else {
          job.tries = (job.tries || 0) + 1;
          row[COL[job.type]] = 'Retry pending (HTTP ' + resCode + ')';
        }
      } catch (e) {
        job.tries = (job.tries || 0) + 1;
        row[COL[job.type]] = 'Retry pending';
      }

      row[COL.queue] = JSON.stringify(queue);
      writeRow_(sheet, i + 1, row);
    }
  });
}

function doPost(e) {
  const output = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  try {
    let data = {};
    if (e.postData && e.postData.contents) {
      try { data = JSON.parse(e.postData.contents); } catch(_) { data = e.parameter || {}; }
    } else {
      data = e.parameter || {};
    }

    // Action 1: Create Invite from admin
    if (data.action === 'create_invite') {
      const result = createWeddingInviteDirect({
        name: data.name,
        phone: data.phone,
        g: parseInt(data.g ?? data.gents ?? 2, 10),
        l: parseInt(data.l ?? data.ladies ?? 2, 10),
        siteUrl: data.siteUrl || data.site_url || '',
        skipWhatsApp: Boolean(data.skipWhatsApp)
      });
      return output({ success: true, ...result });
    }

    // Action 1b: Set website URL directly
    if (data.action === 'set_site_url') {
      const sUrl = (data.url || data.siteUrl || '').trim().replace(/\/+$/, '');
      if (sUrl && !sUrl.includes('script.google.com')) {
        PropertiesService.getScriptProperties().setProperty('WEDDING_SITE_URL', sUrl);
        return output({ success: true, siteUrl: sUrl });
      }
      return output({ success: false, error: 'Invalid site URL' });
    }

    // Action 2: Delete guest
    if (data.action === 'delete_guest') {
      const token = data.token || data.id;
      const sheet = tab_();
      const records = sheet.getDataRange().getValues();
      for (let i = 1; i < records.length; i++) {
        if (records[i][COL.token] === token) {
          sheet.deleteRow(i + 1);
          return output({ success: true, deleted: true });
        }
      }
      return output({ success: false, error: 'Guest not found' });
    }

    // Action 3: Send WhatsApp invite
    if (data.action === 'send_invite') {
      const token = data.token || data.id;
      const sheet = tab_();
      const { idx, row } = locate_(sheet, token);
      if (data.skipWhatsApp) {
        row[COL.sent] = 'Sent';
        writeRow_(sheet, idx, row);
        return output({ success: true, status: 'Sent', skipWhatsAppAck: true });
      }
      const url = link_(row[COL.token], row[COL.name], data.siteUrl || '');
      const g = row[COL.g];
      const l = row[COL.l];
      const inviteMsg = invitationText(row[COL.name], g, l, url);

      try {
        sendSingleMessage_(row[COL.phone], inviteMsg);
        row[COL.sent] = 'Sent';
        writeRow_(sheet, idx, row);
        return output({ success: true, status: 'Sent' });
      } catch (err) {
        return output({ success: false, error: err.message });
      }
    }

    // Action 3b: Edit guest details or attendance
    if (data.action === 'edit_guest') {
      return output(editGuestRecord_(data));
    }

    // Action 3c: Send single post-wedding thank-you
    if (data.action === 'thank_guest') {
      return output(withLock_(() => {
        const sheet = tab_();
        const { idx, row } = locate_(sheet, data.token || data.id);
        if (!row[COL.phone]) throw Error('This guest does not have a WhatsApp number.');
        if (String(row[COL.postThanked] || '').startsWith('Sent')) {
          return { success: true, sentCount: 0, status: 'Already sent' };
        }
        sendSingleMessage_(row[COL.phone], postWeddingThankYouText(row[COL.name]));
        row[COL.attended] = 'Yes';
        row[COL.postThanked] = 'Sent (' + nowText_() + ')';
        writeRow_(sheet, idx, row);
        return { success: true, sentCount: 1, status: 'Sent' };
      }));
    }

    // Action 3d: Bulk post-wedding thank-yous
    if (data.action === 'send_thank_yous') {
      return output(sendPostWeddingThankYous_(data.includeConfirmed === true, false));
    }

    // Action 3e: Save automated reminder & thank-you schedule
    if (data.action === 'save_schedule') {
      return output(saveSchedule_(data));
    }

    // Action 4: Save Guest RSVP (locked + fast indexed lookup + dedup)
    const name = text_(data.name, 100, true);
    const attending = data.attending === 'No' ? 'No' : 'Yes';
    const note = text_(data.message || '', 1500, false);
    const token = data.token || '';

    return output(withLock_(() => {
      const sheet = tab_();
      let guestFound = null;
      let targetRow = 0;

      if (token) {
        try {
          const found = locate_(sheet, token);
          guestFound = found.row;
          targetRow = found.idx;
        } catch (_) {}
      }

      if (!guestFound) {
        const records = sheet.getDataRange().getValues();
        if (data.phone) {
          const cleanP = phone_(data.phone);
          for (let i = 1; i < records.length; i++) {
            if (records[i][COL.phone] === cleanP) {
              guestFound = records[i];
              targetRow = i + 1;
              break;
            }
          }
        }
        if (!guestFound) {
          for (let i = 1; i < records.length; i++) {
            if (String(records[i][COL.name] || '').toLowerCase() === name.toLowerCase()) {
              guestFound = records[i];
              targetRow = i + 1;
              break;
            }
          }
        }
      }

      const maxG = guestFound ? guestFound[COL.g] : 25;
      const maxL = guestFound ? guestFound[COL.l] : 25;

      // Strict clamping: Can only decrease or stay same, never increase
      const g = attending === 'No' ? 0 : Math.min(maxG, Math.max(0, parseInt(data.gents || 0, 10)));
      const l = attending === 'No' ? 0 : Math.min(maxL, Math.max(0, parseInt(data.ladies || 0, 10)));

      if (guestFound && targetRow) {
        if (guestFound[COL.attending] === attending && guestFound[COL.reply] === name &&
            guestFound[COL.rg] === g && guestFound[COL.rl] === l && String(guestFound[COL.note] || '') === note) {
          return {success:true, saved:true, revision:guestFound[COL.revision], phone:guestFound[COL.phone], skipWhatsAppAck:Boolean(data.skipWhatsApp)};
        }
        guestFound[COL.attending] = attending;
        guestFound[COL.reply] = name;
        guestFound[COL.rg] = g;
        guestFound[COL.rl] = l;
        guestFound[COL.note] = note;
        guestFound[COL.updated] = nowText_();
        guestFound[COL.revision] = (guestFound[COL.revision] || 0) + 1;

        if (data.skipWhatsApp) {
          if (guestFound[COL.phone]) {
            guestFound[COL.thanked] = 'Sent (' + nowText_() + ')';
          }
          writeRow_(sheet, targetRow, guestFound);
          return { success: true, saved: true, revision: guestFound[COL.revision], phone: guestFound[COL.phone], skipWhatsAppAck: true };
        }

        const thankMsg = thankYouText(name, attending === 'Yes', g, l);
        writeRow_(sheet, targetRow, guestFound);

        if (guestFound[COL.phone]) {
          const cache = CacheService.getScriptCache();
          const dedupKey = 'rsvp_wa:' + (token || guestFound[COL.phone]) + ':' + attending + ':' + g + ':' + l;
          if (!cache.get(dedupKey)) {
            cache.put(dedupKey, '1', 600);
            try {
              sendSingleMessage_(guestFound[COL.phone], thankMsg);
              guestFound[COL.thanked] = 'Sent (' + nowText_() + ')';
              writeRow_(sheet, targetRow, guestFound);
            } catch(_) {}
          }
        }

        return { success: true, saved: true, revision: guestFound[COL.revision] };
      } else {
        // Create new row
        const newToken = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
        const newPhone = data.phone ? phone_(data.phone) : '';
        const newRow = [name, newPhone, g, l, attending, name, g, l, note, nowText_(), 'Direct', 'Sent', '', newToken, 1, '[]', '', ''];
        sheet.appendRow(newRow);

        if (data.skipWhatsApp) {
          return { success: true, saved: true, revision: 1, phone: newPhone, skipWhatsAppAck: true };
        }

        if (newPhone) {
          const cache = CacheService.getScriptCache();
          const dedupKey = 'rsvp_wa:' + newPhone + ':' + attending + ':' + g + ':' + l;
          if (!cache.get(dedupKey)) {
            cache.put(dedupKey, '1', 600);
            const thankMsg = thankYouText(name, attending === 'Yes', g, l);
            try { sendSingleMessage_(newPhone, thankMsg); } catch(_) {}
          }
        }

        return { success: true, saved: true, revision: 1 };
      }
    }));
  } catch(err) {
    return output({ success: false, error: err.message });
  }
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  const output = data => {
    if (p.callback) {
      return ContentService.createTextOutput(p.callback + '(' + JSON.stringify(data) + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return ContentService.createTextOutput(JSON.stringify(data))
      .setMimeType(ContentService.MimeType.JSON);
  };

  // Allow setting the site URL via GET parameter
  if (p.action === 'set_site_url' && (p.url || p.siteUrl)) {
    const sUrl = (p.url || p.siteUrl).trim().replace(/\/+$/, '');
    if (sUrl && !sUrl.includes('script.google.com')) {
      PropertiesService.getScriptProperties().setProperty('WEDDING_SITE_URL', sUrl);
      return output({ success: true, siteUrl: sUrl });
    }
  }

  // Auto-redirect if accessed with ?invite= from old messages
  if (p.invite) {
    const targetSite = getTargetSiteUrl_();
    const dest = targetSite + '/?invite=' + encodeURIComponent(p.invite) + (p.to ? '&to=' + encodeURIComponent(p.to) : '');
    return HtmlService.createHtmlOutput(
      '<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0;url=' + dest + '">' +
      '<script>window.location.replace("' + dest + '");</script></head>' +
      '<body style="font-family:sans-serif;text-align:center;padding:50px 20px;background:#fefbf7;color:#512b48;">' +
      '<h2>🌸 Opening Wedding Invitation...</h2>' +
      '<p><a href="' + dest + '" style="color:#512b48;font-weight:bold;font-size:16px;">Click here if you are not automatically redirected</a></p>' +
      '</body></html>'
    );
  }

  // 1. WhatsApp status check
  if (p.action === 'wa_status') {
    try {
      const gateway = gateway_();
      const res = UrlFetchApp.fetch(gateway.origin + '/api/sessions/' + encodeURIComponent(gateway.instance), {
        headers: { 'X-API-Key': gateway.key, 'X-Requested-With': 'OpenWA-Dashboard', 'Accept': 'application/json' },
        muteHttpExceptions: true
      });
      const data = JSON.parse(res.getContentText());
      return output({
        connected: data.status === 'ready',
        status: data.status,
        phone: data.phone,
        pushName: data.pushName
      });
    } catch(err) {
      return output({ connected: false, error: err.message });
    }
  }

  // 2. Get all guests and stats from Spreadsheet
  if (p.action === 'get_guests' || p.action === 'guests') {
    const sheet = tab_();
    const records = sheet.getDataRange().getValues().slice(1);
    const baseSiteUrl = getTargetSiteUrl_();
    const guests = records.map((r, i) => {
      if (!r[COL.token] && (r[COL.name] || r[COL.phone])) {
        r[COL.token] = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
        sheet.getRange(i + 2, COL.token + 1).setValue(r[COL.token]);
      }
      return {
        id: r[COL.token] || ('g_' + (i + 1)),
        token: r[COL.token],
        name: r[COL.name],
        phone: r[COL.phone],
        gentsAllocated: Number(r[COL.g]) || 0,
        ladiesAllocated: Number(r[COL.l]) || 0,
        rsvpStatus: r[COL.attending] || 'Pending',
        replyName: r[COL.reply],
        confirmedGents: Number(r[COL.rg]) || 0,
        confirmedLadies: Number(r[COL.rl]) || 0,
        message: r[COL.note] || '',
        updatedAt: r[COL.updated] || '',
        inviteSent: r[COL.sent] === 'Sent',
        thankYouSent: (r[COL.thanked] || '').startsWith('Sent'),
        reminderSent: (r[COL.reminded] || '').startsWith('Sent'),
        attended: r[COL.attended] === 'Yes' || r[COL.attended] === true,
        postWeddingThankYouSent: (r[COL.postThanked] || '').startsWith('Sent'),
        inviteUrl: link_(r[COL.token], r[COL.name], baseSiteUrl)
      };
    });

    const stats = {
      totalGuests: guests.length,
      totalAllocated: guests.reduce((sum, g) => sum + g.gentsAllocated + g.ladiesAllocated, 0),
      invitesSent: guests.filter(g => g.inviteSent).length,
      attending: guests.filter(g => g.rsvpStatus === 'Yes').length,
      declined: guests.filter(g => g.rsvpStatus === 'No').length,
      pending: guests.filter(g => !g.rsvpStatus || g.rsvpStatus === 'Pending').length,
      confirmedGents: guests.filter(g => g.rsvpStatus === 'Yes').reduce((sum, g) => sum + g.confirmedGents, 0),
      confirmedLadies: guests.filter(g => g.rsvpStatus === 'Yes').reduce((sum, g) => sum + g.confirmedLadies, 0)
    };
    stats.totalConfirmed = stats.confirmedGents + stats.confirmedLadies;

    return output({ guests, stats, scriptVersion: 2 });
  }

  // 3. Read single guest for index.html RSVP
  if (p.action === 'read_guest') {
    const token = p.token || '';
    try {
      const data = readWeddingInvite(token);
      return output(data);
    } catch(err) {
      return output({ error: err.message });
    }
  }

  if (p.action === 'remind_guest') {
    try {
      if (!/^[a-zA-Z0-9-]{12,80}$/.test(p.requestId || '')) throw Error('Missing reminder request ID.');
      return output(withLock_(() => {
        const { idx, row } = locate_(tab_(), p.token);
        if (!row[COL.phone] || row[COL.attending] === 'No') throw Error('This guest is not eligible for a reminder.');
        const cache = CacheService.getScriptCache();
        const key = 'reminder:' + row[COL.token] + ':' + p.requestId;
        if (!cache.get(key)) {
          sendSingleMessage_(row[COL.phone], reminderText(row[COL.name]));
          row[COL.reminded] = 'Sent (' + nowText_() + ')';
          writeRow_(tab_(), idx, row);
          cache.put(key, 'sent', 21600);
        }
        return {success: true, sentCount: 1};
      }));
    } catch (err) { return output({success: false, error: err.message}); }
  }

  if (p.action === 'thank_guest') {
    try {
      return output(withLock_(() => {
        const sheet = tab_();
        const { idx, row } = locate_(sheet, p.token);
        if (!row[COL.phone]) throw Error('This guest does not have a WhatsApp number.');
        if (String(row[COL.postThanked] || '').startsWith('Sent')) {
          return { success: true, sentCount: 0, status: 'Already sent' };
        }
        sendSingleMessage_(row[COL.phone], postWeddingThankYouText(row[COL.name]));
        row[COL.attended] = 'Yes';
        row[COL.postThanked] = 'Sent (' + nowText_() + ')';
        writeRow_(sheet, idx, row);
        return { success: true, sentCount: 1, status: 'Sent' };
      }));
    } catch (err) { return output({success: false, error: err.message}); }
  }

  // 4. Trigger manual morning reminders
  if (p.action === 'remind') {
    return output({ success: true, sentCount: sendManualMorningReminders_(false) });
  }

  if (p.action === 'send_thank_yous') {
    try {
      return output(sendPostWeddingThankYous_(p.includeConfirmed === '1', false));
    } catch (err) { return output({ success: false, error: err.message }); }
  }

  if (p.action === 'get_schedule') {
    return output({ success: true, schedule: getSchedule_() });
  }

  if (p.action === 'save_schedule') {
    return output(saveSchedule_(p));
  }

  if (p.action === 'edit_guest') {
    try {
      return output(editGuestRecord_({
        token: p.token || p.id,
        name: p.name,
        phone: p.phone,
        g: p.g,
        l: p.l,
        attended: p.attended === 'true' ? true : (p.attended === 'false' ? false : undefined)
      }));
    } catch (err) { return output({ success: false, error: err.message }); }
  }

  // 5. Create invite via GET / JSONP
  if (p.action === 'create_invite') {
    try {
      return output(createWeddingInviteDirect({
        name: p.name,
        phone: p.phone,
        g: p.g,
        l: p.l,
        siteUrl: p.siteUrl || ''
      }));
    } catch(err) {
      return output({ success: false, error: err.message });
    }
  }

  // 6. Delete guest via GET / JSONP
  if (p.action === 'delete_guest') {
    const token = p.token || p.id;
    const sheet = tab_();
    const records = sheet.getDataRange().getValues();
    for (let i = 1; i < records.length; i++) {
      if (records[i][COL.token] === token) {
        sheet.deleteRow(i + 1);
        return output({ success: true, deleted: true });
      }
    }
    return output({ success: false, error: 'Guest not found' });
  }

  // 7. Send single WhatsApp invite via GET / JSONP
  if (p.action === 'send_invite') {
    const token = p.token || p.id;
    const sheet = tab_();
    try {
      const { idx, row } = locate_(sheet, token);
      const url = link_(row[COL.token], row[COL.name], p.siteUrl || '');
      const g = row[COL.g];
      const l = row[COL.l];
      const inviteMsg = invitationText(row[COL.name], g, l, url);

      sendSingleMessage_(row[COL.phone], inviteMsg);
      row[COL.sent] = 'Sent';
      writeRow_(sheet, idx, row);
      return output({ success: true, status: 'Sent' });
    } catch (err) {
      return output({ success: false, error: err.message });
    }
  }

  // Default ping
  return output({ status: 'active', scriptVersion: 2, message: 'Wedding Google Spreadsheet API is ready.' });
}
