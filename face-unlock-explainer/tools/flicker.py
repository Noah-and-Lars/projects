# Looks for flicker in the finished video: pixels that change and change straight back
# (A, B, A over three frames in a row). Prints a count for every half second and where
# on screen the worst of it is, so a person can go and look at those frames.
#   python3 tools/flicker.py [file]      (needs numpy and ffmpeg)
import subprocess, sys, numpy as np
f = sys.argv[1] if len(sys.argv) > 1 else 'out/final.mp4'
W, H = 270, 480
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'scale={W}:{H}:flags=neighbor,format=rgb24', '-f', 'rawvideo', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).astype(np.int16)
d = lambda a, b: np.abs(a - b).max(axis=-1)
for s in range(0, len(fr) - 2, 15):
    acc = np.zeros((H, W), np.int32)
    for n in range(s, min(s + 15, len(fr) - 2)):
        acc += ((d(fr[n], fr[n + 1]) > 60) & (d(fr[n + 1], fr[n + 2]) > 60) & (d(fr[n], fr[n + 2]) < 25))
    acc[:40] = 0                       # the top bar's counter and meter change on purpose
    tot = int(acc.sum())
    rows = acc.reshape(8, 60, W).sum(axis=(1, 2))
    print(f'{s / 30:5.1f} s  {tot:6d}  by band (top to bottom): ' + ' '.join(f'{int(r):5d}' for r in rows))
