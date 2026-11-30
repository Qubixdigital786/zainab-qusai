const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('C:/Users/Admin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu']});
 try {
  for(const [name,width,height] of [['desktop',1584,766],['phone',390,844],['small',320,568]]){
   const page=await browser.newPage({viewport:{width,height}});
   const errors=[];const local=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.hostname!=='wedding.test') return route.abort();
    local.push(u.pathname);
    const f=path.join(process.cwd(),u.pathname==='/'?'index.html':u.pathname);
    const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
    return route.fulfill({body:fs.readFileSync(f),contentType:types[path.extname(f)]});
   });
   await page.goto('https://wedding.test/?to=Fatema+Family&g=3&l=4#invitation-details');
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForFunction(()=>Math.abs(document.querySelector('#invitation-details').getBoundingClientRect().top)<2);
   await page.screenshot({path:'.invite-work/stationery-'+name+'.jpg',type:'jpeg',quality:83});
   const details=page.locator('#invitation-details');
   assert.equal(await details.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(244, 234, 241)');
   assert.equal(await page.locator('#sacred-raza .bismillah-txt').evaluate(e=>getComputedStyle(e).color),'rgb(96, 57, 92)');
   assert.ok(await page.locator('html').evaluate(e=>e.scrollWidth<=innerWidth));
   await page.locator('#rsvp').scrollIntoViewIfNeeded();
   await page.locator('#rsvp-ladies').scrollIntoViewIfNeeded();
   await page.locator('[data-target="rsvp-ladies"][data-step="1"]').click();
   assert.equal(await page.locator('#rsvp-ladies').inputValue(),'5');
   assert.ok(Math.abs(await page.locator('.stationery-edges').evaluate(e=>e.getBoundingClientRect().top))<1.5);
   await page.screenshot({path:'.invite-work/stationery-rsvp-'+name+'.jpg',type:'jpeg',quality:80});
   assert.ok(!local.some(u=>u.includes('invitation_card.jpg')));
   assert.ok(local.some(u=>u.includes('floral-corner-upper')) && local.some(u=>u.includes('floral-corner-lower')));
   assert.deepEqual(errors,[]);console.log(name+': rendered edge illustrations, live text, scroll and RSVP verified');await page.close();
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
