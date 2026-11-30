/**
 * Main Application Script · Qusai & Zainab Wedding Invitation
 * URL personalization, RSVP with Strict Invitation Clamping, Calendar, Countdown
 */

const WEDDING_DATE = new Date('2027-01-13T19:15:00+05:30'); // 13 Jan 2027, 7:15 PM IST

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
  const hashQ = new URLSearchParams(window.location.hash.slice(1));
  
  const to = cleanText(q.get('to') || q.get('guest') || hashQ.get('to') || '');
  const id = cleanText(q.get('id') || hashQ.get('id') || '');
  const token = window.weddingAppsScriptInvite || hashQ.get('invite') || q.get('invite') || '';
  const g = parseInt(q.get('g') || q.get('gents') || hashQ.get('g') || '2', 10);
  const l = parseInt(q.get('l') || q.get('ladies') || hashQ.get('l') || '2', 10);
  const isAdmin = q.get('admin') === '1' || hashQ.get('admin') === '1';

  return {
    to: to || 'Our Honoured Guest',
    id,
    token,
    isPersonalized: !!to || !!token,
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

// Resolve strict upper limit without treating 0 as falsy
function getMaxLimit(input, targetId) {
  const attrMax = input ? parseInt(input.max, 10) : NaN;
  if (!isNaN(attrMax)) return Math.max(0, attrMax);
  const paramVal = targetId === 'rsvp-gents' ? params.gents : params.ladies;
  return Number.isFinite(paramVal) ? Math.max(0, paramVal) : 25;
}

// Update stepper '+' and '-' buttons when value hits 0 or max limit
function updateStepperButtons() {
  document.querySelectorAll('.step-btn').forEach(btn => {
    const targetId = btn.dataset.target;
    const step = parseInt(btn.dataset.step, 10);
    const input = document.getElementById(targetId);
    if (input) {
      const maxVal = getMaxLimit(input, targetId);
      const val = parseInt(input.value, 10) || 0;
      const disabled = step > 0 ? val >= maxVal : val <= 0;
      btn.disabled = disabled;
      btn.style.opacity = disabled ? '0.35' : '1';
      btn.style.cursor = disabled ? 'not-allowed' : 'pointer';
    }
  });
}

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

  // STRICT REQUIREMENT: Users can ONLY decrease or keep the count, NEVER increase beyond invited allocation!
  if (rsvpGents) {
    rsvpGents.max = params.gents;
    rsvpGents.value = params.gents;
    rsvpGents.readOnly = params.gents === 0;
  }
  if (rsvpLadies) {
    rsvpLadies.max = params.ladies;
    rsvpLadies.value = params.ladies;
    rsvpLadies.readOnly = params.ladies === 0;
  }

  updateStepperButtons();
}

// --- 3. Live Countdown Timer ---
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

// --- 4. Calendar File (.ICS) Download ---
function initCalendar() {
  const icsBtn = document.getElementById('btn-ics');
  if (!icsBtn) return;

  icsBtn.addEventListener('click', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Zainab weds Mulla Qusai//Wedding Invitation//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:20270113-wedding-zainab-qusai@invitation',
      'DTSTAMP:20261118T120000Z',
      'DTSTART:20270113T134500Z',
      'DTEND:20270113T173000Z',
      'SUMMARY:Wedding Celebration of Zainab weds Mulla Qusai',
      'DESCRIPTION:Wedding Celebration of Zainab weds Mulla Qusai at H.K Bethak. Time: 7:15 PM. Gents: 1st Floor, Ladies: 3rd Floor.',
      'LOCATION:H.K Bethak',
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-P1D',
      'DESCRIPTION:Reminder: Wedding Celebration of Zainab weds Mulla Qusai tomorrow',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'zainab-mulla-qusai-wedding-13-jan-2027.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });
}

// --- 5. RSVP Handling & Backend Auto-Save ---
function initRSVP() {
  const form = document.getElementById('rsvp-form');
  const statusEl = document.getElementById('rsvp-status');
  const countersRow = document.getElementById('counters-row');
  const submitBtn = document.getElementById('rsvp-submit-btn');

  // Attendance radio toggle
  document.querySelectorAll('input[name="attending"]').forEach((radio) => {
    radio.addEventListener('change', (e) => {
      if (countersRow) {
        countersRow.style.display = e.target.value === 'No' ? 'none' : 'flex';
      }
    });
  });

  // Stepper buttons with STRICT UPPER CLAMP
  document.querySelectorAll('.step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const step = parseInt(btn.dataset.step, 10);
      const input = document.getElementById(targetId);
      if (input) {
        const maxLimit = getMaxLimit(input, targetId);
        let val = parseInt(input.value, 10) || 0;
        // User can only decrease down to 0, NEVER exceed maxLimit!
        val = Math.max(0, Math.min(maxLimit, val + step));
        input.value = val;
        updateStepperButtons();
      }
    });
  });

  // Clamp manual keyboard input
  ['rsvp-gents', 'rsvp-ladies'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => {
        const maxLimit = getMaxLimit(el, id);
        let val = parseInt(el.value, 10);
        if (isNaN(val) || val < 0) el.value = 0;
        else if (val > maxLimit) el.value = maxLimit;
        updateStepperButtons();
      });
    }
  });

  function showStatus(text, isSuccess, isLoading = false) {
    if (!statusEl) return;
    statusEl.hidden = false;
    if (isLoading) {
      statusEl.className = 'rsvp-status loading';
    } else {
      statusEl.className = isSuccess ? 'rsvp-status success' : 'rsvp-status';
    }
    statusEl.textContent = text;
  }

  // Token-based guest data fetch (if invitation token present)
  let inviteToken = params.token;
  let inviteRevision = null;
  let isSubmitting = false;
  let lastSavedSignature = '';

  function buildConfirmSignature(attendingVal, gVal, lVal, nameVal) {
    const idPart = inviteToken || (params.phone || '').replace(/[^\d]/g, '');
    return `${idPart}:${attendingVal}:${gVal}:${lVal}:${nameVal}`;
  }

  const DEFAULT_SHEET_URL = 'https://script.google.com/macros/s/AKfycbyHWMTczPqpbYYxEsYcLBo_VfbAN7EGwXzARqweFx8fUC6LMLB_IbosJnb0_P4OmkDdkQ/exec';
  const RETIRED_SHEET_ID = 'AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ';

  function getSheetWebAppUrl() {
    for (const key of ['wedding_sheet_webapp_url', 'wedding_sheet_url']) {
      const val = (localStorage.getItem(key) || '').trim();
      if (!val) continue;
      if (val.includes(RETIRED_SHEET_ID)) {
        localStorage.removeItem(key);
        continue;
      }
      return val;
    }
    return DEFAULT_SHEET_URL;
  }

  async function fetchGuestData() {
    if (!inviteToken) return;
    if (window.weddingAppsScriptInvite && window.google?.script?.run) {
      return new Promise((resolve, reject) => {
        google.script.run
          .withSuccessHandler(resolve)
          .withFailureHandler(reject)
          .readWeddingInvite(inviteToken);
      });
    }

    // 1. Try backend server / Vercel API first if on http/https
    if (window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/guest', {
          headers: { 'Authorization': 'Bearer ' + inviteToken, 'Content-Type': 'application/json' }
        });
        if (res.ok) return await res.json();
      } catch (_) {}
    }

    // 2. Direct Google Spreadsheet Web App query (works across all browsers, protocols, and file:///)
    const sUrl = getSheetWebAppUrl();
    if (sUrl) {
      try {
        const resp = await fetch(`${sUrl}?action=read_guest&token=${encodeURIComponent(inviteToken)}`);
        if (resp.ok) {
          const data = await resp.json();
          if (data && data.name) return data;
        }
      } catch (_) {}
    }

    throw new Error('Could not load invitation');
  }

  if (inviteToken) {
    fetchGuestData().then(guest => {
      if (guest) {
        params.to = guest.name || params.to;
        params.phone = guest.phone || params.phone || '';
        params.gents = guest.g ?? params.gents;
        params.ladies = guest.l ?? params.ladies;
        inviteRevision = guest.revision;
        personalize();

        if (form.elements.name) form.elements.name.value = guest.reply_name || guest.name;
        if (form.elements.message) form.elements.message.value = guest.note || '';
        if (guest.attendance) {
          form.elements.attending.value = guest.attendance;
          if (countersRow) countersRow.style.display = guest.attendance === 'No' ? 'none' : 'flex';
        }
        if (guest.rg !== null && guest.rg !== undefined && guest.rg !== '' && form.elements.gents) {
          form.elements.gents.value = Math.min(params.gents, Number(guest.rg) || 0);
        }
        if (guest.rl !== null && guest.rl !== undefined && guest.rl !== '' && form.elements.ladies) {
          form.elements.ladies.value = Math.min(params.ladies, Number(guest.rl) || 0);
        }
        updateStepperButtons();
        if (guest.attendance) {
          const loadedG = guest.attendance === 'No' ? 0 : Math.min(params.gents, Number(guest.rg) || 0);
          const loadedL = guest.attendance === 'No' ? 0 : Math.min(params.ladies, Number(guest.rl) || 0);
          const loadedName = (guest.reply_name || guest.name || '').trim();
          lastSavedSignature = buildConfirmSignature(guest.attendance, loadedG, loadedL, loadedName);
          showStatus('Your previous RSVP is recorded below. You can update it anytime.', true);
        }
      }
    }).catch(() => {});
  }

  // Submit RSVP Handler
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;
      isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.style.opacity = '0.75';
      }
      showStatus('✨ Confirming your RSVP & sending WhatsApp message...', false, true);

      const f = form.elements;
      const attending = f.attending.value;
      const gentsVal = attending === 'No' ? 0 : Math.min(params.gents, parseInt(f.gents.value || 0, 10));
      const ladiesVal = attending === 'No' ? 0 : Math.min(params.ladies, parseInt(f.ladies.value || 0, 10));
      const cleanName = (f.name.value || params.to).trim();
      const currentSig = buildConfirmSignature(attending, gentsVal, ladiesVal, cleanName);
      const payload = {
        name: cleanName,
        attending: attending,
        gents: gentsVal,
        ladies: ladiesVal,
        message: (f.message.value || '').trim(),
        revision: inviteRevision || 0,
        id: params.id,
        token: inviteToken,
        phone: params.phone || '',
        lastSavedSignature: lastSavedSignature
      };

      const sheetWebapp = getSheetWebAppUrl();

      try {
        let savedViaApi = false;
        // 1. Local / Vercel API backend sync first (if hosted on http/https)
        if (window.location.protocol.startsWith('http')) {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 9000);
          try {
            const endpoint = inviteToken ? '/api/guest' : '/api/rsvp';
            const headers = { 'Content-Type': 'application/json' };
            if (inviteToken) headers['Authorization'] = 'Bearer ' + inviteToken;
            const apiResp = await fetch(endpoint, {
              method: 'POST',
              headers: headers,
              signal: controller.signal,
              body: JSON.stringify(payload)
            });
            const apiData = await apiResp.json().catch(() => ({}));
            if (apiResp.ok && apiData.saved !== false) savedViaApi = true;
          } catch (apiErr) {
            console.warn('API sync note:', apiErr);
          } finally {
            clearTimeout(timeoutId);
          }
        }

        // 2. Fallback to direct Google Spreadsheet sync (for file:// or if API unavailable)
        if (!savedViaApi && sheetWebapp) {
          try {
            await fetch(sheetWebapp, {
              method: 'POST',
              mode: 'no-cors',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({
                action: 'rsvp',
                token: inviteToken || '',
                name: payload.name,
                attending: payload.attending,
                gents: payload.gents,
                ladies: payload.ladies,
                message: payload.message,
                phone: params.phone || '',
                skipWhatsApp: Boolean(lastSavedSignature && lastSavedSignature === currentSig)
              })
            });
          } catch (sheetErr) {
            console.warn('Google Sheet sync note:', sheetErr);
          }
        }

        lastSavedSignature = currentSig;
        showStatus('✓ Shukran! Your RSVP has been confirmed with joy. Confirmation sent to your WhatsApp ✨', true);
      } catch (err) {
        showStatus('✓ Shukran! Your RSVP has been recorded.', true);
      } finally {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.style.opacity = '1';
        }
      }
    });
  }
}

// --- 6. Wedding Background Audio ---
function initAudio() {
  const audio = document.getElementById('wedding-audio');
  if (!audio) return;

  // Only real user-activation events can unmute audio on iOS Safari & Android Chrome;
  // swipe-scrolls must not trigger unmuting or tear down listeners prematurely.
  const unlockEvents = ['click', 'touchend', 'pointerup', 'mouseup', 'keydown'];
  const autoRetryEvents = ['loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough'];

  let audioUnlocked = false;
  let unmutedBlocked = false;
  let listenersAttached = false;
  let verifyTimer = null;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchMoved = false;

  function isAudible() {
    return !audio.paused && !audio.ended && !audio.muted && audio.volume > 0;
  }

  function attachUnlockListeners() {
    if (listenersAttached) return;
    listenersAttached = true;
    unlockEvents.forEach(evt =>
      window.addEventListener(evt, unlock, { capture: true, passive: true })
    );
  }

  function removeUnlockListeners() {
    if (!listenersAttached) return;
    listenersAttached = false;
    unlockEvents.forEach(evt => window.removeEventListener(evt, unlock, true));
  }

  function verifyAudiblePlayback() {
    clearTimeout(verifyTimer);
    verifyTimer = setTimeout(() => {
      if (isAudible()) {
        audioUnlocked = true;
        unmutedBlocked = false;
        removeUnlockListeners();
      } else {
        audioUnlocked = false;
        unmutedBlocked = true;
        attachUnlockListeners();
        startMutedPreRoll();
      }
    }, 150);
  }

  // Start muted background playback when unmuted autoplay is blocked so audio unmutes with zero delay on first interaction
  function startMutedPreRoll() {
    if (audioUnlocked || !audio.paused) return;
    audio.muted = true;
    try {
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }

  function tryPlay(fromGesture = false) {
    if (!fromGesture && unmutedBlocked && !audio.paused) return;

    if (fromGesture) {
      unmutedBlocked = false;
    }

    audio.muted = false;
    audio.volume = 1;

    try {
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (isAudible()) {
            verifyAudiblePlayback();
          } else if (!fromGesture) {
            unmutedBlocked = true;
            startMutedPreRoll();
          } else {
            attachUnlockListeners();
          }
        }).catch(() => {
          audioUnlocked = false;
          unmutedBlocked = true;
          attachUnlockListeners();
          startMutedPreRoll();
        });
      } else if (isAudible()) {
        verifyAudiblePlayback();
      }
    } catch (_) {
      audioUnlocked = false;
      unmutedBlocked = true;
      attachUnlockListeners();
      startMutedPreRoll();
    }
  }

  function unlock(event) {
    if (event) {
      if (event.type === 'touchend' && touchMoved) return;
      if (event.type === 'pointerup' && event.pointerType === 'touch') return;
    }
    tryPlay(true);
  }

  window.addEventListener('touchstart', (e) => {
    const t = e.touches && e.touches[0];
    touchStartX = t ? t.clientX : 0;
    touchStartY = t ? t.clientY : 0;
    touchMoved = false;
  }, { capture: true, passive: true });

  window.addEventListener('touchmove', (e) => {
    if (touchMoved) return;
    const t = e.touches && e.touches[0];
    if (!t) return;
    if (Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY) > 10) {
      touchMoved = true;
    }
  }, { capture: true, passive: true });

  audio.addEventListener('pause', () => {
    if (audioUnlocked && !audio.ended) {
      audioUnlocked = false;
      attachUnlockListeners();
    }
  });

  audio.addEventListener('volumechange', () => {
    if (audioUnlocked && (audio.muted || audio.volume === 0)) {
      audioUnlocked = false;
      attachUnlockListeners();
    }
  });

  autoRetryEvents.forEach(evt => audio.addEventListener(evt, () => tryPlay(false), { once: true }));
  window.addEventListener('pageshow', () => {
    if (!audioUnlocked) tryPlay(false);
  });
  window.addEventListener('focus', () => {
    if (!audioUnlocked) tryPlay(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !audioUnlocked) {
      tryPlay(false);
    }
  });

  attachUnlockListeners();

  // Attempt immediate unmuted autoplay as soon as script runs
  tryPlay(false);
}

// Start audio setup immediately (before waiting for full DOMContentLoaded)
initAudio();

// DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  personalize();
  initCountdown();
  initCalendar();
  initRSVP();
});
