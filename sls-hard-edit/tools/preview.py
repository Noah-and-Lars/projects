"""Makes one small preview picture for the repo from rendered frames (or from a ready contact sheet).

    blender -b -P tools\\preview.py -- OUT.jpg COLS FILE1.png [FILE2.png ...]

Tiles the pictures COLS to a row, shrinks the result to at most 1600 px wide and saves a JPG,
lowering the quality until it is under 400 KB. Previews are the only renders that go in the repo
(in previews/); full-size frames, videos, caches and models never do.
Uses only image loading and numpy: no rendering, no graphics card.
"""
import bpy, os, sys
import numpy as np

a = sys.argv[sys.argv.index("--") + 1:]
out, cols, files = os.path.abspath(a[0]), int(a[1]), a[2:]
MAX_W, MAX_BYTES = 1600, 400 * 1024

tiles = []
for f in files:
    img = bpy.data.images.load(f)
    w, h = img.size
    p = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(p)
    bpy.data.images.remove(img)
    tiles.append(p.reshape(h, w, 4)[::-1, :, :3])
h, w, _ = tiles[0].shape
rows = -(-len(tiles) // cols)
sheet = np.full((rows * h + (rows - 1) * 4, cols * w + (cols - 1) * 4, 3), 0.02, np.float32)
for i, t in enumerate(tiles):
    if t.shape[:2] != (h, w):       # a tile of another size (e.g. a quarter-size test) is scaled to fit
        t = t[(np.arange(h) * t.shape[0] // h)[:, None], (np.arange(w) * t.shape[1] // w)[None, :]]
    r, c = divmod(i, cols)
    sheet[r * (h + 4):r * (h + 4) + h, c * (w + 4):c * (w + 4) + w] = t[:h, :w]
H, W, _ = sheet.shape
px = np.ones((H, W, 4), np.float32); px[..., :3] = sheet[::-1]
img = bpy.data.images.new("preview", W, H, alpha=False)
img.pixels.foreach_set(px.ravel())
if W > MAX_W:
    img.scale(MAX_W, int(round(H * MAX_W / W)))
os.makedirs(os.path.dirname(out), exist_ok=True)
img.file_format = "JPEG"
for quality in (88, 80, 72, 64, 56, 48, 40, 32):
    img.save(filepath=out, quality=quality)
    if os.path.getsize(out) <= MAX_BYTES:
        break
print("PREVIEW", out, tuple(img.size), os.path.getsize(out) // 1024, "KB at quality", quality)
