/* Every scene of the feature tour: page, sign-in, and the steps (what to highlight, caption, how long). */
const W = (ms) => ms;
module.exports = [
 { id: '02-signin', sec: 'Getting in', url: '/gate', login: 'anon', steps: [
   { t: null, title: 'A private site', text: 'DC Forest is private. Everyone gets in with their own pass or PIN, so the tracking data never goes public.', ms: 6000 },
   { t: '#code', n: '1', title: 'Access pass', text: 'A visitor types a one-time pass. Each pass works once and lasts 30 minutes.', ms: 6000 },
   { t: '.crown', n: '2', title: '♛ Command Chief', text: 'Majid Shamrez signs in here with his own PIN and lands on his Command Chief page.', ms: 6000 } ] },
 { id: '04-today', sec: 'Today', url: '/today', steps: [
   { t: null, title: 'Today', text: 'The first screen of the day. Everything that matters, in one look.', ms: 5000 },
   { t: 'section[aria-label="Needs attention"]', n: '1', title: 'Needs attention', text: 'Problems first: trackers offline, high speed, moving while on leave, unanswered stops. Open or Call straight from here.', ms: 7000 },
   { t: 'section[aria-label="Totals"]', n: '2', title: 'Today so far', text: 'How many moved, the km covered, who has not moved and who is offline.', ms: 6000 },
   { t: 'section[aria-label="Out in the field"]', n: '3', title: 'Out now', text: 'Everyone on the road right now, with their state: moving, idle or stopped.', ms: 6000 },
   { t: 'section[aria-label="Not moved"]', n: '4', title: 'Not moved today', text: 'Active staff whose bike has not moved yet today.', ms: 5500 },
   { t: '.search input', n: '5', title: 'Search anyone', text: 'Type a name, bike number, phone, post or nursery to jump to that person.', ms: 4000, act: async p => { await p.type('.search input', 'Rizwan', { delay: 90 }); await p.waitForTimeout(1500); } },
   { t: 'nav.qlinks, .hlinks', n: '6', title: 'Shortcuts', text: 'Daily summary, Ask, Stops & reasons, Places and the main page, each a tap away.', ms: 5500, pre: async p => { await p.fill('.search input', ''); await p.evaluate(() => scrollTo(0, 0)); } } ] },
 { id: '05-person', sec: 'One person', url: '/person?reg=GAA-5510', steps: [
   { t: '.id', n: '1', title: 'One person, whole picture', text: 'Photo, post, and where their bike is right now.', ms: 5500 },
   { t: '#acts', n: '2', title: 'One-tap actions', text: 'Call, WhatsApp, see them on the map, get directions, set their duty hours and nursery, or see their week.', ms: 7000 },
   { t: 'section[aria-label="Day"]', n: '3', title: 'Their day', text: 'Km, start time, moving time and stops, with a timeline of every stop and its street address.', ms: 6500 },
   { t: 'section[aria-label="Last 7 days"]', n: '4', title: 'Last 7 days', text: 'Kilometres day by day, at a glance.', ms: 5000 },
   { t: 'section[aria-label="Unscheduled stops"]', n: '5', title: 'Unscheduled stops', text: 'Stops outside their assigned places, with the reason they gave.', ms: 5500 },
   { t: 'section[aria-label="Details"]', n: '6', title: 'Details', text: 'Bike, duty status, posting, phone and signal strength.', ms: 5000, scroll: true } ] },
 { id: '06-dashboard', sec: 'Dashboard', url: '/dashboard', theme: 'forest', steps: [
   { t: '#stats', n: '1', title: 'Fleet at a glance', text: 'All bikes, moving, weak mobile signal, and offline trackers.', ms: 6000 },
   { t: '#strip', n: '2', title: 'Status strip', text: 'Tap any state to filter the list: moving, idle, stopped, offline, weak signal, no GPS.', ms: 6000 },
   { t: '.abtn >> nth=0', n: '3', title: 'Quick buttons', text: 'Track the fleet, view posts, the activity log, reports and alerts.', ms: 5500, box: '.abtn >> nth=0', boxParent: true },
   { t: '#fleet', n: '4', title: 'Fleet status', text: 'Every vehicle with its rider, status, signal and last update. Sort any column, search anything.', ms: 6500 },
   { t: '#ring', n: '5', title: 'Staffing summary', text: 'Posts staffed against posts vacant, by section.', ms: 5500 } ] },
 { id: '07-staff', sec: 'Staff directory', url: '/dashboard', theme: 'forest', pre: async p => { await p.locator('.sc').first().scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, -260)); await p.waitForTimeout(800); }, steps: [
   { t: '#staff .filters, #secChips', n: '1', title: 'Staff directory', text: 'Every officer and ranger, grouped by section. Filter, or search by name, bike or nursery.', ms: 6500 },
   { t: '.sc >> nth=0', n: '2', title: 'Staff card', text: 'Photo, name, post, bike number plate and live status, with Call and View Tracker.', ms: 7000 },
   { t: '.sc-plate >> nth=0', n: '3', title: 'Number plate', text: 'The bike registration, as on the real plate.', ms: 5000 } ] },
 { id: '08-reports', sec: 'Alerts · Activity · Reports', url: '/dashboard#alerts', theme: 'forest', steps: [
   { t: '#alerts', n: '1', title: 'Alerts', text: 'Everything that needs a look, most urgent first. Red is only ever used for problems.', ms: 6500 },
   { t: '#activity', n: '2', title: 'Activity log', text: 'Any day: who moved, when they started and stopped, km and moving time.', ms: 6500, scroll: true },
   { t: '#reports', n: '3', title: 'Reports', text: 'Today, yesterday, 7 or 30 days: km, moving time, usual start time and top speed per person.', ms: 6500, scroll: true },
   { t: '#csv', n: '4', title: 'Download or print', text: 'Download as a spreadsheet or print the report.', ms: 5000, scroll: true } ] },
 { id: '09-map', sec: 'Live map', url: '/control', theme: 'new', wait: 7000, steps: [
   { t: '#wstats', n: '1', title: 'The Living Wall', text: 'The live map. Counters across the top for bikes, moving, weak signal and offline.', ms: 6000 },
   { t: '#side', n: '2', title: 'Everyone, by name', text: 'The list of staff with photos and live status. Filter by state or search.', ms: 6000 },
   { t: '#map', n: '3', title: 'On the map', text: 'Every rider shown by name and photo, updated every 5 minutes.', ms: 5500 },
   { t: '#list [role=listitem] >> nth=3', n: '4', title: 'Tap anyone', text: 'Their route today, every stop with times, and a card with Call, WhatsApp and Directions.', ms: 9000, act: async p => { await p.click('#list [role=listitem] >> nth=3'); await p.waitForTimeout(7000); }, boxAfter: '#map' },
   { t: '#trailsBtn', n: '5', title: 'Routes today and map styles', text: "Show everyone's routes at once, switch names on or off, and change between map, dark and satellite.", ms: 6000 } ] },
 { id: '10-places', sec: 'Places', url: '/places', wait: 5000, steps: [
   { t: '#map', n: '1', title: 'Nurseries and places', text: 'Every nursery and office on the map. Each has a circle: being inside it counts as being there.', ms: 6500 },
   { t: 'text=Saved places', n: '2', title: 'Add a place', text: 'Tap the map, or paste a Google Maps link or coordinates. Set the size of the circle.', ms: 6500 },
   { t: '.tabs', n: '3', title: 'Four parts', text: 'Places, Who goes where, Staff phones and Rules.', ms: 5000 } ] },
 { id: '11-sched', sec: 'Who goes where', url: '/places#sched=GAA-5510', wait: 5500, steps: [
   { t: 'tr[data-reg="GAA-5510"] td >> nth=0', n: '1', title: 'Who goes where', text: 'Each person gets their nursery or office, and their own duty days and hours.', ms: 6500 },
   { t: 'tr[data-reg="GAA-5510"] .pick', n: '2', title: 'Allowed places', text: 'Tick the places this person may stop at. Stops there never count against them.', ms: 6000 },
   { t: 'tr[data-reg="GAA-5510"] .days', n: '3', title: 'Duty days and hours', text: 'Leave empty to use the division hours, Monday to Saturday, 8 to 4.', ms: 6000 },
   { t: 'tr[data-reg="GAA-5510"] .sw', n: '4', title: 'Watch', text: 'Turn Watch on, and an unscheduled stop during duty makes their phone ask for a reason.', ms: 6500 } ] },
 { id: '12-phones', sec: 'Staff phones', url: '/places#phones', wait: 5000, steps: [
   { t: '#phones tr >> nth=0', n: '1', title: 'A pass for each person', text: 'Make pass gives a code. Send it with the link dcforest.vercel.app/staff on WhatsApp.', ms: 7000 },
   { t: 'button[data-mk] >> nth=0', n: '2', title: 'Make pass · Test buzz', text: 'Once their phone is linked, Test buzz checks that it rings. Cancel phone if it is lost.', ms: 6000 },
   { t: '#ownerPush', n: '3', title: 'Alerts for the officer in charge', text: 'The officer in charge can turn on alerts on their own phone, to hear when someone does not answer.', ms: 6000, scroll: true } ] },
 { id: '13-rules', sec: 'Rules', url: '/places#settings', wait: 4500, steps: [
   { t: '#t-settings', n: '1', title: 'The rules', text: 'How long a stop must last before it counts, how long staff have to answer, how often the buzzer repeats, and the division duty hours.', ms: 8000 } ] },
 { id: '15-stops', sec: 'Stops & reasons', url: '/stops', steps: [
   { t: '.filters', n: '1', title: 'Stops & reasons', text: 'Every unscheduled stop, with the reason given. Filter by person, by days, or by status.', ms: 6500 },
   { t: '.sum', n: '2', title: 'The tally', text: 'How many stops, how many answered, accepted or needing a follow-up.', ms: 5500 },
   { t: 'main, .wrap >> nth=0', n: '3', title: 'Accept or follow up', text: 'Listen to the recorded reason, then Accept it or mark it for follow-up.', ms: 6000 } ] },
 { id: '16-summary', sec: 'Daily summary', url: '/summary?date=2026-11-28', steps: [
   { t: '.hero', n: '1', title: 'The 6 pm report', text: 'The whole day on one page, ready at 6 pm. Go back up to 31 days.', ms: 6000 },
   { t: '.tiles', n: '2', title: 'The day in numbers', text: 'Bikes out, km, nurseries reached, stops, and who arrived on time, late or not at all.', ms: 7000 },
   { t: '#arrivals', n: '3', title: 'Arrivals at nurseries', text: 'When each person reached their nursery, against their own duty start, with 15 minutes allowed.', ms: 7500, scroll: true, box: '#arrivals + .card' },
   { t: '#print', n: '4', title: 'Save as PDF', text: 'Clean white A4 pages to send or print.', ms: 5500, pre: async p => p.evaluate(() => scrollTo(0, 0)) } ] },
 { id: '17-ask', sec: 'Ask', url: '/ask', steps: [
   { t: '#f', n: '1', title: 'Ask in plain words', text: 'Type a question the way you would ask a person.', ms: 7000, act: async p => { await p.type('#q', 'Who covered the most km this week?', { delay: 60 }); await p.click('form button'); await p.waitForTimeout(2500); } },
   { t: '.a >> nth=0', n: '2', title: 'A straight answer', text: 'Straight from the tracking data, with links to each person.', ms: 6000 },
   { t: '#chips', n: '3', title: 'Try these', text: 'Who was late this week? Where is a person? Who is at a nursery? Which trackers are offline?', ms: 6500 } ] },
 { id: '18-chief', sec: 'Command Chief', url: '/chief', steps: [
   { t: '.hero', n: '1', title: 'Majid Shamrez', text: 'His own page and PIN: the greeting changes with the time of day.', ms: 6000 },
   { t: '#stats', n: '2', title: 'The division at a glance', text: 'Out right now, moved today, km travelled and what needs attention.', ms: 6000 },
   { t: '.panels >> nth=0', n: '3', title: 'His command', text: 'Today, Live map, Stops & reasons and Reports, each with its live number.', ms: 6500, scroll: true },
   { t: '.panels >> nth=1', n: '4', title: 'And more', text: 'People, the Command Centre screen, Nurseries, the Daily summary and Ask. View only.', ms: 6500, scroll: true } ] },
 { id: '19-command', sec: 'Command Centre', url: '/command', command: true },
 { id: '21-notes', sec: 'Reviewer notes', url: '/today', notes: true, steps: [
   { t: '.nt-dock', n: '1', title: 'Notes for reviewers', text: 'Reviewers can pin a note on any spot of any page. Pin switches it on, Notes lists every note.', ms: 7000,
     pre: async p => { await p.evaluate(() => { const s = document.getElementById('tg-css'); if (s) s.textContent = s.textContent.replace('.nt-dock,.nt-panel,#nt-slot{display:none!important}', ''); }); await p.waitForTimeout(600); } },
   { t: '.nt-pinbtn', n: '2', title: 'Pin ON', text: 'The pointer becomes a pin. Tap the spot the note is about.', ms: 5500, act: async p => { await p.click('.nt-pinbtn'); await p.waitForTimeout(1200); await p.mouse.click(700, 420); await p.waitForTimeout(1500); } },
   { t: '.nt-pop', n: '3', title: 'Write and save', text: 'Type the note and save. Everyone with access sees the pin on that exact spot, until it is marked done.', ms: 6500 } ] },
];
