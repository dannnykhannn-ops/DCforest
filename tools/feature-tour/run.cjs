const { chromium, devices } = require('playwright');
const fs = require('fs');
const B = 'http://localhost:8799', T = __dirname, OVER = fs.readFileSync(T + '/overlay.js', 'utf8');
const scenes = require('./scenes.cjs');
const UR = process.env.TOUR_LANG === 'ur', URT = UR ? require('./ur.cjs') : null, UDUR = UR ? require(require('path').dirname(T) + '/vo-ur/durs.json') : {};
const RAW = UR ? '/raw-ur/' : '/raw/';
const hold = (key, ms) => UR && UDUR[key] ? Math.max(ms, UDUR[key] * 1000 + 1300) : ms;
if (UR) { for (const sc of scenes) { const tr = URT.steps[sc.id]; if (URT.sec[sc.id]) sc.sec = URT.sec[sc.id];
  if (tr && sc.steps) sc.steps.forEach((st, i) => { st.title = tr[i][0]; st.text = tr[i][1]; st.ms = hold(sc.id + '-' + i, st.ms || 5000); }); } }
const URCSS = "@import url('https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@500;700&display=block');#tg-cap{direction:rtl;text-align:right;font-family:'Noto Nastaliq Urdu',serif!important;font-size:25px!important;line-height:2.05!important;padding-top:12px!important}#tg-cap b{font-family:'Noto Nastaliq Urdu',serif!important;letter-spacing:0!important;text-transform:none!important;font-size:21px!important;margin-bottom:0!important}#tg-sec{direction:rtl;font-family:'Noto Nastaliq Urdu',serif!important;letter-spacing:0!important;text-transform:none!important;line-height:1.9}";
const only = process.argv[2] ? process.argv[2].split(',') : null;
const log = (...a) => { console.log(...a); fs.appendFileSync(T + '/run.log', a.join(' ') + '\n'); };
async function ctx(b, sc, phone) {
  const opt = phone ? { ...devices['iPhone 13'], recordVideo: { dir: T + RAW + sc.id, size: { width: 390, height: 844 } } }
                    : { viewport: { width: 1920, height: 1080 }, recordVideo: { dir: T + RAW + sc.id, size: { width: 1920, height: 1080 } } };
  const c = await b.newContext(opt);
  if (sc.login !== 'anon') await c.request.post(B + '/api/gate/admin', { data: { pin: '0000' } });
  await c.addCookies([{ name: 'dcf_theme', value: sc.theme === 'classic' ? 'classic' : 'new', url: B }]);
  await c.route('**/api/fleet.json*', async r => { const res = await r.fetch(); const j = await res.json(); delete j.demo; await r.fulfill({ response: res, json: j }); });
  await c.addInitScript(OVER + (UR ? ';(function(){var f=function(){var x=document.getElementById("tg-css");if(x&&!x.dataset.ur){x.dataset.ur=1;x.textContent=' + JSON.stringify(URCSS) + '+x.textContent;}};document.addEventListener("DOMContentLoaded",function(){setTimeout(f,0);});setInterval(f,500);})();' : '') + (sc.notes ? ";document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>{const s=document.getElementById('tg-css');if(s)s.textContent=s.textContent.replace('.nt-dock,.nt-panel,#nt-slot{display:none!important}','')},300))" : ''));
  await c.addInitScript((th) => { try { localStorage.setItem('dcforest-dashboard-theme', th || 'forest'); } catch (e) {} Element.prototype.requestFullscreen = function(){ return Promise.resolve(); }; }, sc.theme === 'new' ? 'forest' : sc.theme);
  return c;
}
async function rect(p, sel) { const l = p.locator(sel).locator('visible=true').first(); await l.waitFor({ state: 'attached', timeout: 4000 }); return l; }
async function step(p, s) {
  if (s.pre) await s.pre(p);
  let r = null;
  if (s.t) {
    try {
      const l = await rect(p, s.box || s.t);
      if (s.scroll) { await l.evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' })); await p.waitForTimeout(900); }
      else { await l.scrollIntoViewIfNeeded({ timeout: 4000 }); await p.waitForTimeout(300); }
      r = await l.boundingBox();
      if (r && s.boxParent) r = await l.evaluate(e => { const q = e.parentElement.getBoundingClientRect(); return { x: q.x, y: q.y, width: q.width, height: q.height }; });
      if (r) { const vh = await p.evaluate(() => innerHeight); if (r.height > vh * .8) r = { ...r, height: vh * .62 }; if (r.y < 0) r = { ...r, y: 8 }; }
    } catch (e) { log('  miss', s.t, e.message.split('\n')[0]); }
  }
  await p.evaluate(([r, n, title, text, top]) => { __tg.box(r, n); __tg.cap(title, text, top); }, [r, s.n || '', s.title, s.text, !!(r && r.y > 640 && r.y + r.height > 760) ]);
  if (s.act) { await p.waitForTimeout(1200); await s.act(p); if (s.boxAfter) { const b = await (await rect(p, s.boxAfter)).boundingBox(); await p.evaluate(b => __tg.box(b, ''), b); } }
  await p.waitForTimeout(s.ms || 5000);
}
const say = (p, title, text, top) => p.evaluate(([a, b, c]) => { __tg.box(null); __tg.cap(a, b, c); }, [title, text, !!top]);
const boxSel = async (p, sel, n) => { const b = await p.locator(sel).locator('visible=true').first().boundingBox().catch(() => null); await p.evaluate(([b, n]) => __tg.box(b, n), [b, n]); };
const CEN = [
 ['The Command Centre', 'The big-screen briefing for the boss. It greets by time of day and quietly prepares the satellite maps while it waits.'],
 ['Maps prepared in advance', "Every nursery's satellite view is fetched before BEGIN, so the tour never waits on slow internet."],
 ['One tap: BEGIN', 'The film fades and the satellite map flies in from Pakistan to Punjab.'],
 ['Target locked', 'At each nursery the map locks on, and the briefing opens: coordinates, status, first arrival, last signal and coverage.'],
 ['Personnel file', 'Who is on site, who has left, and how far away anyone who has not arrived is.'],
 ['Auto, Back, Next, Exit', 'Auto moves on by itself. Next or Back step through by hand. Exit leaves the tour. Sound and wait-for-map switches sit at the end.'],
 ['Next nursery', 'Pressing Next switches to manual: the screen stays on each nursery until Next is pressed again.'],
 ['The division, live', 'Out right now, moved today, km, nurseries staffed and what needs attention.'],
 ['Fleet right now, idle and stopped', 'Moving, idle, stopped and offline, then everyone standing still: how long, and where.'],
 ['Nurseries', 'Each nursery with how many are present out of how many are expected. Tap one to fly there.'],
 ['Live ticker', "Arrivals, reasons given, and the day's longest distance roll along the bottom."],
 ['Day in 30 seconds', 'Every route of the day replayed as a time-lapse.'],
 ['Day in 30 seconds', 'A running clock, every bike drawing its route. On a wall screen it plays by itself every 20 minutes from 5 pm.']];
const CC = (i) => UR ? URT.command[i] : CEN[i];
const CW = (i, ms) => !UR ? ms : (i < 11 ? hold('cmd-' + i, ms) : i === 11 ? Math.max(ms, 3000) : hold('cmd-11', ms) - 3000);
async function commandScene(b, sc) {
  const c = await ctx(b, sc); const p = await c.newPage(); const t0 = Date.now(); await p.goto(B + sc.url);
  await p.waitForFunction(() => /ready/.test(document.getElementById('prepTxt').textContent), null, { timeout: 120000 });
  log('  TRIM', ((Date.now() - t0) / 1000).toFixed(1));
  await p.evaluate(s => __tg.sec(s), UR ? URT.sec['19-command'] : 'Command Centre');
  await say(p, CC(0)[0], CC(0)[1]); await p.waitForTimeout(CW(0, 6500));
  await boxSel(p, '#prep', '1'); await say(p, CC(1)[0], CC(1)[1]); await p.waitForTimeout(CW(1, 6000));
  await boxSel(p, '#goBtn', '2'); await say(p, CC(2)[0], CC(2)[1]); await p.waitForTimeout(CW(2, 4500));
  await p.evaluate(() => { __tg.clear(); document.getElementById('goBtn').click(); });
  await p.waitForFunction(() => document.getElementById('bpL').classList.contains('on'), null, { timeout: 90000 }); await p.waitForTimeout(2600);
  await boxSel(p, '#bpL', '1'); await say(p, CC(3)[0], CC(3)[1], true); await p.waitForTimeout(CW(3, 7000));
  await boxSel(p, '#bpR', '2'); await say(p, CC(4)[0], CC(4)[1], true); await p.waitForTimeout(CW(4, 6500));
  await boxSel(p, '#tour', '3'); await say(p, CC(5)[0], CC(5)[1], true); await p.waitForTimeout(CW(5, 7500));
  await p.evaluate(() => { __tg.clear(); document.getElementById('tNext').click(); }); await p.waitForTimeout(6500);
  await say(p, CC(6)[0], CC(6)[1], true); await p.waitForTimeout(CW(6, 6000));
  await p.evaluate(() => { __tg.clear(); document.getElementById('tExit').click(); }); await p.waitForTimeout(4500);
  await boxSel(p, '.hud.left .stats', '1'); await say(p, CC(7)[0], CC(7)[1]); await p.waitForTimeout(CW(7, 6500));
  await boxSel(p, '#now', '2'); await say(p, CC(8)[0], CC(8)[1]); await p.waitForTimeout(CW(8, 7000));
  await boxSel(p, '#nurs', '3'); await say(p, CC(9)[0], CC(9)[1]); await p.waitForTimeout(CW(9, 6500));
  await boxSel(p, '.ticker', '4'); await say(p, CC(10)[0], CC(10)[1], true); await p.waitForTimeout(CW(10, 6000));
  await boxSel(p, '#dayBtn', '5'); await say(p, CC(11)[0], CC(11)[1], true); await p.waitForTimeout(CW(11, 4000));
  await p.evaluate(() => { __tg.clear(); document.getElementById('dayBtn').click(); }); await p.waitForTimeout(17000);
  await say(p, CC(12)[0], CC(12)[1], true); await p.waitForTimeout(CW(12, 9000));
  await c.close();
}
async function phoneScene(b) {
  const sc = { id: '20-phone' }; const c = await ctx(b, sc, true); const p = await c.newPage(); const t0 = Date.now();
  await p.goto(B + '/command'); await p.waitForFunction(() => /ready/.test(document.getElementById('prepTxt').textContent), null, { timeout: 120000 });
  log('  TRIM', ((Date.now() - t0) / 1000).toFixed(1));
  await p.evaluate(() => document.getElementById('goBtn').click());
  await p.waitForFunction(() => document.getElementById('bpL').classList.contains('on'), null, { timeout: 90000 }); await p.waitForTimeout(2500);
  await say(p, ...(UR ? URT.phone[0] : ['On a phone too', 'The same briefing fits a phone.']), false); await p.waitForTimeout(5000);
  await p.evaluate(() => { __tg.clear(); document.getElementById('tExit').click(); }); await p.waitForTimeout(3500);
  await p.click('#tabs button[data-t=now]'); await p.waitForTimeout(800);
  await say(p, ...(UR ? URT.phone[1] : ['Tabs on a phone', 'Map, Nurseries, Idle and Day in 30 seconds slide up from the bottom.']), false); await p.waitForTimeout(5500);
  await p.goto(B + '/today'); await p.waitForTimeout(3500); await say(p, ...(UR ? URT.phone[2] : ['Today on a phone', 'Every page works on a phone: Daily summary and Ask sit right at the top.']), false); await p.waitForTimeout(5500);
  await c.close();
}
(async () => {
  const b = await chromium.launch();
  for (const sc of scenes) {
    if (only && !only.includes(sc.id)) continue;
    log('scene', sc.id);
    try {
      if (sc.command) { await commandScene(b, sc); continue; }
      const c = await ctx(b, sc); const p = await c.newPage(); p.on('pageerror', e => log('  pageerror', e.message));
      await p.goto(B + sc.url); await p.waitForTimeout(sc.wait || 3500);
      await p.evaluate(s => __tg.sec(s), sc.sec);
      if (sc.pre) await sc.pre(p);
      for (const s of sc.steps) await step(p, s);
      await p.evaluate(() => __tg.clear()); await p.waitForTimeout(700); await c.close();
    } catch (e) { log('  FAILED', e.message.split('\n')[0]); }
  }
  if (!only || only.includes('20-phone')) { log('scene 20-phone'); try { await phoneScene(b); } catch (e) { log('  FAILED', e.message.split('\n')[0]); } }
  await b.close();
})();
