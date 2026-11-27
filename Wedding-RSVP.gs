// Paste into Code.gs in the wedding spreadsheet. See SETUP at the end.
const WEDDING = {
  book: '1YYw743wlpqMC51LZeq349Gia0wmdMmLfJLasjW9QPI8',
  artwork: '1Qa5k7v6zF4w87gLEiD_CVNalq_cDAj9t',
  instance: 'e602dbbd-ac7e-42db-81f5-0a18bd7cb75f',
  tab: 'Wedding RSVPs',
  day: '2027-01-13',
  zone: 'Asia/Kolkata',
  event: 'Wednesday, 13 January 2027 at 7:15 PM, H.K. Bethak, Begumpura'
};
const COLUMNS = ['Family name','WhatsApp number','Invited gents','Invited ladies','RSVP',
  'Reply name','Attending gents','Attending ladies','Wishes','Last updated (IST)',
  'Invitation message','Latest thank-you','Morning reminder','Private invitation ID','Revision','Message queue'];
const COL = {name:0, phone:1, g:2, l:3, attending:4, reply:5, rg:6, rl:7, note:8, updated:9,
  sent:10, thanked:11, reminded:12, token:13, revision:14, queue:15};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Wedding').addItem('Create invitation', 'showWeddingAdmin_')
    .addItem('Download Excel guest list', 'showExcelLink_').addToUi();
}

function setupWedding() {
  const who = Session.getActiveUser().getEmail();
  if (!who || who !== Session.getEffectiveUser().getEmail()) throw Error('Run setup from the spreadsheet owner’s script editor.');
  withLock_(() => {
    const book = SpreadsheetApp.openById(WEDDING.book);
    const tab = book.getSheetByName(WEDDING.tab) || book.insertSheet(WEDDING.tab);
    if (!tab.getLastRow()) {
      tab.getRange(1,1,1,COLUMNS.length).setValues([COLUMNS]);
      tab.getRange(1,1,1,COLUMNS.length).setBackground('#60395c').setFontColor('#ffffff').setFontWeight('bold');
      tab.setFrozenRows(1);
      tab.setColumnWidths(1,2,175);
      tab.setColumnWidths(10,4,160);
      tab.hideColumns(14,3);
    } else { checkHeaders_(tab); }
    if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction()==='processWeddingMessages_')) {
      ScriptApp.newTrigger('processWeddingMessages_').timeBased().everyMinutes(5).create();
    }
  });
  onOpen();
}

function checkHeaders_(tab) {
  if (!tab || JSON.stringify(tab.getRange(1,1,1,COLUMNS.length).getValues()[0]) !== JSON.stringify(COLUMNS))
    throw Error('Run setupWedding and check the Wedding RSVPs column headings.');
  return tab;
}
function tab_() { return checkHeaders_(SpreadsheetApp.openById(WEDDING.book).getSheetByName(WEDDING.tab)); }
function withLock_(work) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return work(); } finally { try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); } }
}
function nowText_() { return Utilities.formatDate(new Date(),WEDDING.zone,'yyyy-MM-dd HH:mm:ss'); }
function number_(value) {
  if (!Number.isInteger(value) || value<0 || value>25) throw Error('Enter whole guest counts from 0 to 25.');
  return value;
}
function text_(value, limit, required) {
  if (typeof value !== 'string' || value.length>limit || (required && !value.trim())) throw Error('Please check the name and wishes fields.');
  return value.trim();
}
function phone_(value) {
  let n=String(value || '').replace(/[\s()-]/g,'');
  if (/^[6-9]\d{9}$/.test(n)) n='91'+n;
  n=n.replace(/^\+/,'');
  if (!/^[1-9]\d{7,14}$/.test(n)) throw Error('Enter a valid WhatsApp number with its country code.');
  return '+'+n;
}
function writeRow_(sheet, index, row) {
  const cells=row.map(v=>typeof v==='string' && /^[=+@'-]/.test(v) ? "'"+v : v);
  sheet.getRange(index,1,1,COLUMNS.length).setValues([cells]);
}
function locate_(sheet, token) {
  if (!/^[a-f0-9]{64}$/.test(token || '') || sheet.getLastRow()<2) throw Error('Invalid invitation link.');
  const found=sheet.getRange(2,COL.token+1,sheet.getLastRow()-1,1).createTextFinder(token).matchEntireCell(true).findNext();
  if (!found) throw Error('Invitation not found.');
  const idx=found.getRow();
  return {idx,row:sheet.getRange(idx,1,1,COLUMNS.length).getValues()[0]};
}
function link_(token) {
  const url=ScriptApp.getService().getUrl();
  if (!url || !url.endsWith('/exec')) throw Error('Deploy as a web app first, then reopen the Wedding menu.');
  return url+'?invite='+token;
}
function showExcelLink_() {
  const url='https://docs.google.com/spreadsheets/d/'+WEDDING.book+'/export?format=xlsx';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput('<p><a target="_blank" href="'+url+'">Download current Excel workbook</a></p>').setHeight(80),'Guest list');
}
function showWeddingAdmin_() {
  const key=Utilities.getUuid()+Utilities.getUuid();
  CacheService.getScriptCache().put('host:'+key,'1',1800);
  const html='<style>body{font:15px system-ui;color:#462940;padding:12px}label{display:block;margin:12px 0}input,button{font:inherit;padding:7px;width:95%}button{color:white;background:#684260;border:0;border-radius:6px}a{overflow-wrap:anywhere}</style>'+
    '<form id="form"><label>Guest / family name<input name="family" required maxlength="100"></label>'+
    '<label>WhatsApp number<input name="phone" type="tel" placeholder="+91…" required></label>'+
    '<label>Gents invited<input name="g" type="number" min="0" max="25" value="2" required></label>'+
    '<label>Ladies invited<input name="l" type="number" min="0" max="25" value="2" required></label>'+
    '<button>Save and send invitation</button></form><p id="status" role="status"></p><a id="link" target="_blank"></a>'+
    '<script>document.querySelector("form").onsubmit=function(e){e.preventDefault();const f=this.elements,b=this.querySelector("button"),s=document.querySelector("#status"),a=document.querySelector("#link");b.disabled=true;s.textContent="Saving…";a.textContent="";google.script.run.withFailureHandler(err=>{s.textContent=err.message;b.disabled=false}).withSuccessHandler(v=>{s.textContent="Saved. WhatsApp: "+v.status;a.href=v.url;a.textContent="Open personal invitation";b.disabled=false}).createWeddingInvite('+JSON.stringify(key)+',{name:f.family.value,phone:f.phone.value,g:+f.g.value,l:+f.l.value})}</script>';
  SpreadsheetApp.getUi().showSidebar(HtmlService.createHtmlOutput(html).setTitle('Create wedding invitation'));
}
function addMessage_(row, type, text, suffix) {
  const queue=JSON.parse(row[COL.queue] || '[]');
  queue.push({id:row[COL.token]+'-'+suffix,type,text,first:0,next:0,tries:0});
  row[COL.queue]=JSON.stringify(queue);
  row[COL[type]]='Queued';
}
function createWeddingInvite(hostKey, details) {
  if (typeof hostKey!=='string' || !CacheService.getScriptCache().get('host:'+hostKey)) throw Error('Reopen the Wedding menu to create an invitation.');
  gateway_();
  const name=text_(details.name,100,true), phone=phone_(details.phone), g=number_(details.g), l=number_(details.l);
  if (!(g+l)) throw Error('Invite at least one person.');
  return withLock_(()=>{
    const sheet=tab_(), records=sheet.getDataRange().getValues();
    const old=records.slice(1).find(r=>String(r[COL.phone])===phone);
    if (old) {
      if (old[COL.name]!==name || old[COL.g]!==g || old[COL.l]!==l) throw Error('An invitation already exists for this number with different details.');
      return {url:link_(old[COL.token]),status:old[COL.sent]};
    }
    const token=(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');
    const url=link_(token);
    const row=[name,phone,g,l,'Pending','','','','',nowText_(),'','','',token,0,'[]'];
    addMessage_(row,'sent','Dear '+name+',\nYou are warmly invited to the wedding of Mulla Qusai and Zainab.\n'+
      WEDDING.event+'.\nYour invitation is for '+g+' gents and '+l+' ladies.\nView your invitation and RSVP here: '+url,'invite');
    writeRow_(sheet,sheet.getLastRow()+1,row);
    return {url,status:'Queued'};
  });
}
function readWeddingInvite(token) {
  const r=locate_(tab_(),token).row;
  return {name:r[0],g:r[2],l:r[3],attendance:r[4],reply_name:r[5],rg:r[6]===''?null:r[6],
          rl:r[7]===''?null:r[7],note:r[8],revision:r[14]};
}
function saveWeddingReply(token, data) {
  const name=text_(data.name,100,true), note=text_(data.message,1500,false), yes=data.attending==='Yes';
  if (!yes && data.attending!=='No') throw Error('Choose whether you will attend.');
  const g=yes?number_(data.gents):0,l=yes?number_(data.ladies):0;
  return withLock_(()=>{
    const sheet=tab_(), {idx,row}=locate_(sheet,token);
    if (yes && (!(g+l) || g>row[2] || l>row[3])) throw Error('Choose counts within the invitation.');
    const fields=[data.attending,name,g,l,note];
    if (JSON.stringify(row.slice(4,9))===JSON.stringify(fields)) return {revision:row[14],saved:true};
    if (data.revision!==row[14]) throw Error('Your RSVP changed in another tab. Refresh before saving.');
    row.splice(4,5,...fields);
    row[9]=nowText_();
    row[14]++;
    addMessage_(row,'thanked','Shukran, '+name+'! We received your RSVP for Qusai and Zainab’s wedding. '+
      (yes?'Confirmed: '+g+' gents and '+l+' ladies. We look forward to seeing you!':'We will miss you and appreciate your duas.'),'reply-'+row[14]);
    writeRow_(sheet,idx,row);
    return {revision:row[14],saved:true};
  });
}
function doGet(e) {
  const token=(e.parameter || {}).invite;
  if (!token) return HtmlService.createHtmlOutput('Please open your personal wedding invitation link.');
  readWeddingInvite(token);
  const page=DriveApp.getFileById(WEDDING.artwork).getBlob().getDataAsString('UTF-8');
  const boot='<script>window.weddingAppsScriptInvite='+JSON.stringify(token)+';</script>';
  return HtmlService.createHtmlOutput(page.replace('</head>',boot+'</head>')).setTitle('Qusai & Zainab · Wedding invitation')
    .addMetaTag('viewport','width=device-width, initial-scale=1');
}
function gateway_() {
  const props=PropertiesService.getScriptProperties(), key=props.getProperty('OPENWA_API_KEY'),
        origin=(props.getProperty('OPENWA_BASE_URL') || '').replace(/\/+$/,'');
  if (!key || !/^https:\/\/[a-z\d.:-]+$/i.test(origin)) throw Error('Set OPENWA_API_KEY and the HTTPS gateway origin in Script Properties.');
  return {key,url:origin+'/api/sessions/'+WEDDING.instance+'/messages/send-text'};
}
function inMorning_(date) {
  const stamp=Utilities.formatDate(date,WEDDING.zone,'yyyy-MM-dd HH');
  return stamp.slice(0,10)===WEDDING.day && +stamp.slice(-2)>=9 && +stamp.slice(-2)<12;
}
function claimNext_(sheet, date) {
  const records=sheet.getDataRange().getValues(), now=date.getTime(), morning=inMorning_(date);
  for (let i=1;i<records.length;i++) {
    const row=records[i];
    if (!row[COL.token]) continue;
    if (morning && row[COL.attending]!=='No' && !row[COL.reminded]) {
      addMessage_(row,'reminded','Good morning, '+row[0]+'! Today is Qusai and Zainab’s wedding at 7:15 PM, H.K. Bethak, Begumpura. Your invitation: '+link_(row[13]),'morning');
      writeRow_(sheet,i+1,row);
    }
    const queue=JSON.parse(row[15] || '[]'), job=queue[0];
    if (!job || job.next>now) continue;
    if ((job.type==='reminded' && (!morning || row[4]==='No')) || (job.first && now-job.first>=23*3600000)) {
      row[COL[job.type]]=job.type==='reminded' && (!morning || row[4]==='No')?'Skipped':'Check gateway';
      queue.shift();row[15]=JSON.stringify(queue);writeRow_(sheet,i+1,row);
      continue;
    }
    job.first=job.first||now;job.tries++;job.next=now+10*60000;
    row[15]=JSON.stringify(queue);writeRow_(sheet,i+1,row);
    return {job,token:row[13],phone:row[1]};
  }
  return null;
}
function processWeddingMessages_() {
  const gateway=gateway_(), end=Date.now()+200000, sheet=tab_();
  for (let n=0;n<40 && Date.now()<end;n++) {
    const task=withLock_(()=>claimNext_(sheet,new Date()));
    if (!task) break;
    const job=task.job;
    let status='Retry pending';
    try {
      const response=UrlFetchApp.fetch(gateway.url,{method:'post',contentType:'application/json',muteHttpExceptions:true,followRedirects:false,
        headers:{'X-API-Key':gateway.key,'Idempotency-Key':job.id},
        payload:JSON.stringify({chatId:task.phone.slice(1)+'@c.us',text:job.text})});
      const code=response.getResponseCode();
      if (code>=200 && code<300 && JSON.parse(response.getContentText()).messageId) status='Accepted by gateway';
      else if (code<500 && ![408,409,429].includes(code)) status='Check gateway (HTTP '+code+')';
    } catch (_) { /* The same message ID is reused after an uncertain response. */ }
    withLock_(()=>{
      const {idx,row}=locate_(sheet,task.token), queue=JSON.parse(row[15]), current=queue[0];
      if (!current || current.id!==job.id || current.tries!==job.tries) return;
      if (status==='Retry pending') current.next=Date.now()+Math.min(60,Math.pow(2,Math.min(6,current.tries)))*60000;
      else queue.shift();
      row[COL[job.type]]=queue.some(m=>m.type===job.type && m.id!==job.id)?'Queued':status;
      row[15]=JSON.stringify(queue);writeRow_(sheet,idx,row);
    });
  }
}
// SETUP: paste this whole file into the bound Apps Script project.
// Project Settings > Script Properties: OPENWA_BASE_URL (your gateway's HTTPS origin),
// OPENWA_API_KEY (private operator key). The instance, sheet and invitation artwork are preset.
// Run setupWedding as the sheet owner and authorize. Deploy > New deployment > Web app:
// execute as Me, access Anyone. Reload the sheet and choose Wedding > Create invitation.
// The trigger checks queued sends every five minutes. Use OpenWA v0.25+ for idempotent retries.
