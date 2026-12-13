const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const T = __dirname, S = path.dirname(T), u = require('./en-cards.cjs'), A = '/home/user/dcforest/site-v19-extracted/forest-tracker-site/assets/';
const img = (p) => 'data:image/webp;base64,' + fs.readFileSync(A + p).toString('base64');
const png = (p) => 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
const head = `<link href="https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@500;700&family=Inter:wght@500;700&display=block" rel="stylesheet"><style>
*{margin:0;box-sizing:border-box}body{width:1920px;height:1080px;overflow:hidden;background:#05140d;color:#eef6f0;font-family:Inter,sans-serif}
.bg{position:absolute;inset:0;background-size:cover;background-position:center;filter:blur(3px)}.sh{position:absolute;inset:0;background:rgba(3,12,8,.62)}
.c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;direction:ltr;gap:18px}
.k{color:#f2c94c;font-size:32px;font-weight:700;letter-spacing:.2em;text-transform:uppercase}.h{font-size:96px;line-height:1.15;font-weight:700}.s{font-size:38px;color:#a5beaf;line-height:1.4}.en{font-family:Inter,sans-serif;direction:ltr}</style>`;
const card = (bg, inner) => `<html><head>${head}</head><body><div class="bg" style="background-image:url(${img(bg)})"></div><div class="sh"></div><div class="c">${inner}</div></body></html>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const shot = async (html, out) => { await p.setContent(html, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({ path: T + '/cards/' + out }); };
  const I = u.cards.intro; await shot(card('btn/golden-tree.webp', `<div class="k">${I[0]}</div><div class="h en" style="font-weight:700;font-size:130px">${I[1]}</div><div class="s" style="color:#eef6f0;font-size:48px">${I[2]}</div><div class="s">${I[3]}</div>`), '00-intro.png');
  for (let i = 0; i < 5; i++) { const c = u.cards.ch[i]; await shot(card(c[3], `<div class="k">${c[0]}</div><div class="h">${c[1]}</div><div class="s">${c[2]}</div>`), 'ch0' + (i + 1) + '.png'); }
  const O = u.cards.outro; await shot(card('btn/hill-tree.webp', `<div class="h en" style="color:#f2c94c;font-weight:700;font-size:120px">${O[0]}</div><div class="s" style="color:#eef6f0;font-size:52px">${O[1]}</div><div class="s en">${O[2]}</div>`), '99-outro.png');
  const ph = ['f-staff-home', 'f-alarm', 'f-alarm-red', 'f-recorded'];
  for (let i = 0; i < 4; i++) { const s = u.cards.staff[i];
    await shot(`<html><head>${head}</head><body><div class="bg" style="background-image:url(${img('btn/wet-leaves.webp')})"></div><div class="sh"></div>
      <img src="${png(S + '/' + ph[i] + '.png')}" style="position:absolute;left:1180px;top:80px;height:920px;border-radius:46px;border:14px solid #101211">
      <div style="position:absolute;right:880px;left:120px;top:110px;direction:ltr;text-align:left"><div class="k">Staff phone</div><div style="font-size:64px;line-height:1.2;font-weight:700;margin:14px 0 26px">${s[0]}</div><div style="font-size:38px;line-height:1.5;margin-top:10px">${s[1]}</div>
      <div class="en" style="font-size:28px;color:#a5beaf;margin-top:40px">${i + 1} / 4</div></div></body></html>`, 'staff' + (i + 1) + '.png'); }
  const P = u.phone; await shot(`<html><head>${head}</head><body><div class="bg" style="background-image:url(${img('btn/rock-pillar.webp')})"></div><div class="sh" style="background:rgba(3,12,8,.7)"></div>
      <div style="position:absolute;left:1060px;width:760px;top:300px;direction:ltr;text-align:left"><div class="k">${P[0][0]}</div><div style="font-size:62px;line-height:1.2;font-weight:700;margin:12px 0 24px">Command Centre</div>
      <div style="font-size:34px;line-height:1.5">${P[0][1]} ${P[1][1]} ${P[2][1]}</div></div></body></html>`, 'phonebg.png');
  await b.close(); console.log('english cards done'); })();
