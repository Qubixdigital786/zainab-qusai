const {chromium}=require('C:/Users/Admin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu']});
 try{
 for(const viewport of [{width:390,height:844},{width:1600,height:765}]){
 const p=await b.newPage({viewport});
 await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='invitation.test')return r.abort();const f=path.join(process.cwd(),u.pathname==='/'?'index.html':u.pathname);const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2'};return r.fulfill({body:fs.readFileSync(f),contentType:types[path.extname(f)]});});
 await p.goto('https://invitation.test/');
 const [h,t]=await p.evaluate(()=>{let s=document.querySelector('.story-stage');return [s.clientHeight,s.parentNode.offsetHeight-s.clientHeight]});
 async function move(y){await p.evaluate(n=>scrollTo(0,n),Math.round(y));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
 const beam=()=>p.locator('.story-stage').evaluate(e=>{let s=getComputedStyle(e,'::after');return [+s.opacity,parseFloat(s.width)]});
 await move(0);assert.equal((await beam())[0],0);
 await move(.075*t);let slit=await beam();assert.ok(slit[0]>.9 && slit[1]<4);
 await move(.18*t);let wash=await beam();assert.ok(wash[0]>.9 && wash[1]>slit[1]*6);
 await move(.45*t);assert.equal((await beam())[0],0);
 await move(t+.90*h);await move(t+h);
 await p.waitForFunction(()=>parseFloat(document.querySelector('.stationery-edges').style.getPropertyValue('--sprig-angle'))>1);
 await p.waitForFunction(()=>document.querySelector('.stationery-edges').style.getPropertyValue('--sprig-angle')==='0deg');
 const placement=await p.evaluate(()=>{const s=document.querySelector('.landing-sprig'); const tip=new DOMPoint(95,12).matrixTransform(s.getScreenCTM());const bf=document.querySelector('.flight').style;return Math.hypot(tip.x-parseFloat(bf.getPropertyValue('--flight-x')),tip.y-parseFloat(bf.getPropertyValue('--flight-y')));});assert.ok(placement<2,'Landing error '+placement);
 await p.locator('.couple-calligraphy-grid').scrollIntoViewIfNeeded();
 await p.waitForFunction(()=>document.querySelector('.couple-calligraphy-grid').classList.contains('is-in'));
 const flourish=p.locator('.name-flourish');assert.equal(await flourish.evaluate(e=>getComputedStyle(e,'::before').animationName),'rule-extend');
 assert.equal(await flourish.locator('.wing').first().evaluate(e=>getComputedStyle(e).animationIterationCount),'1');
 const aligned=await p.evaluate(()=>{const c=s=>{const r=document.querySelector(s).getBoundingClientRect();return r.x+r.width/2;};return Math.abs(c('.fi-shadi-txt')-c('.knot-butterfly'));});assert.ok(aligned<2);
 await p.emulateMedia({reducedMotion:'reduce'});await move(0);assert.equal(await flourish.evaluate(e=>getComputedStyle(e,'::before').animationName),'none');assert.ok(!await p.locator('html').evaluate(e=>e.classList.contains('story-motion')));
 console.log(viewport.width+'px: light synchronization, spring settling, landing alignment and paired name flourish passed');await p.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
