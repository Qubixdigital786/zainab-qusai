from pathlib import Path
p=Path('index.html')
h=p.read_text('utf-8').replace('<div class="garden" aria-hidden="true"></div>','<div class="garden" aria-hidden="true"><div class="ivory-art"></div></div>')
for cls in ('inv-head','syedna-box','couple-calligraphy-grid','scrollframe__text lisan-font','evfacts','hosts__cols lisan-font'):
    h=h.replace('class="'+cls+'"','class="'+cls+'" data-reveal')
p.write_text(h,encoding='utf-8')

p=Path('css/style.css')
s=p.read_text('utf-8')
s=s.replace("  background: #f2e2c9 url('../assets/conservatory_bg_opt.webp') 84% 26% / cover no-repeat;", "  background: #f5e9d8;")
s=s.replace('.covers { opacity: var(--paper-opacity, 1); }','.covers { perspective: 1500px; opacity: var(--paper-opacity, 1); }')
s=s.replace('left: 0; transform: translate3d(var(--left-door, 0%),0,0);','left: 0; transform-origin: left center; transform: translateX(var(--left-door, 0%)) rotateY(var(--door-angle, 0deg));')
s=s.replace('right: 0; transform: translate3d(var(--right-door, 0%),0,0);','right: 0; transform-origin: right center; transform: translateX(var(--right-door, 0%)) rotateY(calc(0deg - var(--door-angle, 0deg)));')
s=s.replace("  width: 200%;\n  background: #f4e7d6", """  width: 200%;
  background: #f2e2c9 url('../assets/conservatory_bg_opt.webp') center 28% / cover no-repeat;
}
.ivory-art {
  position: absolute;
  inset: 0;
  background: #f4e7d6""")
s=s.replace('.cover-art::','.ivory-art::').replace("  background-position: right bottom;\n  mask-image:", "  background-position: right top;\n  background-size: auto 100%;\n  mask-image:").replace("  .cover-art { background: #f4e7d6 url('../assets/ivory_bg_opt.webp') center / cover no-repeat; }","  .ivory-art { background: #f4e7d6 url('../assets/ivory_bg_opt.webp') 84.2% 15% / cover no-repeat; }")
s=s.replace('.swallowtail {','''.flight.in-flight {
  position: fixed; top: 0; left: 0; z-index: 12;
  --screen: 100vh;
  transform: translate3d(var(--flight-x),var(--flight-y),0) translate(-46.8%, -47.8%);
}
@supports (height: 100svh) { .flight.in-flight { --screen: 100svh; } }
.swallowtail {''',1)
s=s.replace('.invitation-details {\n  --ink:', '.invitation-details, .admin-stationery {\n  --ink:').replace('  .invitation-details { --edge-height: 100svh; }','  .invitation-details, .admin-stationery { --edge-height: 100svh; }')
s=s.replace('/* ---------- 7. Responsive Media Queries ---------- */','''/* Invite lettering enters as whole lines, preserving Arabic joins and diacritics. */
@media (prefers-reduced-motion: no-preference) {
  .story-motion [data-reveal].is-in > :not(svg) {
    animation: invitation-ink .85s var(--ease-out) backwards;
  }
  [data-reveal] > :nth-child(2) { --ink-delay: .10s; }
  [data-reveal] > :nth-child(3) { --ink-delay: .22s; }
  [data-reveal] > :nth-child(4) { --ink-delay: .32s; }
  .story-motion [data-reveal].is-in > :not(svg) { animation-delay: var(--ink-delay, 0s); }
  .couple-calligraphy-grid > .person:first-child { --ink-x: 22px; }
  .couple-calligraphy-grid > .person:last-child { --ink-x: -22px; }
  .couple-calligraphy-grid.is-in .person-en {
    animation: invitation-ink .7s var(--ease-out) .34s backwards;
  }
  .couple-calligraphy-grid.is-in .knot-butterfly {
    animation: knot-unfold .9s var(--ease-out) .20s backwards;
  }
  @keyframes invitation-ink {
    from { opacity: 0; transform: translate(var(--ink-x, 0px), 12px); }
    to { opacity: 1; transform: translate(0, 0); }
  }
  @keyframes knot-unfold {
    from { opacity: 0; transform: scale(.45) rotate(-25deg); }
    to { opacity: 1; transform: none; }
  }
}
/* ---------- 7. Responsive Media Queries ---------- */''')
p.write_text(s,encoding='utf-8')
p=Path('admin.html')
s=p.read_text('utf-8')
s=s.replace('  <style>','  <link rel="stylesheet" href="css/style.css">\n  <style>',1)
s=s.replace('<body>','<body class="admin-stationery">\n  <div class="stationery-edges" aria-hidden="true"></div>').replace('    body {','    body.admin-stationery {').replace('      background: #170b24;\n      color: #f7ecff;','      color: var(--ink);')
s=s.replace('    .admin-card {','''    .admin-stationery .stationery-edges { position: fixed; inset: 0; margin: 0; }
    .admin-card {''')
for old,new in [('#25123a','#fffaf6'),('#d4af37','#ad8c70'),('rgba(0, 0, 0, 0.5), 0 0 30px rgba(212, 175, 55, 0.2)','#67486116'),('#ffd700','#704d30'),('#c4a7e7','#66516a'),('#18092a','#fffdfa'),('#5a3682','#b7a291'),('#140722','#f4edf4'),('#e5d2ff','#5c465d'),('#0d0417','#fffdf9'),('#d1b8f5','#604d61'),('background: #25D366','background: #34644e'),('background: #20ba59','background: #28533f'),('      color: #fff;', '      color: var(--ink);'),('background: linear-gradient(135deg, #704d30 0%, #ad8c70 100%);','background: #684260;'),('      color: #241103;', '      color: #fffaf6;'),('background: linear-gradient(135deg, #ffe566 0%, #e5c365 100%);','background: #53334d;'),('background: #34644e;\n      color: var(--ink);','background: #34644e;\n      color: #fff;')]:
 s=s.replace(old,new)
s=s.replace('    .col { flex: 1; }','    .col { flex: 1; min-width: 0; }\n    .url-input-wrap input { min-width: 0; }').replace('    <span class="badge">Host Only Access</span>\n','')
s=s[:s.index('    .badge {')] + s[s.index('    h1 {'):]
s=s.replace('  </style>', '''    @media(max-width: 540px) {
      body.admin-stationery { padding: 42px 14px; }
      .admin-card { padding: 24px 18px; margin: auto 0; }
    }
  </style>''')
p.write_text(s,encoding='utf-8')

