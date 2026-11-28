/* Daily figures for the summary, the arrivals report and Ask. Needs owner-lib.js (window.DCF).
   Exposes window.DCFR.day(date) and DCFR.days(from, to), each resolving to the day's computed figures.
   Arrival = first report inside any of the person's assigned places that day.
   Duty = the person's own days/hours if set under Places > Who goes where, else the division's. */
(function(){
  'use strict';
  var D = window.DCF, GRACE = 15;   // minutes after duty start that still count as on time
  var setup = null, cache = {};
  function getSetup(){ return setup || (setup = D.get('api/field/setup').catch(function(){ return null; }).then(function(s){ return s || {places:[], assign:{}, cfg:{}}; })); }
  function hhmm(s){ var m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; }
  function clock(min){ if(min == null) return '—'; var h = Math.floor(min / 60), m = min % 60, ap = h < 12 ? 'AM' : 'PM'; return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + ' ' + ap; }
  function dist(a, b, c, d){ var R = 6371000, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
  function weekday(date){ return new Date(date + 'T12:00:00Z').getUTCDay(); }
  function nice(n){ return String(n || '').replace(/^Extension Nursery,?\s*/i, '').replace(/^Government Nursery\s*/i, ''); }

  function day(date){
    if(cache[date]) return cache[date];
    var today = D.pkDay();
    return (cache[date] = Promise.all([D.loadStaff(), getSetup(),
      D.get('api/trail.json?date=' + date).catch(function(){ return null; }),
      D.get('api/activity.json?date=' + date).catch(function(){ return null; }),
      D.get('api/field/incidents?from=' + date + '&to=' + date).catch(function(){ return null; })]).then(function(r){
      var st = r[0], su = r[1], trail = (r[2] && r[2].vehicles) || {}, act = (r[3] && r[3].vehicles) || {}, inc = (r[4] && r[4].incidents) || [];
      var cfg = su.cfg || {}, P = {}; (su.places || []).forEach(function(p){ P[p.id] = p; });
      var wd = weekday(date), nowMin = date === today ? D.mod(Date.now() / 1000) : 24 * 60;

      /* arrivals: everyone with an assigned place */
      var arrivals = Object.keys(su.assign || {}).filter(function(reg){ return (su.assign[reg].places || []).length; }).map(function(reg){
        var a = su.assign[reg], places = a.places.map(function(id){ return P[id]; }).filter(Boolean), pts = trail[reg] || [];
        var days = a.days && a.days.length ? a.days : (cfg.dutyDays || [1, 2, 3, 4, 5, 6]), start = hhmm(a.start) ?? hhmm(cfg.dutyStart) ?? 480, end = hhmm(a.end) ?? hhmm(cfg.dutyEnd) ?? 960;
        var duty = days.indexOf(wd) > -1, first = null, last = null, at = null;
        pts.forEach(function(p){ places.forEach(function(pl){ if(dist(p[1], p[2], pl.lat, pl.lon) <= (pl.radius || 200)){ if(first == null){ first = p[0]; at = pl; } last = p[0]; } }); });
        var arr = first != null ? D.mod(first) : null, status, late = null;
        if(!duty) status = first != null ? 'extra' : 'off';
        else if(arr != null){ late = arr - start; status = late > GRACE ? 'late' : 'ontime'; }
        else status = nowMin < start + GRACE ? 'notyet' : 'absent';
        var p = D.person(reg);
        return {reg:reg, name:p.name, post:p.post, photo:p.photo, place: at ? nice(at.name) : places.map(function(x){ return nice(x.name); }).join(', ') || '—',
          duty:duty, start:start, end:end, startTxt:clock(start), arrived:first, arrivedTxt: first != null ? D.pkt(first) : '—', leftTxt: last != null ? D.pkt(last) : '—',
          onSiteMin: first != null && last != null ? Math.round((last - first) / 60) : 0, status:status, lateMin: late, watching: !a.off};
      }).sort(function(a, b){ var o = {absent:0, late:1, notyet:2, ontime:3, extra:4, off:5}; return o[a.status] - o[b.status] || (b.lateMin || 0) - (a.lateMin || 0) || a.name.localeCompare(b.name); });

      /* movement: every bike on the staff list */
      var move = [], still = [];
      st.rows.forEach(function(row){
        if(!row.vehicle) return; var s = act[row.vehicle], p = D.person(row.vehicle);
        var x = {reg:row.vehicle, name:p.name, post:p.post, sec:p.sec, status:row.status, km: s ? s.km : 0, movingMin: s ? s.movingMin : 0, first: s && s.firstMove, lastMove: s && s.lastMove, maxSpeed: s && s.maxSpeed};
        if(s && s.movingMin > 0) move.push(x); else if(row.status === 'active') still.push(x);
      });
      move.sort(function(a, b){ return b.km - a.km; });

      var stops = inc.map(function(x){ return {reg:x.reg, name:D.person(x.reg).name, from:x.from, status:x.status, reason: x.answer ? (x.answer.reason || 'Reason recorded') : null, late: x.answer && x.answer.late}; });
      var reached = {}; arrivals.forEach(function(a){ if(a.arrived != null) reached[a.place] = 1; });
      var onDuty = arrivals.filter(function(a){ return a.duty; });
      return {date:date, isToday: date === today, recorded: !!r[2] && Object.keys(trail).length > 0, arrivals:arrivals, move:move, still:still, stops:stops, places: su.places || [], cfg:cfg,
        totals:{out:move.length, bikes:st.rows.filter(function(r){ return r.vehicle; }).length, km:Math.round(move.reduce(function(t, x){ return t + x.km; }, 0)),
          placesReached:Object.keys(reached).length, placesTotal:(su.places || []).length,
          onDuty:onDuty.length, ontime:onDuty.filter(function(a){ return a.status === 'ontime'; }).length, late:onDuty.filter(function(a){ return a.status === 'late'; }).length,
          absent:onDuty.filter(function(a){ return a.status === 'absent'; }).length, notyet:onDuty.filter(function(a){ return a.status === 'notyet'; }).length,
          stops:stops.length, answered:stops.filter(function(s){ return s.reason; }).length}};
    }));
  }
  function days(from, to){ var out = [], d = from; while(d <= to && out.length < 31){ out.push(day(d)); d = D.addDays(d, 1); } return Promise.all(out); }
  window.DCFR = {day:day, days:days, clock:clock, nice:nice, GRACE:GRACE};
})();
