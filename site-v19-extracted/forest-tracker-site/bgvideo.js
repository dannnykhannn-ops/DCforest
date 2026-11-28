/* Moving background for a page, behind see-through dark panels.
   <script src="bgvideo.js" data-phone="assets/video/x-phone.mp4" data-wide="assets/video/x-1080.mp4"></script>
   Phones (or any tall window) get data-phone, wide screens get data-wide (falls back to data-phone).
   A still frame shows first and stays when data saving or reduced motion is on. No blur over the
   video, so it plays smoothly on ordinary laptops and phones. */
(function(){
  'use strict';
  var me = document.currentScript; if(!me) return;
  var phone = me.getAttribute('data-phone'), wide = me.getAttribute('data-wide') || phone, shade = me.getAttribute('data-shade') || '.55';
  var tall = function(){ return innerWidth <= 900 || innerHeight > innerWidth * 1.1; };
  var src = tall() ? phone : wide, poster = src.replace(/\.mp4$/, '.webp');
  var root = document.documentElement; root.setAttribute('data-vbg', '');

  var css = document.createElement('style');
  css.textContent =
    '.vbg{position:fixed;inset:0;z-index:-1;overflow:hidden;background:#04110b url(' + poster + ') center/cover;pointer-events:none}' +
    '.vbg video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 1.4s}' +
    '.vbg video.on{opacity:1}' +
    '.vbg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(3,12,8,' + shade + '),rgba(3,12,8,' + (+shade * .55).toFixed(2) + ') 40%,rgba(3,12,8,' + shade + '))}' +
    /* dark glass for the light pages (today, person, stops, places) */
    'html[data-vbg]{--bg:rgba(255,255,255,.07);--card:rgba(7,22,15,.74);--ink:#eef6f0;--muted:#b3c7ba;--line:rgba(255,255,255,.14);--soft:rgba(74,222,128,.16);color-scheme:dark}' +
    'html[data-vbg] body{background:transparent!important;color:var(--ink)}' +
    'html[data-vbg] input,html[data-vbg] select,html[data-vbg] textarea{background:rgba(0,0,0,.35)!important;color:var(--ink)!important;border-color:var(--line)!important}' +
    'html[data-vbg] select option{background:#0b1f15;color:#eef6f0}' +
    'html[data-vbg] h1,html[data-vbg] h2,html[data-vbg] h3{text-shadow:0 2px 10px rgba(0,0,0,.55)}' +
    /* bars and pills that were light on light pages */
    'html[data-vbg] header,html[data-vbg] .tabs:has(> a){background:rgba(3,12,8,.82)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}' +
    'html[data-vbg] th{background:#0d2219!important}' +
    'html[data-vbg] .id .now{background:rgba(3,12,8,.7)!important;color:#eef6f0!important}' +
    'html[data-vbg] [aria-selected="true"],html[data-vbg] .btn[aria-pressed="true"]:not(.ok):not(.fu){background:#eef6f0!important;color:#0b1a12!important;border-color:#eef6f0!important}';
  document.head.appendChild(css);

  function mount(){
    var box = document.createElement('div'); box.className = 'vbg'; box.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(box, document.body.firstChild);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData)) return;
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    v.preload = 'auto'; v.poster = poster; v.src = src; box.appendChild(v);
    v.addEventListener('playing', function(){ v.classList.add('on'); }, {once:true});
    var p = v.play(); if(p && p.catch) p.catch(function(){});
    document.addEventListener('visibilitychange', function(){ if(document.hidden) v.pause(); else v.play().catch(function(){}); });
  }
  if(document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
