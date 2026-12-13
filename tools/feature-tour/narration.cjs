/* Writes the narration script with start times, from the scene list and the built segments. */
const fs = require('fs'), cp = require('child_process');
const T = __dirname, sc = require('./scenes.cjs');
const dur = f => +cp.execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 ${f}`).toString();
const order = ['INTRO', 'CH:01 Getting in', '02-signin', 'CH:02 The working day', '04-today', '05-person', '06-dashboard', '07-staff', '08-reports', '09-map',
  'CH:03 Places and staff phones', '10-places', '11-sched', '12-phones', '13-rules', 'S1', 'S2', 'S3', 'S4', '15-stops', 'CH:04 Reports', '16-summary', '17-ask',
  'CH:05 For the Command Chief', '18-chief', '19-command', '20-phone', '21-notes', 'OUTRO'];
const extra = {
  INTRO: ['DC Forest', 'Welcome to DC Forest, the tracking app of the Publicity and Extension Division, Lahore. In the next few minutes we will walk through every part of it.'],
  S1: ['The staff phone app', 'Each ranger opens their own link once, allows notifications, and adds it to the home screen. It explains how it works and lists their recent stops.'],
  S2: ['Unscheduled stop', 'If they stop outside their assigned places during duty hours, the phone buzzes and asks why. One tap picks a reason.'],
  S3: ['Answer now', 'If there is no answer in time, the screen turns red, the buzzer gets louder, and the officer in charge is alerted.'],
  S4: ['A recorded reason', 'They can record a short voice message or write the reason. It can be heard on Stops and reasons.'],
  OUTRO: ['Closing', 'DC Forest. Every officer, every nursery, every kilometre.'],
  '19-command': ['Command Centre', ['The Command Centre is the big-screen briefing for the boss. It greets by time of day and quietly prepares the satellite maps while it waits.',
    'Every nursery\'s satellite view is fetched before BEGIN, so the tour never waits on slow internet.', 'One tap on BEGIN, and the map flies in from Pakistan to Punjab.',
    'At each nursery the map locks on and the briefing opens: coordinates, status, first arrival, last signal and coverage.', 'The personnel file shows who is on site, who has left, and how far away anyone who has not arrived is.',
    'Auto moves on by itself. Next or Back step through by hand, and Exit leaves the tour.', 'Pressing Next switches to manual: the screen stays on each nursery until Next is pressed again.',
    'After the tour, the whole division, live: out right now, moved today, kilometres, nurseries staffed and what needs attention.', 'Fleet right now shows moving, idle, stopped and offline, then everyone standing still: how long, and where.',
    'Each nursery shows how many are present out of how many are expected. Tap one to fly there.', 'Arrivals, reasons and the day\'s longest distance roll along the live ticker.',
    'Day in 30 seconds replays every route of the day as a time-lapse. On a wall screen it plays by itself every 20 minutes from 5 pm.'].join(' ')],
  '20-phone': ['On a phone', 'The same briefing fits a phone. Nurseries, Idle and Day in 30 seconds slide up from the bottom, and every page works on a phone.'],
};
const segs = fs.readFileSync(T + '/seg/list.txt', 'utf8').trim().split('\n').map(l => T + '/seg/' + l.match(/'(.+)'/)[1]);
let t = 0, out = ['# DC Forest feature tour: narration script', '', 'Times are where each part starts in dcf-feature-tour.mp4. Read at a calm pace; each block fits its scene.', ''];
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
order.forEach((k, i) => {
  const d = dur(segs[i]);
  if (k.startsWith('CH:')) { out.push(`## ${mmss(t)}  Part ${k.slice(3, 5)}: ${k.slice(6)}`, '', `Part ${+k.slice(3, 5)}. ${k.slice(6)}.`, ''); }
  else if (extra[k]) { out.push(`### ${mmss(t)}  ${extra[k][0]}`, '', extra[k][1], ''); }
  else { const s = sc.find(x => x.id === k); out.push(`### ${mmss(t)}  ${s.sec}`, '', s.steps.map(x => x.text).join(' '), ''); }
  t += d;
});
out.push(`Total running time ${mmss(t)}.`);
fs.writeFileSync(T + '/dcf-feature-tour-narration.md', out.join('\n'));
console.log('narration written, total', mmss(t), 'segments', segs.length, 'order', order.length);
