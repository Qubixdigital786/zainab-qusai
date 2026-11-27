/**
 * Main Application Script
 * URL personalization, RSVP, Calendar, and Countdown
 */

const WEDDING_DATE = new Date('2027-01-13T19:15:00+05:30'); // 13 Jan 2027, 7:15 PM IST
const HOST_WHATSAPP_NUMBER = ''; // Optional host phone number (e.g. '919876543210')

// --- 1. Parameter Extraction ---
function cleanText(str, max = 100) {
  if (!str) return '';
  return str.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\uFEFF]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, max);
}

function getParams() {
  const q = new URLSearchParams(window.location.search);
  const to = cleanText(q.get('to') || q.get('guest') || '');
  const g = parseInt(q.get('g') || q.get('gents') || '2', 10);
  const l = parseInt(q.get('l') || q.get('ladies') || '2', 10);
  const isAdmin = q.get('admin') === '1';

  return {
    to: to || 'Our Honoured Guest',
    isPersonalized: !!to,
    gents: isNaN(g) ? 2 : Math.max(0, g),
    ladies: isNaN(l) ? 2 : Math.max(0, l),
    isAdmin
  };
}

const params = getParams();

// Secret host shortcut: ?admin=1 or Ctrl+Shift+A opens admin.html
if (params.isAdmin) {
  window.location.href = 'admin.html';
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
    window.location.href = 'admin.html';
  }
});

// --- 2. Personalize Page ---
function personalize() {
  const storyGuest = document.getElementById('story-guest-name');
  const cardGents = document.getElementById('card-gents-count');
  const cardLadies = document.getElementById('card-ladies-count');
  const rsvpName = document.getElementById('rsvp-name');
  const rsvpGents = document.getElementById('rsvp-gents');
  const rsvpLadies = document.getElementById('rsvp-ladies');

  if (storyGuest) storyGuest.textContent = params.to;
  if (cardGents) cardGents.textContent = params.gents;
  if (cardLadies) cardLadies.textContent = params.ladies;

  if (rsvpName && params.isPersonalized) rsvpName.value = params.to;
  if (rsvpGents) rsvpGents.value = params.gents;
  if (rsvpLadies) rsvpLadies.value = params.ladies;
}

// --- 4. Live Countdown Timer ---
function initCountdown() {
  const dEl = document.getElementById('cd-days');
  const hEl = document.getElementById('cd-hours');
  const mEl = document.getElementById('cd-mins');
  const sEl = document.getElementById('cd-secs');

  function tick() {
    const now = new Date().getTime();
    const diff = WEDDING_DATE.getTime() - now;

    if (diff <= 0) {
      if (dEl) dEl.textContent = '00';
      if (hEl) hEl.textContent = '00';
      if (mEl) mEl.textContent = '00';
      if (sEl) sEl.textContent = '00';
      return;
    }

    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const s = Math.floor((diff % (1000 * 60)) / 1000);

    if (dEl) dEl.textContent = String(d).padStart(2, '0');
    if (hEl) hEl.textContent = String(h).padStart(2, '0');
    if (mEl) mEl.textContent = String(m).padStart(2, '0');
    if (sEl) sEl.textContent = String(s).padStart(2, '0');
  }

  tick();
  setInterval(tick, 1000);
}

// --- 5. Calendar File (.ICS) Download ---
function initCalendar() {
  const icsBtn = document.getElementById('btn-ics');
  if (!icsBtn) return;

  icsBtn.addEventListener('click', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Qusai & Zainab//Wedding Invitation//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:20270113-wedding-qusai-zainab@invitation',
      'DTSTAMP:20261118T120000Z',
      'DTSTART:20270113T134500Z', // 7:15 PM IST is 13:45 UTC
      'DTEND:20270113T173000Z',   // ~11:00 PM IST
      'SUMMARY:Wedding Celebration of Mulla Qusai & Zainab',
      'DESCRIPTION:You are warmly invited to the Wedding Celebration of Mulla Qusai & Zainab.\\nVenue: H.K Bethak\\nGents: 1st Floor, Ladies: 3rd Floor.',
      'LOCATION:H.K Bethak',
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-P1D',
      'DESCRIPTION:Reminder: Wedding Celebration of Mulla Qusai & Zainab tomorrow',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'qusai-zainab-wedding-13-jan-2027.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });
}

// --- 6. RSVP Handling & WhatsApp Action ---
function initRSVP() {
  const form = document.getElementById('rsvp-form');
  const waBtn = document.getElementById('rsvp-whatsapp-btn');
  const statusEl = document.getElementById('rsvp-status');
  const countersRow = document.getElementById('counters-row');

  // Attendance radio toggle
  document.querySelectorAll('input[name="attending"]').forEach((radio) => {
    radio.addEventListener('change', (e) => {
      if (countersRow) {
        countersRow.style.display = e.target.value === 'No' ? 'none' : 'flex';
      }
    });
  });

  // Stepper buttons
  document.querySelectorAll('.step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const step = parseInt(btn.dataset.step, 10);
      const input = document.getElementById(targetId);
      if (input) {
        let val = parseInt(input.value, 10) || 0;
        val = Math.max(0, Math.min(Number(input.max || 25), val + step));
        input.value = val;
      }
    });
  });

  const token = window.weddingAppsScriptInvite || new URLSearchParams(location.hash.slice(1)).get('invite');
  const button = document.getElementById('rsvp-submit-btn');
  let revision = null;
  function notice(message, success = false) {
    statusEl.hidden = false;
    statusEl.className = success ? 'rsvp-status success' : 'rsvp-status';
    statusEl.textContent = message;
  }
  async function guestRequest(options = {}) {
    if (window.weddingAppsScriptInvite && window.google?.script?.run) {
      return new Promise((resolve, reject) => {
        const rpc = google.script.run.withSuccessHandler(resolve).withFailureHandler(reject);
        if (options.method === 'POST') rpc.saveWeddingReply(token, JSON.parse(options.body));
        else rpc.readWeddingInvite(token);
      });
    }
    const response = await fetch('/api/guest', {
      ...options,
      headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'}
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
      throw Error(result.error || 'The invitation service is unavailable. Please try again.');
    }
    return result;
  }
  if (token) {
    waBtn.hidden = true;
    waBtn.style.display = 'none';
    button.disabled = true;
    guestRequest().then(guest => {
      params.to = guest.name;
      params.isPersonalized = true;
      params.gents = guest.g;
      params.ladies = guest.l;
      personalize();
      revision = guest.revision;
      form.elements.name.value = guest.reply_name || guest.name;
      form.elements.gents.max = guest.g;
      form.elements.ladies.max = guest.l;
      form.elements.gents.value = guest.rg ?? guest.g;
      form.elements.ladies.value = guest.rl ?? guest.l;
      form.elements.message.value = guest.note;
      form.elements.attending.value = guest.attendance === 'No' ? 'No' : 'Yes';
      countersRow.style.display = guest.attendance === 'No' ? 'none' : 'flex';
      button.disabled = false;
      if (revision) notice('Your previous RSVP is shown below. You can update it here.', true);
    }).catch(error => notice(error.message));
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!token || revision === null) {
      notice('Open the personal link from your WhatsApp invitation to save your RSVP.');
      return;
    }
    button.disabled = true;
    const fields = form.elements;
    try {
      const result = await guestRequest({method:'POST', body:JSON.stringify({
        name:fields.name.value, attending:fields.attending.value,
        gents:Number(fields.gents.value), ladies:Number(fields.ladies.value),
        message:fields.message.value, revision
      })});
      revision = result.revision;
      notice('Shukran! Your RSVP is saved. You can return to this link to update it.', true);
    } catch (error) { notice(error.message); }
    finally { button.disabled = false; }
  });

  // WhatsApp RSVP Button
  if (waBtn) {
    waBtn.addEventListener('click', () => {
      const name = document.getElementById('rsvp-name').value || params.to || 'Guest';
      const attending = document.querySelector('input[name="attending"]:checked')?.value || 'Yes';
      const gents = attending === 'No' ? 0 : (document.getElementById('rsvp-gents').value || 0);
      const ladies = attending === 'No' ? 0 : (document.getElementById('rsvp-ladies').value || 0);
      const msg = document.getElementById('rsvp-message').value;

      let text = `*Wedding RSVP · Qusai & Zainab*\n`;
      text += `*Guest:* ${name}\n`;
      text += `*Attending:* ${attending === 'Yes' ? 'Yes (قبول چھے)' : 'No (معذرت)'}\n`;
      if (attending === 'Yes') {
        text += `*Members:* ${gents} Gents (مرد), ${ladies} Ladies (زنان)\n`;
      }
      if (msg) text += `*Dua / Note:* ${msg}\n`;

      const targetPhone = HOST_WHATSAPP_NUMBER ? `phone=${HOST_WHATSAPP_NUMBER}&` : '';
      const url = `https://api.whatsapp.com/send?${targetPhone}text=${encodeURIComponent(text)}`;
      window.open(url, '_blank');
    });
  }
}

// DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  personalize();
  initCountdown();
  initCalendar();
  initRSVP();
});
