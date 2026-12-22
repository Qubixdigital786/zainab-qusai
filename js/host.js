(() => {
  'use strict';

  const byId = id => document.getElementById(id);

  const form = byId('invite-form');
  const formHeading = byId('form-heading');
  const nameInp = byId('f-name');
  const phoneInp = byId('f-phone');
  const gentsInp = byId('f-gents');
  const ladiesInp = byId('f-ladies');
  const btnSubmit = byId('btn-submit-invite');
  const btnCancelEdit = byId('cancel-edit');
  const alertBox = byId('form-alert');
  const actionStatus = byId('action-status');
  const resBox = byId('invite-result-box');
  const resUrl = byId('res-url');
  const resPreview = byId('res-preview-link');
  const btnCopy = byId('btn-copy-url');
  const waBadge = byId('wa-badge');
  const waText = byId('wa-text');
  const sheetBadge = byId('sheet-badge');
  const sheetText = byId('sheet-text');
  const tbody = byId('guests-tbody');
  const btnRemind = byId('btn-send-reminders');
  const btnResendPending = byId('btn-resend-pending-invites');
  const btnThankYou = byId('btn-send-thank-yous');
  const btnRefreshDir = byId('btn-refresh-directory');
  const guestSearch = byId('guest-search');
  const guestFilter = byId('guest-filter');
  const batchStartInp = byId('batch-start');
  const batchEndInp = byId('batch-end');
  const inviteModeSelect = byId('invite-send-mode');
  const dailySentBadge = byId('daily-sent-badge');
  const batchRangePreview = byId('batch-range-preview');
  const btnStopBatch = byId('btn-stop-batch');
  const selectAllCb = byId('select-all-guests');
  const floatSelectedCount = byId('float-selected-count');
  const floatBatchProgress = byId('float-batch-progress');
  const floatBatchText = byId('float-batch-text');
  const floatStopBatch = byId('float-stop-batch');
  const floatSelectVisible = byId('float-select-visible');
  const floatClearSelection = byId('float-clear-selection');
  const floatSendRsvp = byId('float-send-rsvp');
  const floatSendReminder = byId('float-send-reminder');
  const configBox = byId('config-box');
  const adminKeyInput = byId('admin-key');
  const sheetWebappInput = byId('sheet-webapp-input');
  const configAlert = byId('config-alert');
  const siteUrlInput = byId('site-url-input');
  const siteConfigAlert = byId('site-config-alert');
  const toastEl = byId('toast');

  const DEFAULT_SITE_URL = 'https://qusai-zainab.vercel.app';
  const DEFAULT_SHEET_URL = 'https://script.google.com/macros/s/AKfycbw1Ik-E5F9Gdio3Zt2viBqOR3RBDDlX__HSe57T3bGMc06KkS1VozqzNDFEXcEu8Jjq3g/exec';
  const RETIRED_SHEET_ID = 'AKfycbxB5hj_rf5szxfrH1rSFV01JlMqOA1V9pr_reDMX90h77gZVrc61B-RFGSMYlzSg4COHQ';
  const WEDDING_OVER_TS = Date.parse('2027-01-14T00:00:00+05:30');

  let allGuests = [];
  let editingToken = null;
  let toastTimer = null;
  let useSheetFallback = false;
  let gatewayState = { connected: false, status: 'Checking...' };
  const selectedTokens = new Set();
  let lastCheckedVisibleIdx = null;
  let batchRunning = false;
  let stopBatchRequested = false;

  function isGatewayBlockedError(msg) {
    return /not connected|not ready|qr_ready|reachout|timelock|blocked|409|unavailable/i.test(String(msg || ''));
  }

  function getPendingPool() {
    return allGuests.filter(g => {
      const status = String(g.rsvpStatus || '').trim();
      const isFilled = status === 'Yes' || status === 'No' || status.includes('قبول') || status.includes('معذرت');
      return !isFilled && g.phone;
    });
  }

  function updateRangePreview() {
    if (!batchRangePreview) return;
    const pending = getPendingPool();
    if (!pending.length) {
      batchRangePreview.textContent = 'No pending-RSVP guests with WhatsApp numbers.';
      return;
    }
    const startNum = Math.max(1, parseInt(batchStartInp?.value || '1', 10) || 1);
    const rawEnd = (batchEndInp?.value || '').trim();
    if (rawEnd) {
      const endNum = Math.max(startNum, parseInt(rawEnd, 10) || startNum);
      const count = Math.max(0, Math.min(pending.length, endNum) - Math.min(pending.length, startNum - 1));
      batchRangePreview.textContent = `Will send ONLY Pending #${startNum} → #${Math.min(endNum, pending.length)} (${count} guest${count === 1 ? '' : 's'})`;
    } else {
      const count = Math.max(0, pending.length - (startNum - 1));
      batchRangePreview.textContent = `Will send ALL Pending #${startNum} → #${pending.length} (${count} guest${count === 1 ? '' : 's'}). Recommended: 20–25 per batch.`;
    }
  }

  if (batchStartInp) batchStartInp.addEventListener('input', updateRangePreview);
  if (batchEndInp) batchEndInp.addEventListener('input', updateRangePreview);

  function requestStopBatch() {
    if (!batchRunning) return;
    stopBatchRequested = true;
    if (btnStopBatch) {
      btnStopBatch.disabled = true;
      btnStopBatch.textContent = 'Stopping...';
    }
    if (floatStopBatch) {
      floatStopBatch.disabled = true;
      floatStopBatch.textContent = 'Stopping...';
    }
    showToast('Stopping after current message...', 3000);
  }

  if (btnStopBatch) btnStopBatch.addEventListener('click', requestStopBatch);
  if (floatStopBatch) floatStopBatch.addEventListener('click', requestStopBatch);

  const WA_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-5.46-4.45-9.92-9.91-9.92zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.18 8.18 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24s-3.7 8.24-8.24 8.24zm4.52-6.17c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.47c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.75.59.26 1.05.41 1.41.53.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.11-.22-.18-.47-.3z"/></svg>';

  function showToast(text, duration = 3200) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
  }

  function showAlert(box, msg, type) {
    if (!box) return;
    if (!msg) {
      box.textContent = '';
      box.className = 'alert';
      box.style.display = 'none';
      return;
    }
    box.textContent = msg;
    box.className = `alert ${type}`;
    box.style.display = '';
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function getApiBaseUrl() {
    if (window.location.protocol === 'file:') return 'http://localhost:3000';
    return '';
  }

  function isLocalServer() {
    const h = window.location.hostname;
    return window.location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1';
  }

  function siteOrigin(value) {
    try {
      const u = new URL(value);
      if (u.protocol === 'https:' && !u.username && !u.password && !u.port &&
          u.pathname === '/' && !u.search && !u.hash && u.hostname.includes('.') &&
          !/(^|\.)(google\.com|googleusercontent\.com|local)$|^[\d.]+$/.test(u.hostname)) return u.origin;
    } catch (_) {}
    return '';
  }

  function getSiteBaseUrl() {
    return siteOrigin(localStorage.getItem('wedding_site_url')) || DEFAULT_SITE_URL;
  }

  function getCustomSheetUrl() {
    const val = (localStorage.getItem('wedding_sheet_webapp_url') || '').trim();
    if (val.includes(RETIRED_SHEET_ID)) {
      localStorage.removeItem('wedding_sheet_webapp_url');
      return '';
    }
    return val;
  }

  function getSheetUrl() {
    return getCustomSheetUrl() || DEFAULT_SHEET_URL;
  }

  function getTodayKey() { return "wa_sent_" + new Date().toISOString().slice(0, 10); }
  function getDailySentCount() { return Number(localStorage.getItem(getTodayKey()) || 0); }
  function bumpDailySentCount() {
    const next = getDailySentCount() + 1;
    try { localStorage.setItem(getTodayKey(), String(next)); } catch (_) {}
    updateDailyBadge();
    return next;
  }
  function updateDailyBadge() {
    if (!dailySentBadge) return;
    const count = getDailySentCount();
    dailySentBadge.textContent = `Today: ${count} / 30 safe`;
    dailySentBadge.style.background = count >= 30 ? "#fdecec" : "#efe4d7";
    dailySentBadge.style.color = count >= 30 ? "#9c2727" : "#512b48";
  }
  updateDailyBadge();

  function isWarmupMode() { return inviteModeSelect && inviteModeSelect.value === "warmup"; }
  if (inviteModeSelect) inviteModeSelect.addEventListener("change", () => renderTable(getVisibleGuests()));

  function getCleanInviteUrl(token) {
    return `${getSiteBaseUrl()}/?invite=${encodeURIComponent(token || "")}`;
  }

  function buildDirectWhatsAppUrl(g, token) {
    let digits = String(g.phone || "").replace(/[^\d]/g, "");
    if (digits.length === 10) digits = "91" + digits;
    if (!digits) return "";
    const displayName = String(g.name || "").replace(/[\r\n\t]+/g, " ").replace(/\*/g, "").trim() || "Our Honoured Guest";
    const gents = g.gentsAllocated ?? 0;
    const ladies = g.ladiesAllocated ?? 0;
    const link = getCleanInviteUrl(token);
    const fullMsg = isWarmupMode()
      ? [
          `Assalamu Alaikum *${displayName}*,`,
          "From *Murtaza Shabbir Bhai Ghasia & Family* — with heartfelt joy, we invite you to the wedding of *Zainab & Mulla Qusai* on *Wednesday, 13th January 2027* at *H.K Bethak*.",
          `Invited: *${gents} Gents* & *${ladies} Ladies*.`,
          "Please save this number and reply *Yes* (or *Salam*) so we can send your personal digital RSVP card link. Shukran!"
        ].join("\n\n")
      : [
          "From: *MURTAZA SHABBIR GHASIA*",
          `Dear *${displayName}*`,
          "With immense joy and heartfelt warmth, we invite you to celebrate our special occasion. 🦋",
          "*Zainab weds Mulla Qusai*",
          "🗓️ Date: *Wednesday, 13th January 2027*",
          `⭐ Invites:\n• Gents (مرد): *${gents}*\n• Ladies (بيراو): *${ladies}*`,
          `✨ *Open your personal invitation & RSVP:*\n\n${link}`,
          "*From MURTAZA SHABBIR BHAI GHASIA & Family*\n+91 96876 28226",
          "Izan Qubool Kari Aap Zaroor Padharjo. Shukran!",
          "🪻 *Kindly confirm your presence on RSVP* 🪻"
        ].join("\n\n");
    return `https://wa.me/${digits}?text=${encodeURIComponent(fullMsg)}`;
  }

  function formatPhoneInput(phone) {
    const cleaned = String(phone || '').trim();
    if (!cleaned) return '+91 ';
    return cleaned.startsWith('+') ? cleaned : '+' + cleaned;
  }

  function updateSiteBadge() {
    const el = byId('site-badge-text');
    if (el) el.textContent = 'Website: ' + getSiteBaseUrl();
  }

  function updateDownloadLinks() {
    const xlsxBtn = byId('btn-dl-xlsx');
    const csvBtn = document.querySelector('a[href$="download-csv"]');
    const base = getApiBaseUrl();
    if (xlsxBtn) xlsxBtn.href = base + '/api/download-excel';
    if (csvBtn) csvBtn.href = base + '/api/download-csv';
  }

  async function hostRequest(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const customSheet = getCustomSheetUrl();
    if (customSheet) headers['X-Sheet-Url'] = customSheet;
    const key = adminKeyInput?.value?.trim();
    if (key) headers['X-Host-Key'] = key;

    const response = await fetch(getApiBaseUrl() + '/api/' + path, {
      ...options,
      headers
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      throw Error(data.error || `Request failed (HTTP ${response.status})`);
    }
    return data;
  }

  async function callSheetApi(sheetUrl, params) {
    if (['create_invite', 'send_invite', 'remind_guest', 'thank_guest'].includes(params.action)) {
      // A response lost after dispatch must never replay the send through JSONP.
      const change = ['create_invite', 'send_invite'].includes(params.action);
      const response = change
        ? await fetch(sheetUrl, {method: 'POST', body: JSON.stringify(params)})
        : await fetch(sheetUrl + '?' + new URLSearchParams(params));
      const result = await response.json();
      if (!response.ok || !result.success) throw Error(result.error || 'Check the guest directory for delivery status.');
      return result;
    }
    return new Promise((resolve, reject) => {
      const query = new URLSearchParams(params).toString();
      const sep = sheetUrl.includes('?') ? '&' : '?';
      const urlWithParams = sheetUrl + sep + query;

      fetch(urlWithParams, { redirect: 'follow' })
        .then(r => r.json())
        .then(resolve)
        .catch(() => {
          const cbName = 'sheet_cb_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
          const script = document.createElement('script');
          let resolved = false;

          window[cbName] = data => {
            resolved = true;
            delete window[cbName];
            script.remove();
            resolve(data);
          };

          script.src = urlWithParams + '&callback=' + cbName;
          script.onerror = () => {
            delete window[cbName];
            script.remove();
            reject(new Error('Spreadsheet Web App request failed.'));
          };

          setTimeout(() => {
            if (!resolved) {
              delete window[cbName];
              script.remove();
              reject(new Error('Spreadsheet Web App timed out.'));
            }
          }, 25000);

          document.body.appendChild(script);
        });
    });
  }

  window.toggleConfig = function(show) {
    if (!configBox) return;
    if (show === undefined) {
      configBox.style.display = configBox.style.display === 'none' ? 'block' : 'none';
    } else {
      configBox.style.display = show ? 'block' : 'none';
    }
    if (configBox.style.display === 'block') {
      if (sheetWebappInput) sheetWebappInput.value = getSheetUrl();
      if (siteUrlInput) siteUrlInput.value = localStorage.getItem('wedding_site_url') || getSiteBaseUrl();
    }
  };

  window.saveSiteUrl = function() {
    const val = (siteUrlInput?.value || '').trim();
    if (!val) {
      localStorage.removeItem('wedding_site_url');
      if (siteConfigAlert) {
        siteConfigAlert.textContent = 'Reset to default website: ' + getSiteBaseUrl();
        siteConfigAlert.style.color = '#7f677d';
      }
    } else {
      if (!siteOrigin(val)) {
        siteConfigAlert.textContent = 'Enter the public HTTPS wedding website address.';
        return;
      }
      localStorage.setItem('wedding_site_url', siteOrigin(val));
      if (siteConfigAlert) {
        siteConfigAlert.textContent = '✓ Saved website URL: ' + val;
        siteConfigAlert.style.color = '#1e7039';
      }
      showToast('✓ Saved website URL: ' + val);
    }
    updateSiteBadge();
    renderTable(allGuests);
  };

  window.saveSheetUrl = async function() {
    const val = (sheetWebappInput?.value || '').trim();
    if (!val) {
      localStorage.removeItem('wedding_sheet_webapp_url');
      if (configAlert) {
        configAlert.textContent = 'Cleared custom Google Sheet URL.';
        configAlert.style.color = '#7f677d';
      }
      initConnection();
      return;
    }
    if (!val.startsWith('http')) {
      if (configAlert) {
        configAlert.textContent = 'Please enter a valid URL starting with https://';
        configAlert.style.color = '#9c2727';
      }
      return;
    }

    if (configAlert) {
      configAlert.textContent = 'Testing connection to Google Spreadsheet...';
      configAlert.style.color = '#512b48';
    }

    try {
      const data = await callSheetApi(val, { action: 'get_guests' });
      localStorage.setItem('wedding_sheet_webapp_url', val);
      if (configAlert) {
        configAlert.textContent = `✓ Connected to Google Sheet! Found ${data.guests ? data.guests.length : 0} guest entries.`;
        configAlert.style.color = '#1e7039';
      }
      showToast('✓ Connected to Google Sheet!');
      setTimeout(() => window.toggleConfig(false), 1500);
      initConnection();
    } catch (err) {
      if (configAlert) {
        configAlert.textContent = 'Connection test failed: ' + err.message;
        configAlert.style.color = '#9c2727';
      }
    }
  };

  if (phoneInp) {
    phoneInp.addEventListener('focus', function() {
      if (!this.value.trim()) this.value = '+91 ';
    });
    phoneInp.addEventListener('input', function() {
      if (this.value && !this.value.startsWith('+')) {
        this.value = '+91 ' + this.value.replace(/[^0-9]/g, '');
      }
    });
  }

  function setCreateMode() {
    editingToken = null;
    if (formHeading) formHeading.textContent = 'Create & Send Invitation';
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = `${WA_ICON}<span>Save &amp; Send WhatsApp Invite</span>`;
    }
    if (btnCancelEdit) btnCancelEdit.hidden = true;
    form?.reset();
    if (phoneInp) phoneInp.value = '+91 ';
    if (gentsInp) gentsInp.value = '2';
    if (ladiesInp) ladiesInp.value = '2';
  }

  function enterEditMode(guest) {
    if (!guest) return;
    editingToken = guest.token || guest.id;
    if (formHeading) formHeading.textContent = 'Edit Guest Details';
    if (nameInp) nameInp.value = guest.name || '';
    if (phoneInp) phoneInp.value = formatPhoneInput(guest.phone);
    if (gentsInp) gentsInp.value = String(guest.gentsAllocated ?? 2);
    if (ladiesInp) ladiesInp.value = String(guest.ladiesAllocated ?? 2);
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = '<span>💾 Save Updated Guest</span>';
    }
    if (btnCancelEdit) btnCancelEdit.hidden = false;
    showAlert(alertBox, '');
    form?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    nameInp?.focus();
  }

  if (btnCancelEdit) {
    btnCancelEdit.addEventListener('click', () => {
      setCreateMode();
      showAlert(alertBox, '');
    });
  }

  async function checkGateway() {
    try {
      let data = null;
      if (!useSheetFallback) {
        data = await hostRequest('wa-status', { method: 'GET' });
      } else {
        data = await callSheetApi(getSheetUrl(), { action: 'wa_status' });
      }
      if (data.connected) {
        gatewayState = { connected: true, status: 'Ready', phone: data.phone };
        waBadge.className = 'status-badge';
        waBadge.querySelector('.dot').className = 'dot';
        waBadge.querySelector('.dot').style.background = '#28a745';
        waText.textContent = `WhatsApp Connected (${data.phone || 'Ready'})`;
      } else {
        gatewayState = { connected: false, status: data.error || data.status || 'Offline', restriction: data.restriction || null };
        waBadge.className = 'status-badge err';
        waBadge.querySelector('.dot').className = 'dot err';
        waText.textContent = `WhatsApp Gateway: ${data.error || data.status || 'Offline'}`;
      }
      return gatewayState;
    } catch (e) {
      gatewayState = { connected: false, status: 'Unavailable' };
      waBadge.className = 'status-badge err';
      waBadge.querySelector('.dot').className = 'dot err';
      waText.textContent = 'WhatsApp Gateway: Unavailable';
      return gatewayState;
    }
  }

  function setSheetBadge(text, mode) {
    if (!sheetBadge || !sheetText) return;
    const dot = sheetBadge.querySelector('.dot');
    if (mode === 'local') {
      sheetBadge.style.background = '#e3f5e9';
      sheetBadge.style.borderColor = '#b7dfc8';
      sheetBadge.style.color = '#1e7039';
      if (dot) dot.style.background = '#28a745';
    } else if (mode === 'sheet') {
      sheetBadge.style.background = '#eef3f7';
      sheetBadge.style.borderColor = '#bcd4e6';
      sheetBadge.style.color = '#1e4b6b';
      if (dot) dot.style.background = '#1e70ba';
    } else {
      sheetBadge.style.background = '#fdf5e2';
      sheetBadge.style.borderColor = '#e8d2a0';
      sheetBadge.style.color = '#8a6414';
      if (dot) dot.style.background = '#c28c19';
    }
    sheetText.textContent = text;
  }

  function computeStats(guests, serverStats) {
    if (serverStats && typeof serverStats.totalGuests === 'number') return serverStats;
    const attending = guests.filter(g => g.rsvpStatus === 'Yes' || String(g.rsvpStatus).includes('قبول'));
    return {
      totalGuests: guests.length,
      totalAllocated: guests.reduce((s, g) => s + (Number(g.gentsAllocated) || 0) + (Number(g.ladiesAllocated) || 0), 0),
      invitesSent: guests.filter(g => g.inviteSent).length,
      attending: attending.length,
      declined: guests.filter(g => g.rsvpStatus === 'No' || String(g.rsvpStatus).includes('معذرت')).length,
      totalConfirmed: attending.reduce((s, g) => s + (Number(g.confirmedGents) || 0) + (Number(g.confirmedLadies) || 0), 0)
    };
  }

  async function fetchGuests() {
    if (isLocalServer() && window.location.protocol !== 'file:') {
      useSheetFallback = false;
      return await hostRequest('guests', { method: 'GET' });
    }
    // On Vercel/static hosting, query Google Apps Script directly to avoid Vercel's 10s serverless timeout
    useSheetFallback = false;
    return await callSheetApi(getSheetUrl(), { action: 'get_guests' });
  }

  function applyDirectoryData(data) {
    allGuests = Array.isArray(data.guests) ? data.guests : [];
    const s = computeStats(allGuests, data.stats);

    byId('m-total-guests').textContent = s.totalGuests ?? allGuests.length;
    byId('m-total-invited').textContent = s.totalAllocated ?? 0;
    byId('m-sent-wa').textContent = s.invitesSent ?? 0;
    byId('m-attending').textContent = s.attending ?? 0;
    byId('m-confirmed-heads').textContent = s.totalConfirmed ?? 0;
    byId('m-declined').textContent = s.declined ?? 0;
    byId('guest-count-tag').textContent = `${allGuests.length} Guest${allGuests.length === 1 ? '' : 's'} Recorded`;

    if (useSheetFallback) setSheetBadge('Database: Google Spreadsheet', 'sheet');
    else if (isLocalServer()) setSheetBadge('Database: Local Excel & JSON', 'local');
    else if (data.scriptVersion >= 2) {
      setSheetBadge('Database: Google Spreadsheet (Updated)', 'local');
      showAlert(actionStatus, '');
    } else {
      setSheetBadge('⚠️ Apps Script Old Version (Redeploy Manage Deployments)', 'warn');
      showAlert(
        actionStatus,
        '⚠️ Your Google Apps Script Web App is still on the OLD deployment, so it still sends the old WhatsApp RSVP confirmation. In Google Sheets → Extensions → Apps Script: remove any duplicate old .gs code, paste Wedding-RSVP.gs, Save, then click Deploy → Manage deployments → Edit (✏️) → Version: New version → Deploy.',
        'error'
      );
    }

    updateRangePreview();
    renderTable(getFilteredGuests());
  }

  function updateSelectionUi() {
    const visible = getFilteredGuests();
    const visibleTokens = visible.map(g => g.token || g.id).filter(Boolean);
    const checkedVisibleCount = visibleTokens.filter(t => selectedTokens.has(t)).length;

    if (selectAllCb) {
      selectAllCb.checked = visibleTokens.length > 0 && checkedVisibleCount === visibleTokens.length;
      selectAllCb.indeterminate = checkedVisibleCount > 0 && checkedVisibleCount < visibleTokens.length;
    }

    const selectedGuestsWithPhone = allGuests.filter(g => selectedTokens.has(g.token || g.id) && g.phone);
    const totalSelected = selectedTokens.size;
    if (floatSelectedCount) {
      floatSelectedCount.textContent = `☑ ${totalSelected} Selected` + (selectedGuestsWithPhone.length !== totalSelected ? ` (${selectedGuestsWithPhone.length} w/ WA)` : '');
    }
    if (floatSendRsvp) floatSendRsvp.disabled = batchRunning || selectedGuestsWithPhone.length === 0;
    if (floatSendReminder) floatSendReminder.disabled = batchRunning || selectedGuestsWithPhone.length === 0;
  }

  function getFilteredGuests() {
    const q = (guestSearch?.value || '').trim().toLowerCase();
    const filterVal = guestFilter?.value || 'all';
    return allGuests
      .map((g, idx) => ({ ...g, _rowNum: idx + 1 }))
      .filter(g => {
        const status = String(g.rsvpStatus || '').trim();
        const isAttending = status === 'Yes' || status.includes('قبول');
        const isDeclined = status === 'No' || status.includes('معذرت');
        if (filterVal === 'pending' && (isAttending || isDeclined)) return false;
        if (filterVal === 'attending' && !isAttending) return false;
        if (filterVal === 'declined' && !isDeclined) return false;
        if (q) {
          const hay = `${g.name || ''} ${g.phone || ''} ${g.message || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }

  if (guestSearch) guestSearch.addEventListener('input', () => { lastCheckedVisibleIdx = null; renderTable(getFilteredGuests()); });
  if (guestFilter) guestFilter.addEventListener('change', () => { lastCheckedVisibleIdx = null; renderTable(getFilteredGuests()); });

  if (selectAllCb) {
    selectAllCb.addEventListener('change', () => {
      const visible = getFilteredGuests();
      visible.forEach(g => {
        const t = g.token || g.id;
        if (!t) return;
        if (selectAllCb.checked) selectedTokens.add(t);
        else selectedTokens.delete(t);
      });
      renderTable(visible);
    });
  }

  if (floatSelectVisible) {
    floatSelectVisible.addEventListener('click', () => {
      const visible = getFilteredGuests();
      visible.forEach(g => {
        const t = g.token || g.id;
        if (t) selectedTokens.add(t);
      });
      renderTable(visible);
      showToast(`Selected ${visible.length} visible guest(s)`);
    });
  }

  if (floatClearSelection) {
    floatClearSelection.addEventListener('click', () => {
      selectedTokens.clear();
      lastCheckedVisibleIdx = null;
      renderTable(getFilteredGuests());
    });
  }

  async function loadDirectory(manualRefresh = false) {
    if (btnRefreshDir && manualRefresh) {
      btnRefreshDir.disabled = true;
      btnRefreshDir.textContent = 'Refreshing...';
    }
    // Show cached guests immediately while fresh data loads from Google Sheet
    if (!allGuests.length) {
      try {
        const cached = JSON.parse(localStorage.getItem('wedding_guests_cache') || 'null');
        if (cached && Array.isArray(cached.guests) && cached.guests.length) {
          applyDirectoryData(cached);
        }
      } catch (_) {}
    }

    try {
      const data = await fetchGuests();
      try {
        localStorage.setItem('wedding_guests_cache', JSON.stringify(data));
      } catch (_) {}
      applyDirectoryData(data);
      if (manualRefresh) showToast(`✓ Refreshed (${data.guests?.length || 0} guests, ${data.stats?.attending || 0} attending)`);
    } catch (err) {
      if (!allGuests.length) {
        setSheetBadge('Connection Needed', 'warn');
        tbody.innerHTML = `
          <tr>
            <td colspan="10" style="text-align: center; padding: 28px 16px; color: #9c2727;">
              Could not load guest list: ${escapeHtml(err.message)}
            </td>
          </tr>
        `;
      } else {
        setSheetBadge('⚠️ Cached Data (Click 🔄 Refresh)', 'warn');
        showToast('Live Google Sheet refresh timed out — showing saved cache. Click 🔄 Refresh.', 5000);
      }
    } finally {
      if (btnRefreshDir) {
        btnRefreshDir.disabled = false;
        btnRefreshDir.textContent = '🔄 Refresh';
      }
    }
  }

  if (btnRefreshDir) {
    btnRefreshDir.addEventListener('click', () => loadDirectory(true));
  }

  function renderTable(list) {
    if (!list.length) {
      const emptyMsg = allGuests.length
        ? 'No guests match your search/filter.'
        : 'No guests added yet. Create an invitation on the left or upload an Excel/CSV sheet above!';
      tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; color: #826a7e; padding: 24px;">${emptyMsg}</td></tr>`;
      updateSelectionUi();
      return;
    }

    tbody.innerHTML = list.map((g, i) => {
      const rowNum = g._rowNum || (i + 1);
      const token = g.token || g.id;
      const isChecked = selectedTokens.has(token);
      const isAttending = g.rsvpStatus === 'Yes' || String(g.rsvpStatus).includes('قبول');
      const isDeclined = g.rsvpStatus === 'No' || String(g.rsvpStatus).includes('معذرت');
      let rsvpClass = 'tag-pending';
      let rsvpText = 'Pending ⏳';
      if (isAttending) { rsvpClass = 'tag-attending'; rsvpText = 'Attending ✓'; }
      else if (isDeclined) { rsvpClass = 'tag-declined'; rsvpText = 'Declined ✕'; }

      const waSentBadge = g.inviteSent
        ? '<span style="color: #1e7039; font-weight: 600;">✓ Sent</span>'
        : '<span style="color: #826a7e;">Not Sent</span>';

      const confirmedTxt = isAttending
        ? `<strong>${(Number(g.confirmedGents) || 0) + (Number(g.confirmedLadies) || 0)}</strong> (${g.confirmedGents || 0}M / ${g.confirmedLadies || 0}L)`
        : '—';

      const attendedBtn = `<button type="button" class="btn-mini ${g.attended ? 'btn-mini-attended' : ''}" data-toggle-attended="${escapeHtml(token)}" title="Mark whether guest attended the wedding">${g.attended ? '✓ Attended' : 'Mark Came'}</button>`;

      const thankLabel = g.postWeddingThankYouSent ? '✓ Thanked' : '💐 Thank You';
      const thankBtn = `<button type="button" class="btn-mini ${g.postWeddingThankYouSent ? 'btn-mini-thanked' : ''}" data-thank-guest="${escapeHtml(token)}" ${!g.phone || g.postWeddingThankYouSent ? 'disabled' : ''} title="${g.postWeddingThankYouSent ? 'Post-wedding thank-you already sent' : 'Send post-wedding thank-you on WhatsApp'}">${thankLabel}</button>`;

      const inviteUrl = getCleanInviteUrl(token);
      const waDirectUrl = buildDirectWhatsAppUrl(g, token);
      const waDirectBtn = waDirectUrl
        ? `<a href="${escapeHtml(waDirectUrl)}" target="_blank" rel="noopener noreferrer" class="btn-mini" style="background:#e9f6ec;border-color:#9bd1a7;color:#165e2d;" title="Open WhatsApp chat with full personalized message & link">💬 WhatsApp</a>`
        : `<button type="button" class="btn-mini" disabled title="No WhatsApp number">💬 WhatsApp</button>`;

      return `
        <tr class="${isChecked ? 'is-selected' : ''}">
          <td style="text-align: center;"><input type="checkbox" class="guest-cb row-select-cb" data-token="${escapeHtml(token)}" data-vidx="${i}" ${isChecked ? 'checked' : ''} aria-label="Select ${escapeHtml(g.name)}"></td>
          <td style="color: #7f677d; font-size: 12.5px;">${rowNum}</td>
          <td>
            <strong>${escapeHtml(g.name)}</strong>
            ${g.message ? `<div style="font-size: 12px; color: #6d546b; font-style: italic; margin-top: 2px;">💬 "${escapeHtml(g.message)}"</div>` : ''}
          </td>
          <td><code>${escapeHtml(formatPhoneInput(g.phone))}</code></td>
          <td>${g.gentsAllocated || 0}M / ${g.ladiesAllocated || 0}L</td>
          <td>${waSentBadge}</td>
          <td><span class="tag-status ${rsvpClass}">${rsvpText}</span></td>
          <td>${confirmedTxt}</td>
          <td>${attendedBtn}</td>
          <td>
            <div class="action-icons">
              ${waDirectBtn}
              <button type="button" class="btn-mini" data-invite-guest="${escapeHtml(token)}" ${!g.phone ? 'disabled' : ''} title="Send WhatsApp Invite">📲 Invite</button>
              <button type="button" class="btn-mini" data-remind-guest="${escapeHtml(token)}" ${!g.phone || isDeclined ? 'disabled' : ''} title="Send WhatsApp Reminder">☀️ Remind</button>
              ${thankBtn}
              <button type="button" class="btn-mini" data-edit-guest="${escapeHtml(token)}" title="Edit Guest Name, Phone or Counts">✏️ Edit</button>
              <button type="button" class="btn-mini" data-copy-link="${escapeHtml(inviteUrl)}" title="Copy Personalized Link">🔗 Copy</button>
              <a href="${escapeHtml(inviteUrl)}" target="_blank" class="btn-mini" title="Preview Invitation">↗</a>
              <button type="button" class="btn-mini btn-mini-del" data-delete-guest="${escapeHtml(token)}" title="Delete Guest">✕</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
    updateSelectionUi();
  }

  async function createOrUpdateGuest(payload, isEdit) {
    if (useSheetFallback) {
      if (isEdit) {
        return await callSheetApi(getSheetUrl(), {
          action: 'edit_guest',
          token: payload.token,
          name: payload.name,
          phone: payload.phone,
          g: payload.gents,
          l: payload.ladies
        });
      }
      return await callSheetApi(getSheetUrl(), {
        action: 'create_invite',
        name: payload.name,
        phone: payload.phone,
        g: payload.gents,
        l: payload.ladies,
        importOnly: payload.importOnly === true,
        siteUrl: getSiteBaseUrl()
      });
    }

    if (isEdit) {
      return await hostRequest('edit-guest', {
        method: 'POST',
        body: JSON.stringify({ ...payload, siteUrl: getSiteBaseUrl() })
      });
    }
    return await hostRequest('guests', {
      method: 'POST',
      body: JSON.stringify({ ...payload, siteUrl: getSiteBaseUrl() })
    });
  }

  if (form) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const name = (nameInp?.value || '').trim();
      const phone = (phoneInp?.value || '').trim();
      const gents = parseInt(gentsInp?.value || '0', 10);
      const ladies = parseInt(ladiesInp?.value || '0', 10);

      if (!name || !phone) {
        showAlert(alertBox, 'Please enter Guest Name and WhatsApp Number.', 'error');
        return;
      }
      if (gents + ladies < 1) {
        showAlert(alertBox, 'Invite at least 1 guest (Gents or Ladies).', 'error');
        return;
      }

      const wasEditing = editingToken;
      btnSubmit.disabled = true;
      btnSubmit.textContent = wasEditing ? 'Saving Changes...' : 'Saving & Sending WhatsApp...';
      showAlert(alertBox, '');

      try {
        const res = await createOrUpdateGuest(
          wasEditing ? { token: wasEditing, name, phone, gents, ladies } : { name, phone, gents, ladies },
          Boolean(wasEditing)
        );

        await loadDirectory();
        const savedToken = wasEditing || res.guest?.token || res.token || (res.url?.match(/invite=([^&]+)/)?.[1]) || '';
        const inviteLink = savedToken ? getCleanInviteUrl(savedToken) : (res.url || '');

        if (wasEditing) {
          showAlert(alertBox, `✓ Updated "${name}". Their invitation link automatically reflects the new details.`, 'success');
          showToast(`✓ Updated ${name}`);
          setCreateMode();
        } else {
          const waStatus = res.status || res.messageStatus || 'Sent';
          const needsGsUpdate = Boolean(res.needsAppsScriptUpdate || res.sheetResult?.needsAppsScriptUpdate);
          if (needsGsUpdate) {
            showAlert(
              alertBox,
              `Saved "${name}" (${inviteLink}), but your Google Apps Script deployment is still on the old version (which sends the script.google.com link). Redeploy Wedding-RSVP.gs in Google Apps Script (Deploy → Manage deployments → New version).`,
              'error'
            );
            showToast('Update Google Apps Script deployment to use the new invite message & link!', 6000);
          } else {
            showAlert(
              alertBox,
              waStatus.startsWith('Queued') ? `Saved ${name}. WhatsApp invitation queued.` : waStatus === 'Failed'
                ? `Saved "${name}", but WhatsApp delivery failed (${res.waResult?.error || 'check gateway'}). You can resend from the table.`
                : `✓ Saved "${name}" & WhatsApp invitation sent to ${phone}!`,
              waStatus === 'Failed' ? 'error' : 'success'
            );
            showToast(`✓ Invitation created for ${name}`);
          }
          setCreateMode();
        }

        if (inviteLink && resBox && resUrl && resPreview) {
          resUrl.value = inviteLink;
          resPreview.href = inviteLink;
          resBox.classList.add('show');
        }
      } catch (err) {
        showAlert(alertBox, err.message || 'Could not save guest.', 'error');
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = wasEditing
          ? '<span>💾 Save Updated Guest</span>'
          : `${WA_ICON}<span>Save &amp; Send WhatsApp Invite</span>`;
      }
    });
  }

  async function copyLink(link) {
    try {
      await navigator.clipboard.writeText(link);
      showToast('✓ Copied: ' + link, 3500);
    } catch (_) {
      prompt('Personalized Invitation Link:', link);
    }
  }

  if (btnCopy) {
    btnCopy.addEventListener('click', () => copyLink(resUrl.value));
  }

  // Delegated row actions & checkbox selection (supports Shift+Click range)
  if (tbody) {
    tbody.addEventListener('click', async event => {
      const cb = event.target.closest('.row-select-cb');
      if (cb) {
        const tok = cb.dataset.token;
        const vidx = parseInt(cb.dataset.vidx || '-1', 10);
        if (event.shiftKey && lastCheckedVisibleIdx !== null && vidx >= 0) {
          const visible = getFilteredGuests();
          const [lo, hi] = lastCheckedVisibleIdx <= vidx ? [lastCheckedVisibleIdx, vidx] : [vidx, lastCheckedVisibleIdx];
          for (let k = lo; k <= hi; k++) {
            const t = visible[k] && (visible[k].token || visible[k].id);
            if (!t) continue;
            if (cb.checked) selectedTokens.add(t);
            else selectedTokens.delete(t);
          }
          lastCheckedVisibleIdx = vidx;
          renderTable(visible);
        } else {
          if (cb.checked) selectedTokens.add(tok);
          else selectedTokens.delete(tok);
          lastCheckedVisibleIdx = vidx >= 0 ? vidx : null;
          cb.closest('tr')?.classList.toggle('is-selected', cb.checked);
          updateSelectionUi();
        }
        return;
      }

      const btn = event.target.closest('button');
      if (!btn || btn.disabled) return;

      if (btn.dataset.copyLink) {
        return copyLink(btn.dataset.copyLink);
      }

      if (btn.dataset.editGuest) {
        const guest = allGuests.find(g => (g.token || g.id) === btn.dataset.editGuest);
        return enterEditMode(guest);
      }

      if (btn.dataset.inviteGuest) {
        const token = btn.dataset.inviteGuest;
        const guest = allGuests.find(g => (g.token || g.id) === token);
        if (!guest || !confirm(`Send official WhatsApp invitation with link to ${guest.name} (${formatPhoneInput(guest.phone)})?`)) return;
        btn.disabled = true;
        showToast(`Sending WhatsApp invite to ${guest.name}...`);
        try {
          if (useSheetFallback) {
            await callSheetApi(getSheetUrl(), { action: 'send_invite', token, siteUrl: getSiteBaseUrl() });
          } else {
            await hostRequest('send-invite', {
              method: 'POST',
              body: JSON.stringify({
                id: token,
                token,
                name: guest.name,
                phone: guest.phone,
                gentsAllocated: guest.gentsAllocated,
                ladiesAllocated: guest.ladiesAllocated,
                siteUrl: getSiteBaseUrl()
              })
            });
          }
          showToast(`✓ WhatsApp invitation sent to ${guest.name}!`, 4000);
          await loadDirectory();
        } catch (err) {
          showToast('Error: ' + err.message, 5000);
        } finally {
          btn.disabled = false;
        }
        return;
      }

      if (btn.dataset.remindGuest) {
        const token = btn.dataset.remindGuest;
        const guest = allGuests.find(g => (g.token || g.id) === token);
        if (!guest || !confirm(`Send a WhatsApp reminder to ${guest.name} (${formatPhoneInput(guest.phone)})?`)) return;
        btn.disabled = true;
        const requestId = globalThis.crypto?.randomUUID?.() || ('reminder-' + Date.now() + '-' + Math.random().toString(36).slice(2));
        try {
          const result = useSheetFallback
            ? await callSheetApi(getSheetUrl(), { action: 'remind_guest', token, requestId })
            : await hostRequest('remind-guest', {
                method: 'POST',
                body: JSON.stringify({ token, name: guest.name, phone: guest.phone, requestId, siteUrl: getSiteBaseUrl() })
              });
          if (result.success !== true) throw Error(result.error || 'Reminder was not confirmed.');
          showToast(result.sentCount ? `✓ Reminder sent to ${guest.name}` : `Reminder already sent to ${guest.name}`);
          await loadDirectory();
        } catch (err) {
          showToast(err.message, 5000);
        } finally {
          btn.disabled = false;
        }
        return;
      }

      if (btn.dataset.thankGuest) {
        const token = btn.dataset.thankGuest;
        const guest = allGuests.find(g => (g.token || g.id) === token);
        if (!guest) return;
        const beforeWeddingEnd = Date.now() < WEDDING_OVER_TS;
        const promptMsg = beforeWeddingEnd
          ? `The wedding is on 13 Jan 2027. Send post-wedding thank-you WhatsApp to ${guest.name} (${formatPhoneInput(guest.phone)}) now?`
          : `Send post-wedding thank-you WhatsApp to ${guest.name} (${formatPhoneInput(guest.phone)})?`;
        if (!confirm(promptMsg)) return;
        btn.disabled = true;
        try {
          const result = useSheetFallback
            ? await callSheetApi(getSheetUrl(), { action: 'thank_guest', token })
            : await hostRequest('thank-guest', {
                method: 'POST',
                body: JSON.stringify({ token, name: guest.name, phone: guest.phone, requestId: 'wedding-thanks' })
              });
          if (result.success !== true) throw Error(result.error || 'Could not send thank-you message.');
          showToast(result.sentCount ? `✓ Post-wedding thank-you sent to ${guest.name}` : `Already sent to ${guest.name}`);
          await loadDirectory();
        } catch (err) {
          showToast(err.message, 5000);
          btn.disabled = false;
        }
        return;
      }

      if (btn.dataset.toggleAttended) {
        const token = btn.dataset.toggleAttended;
        const guest = allGuests.find(g => (g.token || g.id) === token);
        if (!guest) return;
        btn.disabled = true;
        try {
          const nextAttended = !guest.attended;
          const res = useSheetFallback
            ? await callSheetApi(getSheetUrl(), { action: 'edit_guest', token, attended: String(nextAttended) })
            : await hostRequest('edit-guest', {
                method: 'POST',
                body: JSON.stringify({ token, attended: nextAttended })
              });
          const autoMsg = res.autoThankYou?.sentCount ? ' & thank-you sent!' : '';
          showToast(`✓ Marked ${guest.name} as ${nextAttended ? 'Attended' : 'Not Attended'}${autoMsg}`);
          await loadDirectory();
        } catch (err) {
          showToast(err.message, 5000);
          btn.disabled = false;
        }
        return;
      }

      if (btn.dataset.deleteGuest) {
        const token = btn.dataset.deleteGuest;
        const guest = allGuests.find(g => (g.token || g.id) === token);
        const name = guest?.name || 'this guest';
        if (!confirm(`Are you sure you want to remove "${name}" from the register?`)) return;
        btn.disabled = true;
        try {
          if (useSheetFallback) {
            await callSheetApi(getSheetUrl(), { action: 'delete_guest', token });
          } else {
            await fetch(getApiBaseUrl() + '/api/guests/' + encodeURIComponent(token) + '?token=' + encodeURIComponent(token), {
              method: 'DELETE',
              headers: getCustomSheetUrl() ? { 'X-Sheet-Url': getCustomSheetUrl() } : {}
            }).then(async r => {
              if (r.status === 404 || r.status === 405) {
                return fetch(getApiBaseUrl() + '/api/guests?token=' + encodeURIComponent(token), {
                  method: 'DELETE',
                  headers: getCustomSheetUrl() ? { 'X-Sheet-Url': getCustomSheetUrl() } : {}
                });
              }
              return r;
            });
          }
          if (editingToken === token) setCreateMode();
          showToast(`✓ Removed ${name}`);
          await loadDirectory();
        } catch (err) {
          showToast(err.message, 5000);
          btn.disabled = false;
        }
      }
    });
  }

  // Bulk Manual Morning Reminders, Resend Invites, Selected & Thank-Yous (Pacing + Auto-Stop)
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function sleepCancellable(totalMs, onTick) {
    const start = Date.now();
    while (!stopBatchRequested) {
      const remaining = totalMs - (Date.now() - start);
      if (remaining <= 0) return true;
      if (onTick) onTick(Math.ceil(remaining / 1000));
      await sleep(Math.min(1000, remaining));
    }
    return false;
  }

  async function runPacedWaBatch({ items, label, sendOne, startOffset = 0 }) {
    let sentCount = 0, failedCount = 0, skippedCount = 0, stoppedReason = '';
    batchRunning = true;
    stopBatchRequested = false;

    function updateLiveProgress(statusText, isError = false) {
      if (floatBatchProgress && floatBatchText) {
        floatBatchProgress.hidden = false;
        floatBatchProgress.classList.toggle('is-error', isError);
        floatBatchText.textContent = statusText;
      }
      if (batchRangePreview && batchRunning) {
        batchRangePreview.textContent = statusText;
      }
    }

    if (btnStopBatch) {
      btnStopBatch.hidden = false;
      btnStopBatch.disabled = false;
      btnStopBatch.textContent = '⏹ Stop Batch';
    }
    if (floatStopBatch) {
      floatStopBatch.hidden = false;
      floatStopBatch.disabled = false;
      floatStopBatch.textContent = '⏹ Stop';
    }
    updateLiveProgress(`📤 Sent 0 / ${items.length} · Starting…`);
    updateSelectionUi();

    try {
      for (let i = 0; i < items.length; i++) {
        if (stopBatchRequested) {
          stoppedReason = `Stopped by you at ${i + 1} of ${items.length}`;
          break;
        }
        const g = items[i];
        const posLabel = `${i + 1} of ${items.length}` + (startOffset ? ` (Pending #${startOffset + i + 1})` : '');
        showAlert(actionStatus, `${label} ${posLabel}: ${g.name}…`, 'success');
        updateLiveProgress(`📤 Sent ${sentCount} / ${items.length} · Sending ${g.name}…`);
        try {
          const data = await sendOne(g);
          if (!data || data.success === false) {
            const errObj = Error(data?.error || 'Failed');
            if (data?.invalidWhatsApp) errObj.invalidWhatsApp = true;
            throw errObj;
          }
          sentCount++;
          bumpDailySentCount();
          updateLiveProgress(`📤 Sent ${sentCount} / ${items.length}`);
        } catch (err) {
          const msg = err?.message || 'Failed';
          if (err?.invalidWhatsApp || /not registered on whatsapp/i.test(msg)) {
            skippedCount++;
          } else {
            failedCount++;
            if (isGatewayBlockedError(msg)) {
              stoppedReason = `Stopped at ${posLabel} (${g.name}) because WhatsApp disconnected/blocked: ${msg}`;
              break;
            }
          }
        }
        if (stopBatchRequested) {
          stoppedReason = `Stopped by you after ${i + 1} of ${items.length}`;
          break;
        }
        if (i < items.length - 1) {
          const isCooldown = sentCount > 0 && sentCount % 10 === 0;
          const delayMs = isCooldown ? 300000 : (40000 + Math.floor(Math.random() * 30000));
          const completed = await sleepCancellable(delayMs, secLeft => {
            const msgText = isCooldown
              ? `Sent ${sentCount} of ${items.length} · 🛡️ 3-min break (${secLeft}s left)…`
              : `Sent ${sentCount} of ${items.length} · Waiting ${secLeft}s delay before next message…`;
            showAlert(actionStatus, msgText, 'success');
            updateLiveProgress(`📤 Sent ${sentCount} / ${items.length} · ⏳ ${secLeft}s${isCooldown ? ' break' : ''}`);
          });
          if (!completed) {
            stoppedReason = `Stopped by you after ${sentCount} sent`;
            break;
          }
        }
      }
    } finally {
      batchRunning = false;
      stopBatchRequested = false;
      if (btnStopBatch) btnStopBatch.hidden = true;
      if (floatStopBatch) floatStopBatch.hidden = true;
      const parts = [`Sent ${sentCount} / ${items.length}`];
      if (failedCount) parts.push(`${failedCount} failed`);
      if (skippedCount) parts.push(`${skippedCount} skipped`);
      updateLiveProgress((stoppedReason ? '⏹ ' : '✓ ') + parts.join(' · '), Boolean(stoppedReason || failedCount));
      updateRangePreview();
      updateSelectionUi();
    }
    return { sentCount, failedCount, skippedCount, stoppedReason };
  }

  function sendInviteForGuest(g, skipSheetSync = false) {
    const token = g.token || g.id;
    return useSheetFallback
      ? callSheetApi(getSheetUrl(), { action: 'send_invite', token, siteUrl: getSiteBaseUrl() })
      : hostRequest('send-invite', {
          method: 'POST',
          body: JSON.stringify({
            id: token,
            token,
            name: g.name,
            phone: g.phone,
            gentsAllocated: g.gentsAllocated,
            ladiesAllocated: g.ladiesAllocated,
            siteUrl: getSiteBaseUrl(),
            warmup: isWarmupMode(),
            skipSheetSync
          })
        });
  }

  function sendReminderForGuest(g, requestId) {
    const token = g.token || g.id;
    return useSheetFallback
      ? callSheetApi(getSheetUrl(), { action: 'remind_guest', token, requestId })
      : hostRequest('remind-guest', {
          method: 'POST',
          body: JSON.stringify({ token, name: g.name, phone: g.phone, requestId })
        });
  }

  if (btnRemind) {
    btnRemind.addEventListener('click', async () => {
      if (batchRunning) return;
      const confirmed = allGuests.filter(g => (g.rsvpStatus === 'Yes' || String(g.rsvpStatus).includes('قبول')) && g.phone);
      if (!confirmed.length) {
        showAlert(actionStatus, 'No confirmed attending guests (Attending ✓) with WhatsApp numbers found yet.', 'error');
        showToast('No confirmed attending guests found');
        return;
      }

      const gw = await checkGateway();
      if (!gw.connected) {
        showAlert(actionStatus, `Cannot send: WhatsApp Gateway is ${gw.status}. Reconnect or wait for restriction to clear first.`, 'error');
        return;
      }

      if (!confirm(`Send individual Reminder on WhatsApp to ${confirmed.length} confirmed attending guest(s) with 22–38s delay between each?`)) {
        return;
      }

      btnRemind.disabled = true;
      btnRemind.textContent = 'Sending Reminders...';
      const requestId = globalThis.crypto?.randomUUID?.() || ('batch-rem-' + Date.now());

      try {
        const { sentCount, failedCount, stoppedReason } = await runPacedWaBatch({
          items: confirmed,
          label: 'Sending reminder',
          sendOne: g => sendReminderForGuest(g, requestId)
        });
        const msg = stoppedReason
          ? `⚠️ ${stoppedReason} (${sentCount} sent before pause).`
          : `✓ Individual reminders sent to ${sentCount} guest(s)` + (failedCount ? ` (${failedCount} failed)` : '') + '.';
        showAlert(actionStatus, msg, stoppedReason ? 'error' : 'success');
        showToast(msg, 5000);
        await loadDirectory();
      } catch (err) {
        showAlert(actionStatus, 'Reminder error: ' + err.message, 'error');
        showToast('Error: ' + err.message, 5000);
      } finally {
        btnRemind.disabled = false;
        btnRemind.innerHTML = '<span>☀️ Send Morning Reminders (Manual)</span>';
      }
    });
  }

  // Bulk Resend Invites (Start # -> To # optional; blank To # = all from Start # onward)
  if (btnResendPending) {
    btnResendPending.addEventListener('click', async () => {
      if (batchRunning) return;
      const pending = getPendingPool();
      if (!pending.length) {
        showAlert(actionStatus, 'All guests with WhatsApp numbers have already filled their RSVP!', 'success');
        showToast('No pending-RSVP guests to resend');
        return;
      }

      const gw = await checkGateway();
      if (!gw.connected) {
        showAlert(actionStatus, `Cannot send yet: WhatsApp Gateway is "${gw.status}". Scan QR in OpenWA or wait for restriction to clear first.`, 'error');
        showToast(`WhatsApp is ${gw.status}`, 5000);
        return;
      }

      const startNum = Math.max(1, parseInt(batchStartInp?.value || '1', 10) || 1);
      const startIdx = startNum - 1;
      if (startIdx >= pending.length) {
        showAlert(actionStatus, `Start Pending # (${startNum}) is past the total pending guests (${pending.length}). Reset Start # to 1 or check filter.`, 'error');
        return;
      }

      const rawEnd = (batchEndInp?.value || '').trim();
      let endIdx = pending.length;
      if (rawEnd) {
        const endNum = parseInt(rawEnd, 10);
        if (!Number.isFinite(endNum) || endNum < startNum) {
          showAlert(actionStatus, `To # (${rawEnd}) must be greater than or equal to Start Pending # (${startNum}).`, 'error');
          return;
        }
        endIdx = Math.min(pending.length, endNum);
      }

      const batch = pending.slice(startIdx, endIdx);
      const endNumDisplay = startIdx + batch.length;
      const safetyWarn = '\n\nAutomated messaging can result in account restrictions, regardless of delay.';

      if (!confirm(`Send WhatsApp invites to ${batch.length} guest(s) (Pending #${startNum} to #${endNumDisplay} of ${pending.length}) with 22–38s delay + 3m break every 15 msgs?\n\nFirst: ${batch[0].name}\nLast: ${batch[batch.length - 1].name}${safetyWarn}`)) {
        return;
      }

      btnResendPending.disabled = true;
      btnResendPending.textContent = 'Sending Batch...';

      try {
        const { sentCount, failedCount, skippedCount, stoppedReason } = await runPacedWaBatch({
          items: batch,
          label: 'Sending invite',
          startOffset: startIdx,
          sendOne: g => sendInviteForGuest(g, false)
        });

        const nextStart = Math.min(pending.length, startIdx + sentCount + skippedCount + 1);
        if (batchStartInp) batchStartInp.value = String(nextStart);
        updateRangePreview();

        const extra = [failedCount ? `${failedCount} failed` : '', skippedCount ? `${skippedCount} not on WA` : ''].filter(Boolean).join(', ');
        const msg = stoppedReason
          ? `⚠️ ${stoppedReason}. Next Start Pending # set to ${nextStart}.`
          : `✓ Range complete: ${sentCount} invite(s) sent (#${startNum}–#${startIdx + sentCount + skippedCount} of ${pending.length})` + (extra ? ` (${extra})` : '') + `. Next Start # updated to ${nextStart}.`;
        showAlert(actionStatus, msg, stoppedReason ? 'error' : 'success');
        showToast(msg, 6000);
        await checkGateway();
        await loadDirectory();
      } catch (err) {
        showAlert(actionStatus, 'Resend error: ' + err.message, 'error');
        showToast('Error: ' + err.message, 5000);
      } finally {
        btnResendPending.disabled = false;
        btnResendPending.innerHTML = '<span>🔄 Resend Invites (Pending RSVP Only)</span>';
      }
    });
  }

  // Floating Action Buttons: Send RSVP Invite & Send Reminder to Checkbox-Selected Guests
  async function sendToSelectedGuests(mode) {
    if (batchRunning) return;
    const selected = allGuests.filter(g => selectedTokens.has(g.token || g.id) && g.phone);
    if (!selected.length) {
      showToast('Select at least 1 guest with a WhatsApp number using the checkboxes.');
      return;
    }

    const gw = await checkGateway();
    if (!gw.connected) {
      showAlert(actionStatus, `Cannot send: WhatsApp Gateway is "${gw.status}". Scan QR in OpenWA or wait for restriction to clear first.`, 'error');
      showToast(`WhatsApp is ${gw.status}`, 5000);
      return;
    }

    const isReminder = mode === 'reminder';
    const actionName = isReminder ? 'WhatsApp Reminder' : 'Personalized RSVP Invitation';
    if (!confirm(`Send ${actionName} to ${selected.length} selected guest(s) with 22–38s delay?`)) {
      return;
    }

    const requestId = globalThis.crypto?.randomUUID?.() || ('sel-rem-' + Date.now());
    const { sentCount, failedCount, skippedCount, stoppedReason } = await runPacedWaBatch({
      items: selected,
      label: isReminder ? 'Selected reminder' : 'Selected invite',
      sendOne: g => isReminder ? sendReminderForGuest(g, requestId) : sendInviteForGuest(g, false)
    });

    const extra = [failedCount ? `${failedCount} failed` : '', skippedCount ? `${skippedCount} not on WA` : ''].filter(Boolean).join(', ');
    const msg = stoppedReason
      ? `⚠️ ${stoppedReason} (${sentCount} sent before stop).`
      : `✓ Sent ${actionName} to ${sentCount} selected guest(s)` + (extra ? ` (${extra})` : '') + '.';
    showAlert(actionStatus, msg, stoppedReason ? 'error' : 'success');
    showToast(msg, 6000);
    await checkGateway();
    await loadDirectory();
  }

  if (floatSendRsvp) floatSendRsvp.addEventListener('click', () => sendToSelectedGuests('invite'));
  if (floatSendReminder) floatSendReminder.addEventListener('click', () => sendToSelectedGuests('reminder'));

  // Bulk Post-Wedding Thank-You Button (Paced Guest-by-Guest)
  if (btnThankYou) {
    btnThankYou.addEventListener('click', async () => {
      const attendedPending = allGuests.filter(g => g.attended && !g.postWeddingThankYouSent && g.phone);
      const confirmedPending = allGuests.filter(g => (g.rsvpStatus === 'Yes' || String(g.rsvpStatus).includes('قبول')) && !g.postWeddingThankYouSent && g.phone);

      let targets = attendedPending;
      if (!targets.length) {
        if (!confirmedPending.length) {
          showAlert(actionStatus, 'All attended/confirmed guests have already received their post-wedding thank-you, or none are marked yet.', 'error');
          showToast('No pending guests for post-wedding thank-you');
          return;
        }
        if (!confirm(`No guests are marked "Attended" yet. Send individual post-wedding thank-you WhatsApp to ${confirmedPending.length} RSVP-confirmed guest(s) with 12–20s delay?`)) {
          return;
        }
        targets = confirmedPending;
      } else {
        const note = Date.now() < WEDDING_OVER_TS ? ' (Note: Wedding date is 13 Jan 2027)' : '';
        if (!confirm(`Send individual post-wedding thank-you WhatsApp to ${targets.length} attended guest(s) with 12–20s delay?${note}`)) {
          return;
        }
      }

      const gw = await checkGateway();
      if (!gw.connected) {
        showAlert(actionStatus, `Cannot send: WhatsApp Gateway is ${gw.status}.`, 'error');
        return;
      }

      btnThankYou.disabled = true;
      btnThankYou.textContent = 'Sending Thank-Yous...';

      try {
        const { sentCount, failedCount, stoppedReason } = await runPacedWaBatch({
          items: targets,
          label: 'Sending thank-you',
          sendOne: g => {
            const token = g.token || g.id;
            return useSheetFallback
              ? callSheetApi(getSheetUrl(), { action: 'thank_guest', token })
              : hostRequest('thank-guest', {
                  method: 'POST',
                  body: JSON.stringify({ token, name: g.name, phone: g.phone })
                });
          }
        });
        const msg = stoppedReason
          ? `⚠️ ${stoppedReason} (${sentCount} sent).`
          : `✓ Individual post-wedding thank-you sent to ${sentCount} guest(s)` + (failedCount ? ` (${failedCount} failed)` : '') + '.';
        showAlert(actionStatus, msg, stoppedReason ? 'error' : 'success');
        showToast(msg, 5000);
        await loadDirectory();
      } catch (err) {
        showAlert(actionStatus, 'Thank-you error: ' + err.message, 'error');
        showToast('Error: ' + err.message, 5000);
      } finally {
        btnThankYou.disabled = false;
        btnThankYou.innerHTML = '<span>💐 Send Post-Wedding Thank-You (Manual)</span>';
      }
    });
  }

  // Automated Schedule Configuration
  async function loadSchedule() {
    const r1 = byId('sched-r1');
    const r2 = byId('sched-r2');
    const ty = byId('sched-ty');
    const hr = byId('sched-hour');
    const autoConf = byId('sched-auto-confirmed');
    if (!r1 || !r2 || !ty) return;
    try {
      const data = await callSheetApi(getSheetUrl(), { action: 'get_schedule' });
      if (data && data.schedule) {
        if (data.schedule.reminder1Date) r1.value = data.schedule.reminder1Date;
        if (data.schedule.reminder2Date) r2.value = data.schedule.reminder2Date;
        if (data.schedule.thankYouDate) ty.value = data.schedule.thankYouDate;
        if (hr && data.schedule.sendHour !== undefined) hr.value = String(data.schedule.sendHour);
        if (autoConf) autoConf.checked = Boolean(data.schedule.autoThankConfirmed);
      }
    } catch (_) {}
  }

  const btnSaveSched = byId('btn-save-schedule');
  if (btnSaveSched) {
    btnSaveSched.addEventListener('click', async () => {
      const schedStatus = byId('schedule-status');
      const r1 = byId('sched-r1')?.value;
      const r2 = byId('sched-r2')?.value;
      const ty = byId('sched-ty')?.value;
      const hr = byId('sched-hour')?.value || '9';
      const autoConf = byId('sched-auto-confirmed')?.checked ? 'true' : 'false';

      btnSaveSched.disabled = true;
      btnSaveSched.textContent = 'Saving...';
      try {
        const data = await callSheetApi(getSheetUrl(), {
          action: 'save_schedule',
          reminder1Date: r1,
          reminder2Date: r2,
          thankYouDate: ty,
          sendHour: hr,
          autoThankConfirmed: autoConf
        });
        if (!data.success) throw Error(data.error || 'Could not save schedule.');
        showAlert(schedStatus, `✓ Schedule saved! Reminders: ${r1} & ${r2} | Thank-You: ${ty} (${hr}:00 IST).`, 'success');
        showToast('✓ Automated schedule saved!');
      } catch (err) {
        showAlert(schedStatus, 'Schedule error: ' + err.message, 'error');
      } finally {
        btnSaveSched.disabled = false;
        btnSaveSched.textContent = '💾 Save Schedule';
      }
    });
  }

  // Mount Bulk Excel / CSV Importer
  function initBulkImporter() {
    const mountEl = byId('guest-import');
    if (!mountEl || !window.WeddingGuestImport) return;
    window.WeddingGuestImport.mount(mountEl, {
      getGuests: async () => {
        try {
          const data = await fetchGuests();
          if (Array.isArray(data.guests)) allGuests = data.guests;
        } catch (_) {}
        return allGuests;
      },
      createGuest: async guest => {
        const res = await createOrUpdateGuest({ ...guest, importOnly: true }, false);
        const link = res.url || (res.guest?.token ? getCleanInviteUrl(res.guest.token) : '');
        const waStatus = res.status || res.messageStatus || 'Sent';
        return {
          message: res.skipped ? 'Already in the guest directory.' : waStatus.startsWith('Queued') ? 'Saved. WhatsApp invitation queued.' : waStatus === 'Failed'
            ? `Saved (${link}) — WhatsApp failed, click Invite in table`
            : `Sent ✓ (${link})`
        };
      },
      onComplete: async () => {
        await loadDirectory();
        showToast('✓ Bulk guest import finished!');
      }
    });
  }

  async function initConnection() {
    updateSiteBadge();
    updateDownloadLinks();
    checkGateway();
    loadSchedule();
    await loadDirectory();
  }

  initBulkImporter();
  initConnection();
  setInterval(checkGateway, 25000);
})();
