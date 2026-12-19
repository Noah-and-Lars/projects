# Rebuild one 1080x1920 portrait frame (vertical FOV 42) from landscape strips rendered by the same camera
# pitched about its own centre (vertical FOV 14 each). Pure rotation, so a per-pixel reprojection is exact.
import sys, math
import numpy as np
from PIL import Image

out_path = sys.argv[1]
tiles = []  # (pitch_deg, path)
for a in sys.argv[2:]:
    p, path = a.split("=", 1)
    tiles.append((float(p), path))

OW, OH = 1080, 1920
tanV = math.tan(math.radians(42 / 2))
tanH = tanV * OW / OH
tile_half = math.tan(math.radians(14 / 2))

ys, xs = np.mgrid[0:OH, 0:OW].astype(np.float64)
sx = (xs + 0.5) / OW * 2 - 1
sy = 1 - (ys + 0.5) / OH * 2
dx, dy = sx * tanH, sy * tanV            # ray in base camera space: (dx, dy, -1)

acc = np.zeros((OH, OW, 3)); wsum = np.zeros((OH, OW))
for pitch, path in tiles:
    img = np.asarray(Image.open(path).convert("RGB")).astype(np.float64)
    H, W = img.shape[:2]
    tH = tile_half * W / H
    s, c = math.sin(math.radians(pitch)), math.cos(math.radians(pitch))
    z = dy * s + c                        # depth along the tile's forward axis
    tx = dx / z
    ty = (dy * c - s) / z
    u, v = tx / tH, ty / tile_half        # -1..1 inside the tile
    inside = (z > 0) & (np.abs(u) <= 1) & (np.abs(v) <= 1)
    w = np.clip((1 - np.abs(v)) / 0.3, 0, 1) * np.clip((1 - np.abs(u)) / 0.05, 0, 1) * inside
    px = (u + 1) / 2 * W - 0.5
    py = (1 - v) / 2 * H - 0.5
    px = np.clip(px, 0, W - 1.001); py = np.clip(py, 0, H - 1.001)
    x0 = np.floor(px).astype(int); y0 = np.floor(py).astype(int)
    fx = (px - x0)[..., None]; fy = (py - y0)[..., None]
    smp = (img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy)
           + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy)
    acc += smp * w[..., None]; wsum += w
missing = int((wsum <= 0).sum())
res = acc / np.maximum(wsum, 1e-9)[..., None]
Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out_path, "JPEG", quality=90, optimize=True, progressive=True)
print("saved", out_path, "uncovered pixels", missing)
