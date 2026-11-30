const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('C:/Users/Admin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = process.cwd();
const site = 'https://invitation.test';
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
(async()=>{
 const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu']});
 try {
  const errors=[];
  async function open(viewport, config={}) {
   const page=await browser.newPage({viewport,...config});
   page.on('pageerror',e=>errors.push(String(e)));
   await page.route('**/*', async r=>{
    const u=new URL(r.request().url());
    assert.equal(u.origin,site,'Unexpected network request');
    assert.equal(u.pathname,'/','Guest preview requested an external asset');
    return r.fulfill({body:fs.readFileSync(path.join(root,'Qusai-Zainab-Invitation-Preview.html')),contentType:'text/html; charset=utf-8'});
   });
   await page.goto(site+'/?to=Fatema+Family&g=3&l=4');
   await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].map(i=>i.decode()));
    const arabic = [...document.fonts].find(f=>f.family.includes('Kanz'));
    if(!arabic || arabic.status!=='loaded') throw Error('Arabic font failed to load');
    const edges=getComputedStyle(document.querySelector('.stationery-edges')).backgroundImage;
    if((edges.match(/data:image\/webp;base64,/g)||[]).length!==2) throw Error('Missing embedded floral corner');
   });
   return page;
  }
  for(const viewport of [{width:390,height:844},{width:1600,height:765}]){
   const p=await open(viewport);
   assert.equal(await p.locator('h1').innerText(),'Wedding Invitation');
   assert.equal(await p.locator('#story-guest-name').innerText(),'Fatema Family');
   const st=p.locator('.story-stage'), logo=p.locator('.name-reveal');
   const height=await st.evaluate(el=>el.clientHeight);
   const travel=await p.locator('.scroll-story').evaluate(el=>el.offsetHeight)-height;
   const move=async y=>{await p.evaluate(y=>scrollTo(0,y),y);await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));};
   for(const [fraction,opening] of [[0,true],[.54,false],[.96,false],[.49,false],[0,true]]){
    await move(Math.round(travel*fraction));
    assert.ok(Math.abs((await st.boundingBox()).y)<1);
    const opacity=Number(await logo.evaluate(el=>getComputedStyle(el).opacity));
    if(fraction===.96) assert.equal(opacity,1);
    if(opening) assert.equal(opacity,0);
   }
   await move(travel+height/2);
   assert.ok(Math.abs((await p.locator('#invitation-details').boundingBox()).y-height/2)<2);
   assert.equal(await p.locator('.printed-card,.card-original,[src*="invitation_card"],[href*="invitation_card"]').count(),0);
   await move(0);
   await p.locator('.open-cue').click();
   await p.waitForFunction(()=>document.activeElement?.id==='invitation-details',{},{timeout:11000});
   assert.ok(Math.abs((await p.locator('#invitation-details').boundingBox()).y)<2);
   assert.equal(await p.locator('#rsvp-ladies').inputValue(),'4');
   console.log('Opening, reversible logo reveal, contiguous live text and autoplay verified at',viewport);
   await p.close();
  }
  for(const config of [{reducedMotion:'reduce'},{javaScriptEnabled:false}]){
   const p=await open({width:390,height:844},config);
   assert.equal(await p.locator('.name-reveal').evaluate(e=>getComputedStyle(e).opacity),'1');
   await p.locator('.open-cue').click();
   assert.ok(Math.abs((await p.locator('#invitation-details').boundingBox()).y)<2);
   await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Reduced motion and no-JavaScript verified.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
