"""The finishing pass: makes all shots look like one graded film. Runs on the processor only, on
the finished pictures, so nothing has to be rendered again when a number here changes.

For every picture, in this order: a trace of colour fringing at the edges, a soft glow around
lamps, the colour grade, darker corners, fine film grain.

Needs numpy and OpenImageIO. Blender brings a Python that has both:
    <blender folder>/5.2/python/bin/python.exe finish.py <out folder> <clip folder> [<clip folder> ...]
    ... finish.py --frames 90,202,300 <out folder> <clip folder> ...      only these pictures

Clip folders hold f_0000.png ... numbered by the frame of the whole video. The result is one
folder with all pictures in order. Pictures that are there already are skipped (--again: redone).
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np

BPM, FPS = 80.0, 30             # keep the same as blender/shots.py
WORKERS = 6

# Each shot's own correction before the grade they all share: exposure in stops, colour gain
# (red, green, blue), and how much colour is kept (1 = all).
SHOTS = [                       # first beat, exposure, gain, saturation
    (0.0, 0.0, (1.00, 1.00, 1.00), 1.00),       # shot 1
    (6.0, 0.0, (1.00, 1.00, 1.00), 1.00),       # shot 2
    (12.0, 0.0, (0.95, 1.00, 1.10), 0.80),      # shot 3: the yard lamps are very orange
    (15.0, 0.0, (1.00, 1.00, 1.00), 1.00),      # badge and ignition
    (19.0, 0.18, (1.00, 1.00, 1.00), 1.00),     # the exhaust, a little brighter so its thin vapour shows (the front in the rain had: 0.97, 1.00, 1.05, colour 0.90)
    (24.0, 0.0, (1.00, 1.00, 1.00), 1.00),      # the rear in the rain
    (29.0, 0.0, (1.00, 1.00, 1.00), 1.00),      # shot 6 and the loop: the same hall as shot 1
]

SHADOWS = np.array([0.95, 1.00, 1.08])          # cool blue-grey
HIGHLIGHTS = np.array([1.03, 1.00, 0.955])     # slightly warm
SPLIT = 0.22                    # brightness (linear) where cool turns into warm
BLACK_LIFT = 0.0012             # deep, but not crushed
CONTRAST = 1.04

GLOW_FROM = 0.55                # linear brightness from which a spot glows
GLOW = ((5.0, 0.060), (18.0, 0.045), (60.0, 0.030))     # (radius in pixels, strength)

VIGNETTE = 0.20                 # how much darker the corners are
FRINGE = 1.1                    # pixels red and blue part in the corners (0 in the middle half)

GRAIN = 0.013                   # strength in finished brightness (0..1)
GRAIN_SIZE = 0.65               # softness in pixels

# Water close to the camera: the rings of the rain flash up as white spots that last one or a few
# pictures. Light that is not there for CALM_FOR pictures in a row keeps only CALM_KEEP of its brightness.
# (first and last picture of the shot, from which row down, row from which it works fully, how many
# pixels a light may wander from one picture to the next and still count as the same one)
CALM = []                       # for the front in the rain: (428, 539, 1380, 1500, 7)
CALM_FOR = 5
CALM_KEEP = 0.22

# A shot that is shown closer than it was rendered (costs no rendering): first and last picture, then
# for the first and for the last picture the part that fills the screen: its left edge, its top edge
# and its width, as shares of the rendered picture. In between it glides evenly: a slow push in.
CLOSER = [(428, 539, (0.118, 0.0, 0.800), (0.165, 0.0, 0.769))]     # the exhaust: the tip lower in the picture, the black ground below it gone
CLOSER_CRISP = 0.30             # enlarging softens a little: this much is sharpened back

# Rain that falls between the lens and the car shows as a blurred bar in one picture only, blood red
# in the rear lamps' light: a flash. In these shots (first and last picture), whatever is brighter than
# in both the picture before and the picture after, and wider than WIPE_WIDE pixels, is replaced by
# what those two pictures show. Thin things that come and go (rain further away, glints on drops) and
# faint flicker (rain mirrored in the paint) are left alone.
WIPE = [(428, 539)]
WIPE_WIDE = 16
WIPE_FROM = 0.05                # how much brighter (0..1 as on screen) it has to be; from twice that it goes completely

LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def to_linear(v):
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def to_screen(v):
    v = np.clip(v, 0.0, 1.0)
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)


_SETUP = {}


def setup(h, w):
    """What is the same for every picture: distances from the middle and the blur shapes."""
    if _SETUP.get("size") == (h, w):
        return _SETUP
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    dx, dy = x - (w - 1) / 2.0, y - (h - 1) / 2.0
    r = np.sqrt(dx ** 2 + dy ** 2) / np.hypot(w / 2.0, h / 2.0)
    s = np.clip((r - 0.5) / 0.5, 0, 1)
    s = s * s * (3 - 2 * s)
    unit = np.maximum(np.hypot(dx, dy), 1.0)
    corner = np.clip((r - 0.35) / 0.65, 0, 1)
    _SETUP.update(size=(h, w), x=x, y=y, push=(dx / unit * s * FRINGE, dy / unit * s * FRINGE),
                  vignette=(1.0 - VIGNETTE * corner * corner * (3 - 2 * corner))[:, :, None])
    return _SETUP


def moved(channel, sx, sy, x, y):
    """The channel shifted by a fraction of a pixel (bilinear)."""
    h, w = channel.shape
    px, py = np.clip(x + sx, 0, w - 1.001), np.clip(y + sy, 0, h - 1.001)
    ix, iy = px.astype(np.int32), py.astype(np.int32)
    fx, fy = px - ix, py - iy
    return ((channel[iy, ix] * (1 - fx) + channel[iy, ix + 1] * fx) * (1 - fy)
            + (channel[iy + 1, ix] * (1 - fx) + channel[iy + 1, ix + 1] * fx) * fy)


def soft(image, radius):
    """Gaussian blur; the edge is mirrored outwards so light near it does not wrap around."""
    pad = int(min(radius * 3, min(image.shape[:2]) - 1)) + 1
    big = np.pad(image, ((pad, pad), (pad, pad), (0, 0)), mode="reflect")
    fy = np.fft.fftfreq(big.shape[0])[:, None]
    fx = np.fft.rfftfreq(big.shape[1])[None, :]
    shape = np.exp(-2.0 * (np.pi * radius) ** 2 * (fx ** 2 + fy ** 2))[:, :, None]
    out = np.fft.irfft2(np.fft.rfft2(big, axes=(0, 1)) * shape, s=big.shape[:2], axes=(0, 1))
    return out[pad:-pad, pad:-pad]


def glow(lin):
    """Light spilling around whatever is bright. Worked out at a quarter of the size."""
    h, w = lin.shape[:2]
    peak = lin.max(axis=2, keepdims=True)
    bright = lin * np.clip((peak - GLOW_FROM) / (1.0 - GLOW_FROM), 0, 1) ** 1.5
    small = bright[:h // 4 * 4, :w // 4 * 4].reshape(h // 4, 4, w // 4, 4, 3).mean(axis=(1, 3))
    total = sum(soft(small, r / 4.0) * k * (r ** 0.35) for r, k in GLOW)
    sy = np.clip((np.arange(h) + 0.5) / 4.0 - 0.5, 0, total.shape[0] - 1.001)      # back to full size
    sx = np.clip((np.arange(w) + 0.5) / 4.0 - 0.5, 0, total.shape[1] - 1.001)
    iy, ix = sy.astype(int), sx.astype(int)
    fy, fx = (sy - iy)[:, None, None], (sx - ix)[None, :, None]
    rows = total[iy] * (1 - fy) + total[iy + 1] * fy
    return np.maximum(rows[:, ix] * (1 - fx) + rows[:, ix + 1] * fx, 0.0)


def spread(grey, reach):
    """The brightest value within `reach` pixels around every pixel, worked out at a quarter of the size."""
    h, w = grey.shape
    small = grey[:h // 4 * 4, :w // 4 * 4].reshape(h // 4, 4, w // 4, 4).max(axis=(1, 3))
    for _ in range(max(1, int(round(reach / 4.0)))):
        big = np.pad(small, 1, mode="edge")
        small = np.maximum.reduce([big[1:-1, 1:-1], big[:-2, 1:-1], big[2:, 1:-1], big[1:-1, :-2], big[1:-1, 2:]])
    small = soft(small[:, :, None], 1.5)[:, :, 0]
    sy = np.clip((np.arange(h) + 0.5) / 4.0 - 0.5, 0, small.shape[0] - 1.001)
    sx = np.clip((np.arange(w) + 0.5) / 4.0 - 0.5, 0, small.shape[1] - 1.001)
    iy, ix = sy.astype(int), sx.astype(int)
    fy, fx = (sy - iy)[:, None], (sx - ix)[None, :]
    rows = small[iy] * (1 - fy) + small[iy + 1] * fy
    return rows[:, ix] * (1 - fx) + rows[:, ix + 1] * fx


def calm(picture, source, frame):
    """Holds down the white spots that flash up on the water for a moment (see CALM)."""
    for first, last, top, full, reach in CALM:
        if not first <= frame <= last:
            continue
        here = picture[top:] @ LUMA
        seen = {0: here}
        for k in range(max(first - frame, 1 - CALM_FOR), min(last - frame, CALM_FOR - 1) + 1):
            if k:
                grey = read(os.path.join(os.path.dirname(source), "f_%04d.png" % (frame + k)))[top:] @ LUMA
                seen[k] = spread(grey, reach * abs(k))
        runs = [np.minimum.reduce([seen[k] for k in range(s, s + CALM_FOR)])
                for s in range(1 - CALM_FOR, 1) if s in seen and s + CALM_FOR - 1 in seen]
        lasting = np.minimum(np.maximum.reduce(runs) + 0.02, here)
        share = (lasting + CALM_KEEP * (here - lasting)) / np.maximum(here, 1e-4)
        share = np.clip(1.0 - spread(1.0 - share, 8), 0.0, 1.0)        # the whole spot goes down, its edge too
        down = np.clip((np.arange(top, picture.shape[0]) - top) / float(full - top), 0, 1)[:, None]
        picture = picture.copy()
        picture[top:] *= (1.0 - (1.0 - share) * down)[:, :, None]
    return picture


def stretch(img, start, size, axis):
    """Along one axis, `size` pixels from `start` on are spread over the whole length (bicubic)."""
    n = img.shape[axis]
    s = start + (np.arange(n) + 0.5) * size / n - 0.5
    i = np.floor(s).astype(np.int64)
    t = (s - i).astype(np.float32)
    weights = (((-t + 2) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((-3 * t + 4) * t + 1) * t / 2, (t - 1) * t * t / 2)
    shape = [1, 1, 1]
    shape[axis] = n
    return sum(np.take(img, np.clip(i + k - 1, 0, n - 1), axis=axis) * w.reshape(shape) for k, w in enumerate(weights))


def closer(picture, frame):
    """Shows a part of the picture full size (see CLOSER)."""
    for first, last, a, b in CLOSER:
        if first <= frame <= last:
            h, w = picture.shape[:2]
            s = (frame - first) / float(max(last - first, 1))
            left, top, wide = (a[k] + (b[k] - a[k]) * s for k in range(3))
            big = stretch(stretch(picture, top * h, wide * h, 0), left * w, wide * w, 1)
            big = big + CLOSER_CRISP * (big - soft(big, 0.9 / wide))
            return np.clip(big, 0.0, 1.0).astype(np.float32)
    return picture


def wide_flash(picture, before, after):
    """Where the picture has something wide that neither neighbour has: 0..1 for every pixel."""
    more = (picture - np.maximum(before, after)).max(axis=2)
    h, w = more.shape
    small = np.maximum(more[:h // 4 * 4, :w // 4 * 4].reshape(h // 4, 4, w // 4, 4).mean(axis=(1, 3)), 0.0)

    def grown(a, times, pick):
        for _ in range(times):
            big = np.pad(a, 1, mode="edge")
            a = pick.reduce([big[1:-1, 1:-1], big[:-2, 1:-1], big[2:, 1:-1], big[1:-1, :-2], big[1:-1, 2:]])
        return a

    n = max(1, int(round(WIPE_WIDE / 8.0)))
    wide = grown(grown(small, n, np.minimum), n + 3, np.maximum)      # narrow things vanish, wide ones get their size back and a margin
    if wide.max() < WIPE_FROM:
        return None
    wide = np.clip(soft(np.clip(wide / WIPE_FROM - 1.0, 0.0, 1.0)[:, :, None], 1.5)[:, :, 0] * 1.5, 0.0, 1.0)
    sy = np.clip((np.arange(h) + 0.5) / 4.0 - 0.5, 0, wide.shape[0] - 1.001)
    sx = np.clip((np.arange(w) + 0.5) / 4.0 - 0.5, 0, wide.shape[1] - 1.001)
    iy, ix = sy.astype(int), sx.astype(int)
    fy, fx = (sy - iy)[:, None], (sx - ix)[None, :]
    rows = wide[iy] * (1 - fy) + wide[iy + 1] * fy
    return rows[:, ix] * (1 - fx) + rows[:, ix + 1] * fx


def wipe(picture, source, frame):
    """Takes out a wide bar that is there for one picture only (see WIPE)."""
    for first, last in WIPE:
        if first < frame < last:
            before, after = (read(os.path.join(os.path.dirname(source), "f_%04d.png" % (frame + k))) for k in (-1, 1))
            mask = wide_flash(picture, before, after)
            if mask is not None:
                calm_one = np.minimum((before + after) / 2.0, np.minimum(before, after) + 0.03)     # a bar in a neighbour must not come along
                picture = (picture + (np.minimum(calm_one, picture) - picture) * mask[:, :, None]).astype(np.float32)
    return picture


def finish(picture, frame, grain=None):
    """picture: h x w x 3, 0..1 as on screen. Returns the finished picture, the same kind.
    grain: a number of its own for the grain, for a picture that shares its frame with another."""
    h, w = picture.shape[:2]
    s = setup(h, w)
    sx, sy = s["push"]
    img = picture.copy()
    img[:, :, 0] = moved(picture[:, :, 0], -sx, -sy, s["x"], s["y"])
    img[:, :, 2] = moved(picture[:, :, 2], sx, sy, s["x"], s["y"])
    lin = to_linear(img)
    lin = 1.0 - (1.0 - lin) * (1.0 - np.clip(glow(lin), 0, 1))         # screen: never burns out more

    beat = frame / FPS * BPM / 60.0
    _, stops, gain, colour = [shot for shot in SHOTS if frame >= round(shot[0] * 60.0 / BPM * FPS)][-1]
    red = np.clip(1.0 - 2.5 * lin[:, :, 1:2] / np.maximum(lin[:, :, 0:1], 1e-5), 0, 1)     # the rear lamps' deep red stays as it is
    lin = lin * 2.0 ** stops * (np.array(gain) * (1 - red) + red)
    grey = (lin @ LUMA)[:, :, None]
    lin = np.maximum(grey + (lin - grey) * (colour * (1 - red) + red), 0.0)

    grey = (lin @ LUMA)[:, :, None]
    warm = grey / (grey + SPLIT)
    tint = SHADOWS * (1 - warm) + HIGHLIGHTS * warm
    lin = lin * tint / (tint @ LUMA)[:, :, None]                        # changes the colour, not the brightness
    lin = 0.18 * (np.maximum(lin, 1e-6) / 0.18) ** CONTRAST
    lin = lin * s["vignette"] + BLACK_LIFT * SHADOWS

    out = to_screen(lin)
    rng = np.random.default_rng(7000 + frame if grain is None else grain)
    grain = soft(rng.normal(0, 1, (h, w, 1)).astype(np.float32), GRAIN_SIZE)
    grain /= grain.std()
    level = (out @ LUMA)[:, :, None]
    out = out + grain * GRAIN * (0.35 + 2.6 * level * (1 - level))      # strongest in the mid tones, little in black
    return np.clip(out, 0, 1)


def read(path):
    import OpenImageIO as oiio
    pic = oiio.ImageInput.open(path)
    data = pic.read_image(0, 0, 0, 3, "float")
    pic.close()
    return np.asarray(data)


def write(path, picture):
    import OpenImageIO as oiio
    h, w = picture.shape[:2]
    data = np.clip(picture * 255.0 + 0.5, 0, 255).astype(np.uint8)
    out = oiio.ImageOutput.create(path)
    spec = oiio.ImageSpec(w, h, 3, "uint8")
    spec.attribute("png:compressionLevel", 4)
    out.open(path, spec)
    out.write_image(np.ascontiguousarray(data))
    out.close()


def mixed(folder, place, target):
    """A finished picture between two rendered ones (place: a picture number with a fraction), for a stretch
    that the edit list shows slower. Mixed as light, before the look and the grain, so the grain stays as
    crisp as on every other picture. Only good where little moves."""
    first, share = int(place), place - int(place)
    a, b = (to_linear(read(os.path.join(folder, "f_%04d.png" % f))) for f in (first, first + 1))
    picture = to_screen(a * (1.0 - share) + b * share).astype(np.float32)
    write(target + ".part.png", finish(picture, first, grain=900000 + int(round(place * 1000))))
    os.replace(target + ".part.png", target)


def one(job):
    source, target, frame = job
    write(target + ".part.png", finish(closer(wipe(calm(read(source), source, frame), source, frame), frame), frame))
    os.replace(target + ".part.png", target)
    return frame


if __name__ == "__main__":
    args = sys.argv[1:]
    again = "--again" in args
    args = [a for a in args if a != "--again"]
    only = None
    if args[0] == "--frames":
        only = {int(f) for f in args[1].split(",")}
        args = args[2:]
    target, folders = args[0], args[1:]
    os.makedirs(target, exist_ok=True)
    jobs = []
    for folder in folders:
        for name in sorted(os.listdir(folder)):
            if name.startswith("f_") and name.endswith(".png"):
                frame, out = int(name[2:6]), os.path.join(target, name)
                if (only is None or frame in only) and (again or not os.path.exists(out)):
                    jobs.append((os.path.join(folder, name), out, frame))
    with ProcessPoolExecutor(min(WORKERS, max(1, len(jobs)))) as pool:
        for k, frame in enumerate(pool.map(one, jobs), 1):
            if k % 50 == 0 or k == len(jobs):
                print("finished %d of %d" % (k, len(jobs)), flush=True)
