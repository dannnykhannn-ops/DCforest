/* Phone check: /check/<preview secret> runs on the visitor's phone, clears the site's stored copy, tests each step,
   and sends the results back. Only people with the preview secret can run it or read the results. */
const H = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
const J = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
async function sha(s) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join(''); }
export async function diag(request, env, url, hash, until) {
  const m = /^\/(check|api\/check)\/([A-Za-z0-9_-]{16,64})$/.exec(url.pathname);
  if (!m || !hash || Date.now() >= until || (await sha(m[2])) !== hash) return new Response('Not found', { status: 404 });
  const tok = m[2];
  if (m[1] === 'api/check') {
    const log = (await env.LIVE.get('diag:log', 'json')) || [];
    if (request.method === 'POST') {
      const body = (await request.text()).slice(0, 8000);
      log.unshift({ at: new Date().toISOString(), ua: (request.headers.get('User-Agent') || '').slice(0, 300), country: request.headers.get('CF-IPCountry') || '', r: (() => { try { return JSON.parse(body); } catch { return body; } })() });
      await env.LIVE.put('diag:log', JSON.stringify(log.slice(0, 20)));
      return new Response('{"ok":true}', { headers: J });
    }
    return new Response(JSON.stringify(log), { headers: J });
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>DC Forest check</title>
<style>body{margin:0;background:#05140d;color:#eef6f0;font:16px/1.5 system-ui,sans-serif;padding:20px}h1{color:#f2c94c;font-size:1.3rem;margin:0 0 6px}li{margin:6px 0}.ok{color:#4ade80}.bad{color:#f87171}a.b{display:block;margin:12px 0;padding:14px;border-radius:12px;background:#f2c94c;color:#1c2a10;font-weight:800;text-align:center;text-decoration:none}</style></head>
<body><h1>Checking this phone…</h1><p id="s">Please keep this page open for a few seconds.</p><ol id="l"></ol><div id="go" hidden><a class="b" href="/chief">Open Majid Shamrez's page</a><a class="b" href="/command">Open the Command Centre</a></div>
<script>
(async function(){
  var R = {steps: []}, L = document.getElementById('l');
  function add(name, ok, info){ R.steps.push([name, ok, info || '']); var li = document.createElement('li'); li.innerHTML = '<span class="' + (ok ? 'ok' : 'bad') + '">' + (ok ? '✓' : '✗') + '</span> ' + name + (info ? ' <small>(' + String(info).slice(0, 120) + ')</small>' : ''); L.appendChild(li); }
  async function step(name, fn){ try { var r = await fn(); add(name, r !== false, typeof r === 'string' ? r : ''); } catch(e){ add(name, false, e && (e.message || e.name) || String(e)); } }
  R.screen = screen.width + 'x' + screen.height + ' @' + devicePixelRatio; R.standalone = matchMedia('(display-mode: standalone)').matches; R.cookies = navigator.cookieEnabled;
  R.conn = navigator.connection ? (navigator.connection.effectiveType + ' ' + navigator.connection.downlink + 'Mbps saveData=' + navigator.connection.saveData) : 'n/a';
  await step('Old offline copy removed', async function(){ var n = 0; if(navigator.serviceWorker){ var regs = await navigator.serviceWorker.getRegistrations(); for(var r of regs){ await r.unregister(); n++; } } if(window.caches){ var ks = await caches.keys(); for(var k of ks){ await caches.delete(k); } return n + ' worker(s), ' + ks.length + ' cache(s)'; } return n + ' worker(s)'; });
  await step('Preview pass accepted', async function(){ var r = await fetch('/preview/${tok}?to=chief', {credentials:'include', cache:'no-store'}); var t = await r.text(); return r.ok && /location.replace/.test(t) ? 'ok' : (r.status + ' ' + t.slice(0, 60)); });
  await step('Majid page opens', async function(){ var r = await fetch('/chief', {credentials:'include', cache:'no-store'}); var t = await r.text(); if(!r.ok) throw new Error('status ' + r.status); return /Command Chief/.test(t) ? 'ok' : 'unexpected page'; });
  await step('Live data loads', async function(){ var r = await fetch('/api/fleet.json', {credentials:'include', cache:'no-store'}); if(!r.ok) throw new Error('status ' + r.status); var j = await r.json(); return (j.vehicles || []).length + ' bikes'; });
  await step('Page script loads', async function(){ var r = await fetch('/owner-lib.js', {credentials:'include', cache:'no-store'}); if(!r.ok) throw new Error('status ' + r.status); return 'ok'; });
  await step('Video can play', async function(){ var v = document.createElement('video'); return v.canPlayType('video/mp4; codecs="avc1.640028"') || v.canPlayType('video/mp4') || 'no mp4'; });
  await step('Command Centre opens', async function(){ var r = await fetch('/command', {credentials:'include', cache:'no-store'}); if(!r.ok) throw new Error('status ' + r.status); return 'ok'; });
  R.errors = window.__errs || [];
  document.querySelector('h1').textContent = 'Check finished'; document.getElementById('s').textContent = 'Results were sent. You can now try the buttons below.';
  document.getElementById('go').hidden = false;
  try { await fetch('/api/check/${tok}', {method:'POST', body: JSON.stringify(R), headers:{'Content-Type':'application/json'}}); } catch(e){ document.getElementById('s').textContent = 'Could not send results: ' + e.message; }
})();
window.__errs = []; addEventListener('error', function(e){ window.__errs.push(String(e.message)); });
</script></body></html>`;
  return new Response(html, { headers: H });
}
