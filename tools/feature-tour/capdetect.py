import sys, subprocess, numpy as np
def frames(f, y0, y1, fps=10):
    w, h = 1180 // 4, (y1 - y0) // 4
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'fps={fps},crop=1180:{y1-y0}:370:{y0},scale={w}:{h},format=gray', '-f', 'rawvideo', '-'], capture_output=True)
    a = np.frombuffer(p.stdout, np.uint8); return a.reshape(-1, h, w).astype(float)
def caption_starts(f, n):
    """times (s) at which each of the n captions appears, found from changes in the caption bands."""
    sig = None
    for y0, y1 in ((880, 1060), (20, 200)):
        fr = frames(f, y0, y1); d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))
        sig = d if sig is None else sig[:len(d)] + d[:len(sig)]
    # a caption change = fade out + fade in within ~0.7 s: smooth and pick peaks
    k = np.convolve(sig, np.ones(5) / 5, 'same'); fps = 10
    order = np.argsort(-k); picks = []
    for i in order:
        if all(abs(i - j) > 2.5 * fps for j in picks): picks.append(i)
        if len(picks) >= n: break
    return sorted(round(i / fps, 1) for i in picks)
if __name__ == '__main__':
    print(caption_starts(sys.argv[1], int(sys.argv[2])))

def signal(f):
    sig = None
    for y0, y1 in ((880, 1060), (20, 200)):
        fr = frames(f, y0, y1); d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))
        sig = d if sig is None else sig[:len(d)] + d[:len(sig)]
    return np.convolve(sig, np.ones(3) / 3, 'same')
def peaks(sig, fps=10):
    thr = max(np.median(sig) * 4, np.percentile(sig, 85))
    return [i / fps for i in range(1, len(sig) - 1) if sig[i] >= thr and sig[i] >= sig[i - 1] and sig[i] >= sig[i + 1]]
def align(f, rel):
    """rel: expected caption times relative to the first. Returns detected times."""
    pk = peaks(signal(f)); best = (-1, 0)
    for off10 in range(0, 60):
        off = off10 / 10; m = sum(1 for r in rel if any(abs(p - (r + off)) < .8 for p in pk))
        if m > best[0]: best = (m, off)
    off = best[1]; out = []
    for r in rel:
        e = r + off; near = [p for p in pk if abs(p - e) < 1.2]
        out.append(round(min(near, key=lambda p: abs(p - e)) if near else e, 1))
    return out, best
