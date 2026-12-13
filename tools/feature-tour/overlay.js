/* Tour overlay: gold highlight box with a numbered tag, a pointer arrow, and a caption card at the bottom. */
(function(){
  function css(){ if(document.getElementById('tg-css')) return; var s = document.createElement('style'); s.id = 'tg-css';
    s.textContent = '.nt-dock,.nt-panel,#nt-slot{display:none!important}' +
    'a[href="gate"]:not([href*=crown]),a[href="/gate"],a[href="./gate"],.inf,.ow-bar{display:none!important}' +
    '#tg-box{position:fixed;z-index:2147483600;pointer-events:none;border:4px solid #f2c94c;border-radius:14px;box-shadow:0 0 0 9999px rgba(2,10,6,.42),0 0 26px rgba(242,201,76,.75);transition:all .55s cubic-bezier(.2,.8,.2,1);opacity:0}' +
    '#tg-box.on{opacity:1}#tg-box i{position:absolute;inset:-4px;border-radius:14px;border:4px solid #f2c94c;animation:tgp 1.4s ease-out infinite}@keyframes tgp{to{inset:-18px;opacity:0}}' +
    '#tg-tag{position:fixed;z-index:2147483601;pointer-events:none;min-width:46px;height:46px;padding:0 12px;border-radius:23px;background:#f2c94c;color:#1c2a10;font:900 22px Figtree,system-ui,sans-serif;display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.5);transition:all .55s cubic-bezier(.2,.8,.2,1);opacity:0}#tg-tag.on{opacity:1}' +
    '#tg-cap{position:fixed;z-index:2147483602;left:50%;bottom:34px;transform:translate(-50%,20px);width:min(1180px,92vw);padding:20px 30px 22px;border-radius:18px;background:rgba(4,18,11,.94);border:1px solid rgba(242,201,76,.6);box-shadow:0 18px 50px rgba(0,0,0,.6);color:#eef6f0;font:500 27px/1.35 Figtree,system-ui,sans-serif;opacity:0;transition:all .5s cubic-bezier(.2,.8,.2,1);pointer-events:none}' +
    '#tg-cap.on{opacity:1;transform:translate(-50%,0)}#tg-cap b{display:block;font:800 21px Figtree,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#f2c94c;margin-bottom:6px}' +
    '#tg-cap.top{bottom:auto;top:34px}' +
    '@media (max-width:600px){#tg-cap{font-size:15px;padding:12px 14px;bottom:14px;border-radius:12px}#tg-cap b{font-size:12px;margin-bottom:3px}#tg-sec{font-size:11px;left:10px;top:auto;bottom:auto;display:none}#tg-tag{min-width:30px;height:30px;font-size:15px}#tg-box{border-width:3px}}' +
    '#tg-sec{position:fixed;z-index:2147483603;left:28px;top:24px;padding:8px 16px;border-radius:99px;background:rgba(4,18,11,.9);border:1px solid rgba(242,201,76,.5);color:#f2c94c;font:800 18px Figtree,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;pointer-events:none}';
    document.head.appendChild(s);
    ['tg-box','tg-tag','tg-cap'].forEach(function(id){ if(!document.getElementById(id)){ var e = document.createElement('div'); e.id = id; if(id === 'tg-box') e.innerHTML = '<i></i>'; document.body.appendChild(e); } }); }
  window.__tg = {
    sec: function(t){ css(); var e = document.getElementById('tg-sec'); if(!e){ e = document.createElement('div'); e.id = 'tg-sec'; document.body.appendChild(e); } e.textContent = t; },
    box: function(r, n){ css(); var b = document.getElementById('tg-box'), t = document.getElementById('tg-tag'), p = 10;
      if(!r){ b.classList.remove('on'); t.classList.remove('on'); return; }
      b.style.left = (r.x - p) + 'px'; b.style.top = (r.y - p) + 'px'; b.style.width = (r.width + 2 * p) + 'px'; b.style.height = (r.height + 2 * p) + 'px'; b.classList.add('on');
      if(n){ t.textContent = n; var tx = r.x - p - 23, ty = r.y - p - 23; t.style.left = Math.max(6, tx) + 'px'; t.style.top = Math.max(6, ty) + 'px'; t.classList.add('on'); } else t.classList.remove('on'); },
    cap: function(title, text, top){ css(); var c = document.getElementById('tg-cap'); if(!title){ c.classList.remove('on'); return; }
      c.classList.remove('on'); setTimeout(function(){ c.innerHTML = '<b>' + title + '</b>' + text; c.classList.toggle('top', !!top); c.classList.add('on'); }, 160); },
    clear: function(){ css(); this.box(null); this.cap(null); }
  };
})();
