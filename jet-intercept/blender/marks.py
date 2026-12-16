"""Markings: wipe the C-17's real US Air Force markings out of its textures and paint fictional
insignia in their place (grey-blue), and make the fighters' fictional rust-red insignia.

Texture work happens in memory only; the model files are never changed. Boxes are in pixels of the
1024 x 1024 textures, counted from the TOP-LEFT corner (as the picture shows in an image viewer)."""
import bpy, os
import numpy as np

# ---- colours (as stored in the textures, sRGB 0-1) -------------------------------------------
BLUE_RING = (0.22, 0.29, 0.38)      # grey-blue, dark
BLUE_FIELD = (0.45, 0.53, 0.62)     # grey-blue, mid
BLUE_LIGHT = (0.70, 0.74, 0.79)     # pale grey
RUST = (0.50, 0.19, 0.12)           # rust red
FIN_GREY = (0.50, 0.52, 0.53)

DIAG = ((0, 690), (1010, 375))       # long wing panel line that runs past USAF/roundel (body.0/7)
DIAG2 = ((0, 974), (1010, 424))      # the second one, under USAF on body.0
FAIRING = ((855, 735), (1010, 940))  # panel line through the fuselage roundel (body.2/4)

# what to do per texture: ("fill", box, keep-lines) smooth fill, ("clone", box, (dx, dy)) copy
# from beside it, ("flat", box, colour), ("band", polygon), ("insignia", centre, radius)
C17_EDITS = {
    "body.0": [("fill", (650, 175, 795, 262), ()),                # roundel with bars
               ("fill", (562, 472, 808, 622), (DIAG, DIAG2)),     # "USAF"
               ("insignia", (722, 218), 40)],
    "body.7": [("fill", (585, 168, 835, 304), ()),                # "USAF"
               ("fill", (610, 502, 752, 582), (DIAG,)),           # roundel with bars
               ("insignia", (680, 541), 40)],
    "body.2": [("fill", (802, 783, 940, 864), (FAIRING,)), ("insignia", (870, 823), 38)],
    "body.4": [("fill", (802, 783, 940, 864), (FAIRING,)), ("insignia", (870, 823), 38)],
    "body.5": [("fill", (250, 875, 730, 940), (), 0, 846),        # "U.S. AIR FORCE" (light strip above)
               ("fill", (34, 634, 156, 704), ()),                 # unit lettering
               ("fill", (38, 706, 144, 758), ()),                 # serial
               ("fill", (584, 704, 655, 800), ()),                # two unit badges
               ("fill", (697, 704, 771, 800), ())],
    "body.9": [("fill", (250, 875, 730, 940), (), 0, 846),
               ("fill", (34, 634, 156, 704), ()),
               ("fill", (48, 706, 150, 758), ()),
               ("fill", (584, 704, 655, 800), ()),
               ("fill", (697, 704, 771, 800), ())],
    "body.6": [  # the fin, both sides (top half and bottom half of the texture)
               ("fill", (155, 138, 395, 224), ()), ("fill", (325, 160, 398, 250), ()),
               ("fill", (232, 224, 296, 256), ()),
               ("fill", (278, 260, 340, 304), ()), ("clone", (498, 183, 710, 221), (40, 45)),
               ("fill", (155, 643, 395, 734), ()), ("fill", (325, 670, 398, 760), ()),
               ("fill", (232, 734, 298, 766), ()),
               ("fill", (275, 768, 338, 812), ()), ("clone", (498, 691, 710, 731), (40, 45)),
               ("flat", (10, 926, 70, 1006), FIN_GREY),           # loose unit emblem
               ("band", ((157, 189), (372, 189), (390, 218), (175, 218))),
               ("band", ((157, 699), (372, 699), (390, 728), (175, 728))),
               ("insignia", (309, 282), 21), ("insignia", (306, 790), 21)],
}


def _load(img):
    w, h = img.size
    c = img.channels
    a = np.empty(w * h * c, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, c)[::-1].copy()          # top-left first


def _store(img, a):
    img.pixels.foreach_set(np.ascontiguousarray(a[::-1]).ravel())
    img.update()
    img.pack()                                       # keep the edit for the render


def _smooth(v, k=15):
    pad = np.pad(v, ((k, k), (0, 0)), mode="edge")
    ker = np.ones(2 * k + 1, np.float32) / (2 * k + 1)
    return np.stack([np.convolve(pad[:, i], ker, mode="valid") for i in range(v.shape[1])], 1)


def _band(b, axis):
    """Mean colour across a thin band, leaving out much darker pixels (panel lines, lettering)
    but keeping the fine surface grain, so the fill matches the surface's average brightness."""
    lum = b[..., :3].mean(-1, keepdims=True)
    med = np.median(lum, axis=axis, keepdims=True)
    ok = (np.abs(lum - med) < 0.12).astype(np.float32)
    return (b * ok).sum(axis) / np.maximum(ok.sum(axis), 1)


def _blur(x, k):
    """Box blur over the first two axes (edge padded)."""
    p = np.pad(x, ((k, k), (k, k), (0, 0)), mode="edge")
    c = np.cumsum(np.cumsum(p, 0), 1)
    c = np.pad(c, ((1, 0), (1, 0), (0, 0)))
    n = 2 * k + 1
    return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / (n * n)


def _seg_dist(xx, yy, p, q):
    p = np.array(p, np.float32); q = np.array(q, np.float32)
    d = q - p
    t = np.clip(((xx - p[0]) * d[0] + (yy - p[1]) * d[1]) / (d @ d), 0, 1)
    return np.hypot(xx - (p[0] + t * d[0]), yy - (p[1] + t * d[1]))


def fill(a, box, keep=(), seed=0, top_from=None, coons=False):
    """Smooth fill from the box's border (a Coons patch), a little grain, then the kept panel
    lines put back from the original. Each border is the median of a 6-pixel band just outside
    the box, so thin panel lines crossing it don't smear into the fill. top_from: take the top
    border from that row instead (when something bright sits right above the box)."""
    x0, y0, x1, y1 = box
    H, W = a.shape[:2]
    orig = a[y0:y1, x0:x1].copy()
    ty = y0 if top_from is None else top_from
    top = _smooth(_band(a[max(ty - 9, 0):ty - 1, x0:x1], 0))
    bot = _smooth(_band(a[y1 + 1:min(y1 + 9, H), x0:x1], 0))
    lef = _smooth(_band(a[y0:y1, max(x0 - 9, 0):x0 - 1], 1))
    rig = _smooth(_band(a[y0:y1, x1 + 1:min(x1 + 9, W)], 1))
    h, w = y1 - y0, x1 - x0
    u = np.linspace(0, 1, w)[None, :, None]; v = np.linspace(0, 1, h)[:, None, None]
    c00, c10, c01, c11 = top[0], top[-1], bot[0], bot[-1]
    if coons:                # shaded areas (the fin): blend the four borders across the box
        patch = ((1 - v) * top[None] + v * bot[None] + (1 - u) * lef[:, None] + u * rig[:, None]
                 - ((1 - u) * (1 - v) * c00 + u * (1 - v) * c10 + (1 - u) * v * c01 + u * v * c11))
    else:   # the hull panels are one even grey: a flat fill of the surroundings' typical colour
        ring = np.concatenate([top, bot, lef, rig], 0)
        lum = ring[:, :3].mean(-1)
        ok = np.abs(lum - np.median(lum)) < 0.04
        patch = np.broadcast_to(ring[ok].mean(0), (h, w, a.shape[2])).copy()
    rng = np.random.default_rng(seed + x0 * 7 + y0)
    patch[..., :3] += _blur(rng.normal(0, 0.02, (h, w, 1)).astype(np.float32), 1)
    if a.shape[2] == 4:
        patch[..., 3] = orig[..., 3]
    if keep:
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        m = np.zeros((h, w), bool)
        for p, q in keep:
            m |= _seg_dist(xx, yy, p, q) < 2.5
        patch[m] = orig[m]
    a[y0:y1, x0:x1] = np.clip(patch, 0, 1)


def clone(a, box, off):
    """Copy the box from (dx, dy) away. dx is searched near the given value so diagonal stripes
    (the rudder strips) line up with the rows just above and below the box."""
    x0, y0, x1, y1 = box
    dx0, dy = off
    best = None
    for dx in range(dx0 - 25, dx0 + 26):
        src = a[y0 + dy:y1 + dy, x0 + dx:x1 + dx, :3]
        err = (np.abs(src[0] - a[y0 - 1, x0:x1, :3]).mean() + np.abs(src[-1] - a[y1, x0:x1, :3]).mean())
        if best is None or err < best[0]:
            best = (err, dx)
    dx = best[1]
    a[y0:y1, x0:x1] = a[y0 + dy:y1 + dy, x0 + dx:x1 + dx].copy()


def flat(a, box, col):
    x0, y0, x1, y1 = box
    a[y0:y1, x0:x1, :3] = col


def _cover(xx, yy, poly):
    """Anti-aliased inside mask of a convex polygon (either winding), in pixels."""
    cx = sum(p[0] for p in poly) / len(poly); cy = sum(p[1] for p in poly) / len(poly)
    d = np.full(xx.shape, -1e9, np.float32)
    n = len(poly)
    for i in range(n):
        (px, py), (qx, qy) = poly[i], poly[(i + 1) % n]
        ex, ey = qx - px, qy - py
        ln = np.hypot(ex, ey)
        s = -1.0 if ((cx - px) * ey - (cy - py) * ex) > 0 else 1.0   # centroid side = inside
        d = np.maximum(d, s * ((xx - px) * ey - (yy - py) * ex) / ln)
    return np.clip(0.5 - d, 0, 1)


def band(a, poly):
    xs = [p[0] for p in poly]; ys = [p[1] for p in poly]
    x0, x1, y0, y1 = int(min(xs)) - 2, int(max(xs)) + 3, int(min(ys)) - 2, int(max(ys)) + 3
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32) + 0.5
    inner = _cover(xx, yy, poly)
    reg = a[y0:y1, x0:x1, :3]
    reg[:] = reg * (1 - inner[..., None]) + np.array(BLUE_FIELD) * inner[..., None]


def insignia_rgba(n, style):
    """Fictional insignia, n x n RGBA, top-left first. 'blue': grey-blue ring, mid field, pale
    diamond (the cargo plane's side). 'rust': rust-red ring and a down-pointing triangle, open
    between them (the fighters)."""
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) + 0.5
    c = n / 2.0
    dx, dy = (xx - c) / c, (yy - c) / c
    r = np.hypot(dx, dy)
    aa = 1.2 / c

    def inside(d):
        return np.clip(0.5 - d / aa, 0, 1)
    disc = inside(r - 0.98)
    ring = disc * (1 - inside(r - 0.78))
    out = np.zeros((n, n, 4), np.float32)
    if style == "blue":
        diamond = inside(np.abs(dx) + np.abs(dy) - 0.52)
        col = np.ones((n, n, 3)) * BLUE_FIELD
        col = col * (1 - diamond[..., None]) + np.array(BLUE_LIGHT) * diamond[..., None]
        col = col * (1 - ring[..., None]) + np.array(BLUE_RING) * ring[..., None]
        out[..., :3] = col
        out[..., 3] = disc
    else:
        tri = [(0.0, 0.58), (-0.55, -0.36), (0.55, -0.36)]   # down-pointing (y grows downward)
        t = _cover(dx * c, dy * c, [(x * c, y * c) for x, y in tri])
        m = np.maximum(ring, t)
        out[..., :3] = RUST
        out[..., 3] = m
    return out


def stamp(a, centre, radius, style="blue"):
    n = 2 * radius
    ins = insignia_rgba(n, style)
    cx, cy = centre
    x0, y0 = cx - radius, cy - radius
    reg = a[y0:y0 + n, x0:x0 + n, :3]
    al = ins[..., 3:4]
    reg[:] = reg * (1 - al) + ins[..., :3] * al


def clean_c17(images):
    """images: the C-17's bpy images. Edits their pixels in memory. Returns what was changed."""
    done = []
    for img in images:
        key = os.path.basename(img.filepath or img.name).split("_baseColor")[0]
        if key not in C17_EDITS:
            continue
        a = _load(img)
        if a.shape[0] != 1024 or a.shape[1] != 1024:
            print("NOTE %s is %dx%d, not 1024: markings left alone" % (key, a.shape[1], a.shape[0]))
            continue
        for i, op in enumerate(C17_EDITS[key]):
            kind = op[0]
            if kind == "fill":
                fill(a, op[1], op[2], seed=i, top_from=op[4] if len(op) > 4 else None,
                     coons=(key == "body.6"))
            elif kind == "clone":
                clone(a, op[1], op[2])
            elif kind == "flat":
                flat(a, op[1], op[2])
            elif kind == "band":
                band(a, op[1])
            elif kind == "insignia":
                stamp(a, op[1], op[2], "blue")
        _store(img, a)
        done.append(key)
    return done


def insignia_image(style, n=512):
    name = "Insignia_" + style
    if name in bpy.data.images:
        return bpy.data.images[name]
    img = bpy.data.images.new(name, n, n, alpha=True)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(np.ascontiguousarray(insignia_rgba(n, style)[::-1]).ravel())
    img.pack()
    return img


# ---- projected decals (for models whose textures have no room for markings, like the F-22) ---
def _socket(sockets, name, kind):
    for s in sockets:
        if s.name == name and s.type == kind:
            return s
    return sockets[name]


def add_decal(mat, projector, image):
    """Paint `image` onto `mat` where the projector empty points: the picture fills the empty's
    local x/y from -1 to 1 and reaches 1 unit along its local z both ways (scale sets the size)."""
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        return False
    inp = bsdf.inputs["Base Color"]
    src = inp.links[0].from_socket if inp.links else None
    tc = nt.nodes.new("ShaderNodeTexCoord"); tc.object = projector
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (0.5, 0.5, 0.0)
    mp.inputs["Scale"].default_value = (0.5, 0.5, 0.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = image
    tex.extension = "CLIP"; tex.interpolation = "Cubic"
    nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    ab = nt.nodes.new("ShaderNodeMath"); ab.operation = "ABSOLUTE"
    nt.links.new(sep.outputs["Z"], ab.inputs[0])
    lt = nt.nodes.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; lt.inputs[1].default_value = 1.0
    nt.links.new(ab.outputs[0], lt.inputs[0])
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    nt.links.new(lt.outputs[0], mul.inputs[0]); nt.links.new(tex.outputs["Alpha"], mul.inputs[1])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    nt.links.new(mul.outputs[0], mix.inputs["Factor"])
    a_in = _socket(mix.inputs, "A", "RGBA"); b_in = _socket(mix.inputs, "B", "RGBA")
    if src is not None:
        nt.links.new(src, a_in)
    else:
        a_in.default_value = inp.default_value[:]
    nt.links.new(tex.outputs["Color"], b_in)
    nt.links.new(_socket(mix.outputs, "Result", "RGBA"), inp)
    return True
