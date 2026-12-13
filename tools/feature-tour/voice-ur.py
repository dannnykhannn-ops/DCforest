"""Lays each Urdu line where its caption appears in the Urdu recording, then mixes voice and music."""
import json, re, subprocess, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import capdetect as C
T = os.path.dirname(os.path.abspath(__file__)); S = os.path.dirname(T); V = S + '/vo-ur'
D = json.load(open(V + '/durs.json'))
def dur(f): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)
hold = lambda k, ms: max(ms, D[k] * 1000 + 1300) / 1000 if k in D else ms / 1000
scenes = json.loads(subprocess.run(['node', '-e', 'const s=require("./scenes.cjs");console.log(JSON.stringify(s.map(x=>({id:x.id,steps:(x.steps||[]).map(t=>({ms:t.ms||5000,scroll:!!t.scroll}))}))))'], capture_output=True, text=True, cwd=T).stdout)
SC = {s['id']: s for s in scenes}
ACT = {('04-today', 5): 3.3, ('09-map', 3): 8.4, ('17-ask', 0): 5.8, ('21-notes', 1): 4.0}
order = ['intro', 'ch1', '02-signin', 'ch2', '04-today', '05-person', '06-dashboard', '07-staff', '08-reports', '09-map', 'ch3', '10-places', '11-sched', '12-phones', '13-rules',
         'staff1', 'staff2', 'staff3', 'staff4', '15-stops', 'ch4', '16-summary', '17-ask', 'ch5', '18-chief', '19-command', 'phone', '21-notes', 'outro']
segs = [T + '/seg-ur/' + re.search(r"'(.+)'", l)[1] for l in open(T + '/seg-ur/list.txt').read().strip().split('\n')]
assert len(segs) == len(order)
st = []; t = 0
for f in segs: st.append(t); t += dur(f)
total = t; pl = []
for i, k in enumerate(order):
    if k in SC and k != '19-command':
        steps = SC[k]['steps']; rel = [0]
        for j in range(len(steps) - 1): rel.append(rel[-1] + hold(f'{k}-{j}', steps[j]['ms']) + ACT.get((k, j), 0) + (0.9 if steps[j + 1]['scroll'] else 0.55))
        caps, info = C.align(segs[i], rel) if len(rel) > 1 else ([C.align(segs[i], [0, 99])[0][0]], None)
        print(k, info, caps)
        for j, c in enumerate(caps): pl.append((st[i] + c + .35, f'{V}/{k}-{j}.mp3'))
    elif k == '19-command':
        w = [hold('cmd-%d' % j, ms) for j, ms in enumerate([6500, 6000, 4500, 7000, 6500, 7500, 6000, 6500, 7000, 6500, 6000])]
        a = [0, w[0], w[0] + w[1]]
        b = [0, w[3], w[3] + w[4]]; b.append(b[2] + w[5] + 6.5); b.append(b[3] + w[6] + 4.5)
        for j in (7, 8, 9, 10): b.append(b[-1] + w[j])
        ca, _ = C.align(segs[i], a); pk = C.peaks(C.signal(segs[i])); best = (-1, 0)
        for o in range(150, 700):
            off = o / 10; m = sum(1 for r in b if any(abs(p - (r + off)) < .8 for p in pk))
            if m > best[0]: best = (m, off)
        cb = [min([p for p in pk if abs(p - (r + best[1])) < 1.2] or [r + best[1]], key=lambda p: abs(p - r - best[1])) for r in b]
        caps = [0.5, 11.5, 18.5, 39.5, 49.5, 56.5, 73.5, 87.5, 94.5, 103.5, 111.5, 120.5]   # read off the recording
        print(k, 'by eye', caps)
        for j, c in enumerate(caps): pl.append((st[i] + c + .35, f'{V}/cmd-{j}.mp3'))
    else:
        pl.append((st[i] + (1.2 if k == 'intro' else 0.6), f'{V}/{k}.mp3'))
pl.sort(); out = []; end = 0
for tt, f in pl:
    s = max(tt, end + .15); out.append((s, f)); end = s + dur(f)
print('voice ends at %.1f of %.1f' % (end, total)); json.dump(out, open(V + '/placement.json', 'w'))
args = ['ffmpeg', '-v', 'error', '-y']; flt = []
for n, (s, f) in enumerate(out):
    args += ['-i', f]; flt.append(f'[{n}:a]aresample=44100,adelay={int(s*1000)}|{int(s*1000)}[v{n}]')
flt.append(''.join(f'[v{n}]' for n in range(len(out))) + f'amix=inputs={len(out)}:normalize=0,apad,atrim=0:{total:.2f}[vo]')
open(V + '/filter.txt', 'w').write(';'.join(flt))
subprocess.run(args + ['-filter_complex_script', V + '/filter.txt', '-map', '[vo]', '-ac', '2', V + '/voice-track.wav'], check=True)
print('voice track done')
