/* Bulk invitations. The spreadsheet is read locally; only approved guest rows are submitted. */
(() => {
  'use strict';
  const zipReaderUrl = new URL('vendor/jszip.min.js', document.currentScript.src).href;
  const fields = {
    name: ['name', 'guest', 'guestname', 'familyname', 'guestfamily', 'guestfamilyname'],
    phone: ['phone', 'phonenumber', 'mobile', 'mobilenumber', 'whatsapp', 'whatsappnumber', 'whatsappphone', 'whatsappphonenumber'],
    gents: ['gents', 'invitedgents', 'gentsinvited', 'gentscount'],
    ladies: ['ladies', 'invitedladies', 'ladiesinvited', 'ladiescount']
  };
  const maxFileSize = 10 * 1024 * 1024;
  const maxXmlSize = 24 * 1024 * 1024;

  function phoneKey(value) {
    const raw = String(value ?? '').trim().replace(/^'(?=\+?\d)/, '').replace(/[\s()-]/g, '');
    if (/^0[6-9]\d{9}$/.test(raw)) return '+91' + raw.slice(1);
    if (/^[6-9]\d{9}$/.test(raw)) return '+91' + raw;
    const withCode = raw.replace(/^00/, '+');
    return /^\+?[1-9]\d{7,14}$/.test(withCode) ? '+' + withCode.replace(/^\+/, '') : '';
  }

  function parseCsv(source) {
    const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const firstLine = text.trimStart().split('\n')[0];
    const delimiter = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
    const rows = [];
    let cells = [], value = '', quoted = false, closedQuote = false, line = 1, rowLine = 1;
    function endCell() { cells.push(value); value = ''; closedQuote = false; }
    function endRow() { endCell(); rows.push({number: rowLine, cells}); cells = []; rowLine = line + 1; }
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { value += '"'; i++; }
        else if (c === '"') { quoted = false; closedQuote = true; }
        else value += c;
      } else if (c === delimiter) endCell();
      else if (c === '\n') endRow();
      else if (c === '"' && !value && !closedQuote) quoted = true;
      else if (closedQuote && /\s/.test(c)) continue;
      else if (closedQuote || c === '"') throw Error('Check the quotation marks on CSV line ' + line + '.');
      else value += c;
      if (c === '\n') line++;
    }
    if (quoted) throw Error('An opening quote on CSV line ' + rowLine + ' is missing its closing quote.');
    if (cells.length || value.length || closedQuote) endRow();
    return rows;
  }

  let zipReader;
  function loadZipReader() {
    if (window.JSZip) return Promise.resolve(window.JSZip);
    if (!zipReader) zipReader = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = zipReaderUrl;
      script.onload = () => resolve(window.JSZip);
      script.onerror = () => { zipReader = null; reject(Error('Could not load the Excel reader. Refresh and try again.')); };
      document.head.append(script);
    });
    return zipReader;
  }
  const nodes = (root, tag) => [...root.getElementsByTagNameNS('*', tag)];
  function partPath(parent, target) {
    const path = new URL(target, 'https://workbook.local/' + parent);
    return path.origin === 'https://workbook.local' ? decodeURIComponent(path.pathname.slice(1)) : '';
  }
  async function xml(zip, path) {
    const file = zip.file(path);
    if (!file) throw Error('The workbook is missing a required part. Save it again as an .xlsx file.');
    if (file._data?.uncompressedSize > maxXmlSize) throw Error('This worksheet is too large. Split the guest list into smaller sheets.');
    const content = await file.async('string');
    if (content.length > maxXmlSize || /<!DOCTYPE/i.test(content)) throw Error('Unsupported workbook XML.');
    const doc = new DOMParser().parseFromString(content, 'application/xml');
    if (nodes(doc, 'parsererror').length) throw Error('The workbook contains unreadable XML.');
    return doc;
  }
  function textRuns(element) {
    return nodes(element, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  }
  async function xlsxSheets(file) {
    const Zip = await loadZipReader();
    const zip = await Zip.loadAsync(await file.arrayBuffer());
    const rootRels = nodes(await xml(zip, '_rels/.rels'), 'Relationship');
    const book = rootRels.find(r => r.getAttribute('Type').endsWith('/officeDocument'));
    if (!book) throw Error('This file is not an Excel workbook.');
    const bookPath = partPath('', book.getAttribute('Target'));
    const slash = bookPath.lastIndexOf('/') + 1;
    const relPath = bookPath.slice(0, slash) + '_rels/' + bookPath.slice(slash) + '.rels';
    const rels = nodes(await xml(zip, relPath), 'Relationship').filter(r => r.getAttribute('TargetMode') !== 'External');
    const sharedRel = rels.find(r => r.getAttribute('Type').endsWith('/sharedStrings'));
    const strings = sharedRel ? nodes(await xml(zip, partPath(bookPath, sharedRel.getAttribute('Target'))), 'si').map(textRuns) : [];
    const sheets = nodes(await xml(zip, bookPath), 'sheet');
    return sheets.flatMap(sheet => {
      const id = [...sheet.attributes].find(a => a.localName === 'id')?.value;
      const rel = rels.find(r => r.getAttribute('Id') === id && r.getAttribute('Type').endsWith('/worksheet'));
      if (!rel) return [];
      return [{name: sheet.getAttribute('name'), rows: async () => {
        const doc = await xml(zip, partPath(bookPath, rel.getAttribute('Target')));
        return nodes(doc, 'row').map((row, i) => {
          const cells = [];
          for (const cell of nodes(row, 'c')) {
            const ref = cell.getAttribute('r')?.match(/^([A-Z]+)\d+$/);
            const column = ref ? [...ref[1]].reduce((n,c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : cells.length;
            if (column < 0 || column > 16383) throw Error('Invalid column reference in workbook.');
            const t = cell.getAttribute('t');
            const v = nodes(cell, 'v')[0]?.textContent || '';
            cells[column] = t === 's' ? strings[Number(v)] || '' : t === 'inlineStr' ? textRuns(cell) : v;
          }
          return {number: Number(row.getAttribute('r')) || i + 1, cells};
        });
      }}];
    });
  }
  function prepare(rows, guests) {
    const nonempty = rows.filter(row => row.cells.some(value => String(value ?? '').trim()));
    const [header, ...data] = nonempty;
    if (!header) throw Error('The sheet is empty.');
    const columns = {};
    header.cells.forEach((value, i) => {
      const key = String(value).toLowerCase().replace(/[^a-z]/g, '');
      const match = Object.keys(fields).find(f => fields[f].includes(key));
      if (!match) return;
      if (match in columns) throw Error('The sheet has two columns for ' + match + '. Keep one and upload again.');
      columns[match] = i;
    });
    const missing = Object.keys(fields).filter(f => !(f in columns));
    if (missing.length) throw Error('Missing column' + (missing.length > 1 ? 's' : '') + ' in the first row: ' + missing.join(', ') + '.');
    const known = new Set(guests.map(g => phoneKey(g.phone)));
    const seen = new Set();
    return data.map(({number, cells}) => {
      const value = f => String(cells[columns[f]] ?? '').trim();
      const guest = {name:value('name'), phone:phoneKey(value('phone')), gents:value('gents'), ladies:value('ladies')};
      let reason = '';
      if (!guest.name || guest.name.length > 100) reason = 'Enter a name of 1–100 characters.';
      else if (!guest.phone) reason = 'Check the WhatsApp number and country code.';
      else if (![guest.gents, guest.ladies].every(v => /^\d+$/.test(v) && Number(v) <= 25)) reason = 'Gents and ladies must each be a whole number from 0 to 25.';
      else if (Number(guest.gents) + Number(guest.ladies) < 1) reason = 'At least 1 guest (Gents or Ladies) is required.';
      else if (known.has(guest.phone)) reason = 'Already in the guest directory.';
      else if (seen.has(guest.phone)) reason = 'Repeated number in this file.';
      if (!reason) {
        seen.add(guest.phone);
        guest.gents = Number(guest.gents);
        guest.ladies = Number(guest.ladies);
      }
      return {number, guest, displayPhone: guest.phone || value('phone'), ready: !reason, status: reason || 'Ready'};
    });
  }
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function mount(container, {getGuests, createGuest, onComplete}) {
    container.classList.add('box-card');
    const title = el('h2', 'Import guest list');
    const hint = el('p', 'Upload Excel (.xlsx) or CSV with Name, Phone, Gents and Ladies columns. Use a country code for international numbers.');
    const file = el('input'); file.type = 'file'; file.accept = '.xlsx,.csv'; file.setAttribute('aria-label', 'Guest spreadsheet');
    const template = el('a', 'Download CSV template', 'btn btn-sm');
    template.download = 'guest-import-template.csv';
    template.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFFName,Phone,Gents,Ladies\r\n');
    const sheetLabel = el('label', 'Worksheet '), sheet = el('select');
    sheetLabel.append(sheet); sheetLabel.hidden = true;
    const summary = el('p'); summary.setAttribute('role','status');
    const wrap = el('div'); wrap.style.cssText = 'overflow:auto;max-height:18rem';
    const send = el('button', 'Create & send invitations', 'btn btn-send-wa');
    send.type = 'button'; send.hidden = true; send.style.display = 'none';
    const controls = el('div'); controls.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;gap:.75rem;margin:.75rem 0';
    controls.append(file, template, sheetLabel);
    container.replaceChildren(title, hint, controls, summary, wrap, send);
    let sheets = [], items = [], busy = false, change = 0;
    function showSend(show) { send.hidden = !show; send.style.display = show ? '' : 'none'; }
    function render() {
      const table = el('table'), head = el('thead'), row = el('tr'), body = el('tbody');
      for (const label of ['Row','Name','WhatsApp','Gents','Ladies','Status']) row.append(el('th',label));
      head.append(row);
      for (const item of items) {
        const tr = el('tr');
        for (const text of [item.number,item.guest.name,item.displayPhone,item.guest.gents,item.guest.ladies]) tr.append(el('td',text));
        item.statusCell = el('td',item.status); tr.append(item.statusCell); body.append(tr);
      }
      table.append(head,body); wrap.replaceChildren(table);
    }
    async function load(reset) {
      if (busy) return;
      const request = ++change;
      items = []; wrap.replaceChildren(); showSend(false);
      summary.textContent = 'Reading guest list…';
      try {
        if (reset) {
          sheets = []; sheetLabel.hidden = true; sheet.replaceChildren();
          const upload = file.files[0];
          if (!upload) { summary.textContent = ''; return; }
          if (upload.size > maxFileSize) throw Error('Choose a guest list smaller than 10 MB.');
          let choices;
          if (/\.xlsx$/i.test(upload.name)) choices = await xlsxSheets(upload);
          else if (/\.csv$/i.test(upload.name)) choices = [{name:'CSV',rows:async () => parseCsv(await upload.text())}];
          else throw Error('Choose an .xlsx workbook or a .csv file.');
          if (request !== change) return;
          if (!choices.length) throw Error('This workbook has no worksheets.');
          sheets = choices;
          sheets.forEach((s,i) => {const option=el('option',s.name);option.value=i;sheet.append(option);});
          sheetLabel.hidden = sheets.length < 2;
        }
        const [rows, guests] = await Promise.all([sheets[Number(sheet.value)].rows(), getGuests()]);
        if (request !== change) return;
        items = prepare(rows, guests); render();
        const count = items.filter(i => i.ready).length;
        summary.textContent = count + ' ready · ' + (items.length-count) + ' skipped. Each new guest will receive their own invitation link.';
        send.textContent = 'Create & send ' + count + (count === 1 ? ' invitation' : ' invitations');
        showSend(count > 0);
      } catch (e) { if (request === change) summary.textContent = e.message; }
    }
    file.addEventListener('change', () => load(true));
    sheet.addEventListener('change', () => load(false));
    send.addEventListener('click', async () => {
      if (busy) return;
      busy = true; file.disabled = sheet.disabled = send.disabled = true;
      const ready = items.filter(i => i.ready);
      let completed = 0, failed = 0, skipped = 0, sentSincePause = 0;
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      try {
        const existing = new Set((await getGuests()).map(g => phoneKey(g.phone)));
        for (let idx = 0; idx < ready.length; idx++) {
          const item = ready[idx];
          if (existing.has(item.guest.phone)) { item.statusCell.textContent = 'Already in the guest directory.'; skipped++; continue; }
          summary.textContent = `Sending individual invite ${idx + 1} of ${ready.length}… Keep this page open (anti-ban protection active).`;
          try {
            const result = await createGuest(item.guest);
            item.statusCell.textContent = result?.message || 'Created. Check the directory for WhatsApp status.';
            completed++;
            sentSincePause++;
          } catch (e) {
            item.statusCell.textContent = e.message || 'Could not confirm the result. Check the guest directory.';
            failed++;
          }
          // Anti-ban human-like pacing between individual messages (never broadcast)
          if (idx < ready.length - 1) {
            let delayMs = 4500 + Math.floor(Math.random() * 3000);
            if (sentSincePause > 0 && sentSincePause % 15 === 0) {
              delayMs = 20000;
              summary.textContent = `Sent ${completed} of ${ready.length} · Cooling down 20s to protect your WhatsApp account…`;
            } else {
              summary.textContent = `Sent ${completed} of ${ready.length} · Waiting ${Math.round(delayMs / 1000)}s anti-ban delay before next individual invite…`;
            }
            await sleep(delayMs);
          }
        }
        showSend(false);
        summary.textContent = 'Import finished. ' + completed + ' individual invites processed, ' + failed + ' need review, ' + (items.length - ready.length + skipped) + ' skipped.';
        file.value = '';
        if (onComplete) await onComplete();
      } catch (e) { summary.textContent = e.message || 'Could not refresh the guest directory.'; }
      finally { busy = false; file.disabled = sheet.disabled = send.disabled = false; }
    });
  }
  window.WeddingGuestImport = {mount};
})();
