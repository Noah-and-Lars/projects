"""Checks every rendered frame of a clip, so nothing has to be judged from a few samples.

    blender -b -P tools\\check_frames.py -- FRAMES_DIR [SHEET.png] [every]

For each frame it prints
  mean     average colour (a jump between two frames is a flash, a glitch or a cut)
  white    share of the picture that is blown out to near white
  detail   how much edge detail the picture holds. A frame that is only smoke has almost none.
  change   how much the picture differs from the frame before
and it marks frames whose detail is far below the clip's usual level as SMOKE-ONLY? and frames
whose change is far above their neighbours' as JUMP. With SHEET.png it also saves a contact sheet
of every `every`-th frame (default 6) at quarter size with frame numbers.
Uses only image loading and numpy: no rendering, no graphics card.
"""
import bpy, os, sys
import numpy as np

a = sys.argv[sys.argv.index("--") + 1:]
src = a[0]
sheet = a[1] if len(a) > 1 else None
every = int(a[2]) if len(a) > 2 else 6
FONT = {"0": "111101101101111", "1": "010110010010111", "2": "111001111100111", "3": "111001111001111",
        "4": "101101111001001", "5": "111100111001111", "6": "111100111101111", "7": "111001001001001",
        "8": "111101111101111", "9": "111101111001111"}


def load(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    p = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(p)
    bpy.data.images.remove(img)
    return p.reshape(h, w, 4)[::-1, :, :3]


def label(t, text, s=3):
    t[:5 * s + 2 * s, :len(text) * 4 * s + 2 * s] = 0.05
    for i, ch in enumerate(text):
        g = np.kron(np.array([int(c) for c in FONT[ch]], np.float32).reshape(5, 3), np.ones((s, s), np.float32))
        y0, x0 = s, s + i * 4 * s
        t[y0:y0 + 5 * s, x0:x0 + 3 * s] = np.maximum(t[y0:y0 + 5 * s, x0:x0 + 3 * s], g[..., None])


files = sorted(f for f in os.listdir(src) if f.lower().endswith(".png"))
rows, tiles, prev = [], [], None
for f in files:
    full = load(os.path.join(src, f))
    h, w, _ = full.shape
    q = full[:h // 4 * 4, :w // 4 * 4].reshape(h // 4, 4, w // 4, 4, 3).mean(axis=(1, 3))
    lum = q @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    detail = float(np.abs(np.diff(lum, axis=0)).mean() + np.abs(np.diff(lum, axis=1)).mean())
    change = float(np.abs(q - prev).mean()) if prev is not None else 0.0
    prev = q
    num = int("".join(c for c in os.path.splitext(f)[0] if c.isdigit()))
    rows.append([num, q.mean(axis=(0, 1)), float((q.min(axis=2) > 0.92).mean()) * 100, detail, change])
    if sheet and (len(rows) - 1) % every == 0:
        t = q.copy(); label(t, str(num)); tiles.append(t)

usual = float(np.median([r[3] for r in rows]))
flags = 0
for i, (num, m, white, detail, change) in enumerate(rows):
    near = [rows[j][4] for j in (i - 2, i - 1, i + 1, i + 2) if 0 < j < len(rows)]
    mark = ""
    if detail < 0.35 * usual:
        mark += "  SMOKE-ONLY?"
    if near and change > 2.5 * max(np.median(near), 1e-4) and change > 0.01:
        mark += "  JUMP"
    flags += bool(mark)
    print(f"CHECK f_{num:04d} mean {m[0]:.3f} {m[1]:.3f} {m[2]:.3f}  white {white:5.1f}%  detail {detail:.4f}  change {change:.4f}{mark}")
print(f"CHECK {len(rows)} frames, usual detail {usual:.4f}, lowest {min(r[3] for r in rows):.4f} "
      f"(frame {min(rows, key=lambda r: r[3])[0]}), {flags} marked")

if sheet and tiles:
    th, tw, _ = tiles[0].shape
    cols = 8
    n = -(-len(tiles) // cols)
    out = np.full((n * th + (n + 1) * 6, cols * tw + (cols + 1) * 6, 3), 0.02, np.float32)
    for i, t in enumerate(tiles):
        r, c = divmod(i, cols)
        out[6 + r * (th + 6):6 + r * (th + 6) + th, 6 + c * (tw + 6):6 + c * (tw + 6) + tw] = t
    H, W, _ = out.shape
    px = np.ones((H, W, 4), np.float32); px[..., :3] = out[::-1]
    img = bpy.data.images.new("sheet", W, H, alpha=False); img.pixels.foreach_set(px.ravel())
    img.filepath_raw = os.path.abspath(sheet); img.file_format = "PNG"; img.save()
    print("CHECK sheet", os.path.abspath(sheet), W, "x", H)
