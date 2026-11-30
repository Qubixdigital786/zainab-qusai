const {chromium}=require('C:/Users/Admin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu']});
 try{
 for(const [device,width,height] of [['desktop',1460,790],['phone',390,844],['small',320,568]]){
  const p=await browser.newPage({viewport:{width,height}});const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname!=='wedding.test') return route.abort();
    const f=path.join(process.cwd(),u.pathname==='/'?'index.html':u.pathname);
    const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png'};
    return route.fulfill({body:fs.readFileSync(f),contentType:types[path.extname(f)]});});
  await p.goto('https://wedding.test/');
  await p.evaluate(()=>document.fonts.ready);
  const info=await p.evaluate(()=>{const t=document.querySelector('.story-stage'),s=document.querySelector('.scroll-story');return [t.clientHeight,s.offsetHeight-t.clientHeight]});
  const [h,travel]=info;
  async function move(y){await p.evaluate(y=>scrollTo(0,y),Math.round(y));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
  async function sample(){return p.locator('.flight').evaluate(el=>({x:parseFloat(el.style.getPropertyValue('--flight-x')),y:parseFloat(el.style.getPropertyValue('--flight-y')),hidden:el.hidden,pos:getComputedStyle(el).position}));}
  const scene=await p.locator('.cover-art').first().evaluate(e=>getComputedStyle(e).backgroundImage);
  assert.ok(scene.includes('conservatory_bg_opt'));
  assert.ok(await p.locator('.ivory-art').evaluate(e=>(getComputedStyle(e).backgroundImage+getComputedStyle(e,'::after').backgroundImage).includes('ivory_bg_opt')));
  if(device!=='small')await p.screenshot({path:'.invite-work/new-'+device+'-doors.jpg',type:'jpeg',quality:70});
  await move(travel*.3);assert.ok(!(await p.locator('.cover-leaf--left').evaluate(e=>getComputedStyle(e).transform)).includes('matrix(1, 0, 0, 1, 0, 0)'));
  await move(travel);let original=await sample();assert.equal(original.pos,'fixed');assert.ok(original.x/width>.8);assert.ok(original.y/h<.22);
  if(device!=='small')await p.screenshot({path:'.invite-work/new-'+device+'-ivory.jpg',type:'jpeg',quality:70});
  await move(travel+.53*h);const forward=await sample();
  await move(travel+h);const land=await sample();assert.ok(land.x<.35*width && land.y<.18*h && !land.hidden);
  if(device!=='small')await p.screenshot({path:'.invite-work/new-'+device+'-lavender.jpg',type:'jpeg',quality:70});
  await move(travel+.53*h);assert.deepEqual(await sample(),forward);
  await move(travel+h*1.6);assert.ok((await sample()).hidden);
  await p.locator('.couple-calligraphy-grid').scrollIntoViewIfNeeded();
  await p.waitForFunction(()=>document.querySelector('.couple-calligraphy-grid').classList.contains('is-in'));
  assert.match(await p.locator('.person-name').first().evaluate(e=>getComputedStyle(e).animationName),/goldShimmer/);
  await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(()=>!document.documentElement.classList.contains('story-motion'));assert.equal(await p.locator('.in-flight').count(),0);
  assert.equal(await p.locator('.flight').evaluate(e=>e.parentNode.id),'story-stage');
  await p.emulateMedia({reducedMotion:'no-preference'});await p.evaluate(()=>scrollBy(0,5));await p.waitForFunction(()=>document.documentElement.classList.contains('story-motion'));assert.equal(await p.locator('.in-flight').count(),1);
  await p.goto('https://wedding.test/admin.html');
  await p.locator('#guest-name').fill('Sakina Family');
  await p.locator('#gents-count').fill('3');
  const link=await p.locator('#test-link').getAttribute('href');assert.equal(new URL(link).searchParams.get('to'),'Sakina Family');
  assert.equal(new URL(link).searchParams.get('g'),'3');
  assert.ok(await p.locator('.stationery-edges').evaluate(e=>getComputedStyle(e).backgroundImage.includes('floral-corner-upper')));
  assert.ok(await p.locator('html').evaluate(e=>e.scrollWidth<=innerWidth));
  if(device!=='small')await p.screenshot({path:'.invite-work/new-'+device+'-admin.jpg',type:'jpeg',quality:70});
  await p.goto(link);assert.equal(await p.locator('#story-guest-name').innerText(),'Sakina Family');
  assert.deepEqual(errors,[]);await p.close();console.log(device+' door order, two flight paths, reverse scrolling, name animation, motion preference and host links passed.');
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
