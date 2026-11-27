/* Run setupWeddingSheet once in Google Apps Script while signed into the owner's account.
   A repeated setup uses the same spreadsheet. The backend posts signed row updates. */
const WEDDING_BOOK_ID = '1YYw743wlpqMC51LZeq349Gia0wmdMmLfJLasjW9QPI8';
const HEADERS = ['Invitation ID','Guest / family','WhatsApp','Invited gents','Invited ladies',
  'RSVP','Reply from','Attending gents','Attending ladies','Wishes','Created (IST)','Updated (IST)','Revision'];

function setupWeddingSheet() {
  const book = SpreadsheetApp.openById(WEDDING_BOOK_ID);
  const sheet = book.getSheetByName('Invitations') || book.insertSheet('Invitations');
  if (sheet.getLastRow() && JSON.stringify(sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0]) !== JSON.stringify(HEADERS)) {
    throw Error('An Invitations tab with other columns already exists. Rename that tab before setup.');
  }
  if (!sheet.getLastRow()) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1,1,1,HEADERS.length).setBackground('#60395c').setFontColor('#ffffff').setFontWeight('bold');
    sheet.setColumnWidth(2,200);
    sheet.setColumnWidth(3,150);
    sheet.hideColumns(1);
  }
  console.log(book.getUrl());
}

function doPost(event) {
  const output = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('WEDDING_SHEET_SECRET');
  const lock = LockService.getScriptLock();
  try {
    if (!key || key.length < 20) return output({error:'Configuration required'});
    const envelope = JSON.parse(event.postData.contents);
    const mac = Utilities.computeHmacSha256Signature(envelope.body, key, Utilities.Charset.UTF_8);
    const expected = mac.map(byte => ('0' + ((byte + 256) % 256).toString(16)).slice(-2)).join('');
    if (expected !== envelope.signature) return output({error:'Unauthorized'});
    const data = JSON.parse(envelope.body);
    if (!Number.isFinite(data.issued) || Math.abs(Date.now()/1000-data.issued)>300 || !Array.isArray(data.rows) || data.rows.length>50)
      return output({error:'Invalid batch'});
    lock.waitLock(20000);
    const sheet = SpreadsheetApp.openById(WEDDING_BOOK_ID).getSheetByName('Invitations');
    const records = sheet.getDataRange().getValues();
    if (JSON.stringify(records[0]) !== JSON.stringify(HEADERS)) throw Error('Unexpected spreadsheet columns');
    const indices = new Map(records.slice(1).map((r,i) => [r[0],{row:i+2,revision:r[12]}]));
    for (const row of data.rows) {
      if (row.length !== HEADERS.length || !/^[a-f0-9]{64}$/.test(row[0])) throw Error('Invalid row');
      const existing = indices.get(row[0]);
      if (existing && existing.revision >= row[12]) continue;
      const target = existing ? existing.row : sheet.getLastRow()+1;
      const safe = row.map(value => typeof value === 'string' && /^[=+@\-]/.test(value) ? "'" + value : value ?? '');
      sheet.getRange(target,1,1,safe.length).setValues([safe]);
      indices.set(row[0],{row:target,revision:row[12]});
    }
    SpreadsheetApp.flush();
    return output({saved:data.rows.length});
  } catch (err) { return output({error:'Spreadsheet write failed'}); }
  finally { if (lock.hasLock()) lock.releaseLock(); }
}
