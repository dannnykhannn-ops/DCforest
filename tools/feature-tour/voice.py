"""Splits each narration block into one clip per caption, finds when each caption appears, and lays the clips there."""
import json, re, subprocess, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__)); import capdetect as C
T = os.path.dirname(os.path.abspath(__file__)); S = os.path.dirname(T); V = S + '/vo'
def dur(f): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)
def pcm(f):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True); return np.frombuffer(p.stdout, np.int16).astype(float)
def silences(f):
    a = pcm(f); w = 160; e = np.sqrt(np.convolve(a ** 2, np.ones(w) / w, 'same'))[::w]   # 10 ms frames
    q = e < max(250, np.percentile(e, 20) * 1.5); out = []; i = 0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]: j += 1
            if j - i >= 25: out.append(((i + j) / 2) / 100)
            i = j
        else: i += 1
    return out
def split(f, texts):
    """cut points between texts: the silence closest to the share of characters spoken so far."""
    D = dur(f); sil = silences(f); tot = sum(len(t) for t in texts); cuts = []; c = 0
    for t in texts[:-1]:
        c += len(t); e = D * c / tot
        cand = [s for s in sil if (not cuts or s > cuts[-1] + .5)]
        cuts.append(min(cand, key=lambda s: abs(s - e)) if cand else e)
    edges = [0] + cuts + [D]; return [(edges[i], edges[i + 1]) for i in range(len(texts))]
sys.path.insert(0, T)
scenes = json.loads(subprocess.run(['node', '-e', '''const s=require("./scenes.cjs");console.log(JSON.stringify(s.map(x=>({id:x.id,steps:(x.steps||[]).map(t=>({text:t.text,ms:t.ms||5000,scroll:!!t.scroll,act:!!t.act}))}))))'''], capture_output=True, text=True, cwd=T).stdout)
SC = {s['id']: s for s in scenes}
ACT = {('04-today', 5): 3.3, ('09-map', 3): 8.4, ('17-ask', 0): 5.8, ('21-notes', 1): 4.0}
OLD = ['INTRO', 'CH', '02-signin', '03-developer', 'CH', '04-today', '05-person', '06-dashboard', '07-staff', '08-reports', '09-map', 'CH', '10-places', '11-sched', '12-phones', '13-rules',
       'S1', 'S2', 'S3', 'S4', '15-stops', 'CH', '16-summary', '17-ask', 'CH', '18-chief', '19-command', '20-phone', '21-notes', 'OUTRO']
E = S + '/vo-en'
order = ['INTRO', 'CH1', '02-signin', 'CH2', '04-today', '05-person', '06-dashboard', '07-staff', '08-reports', '09-map', 'CH3', '10-places', '11-sched', '12-phones', '13-rules',
         'S1', 'S2', 'S3', 'S4', '15-stops', 'CH4', '16-summary', '17-ask', 'CH5', '18-chief', '19-command', '20-phone', '21-notes', 'OUTRO']
segs = [T + '/seg/' + re.search(r"'(.+)'", l)[1] for l in open(T + '/seg/list.txt').read().strip().split('\n')]
assert len(segs) == len(order), (len(segs), len(order))
CMD = ["The Command Centre is the big-screen briefing for the boss. It greets by time of day and quietly prepares the satellite maps while it waits.",
 "Every nursery's satellite view is fetched before BEGIN, so the tour never waits on slow internet.", "One tap on BEGIN, and the map flies in from Pakistan to Punjab.",
 "At each nursery the map locks on and the briefing opens: coordinates, status, first arrival, last signal and coverage.", "The personnel file shows who is on site, who has left, and how far away anyone who has not arrived is.",
 "Auto moves on by itself. Next or Back step through by hand, and Exit leaves the tour.", "Pressing Next switches to manual: the screen stays on each nursery until Next is pressed again.",
 "After the tour, the whole division, live: out right now, moved today, kilometres, nurseries staffed and what needs attention.", "Fleet right now shows moving, idle, stopped and offline, then everyone standing still: how long, and where.",
 "Each nursery shows how many are present out of how many are expected. Tap one to fly there.", "Arrivals, reasons and the day's longest distance roll along the live ticker.",
 "Day in 30 seconds replays every route of the day as a time-lapse. On a wall screen it plays by itself every 20 minutes from 5 pm."]
starts = []; t = 0
for f in segs: starts.append(t); t += dur(f)
total = t; places = []   # (time, file, from, to)
OLDK = {'CH1': 1, 'CH2': 4, 'CH3': 11, 'CH4': 21, 'CH5': 24}
for i, (k, seg) in enumerate(zip(order, segs)):
    vo = V + '/%02d.mp3' % (OLDK[k] if k in OLDK else OLD.index(k))
    over = {'CH2': 'ch2', 'S3': 'staff3', 'S4': 'staff4'}
    if k in over: vo = E + '/' + over[k] + '.mp3'
    if k in SC and k not in ('19-command',) and SC[k]['steps'] and len(SC[k]['steps']) > 1:
        st = SC[k]['steps']; rel = [0]
        for j, s in enumerate(st[:-1]): rel.append(rel[-1] + s['ms'] / 1000 + ACT.get((k, j), 0) + (0.9 if st[j + 1]['scroll'] else 0.55))
        caps, info = C.align(seg, rel); print(k, 'matched', info, caps)
        if os.path.exists(f'{E}/{k}-0.mp3'):
            for j, c in enumerate(caps): f = f'{E}/{k}-{j}.mp3'; places.append((starts[i] + c + .35, f, 0, dur(f)))
        else:
            parts = split(vo, [s['text'] for s in st])
            for c, p in zip(caps, parts): places.append((starts[i] + c + .35, vo, p[0], p[1]))
    elif k == '19-command':
        a = [0, 6.5, 12.5]; b = [0, 7, 13.5, 27.5, 38, 44.5, 51.5, 58, 64, 85]
        pk = C.peaks(C.signal(seg)); ca, _ = C.align(seg, a)
        best = (-1, 0)
        for o in range(150, 450):
            off = o / 10; m = sum(1 for r in b if any(abs(p - (r + off)) < .8 for p in pk))
            if m > best[0]: best = (m, off)
        cb = [min([p for p in pk if abs(p - (r + best[1])) < 1.2] or [r + best[1]], key=lambda p: abs(p - r - best[1])) for r in b]
        caps = [4.5, 11, 18, 37.5, 44.3, 50.5, 65.5, 76.5, 82.5, 88.5, 95.5, 101.5]   # read off the recording
        print(k, 'matched', best, caps); parts = split(vo, CMD)
        for c, p in zip(caps, parts): places.append((starts[i] + c + .35, vo, p[0], p[1]))
    else:
        places.append((starts[i] + (0.6 if k != 'INTRO' else 1.2), vo, 0, dur(vo)))
# keep clips from overlapping: start each one after the previous ends
places.sort(); out = []; end = 0
for tt, f, a, b in places:
    s = max(tt, end + .15); out.append((s, f, a, b)); end = s + (b - a)
print('voice ends at %.1f of %.1f' % (end, total))
json.dump(out, open(V + '/placement.json', 'w'))
# build the voice track
args = ['ffmpeg', '-v', 'error', '-y']; flt = []
for n, (s, f, a, b) in enumerate(out):
    args += ['-ss', '%.3f' % a, '-t', '%.3f' % (b - a), '-i', f]; flt.append(f'[{n}:a]aresample=44100,adelay={int(s*1000)}|{int(s*1000)}[v{n}]')
flt.append(''.join(f'[v{n}]' for n in range(len(out))) + f'amix=inputs={len(out)}:normalize=0,apad,atrim=0:{total:.2f}[vo]')
open(V + '/filter.txt', 'w').write(';'.join(flt))
subprocess.run(args + ['-filter_complex_script', V + '/filter.txt', '-map', '[vo]', '-ac', '2', V + '/voice-track.wav'], check=True)
print('voice track done')
