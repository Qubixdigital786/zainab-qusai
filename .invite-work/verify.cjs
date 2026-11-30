const { chromium } = require('C:/Users/Admin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true, args:['--disable-gpu','--no-first-run']});
  const errors=[];
  for (const [key, width, height] of [['phone',390,844], ['desktop',1366,768], ['wide',844,390], ['small',320,568]]) {
    const page = await browser.newPage({ viewport: {width,height} });
    page.on('pageerror', e => errors.push(e.message));
    await page.route(/^https:/, r => r.abort());
    await page.goto('file:///C:/Users/Admin/Documents/ChatGPT/wedding%20site/index.html?to=Fatema+%26+Family&g=3&l=4');
    await page.evaluate(() => Promise.all(Array.from(document.images, i => i.decode())));
    assert.equal(await page.locator('#story-guest-name').innerText(), 'Fatema & Family');
    assert.equal(await page.locator('#rsvp-ladies').inputValue(), '4');
    const metrics = await page.evaluate(()=>({width:document.documentElement.scrollWidth,story:document.querySelector('.scroll-story').offsetHeight,stage:document.querySelector('.story-stage').clientHeight}));
    assert.ok(metrics.width <= width+1, key+' horizontal overflow '+metrics.width);
    const travel=metrics.story-metrics.stage;
    for(const [name, progress] of [['opening',0],['opening-parted',.30],['flight',.44],['bloom',.69],['card',.98],['reverse',0]]) {
      await page.evaluate(y => window.scrollTo(0,y), Math.round(travel*progress));
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const bounds = await page.locator('.story-stage').boundingBox();
      assert.ok(Math.abs(bounds.y)<1.2, key+' lost sticky position at '+progress);
      if(key==='phone'||key==='desktop') await page.screenshot({path:'.invite-work/'+key+'-'+name+'.jpg',type:'jpeg',quality:70});
      if(name==='card') {
        const fullCard=await page.locator('.card-original').boundingBox();
        assert.ok(fullCard.x >=0 && fullCard.y >=0 && fullCard.y+fullCard.height <=height, 'card clipped on '+key);
        assert.equal(await page.locator('.printed-card').evaluate(e=>e.inert),false);
      }
      if(name==='reverse') assert.equal(await page.locator('.cover-leaf--left').evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).m41),0);
    }
    await page.locator('.open-cue').click();
    await page.waitForFunction(()=>!document.querySelector('.printed-card').inert);
    assert.ok(await page.locator('.printed-card').evaluate(el=>!el.inert));
    await page.locator('.printed-card figcaption a').click();
    assert.ok(Math.abs(await page.locator('#invitation-details').evaluate(e=>e.getBoundingClientRect().top))<2);
    await page.locator('#rsvp-ladies').scrollIntoViewIfNeeded();
    await page.locator('[data-target="rsvp-ladies"][data-step="1"]').click();
    assert.equal(await page.locator('#rsvp-ladies').inputValue(),'5');
    await page.emulateMedia({ reducedMotion:'reduce' });
    await page.evaluate(()=>scrollTo(0,0));
    assert.equal(await page.locator('html').evaluate(e=>e.classList.contains('story-motion')),false);
    assert.ok(await page.locator('.printed-card').evaluate(e=>!e.inert));
    console.log(key+' passed');
    await page.close();
  }
  assert.deepEqual(errors,[]);
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

