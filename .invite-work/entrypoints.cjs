const { chromium } = require('C:/Users/Admin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {pathToFileURL} = require('node:url');
const {resolve} = require('node:path');
const assert = require('node:assert/strict');
(async()=>{
 const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']});
 const url = pathToFileURL(resolve('index.html')).href;
 const page = await browser.newPage({viewport:{width:390,height:844}});
 await page.route(/^https:/,r=>r.abort());
 await page.goto(pathToFileURL(resolve('admin.html')).href);
 await page.locator('#guest-name').fill('Sakina & Family');
 const guestURL=await page.locator('#test-link').getAttribute('href');
 assert.equal(new URL(guestURL).pathname,new URL(url).pathname);
 await page.goto(guestURL);
 assert.equal(await page.locator('#story-guest-name').innerText(),'Sakina & Family');
 await page.locator('.open-cue').click();
 await page.waitForFunction(()=>scrollY>80);
 await page.keyboard.press('Escape');
 const y=await page.evaluate(()=>scrollY);
 await page.waitForTimeout(170);
 assert.ok(Math.abs(await page.evaluate(()=>scrollY)-y)<2,'Tap playback kept running');
 await page.goto(url+'#invitation-details');
 await page.waitForFunction(()=>Math.abs(document.querySelector('#invitation-details').getBoundingClientRect().top)<2);
 const download=page.waitForEvent('download');
 await page.locator('#btn-ics').click();
 assert.equal((await download).suggestedFilename(),'qusai-zainab-wedding-13-jan-2027.ics');
 for(const config of [{javaScriptEnabled:false},{reducedMotion:'reduce'}]){
  const p=await browser.newPage(config);
  await p.route(/^https:/,r=>r.abort());
  await p.goto(url);
  await p.locator('.open-cue').click();
  assert.ok(await p.locator('.card-original').isVisible());
  let rect=await p.locator('.card-original').boundingBox();
  assert.ok(rect.y>=0 && rect.y+rect.height<=p.viewportSize().height);
  await p.close();
 }
 console.log('Host-generated file preview, playback interruption, details deep link, calendar download, no-JavaScript and reduced-motion card access passed.');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
