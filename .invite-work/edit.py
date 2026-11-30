from pathlib import Path
p = Path('index.html')
s = p.read_text(encoding='utf-8')
s = s.replace('<html lang="en" class="gate-up">', '<html lang="en">').replace('content="#210f36"', 'content="#f6ecdf"')
s = s.replace('href="assets/butterfly_opt.png"', 'href="assets/butterfly_opt.webp"').replace('  <link rel="preload" as="image" href="assets/logo_opt.png">\n', '')
s = s.replace('<link rel="stylesheet" href="https://fonts.googleapis.com', '<link rel="stylesheet" media="print" onload="this.media=\'all\'" href="https://fonts.googleapis.com')
s = s[:s.index('  <!--', s.index('</svg>')+6)] + '''  <main id="main">
    <section class="scroll-story" id="scroll-story" aria-label="The wedding invitation">
      <div class="story-stage" id="story-stage">
        <div class="garden" aria-hidden="true"></div>
        <div class="covers" aria-hidden="true">
          <div class="cover-leaf cover-leaf--left"><div class="cover-art"></div></div>
          <div class="cover-leaf cover-leaf--right"><div class="cover-art"></div></div>
        </div>

        <div class="cover-copy">
          <header class="cover-heading">
            <p class="cover-kicker">Wedding invitation</p>
            <h1><span>Mulla Qusai</span> <i>&amp;</i> <span>Zainab</span></h1>
            <p class="cover-date">Wednesday, 13 January 2027</p>
          </header>
          <div class="cover-guest">
            <p class="cover-kicker">Cordially invited</p>
            <p id="story-guest-name" dir="auto">Our Honoured Guest</p>
          </div>
          <a class="open-cue" href="#wedding-card">
            <span>Scroll to open</span><i aria-hidden="true"></i>
          </a>
        </div>

        <div class="flight" aria-hidden="true">
          <div class="swallowtail">
            <span class="wing wing--left"></span><span class="wing wing--right"></span><span class="thorax"></span>
          </div>
        </div>
        <div class="companions" aria-hidden="true">
          <img src="assets/butterfly_opt.webp" width="766" height="800" alt="">
          <img src="assets/butterfly_opt.webp" width="766" height="800" alt="">
        </div>
        <div class="bloom" aria-hidden="true">
          <div class="bouquet bouquet--left"></div><div class="bouquet bouquet--right"></div>
        </div>
        <div class="name-reveal" aria-hidden="true">
          <img src="assets/logo_opt.webp" width="1600" height="1054" alt="">
        </div>
        <figure class="printed-card">
          <a class="card-original" href="assets/invitation_card.jpg" target="_blank" rel="noopener" aria-label="Open the full-size wedding card">
            <img src="assets/invitation_card.jpg" alt="Printed wedding invitation for Mulla Qusai and Zainab, 13 January 2027 at H.K Bethak" width="1055" height="1491">
          </a>
          <figcaption><a href="#invitation-details">Wedding details &amp; RSVP</a></figcaption>
        </figure>
      </div>
      <span id="wedding-card" class="card-stop" aria-hidden="true"></span>
    </section>

''' + s[s.index('    <!--',s.index('    </div>\n\n    <!--',s.index('class="wedding-card-full-img"'))):]
s=s.replace('<div class="invitation-details" id="invitation-details">','<div class="invitation-details" id="invitation-details" tabindex="-1">')
p.write_text(s, encoding='utf-8')
p=Path('js/app.js')
s=p.read_text(encoding='utf-8')
s=s.replace('Gate opening, URL personalization', 'URL personalization').replace("  const skip = q.get('skipIntro') === '1' || sessionStorage.getItem('qz_opened') === '1';\n",'').replace('    skip,\n','')
s=s.replace("  const gateGuest = document.getElementById('gate-guest-name');\n",'').replace('  if (gateGuest) gateGuest.textContent = params.to;\n','')
s=s[:s.index('// --- 3. Gate Interaction')] + s[s.index('// --- 4. Live Countdown'):];s=s.replace('  initGate();\n','')
p.write_text(s,encoding='utf-8')
p=Path('css/style.css')
s=p.read_text(encoding='utf-8')
s=s[:s.index('  /* Scroll Engine Variables')] + s[s.index('  --ease-out'):]
s=s[:s.index('html.gate-up')] + s[s.index('body {\n  min-height'):]
s=s.replace('  overflow-x: hidden;','  overflow-x: clip;',1)
s=s[:s.index('/* ---------- 3. Opening Envelope Gate')] + s[s.index('/* ---------- 4. Buttons'):]
a=s.index('/* =====',s.index('.btn--block'));b=s.index('/* =====',s.index('/* Layer 6: Wedding Invitation Card Glide'))
s=s[:a]+Path('.invite-work/story.css').read_text(encoding='utf-8')+'\n\n'+s[b:]
s='\n'.join(line for line in s.split('\n') if not any(tok in line for tok in ['.gate__','.seal {','.ivory-header__title','.ivory-guest-name','.couple-logo-img']))
p.write_text(s,encoding='utf-8')

