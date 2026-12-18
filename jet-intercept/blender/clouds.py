"""Clouds for INTERCEPT (see ../CLOUDS.md): everything happens above a cloud deck.

- deck():   the cloud deck far below: a shaped mesh of cumulus domes (no download, no volume).
- slab():   a thin volume on top of the deck where the C-17 goes in (shot 6).
- towers(): far cumulus towers on the horizon, image-plane plates cut from CC0 photos.
            The photos sit in <models>/clouds/ (never in the repo); the blue sky is keyed out here
            and the cut-out is cached next to them as clouds/keyed/<name>.png.
The one other volume, Cloud3 (shot 3), is in fx.py."""
import bpy, os, math
import numpy as np
from mathutils import Vector
import timeline as T

RNG = np.random.default_rng(11)
PLATE_PX = 2048                   # plates are far away: 2K wide is plenty at 1080 x 1920
HAZE = (0.66, 0.76, 0.9)          # far-distance tint: pale blue air (tan read as desert, round 5)
HOLLOW_R, HOLLOW_EDGE = 260.0, 200.0   # the clear hollow over the shot 6 entry point: flat inside, domes back by 460 m
PLATE_TINT = (1.0, 0.95, 0.88)    # the tower photos are midday white: a light warm touch for the low sun
KEY_LO, KEY_HI = 0.55, 0.85       # sky key: fully cloud below 55 % of the sky's blue-minus-red, fully sky above 85 %
SINK = 0.35                       # part of each tower's height below the deck top (hides the cut bases)
HOLE_MAX = 3                      # holes wider than about 2 x 3 x 4 = 24 px (at 2K) stay open: real sky
PLATE_GLOW = 2.6                  # at 1.0 the photos read as dark grey scraps against the sunlit deck (first stills)
SKIP = ("Cumulus_congestus_over_Gaseberg_1",)   # its cut-out falls apart into loose pieces


def _nodes(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    return nt, nt.nodes, nt.links


DECK_CENTRE = (2500.0, 300.0)     # middle of the action (the C-17 flies x 0 .. 4800)
DECK_HALF = 32000.0               # the shaped deck reaches this far; a flat plane under it goes on
DECK_N = 460                      # vertices per side; spacing ~35 m in the middle, ~350 m at the far edge
# cauliflower: round lobes on lobes, (Voronoi scale, slope): ~200, ~60, ~20 and ~7 m. Each lobe is a
# paraboloid (round top, crease at the edge); slope = weight x scale, falling with size so the small
# ones don't pit the close shots (round 4's equal-weight cones looked like cottage cheese)
BILLOWS = ((0.005, 0.028), (0.016, 0.022), (0.05, 0.012), (0.15, 0.006))
FILL = (0.72, 0.8, 0.95)          # the inner glow is lit by the blue sky: cool shadow sides, white stays white
DECK_GLOW = 0.4                   # light scattered inside the cloud: lifts the shadow sides (round 4: hard blue shadows)
DECK_TRANSLUCENT = 0.25           # share of light passing through the thin edges
DECK_SMOOTH = 2                   # passes of neighbour averaging: rounds off the creases where domes meet


def _vnoise(x, y, cell, seed):
    """Smooth random field 0..1 with features about `cell` metres apart (where clouds build up or thin out)."""
    rng = np.random.default_rng(seed)
    n = 256
    g = rng.random((n, n), np.float32)
    fx, fy = x / cell, y / cell
    ix, iy = np.floor(fx).astype(np.int64), np.floor(fy).astype(np.int64)
    tx, ty = fx - ix, fy - iy
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    a, b = g[ix % n, iy % n], g[(ix + 1) % n, iy % n]
    c, d = g[ix % n, (iy + 1) % n], g[(ix + 1) % n, (iy + 1) % n]
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty


def _domes(x, y, cell, r_lo, r_hi, h_lo, h_hi, seed, skew=1.0, empty=0.0):
    """Cumulus tops: one round dome per jittered grid cell, the highest one wins (cauliflower look).
    skew > 1: most domes low, a few tall; empty: share of cells with no dome (gaps, no even grid)."""
    rng = np.random.default_rng(seed)
    n = 1024                     # the pattern repeats every 1024 cells: far beyond the view
    jx, jy = rng.random((n, n), np.float32), rng.random((n, n), np.float32)
    rr = r_lo + (r_hi - r_lo) * rng.random((n, n), np.float32)
    hh = h_lo + (h_hi - h_lo) * rng.random((n, n), np.float32) ** skew
    hh *= rng.random((n, n), np.float32) >= empty
    ix, iy = np.floor(x / cell).astype(np.int64), np.floor(y / cell).astype(np.int64)
    out = np.zeros_like(x)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            cx, cy = ix + dx, iy + dy
            kx, ky = cx % n, cy % n
            px = (cx + jx[kx, ky]) * cell; py = (cy + jy[kx, ky]) * cell
            d2 = ((x - px) ** 2 + (y - py) ** 2) / rr[kx, ky] ** 2
            out = np.maximum(out, hh[kx, ky] * np.sqrt(np.clip(1 - d2, 0, 1)))
    return out


def deck(size=200000.0):
    """Real cumulus tops: a shaped mesh (round domes on domes) lit by the low sun, so tops catch the
    light, sides fall into shadow and the domes throw long shadows; hollows bluer, haze with distance.
    A flat plane below carries it on to the horizon."""
    u = np.linspace(-1, 1, DECK_N, dtype=np.float32)
    k = 3.2
    s = (np.sinh(k * u) / np.sinh(k) * DECK_HALF).astype(np.float32)      # dense near the action
    X, Y = np.meshgrid(DECK_CENTRE[0] + s, DECK_CENTRE[1] + s, indexing="ij")
    # round 5: same-size heads on an even grid read as one cloud copy-pasted. Now: broad swells under
    # them, heads of very mixed height with gaps, and big regions where they build up or thin out
    Hg = _domes(X, Y, 1700.0, 700, 1250, 30, 150, 4)                   # broad swells
    Hb = _domes(X, Y, 650.0, 220, 600, 60, 260, 1, skew=1.4, empty=0.2)    # big heads of mixed height, some gaps
    Hm = _domes(X, Y, 210.0, 80, 180, 15, 80, 2, skew=1.3, empty=0.12)     # puffs on them
    Hs = _domes(X, Y, 70.0, 25, 65, 4, 20, 3)                          # small curls
    grow = _vnoise(X, Y, 2600.0, 5)                                    # where the heads build up
    clump = _vnoise(X, Y, 900.0, 6)                                    # where the puffs cluster
    H = Hg + (0.5 + 0.8 * grow) * np.maximum(Hb, 0.55 * Hb + (0.5 + clump) * Hm) + (0.5 + clump) * Hs
    H *= 250.0 / np.percentile(H, 99.0)                               # about the old height overall
    H = np.where(H > 250, 250 + 25 * np.tanh((H - 250) / 25), H)       # the odd tall one capped at 275 m (camera room)
    # a clear hollow where the C-17 goes in (shot 6), filled with the slab's fog: the chase camera
    # can follow it down, and it sinks into fog instead of hitting a dome top early
    p, _ = _entry_point()
    w = np.clip((np.hypot(X - p.x, Y - p.y) - HOLLOW_R) / HOLLOW_EDGE, 0, 1)
    H = H * (w * w * (3 - 2 * w))
    for _ in range(DECK_SMOOTH):              # soften the V-shaped creases between domes (hard shadow edges)
        P = np.pad(H, 1, mode="edge")
        H = (4 * H + P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:]) / 8.0
    Z = T.DECK_TOP - 110.0 + H
    hn = np.clip(H / 260.0, 0, 1)
    me = bpy.data.meshes.new("CloudDeck")
    nv = DECK_N * DECK_N
    me.vertices.add(nv)
    me.vertices.foreach_set("co", np.stack([X, Y, Z], -1).astype(np.float32).ravel())
    i = np.arange(nv, dtype=np.int32).reshape(DECK_N, DECK_N)[:-1, :-1].ravel()
    quads = np.stack([i, i + DECK_N, i + DECK_N + 1, i + 1], -1).ravel()
    nf = len(quads) // 4
    me.loops.add(len(quads)); me.loops.foreach_set("vertex_index", quads)
    me.polygons.add(nf); me.polygons.foreach_set("loop_start", np.arange(0, len(quads), 4, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(nf, bool))
    a = me.attributes.new("h", "FLOAT", "POINT"); a.data.foreach_set("value", hn.ravel().astype(np.float32))
    me.update(); me.validate()
    ob = bpy.data.objects.new("CloudDeck", me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, T.DECK_TOP - 100.0))
    flat = bpy.context.active_object; flat.name = "CloudDeckFar"
    m = bpy.data.materials.new("CloudDeck")
    nt, N, L = _nodes(m)
    b = N["Principled BSDF"]
    b.inputs["Roughness"].default_value = 1.0
    tc = N.new("ShaderNodeTexCoord")
    big = N.new("ShaderNodeTexNoise"); big.inputs["Scale"].default_value = 0.00045   # ~2 km lumps
    big.inputs["Detail"].default_value = 6; big.inputs["Roughness"].default_value = 0.6
    small = N.new("ShaderNodeTexNoise"); small.inputs["Scale"].default_value = 0.006   # ~150 m puffs
    small.inputs["Detail"].default_value = 8; small.inputs["Roughness"].default_value = 0.55
    for n in (big, small):
        L.new(tc.outputs["Object"], n.inputs["Vector"])
    h = N.new("ShaderNodeMath"); h.operation = "MULTIPLY_ADD"
    L.new(small.outputs["Fac"], h.inputs[0]); h.inputs[1].default_value = 0.45
    L.new(big.outputs["Fac"], h.inputs[2])
    # fine fractal cauliflower detail on the tops (round 4 read as smooth snow drifts)
    # round billows: smooth Voronoi cells (distance to the cell centre = a dome per cell), two sizes,
    # warped by noise so they don't line up
    warp = N.new("ShaderNodeTexNoise"); warp.inputs["Scale"].default_value = 0.01
    warp.inputs["Detail"].default_value = 3
    wv = N.new("ShaderNodeVectorMath"); wv.operation = "MULTIPLY_ADD"
    L.new(warp.outputs["Color"], wv.inputs[0]); wv.inputs[1].default_value = (40, 40, 40)
    L.new(tc.outputs["Object"], wv.inputs[2]); L.new(tc.outputs["Object"], warp.inputs["Vector"])
    hf = h
    crease = None
    for i, (scale, slope) in enumerate(BILLOWS):
        v = N.new("ShaderNodeTexVoronoi"); v.feature = "SMOOTH_F1"; v.inputs["Scale"].default_value = scale
        v.inputs["Smoothness"].default_value = 0.3
        L.new(wv.outputs[0], v.inputs["Vector"])
        d2 = N.new("ShaderNodeMath"); d2.operation = "MULTIPLY"
        L.new(v.outputs["Distance"], d2.inputs[0]); L.new(v.outputs["Distance"], d2.inputs[1])
        a = N.new("ShaderNodeMath"); a.operation = "MULTIPLY_ADD"
        L.new(d2.outputs[0], a.inputs[0]); a.inputs[1].default_value = -slope / scale
        L.new(hf.outputs[0], a.inputs[2])
        hf = a
        if i == 1:
            crease = d2                       # the ~60 m lobes also shade their creases a little bluer
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.8
    bump.inputs["Distance"].default_value = 12.0
    # the lobes are stronger in some places than others (the same texture everywhere repeats)
    var = N.new("ShaderNodeTexNoise"); var.inputs["Scale"].default_value = 0.0008
    var.inputs["Detail"].default_value = 2; L.new(tc.outputs["Object"], var.inputs["Vector"])
    vr = N.new("ShaderNodeMapRange")
    vr.inputs["From Min"].default_value = 0.3; vr.inputs["From Max"].default_value = 0.7
    vr.inputs["To Min"].default_value = 0.35; vr.inputs["To Max"].default_value = 1.1
    L.new(var.outputs["Fac"], vr.inputs["Value"]); L.new(vr.outputs[0], bump.inputs["Strength"])
    L.new(hf.outputs[0], bump.inputs["Height"]); L.new(bump.outputs[0], b.inputs["Normal"])
    # hollows darker and bluer than the tops: the mesh height ("h", 0 hollow .. 1 top) plus the noise,
    # minus a little in the lobe creases
    ha = N.new("ShaderNodeAttribute"); ha.attribute_name = "h"
    hm = N.new("ShaderNodeMath"); hm.operation = "MULTIPLY_ADD"
    L.new(h.outputs[0], hm.inputs[0]); hm.inputs[1].default_value = 0.25
    L.new(ha.outputs["Fac"], hm.inputs[2])
    hc = N.new("ShaderNodeMath"); hc.operation = "MULTIPLY_ADD"
    L.new(crease.outputs[0], hc.inputs[0]); hc.inputs[1].default_value = -0.4
    L.new(hm.outputs[0], hc.inputs[2])
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.2; ramp.color_ramp.elements[0].color = (0.46, 0.53, 0.67, 1)
    ramp.color_ramp.elements[1].position = 0.8; ramp.color_ramp.elements[1].color = (0.96, 0.96, 0.97, 1)
    L.new(hc.outputs[0], ramp.inputs["Fac"])
    # haze: blend the base colour toward the horizon tint with distance, starting close so the
    # deck layers off into the distance
    cam = N.new("ShaderNodeCameraData")
    far = N.new("ShaderNodeMapRange"); far.inputs["From Min"].default_value = 500
    far.inputs["From Max"].default_value = 14000; far.inputs["To Max"].default_value = 0.92
    L.new(cam.outputs["View Distance"], far.inputs["Value"])
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"
    L.new(far.outputs[0], mix.inputs["Factor"])
    L.new(ramp.outputs["Color"], mix.inputs["A"]); mix.inputs["B"].default_value = (*HAZE, 1)
    L.new(mix.outputs["Result"], b.inputs["Base Color"])
    # a cloud is not a hard white surface: light scattered inside fills the shadow sides (a weak glow
    # of its own colour, lit by the blue sky) and shines through the thin edges (translucency)
    fill = N.new("ShaderNodeMix"); fill.data_type = "RGBA"; fill.blend_type = "MULTIPLY"
    fill.inputs["Factor"].default_value = 1.0
    L.new(mix.outputs["Result"], fill.inputs["A"]); fill.inputs["B"].default_value = (*FILL, 1)
    L.new(fill.outputs["Result"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = DECK_GLOW
    tr = N.new("ShaderNodeBsdfTranslucent")
    L.new(mix.outputs["Result"], tr.inputs["Color"]); L.new(bump.outputs[0], tr.inputs["Normal"])
    ms = N.new("ShaderNodeMixShader"); ms.inputs["Fac"].default_value = DECK_TRANSLUCENT
    L.new(b.outputs[0], ms.inputs[1]); L.new(tr.outputs[0], ms.inputs[2])
    L.new(ms.outputs[0], N["Material Output"].inputs["Surface"])
    ob.data.materials.append(m)
    flat.data.materials.append(m)
    print("Deck: %d x %d shaped mesh, tops %.0f-%.0f m above the hollows" % (DECK_N, DECK_N, H.min(), H.max()))
    return ob


def _entry_point():
    """Where the C-17 goes through the deck top (shot 6), found by stepping its path."""
    t = T.T_ROLL
    while t < T.FRAMES / T.FPS and T.c17(t).translation.z > T.DECK_TOP:
        t += 1 / 120.0
    return T.c17(t).translation.copy(), t


def slab(size=900.0, depth=260.0):          # deep enough to cover the dome tops, narrow so the camera sees past it
    """A thin soft layer on the deck around the entry point, so the C-17 sinks in instead of clipping
    through a hard surface. The deck plane sits inside it, so the hard edge is hidden."""
    p, t = _entry_point()
    centre = Vector((p.x, p.y, T.DECK_TOP))           # spans the dome hollows to the dome tops
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
    ob = bpy.context.active_object
    ob.name = "DeckSlab"
    ob.scale = (size, size, depth)
    m = bpy.data.materials.new("DeckSlab")
    nt, N, L = _nodes(m)
    N.remove(N["Principled BSDF"])
    vol = N.new("ShaderNodeVolumePrincipled"); vol.inputs["Color"].default_value = (0.93, 0.94, 0.97, 1)
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs[0])
    # thicker toward the bottom (object z -0.5 .. 0.5), fading out at the sides
    up = N.new("ShaderNodeMapRange"); up.inputs["From Min"].default_value = 0.08     # clear above DECK_TOP + 20 m, so the C-17 stays sharp until then
    up.inputs["From Max"].default_value = -0.15    # full at DECK_TOP - 40 m: swallowed in about half a second
    L.new(sep.outputs["Z"], up.inputs["Value"])
    rad = N.new("ShaderNodeVectorMath"); rad.operation = "LENGTH"
    xy = N.new("ShaderNodeCombineXYZ")
    L.new(sep.outputs["X"], xy.inputs["X"]); L.new(sep.outputs["Y"], xy.inputs["Y"])
    L.new(xy.outputs[0], rad.inputs[0])
    side = N.new("ShaderNodeMapRange"); side.inputs["From Min"].default_value = 0.5
    side.inputs["From Max"].default_value = 0.3
    L.new(rad.outputs["Value"], side.inputs["Value"])
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 9.0; nz.inputs["Detail"].default_value = 6
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    a = N.new("ShaderNodeMath"); a.operation = "MULTIPLY"
    L.new(up.outputs[0], a.inputs[0]); L.new(side.outputs[0], a.inputs[1])
    b = N.new("ShaderNodeMath"); b.operation = "MULTIPLY"
    L.new(a.outputs[0], b.inputs[0]); L.new(nz.outputs["Fac"], b.inputs[1])
    d = N.new("ShaderNodeMapRange"); d.inputs["From Min"].default_value = 0.12
    d.inputs["From Max"].default_value = 0.45; d.inputs["To Max"].default_value = 0.035
    L.new(b.outputs[0], d.inputs["Value"]); L.new(d.outputs[0], vol.inputs["Density"])
    # light from inside: a thick cloud scatters light many times; with no volume bounces it went dull grey
    vol.inputs["Emission Color"].default_value = (0.84, 0.87, 0.93, 1)     # white-grey, a little cool (warm 0.95/0.86/0.76 read as a sandstorm, round 5)
    em = N.new("ShaderNodeMath"); em.operation = "MULTIPLY"; em.inputs[1].default_value = 0.6     # lower than round 3 (0.9) so the fire glow shows in the fog; emission / density = the thick part's brightness
    L.new(d.outputs[0], em.inputs[0]); L.new(em.outputs[0], vol.inputs["Emission Strength"])
    L.new(vol.outputs[0], N["Material Output"].inputs["Volume"])
    ob.data.materials.append(m)
    print("Deck slab at (%.0f, %.0f), the C-17 reaches the deck top at %.2f s" % (p.x, p.y, t))
    return ob


# ---------- cumulus plates ----------

def _smooth(x, a, b):
    s = np.clip((x - a) / (b - a), 0.0, 1.0)
    return s * s * (3 - 2 * s)


def _box(m, r):
    """Box blur of a 2-D array, radius r, by running sums (no scipy in Blender's Python)."""
    for ax in (0, 1):
        c = np.cumsum(np.pad(m, [(r + 1, r) if i == ax else (0, 0) for i in (0, 1)], mode="edge"), ax)
        m = (np.take(c, range(2 * r + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)
    return m


def _holes(skylike, step=4):
    """Soft mask of sky-coloured pixels NOT connected to the image's top or side edges (bottom row
    first). Flood fill by repeated growing on a quarter-size grid."""
    h, w = skylike.shape
    hs, ws = h // step, w // step
    s = skylike[:hs * step, :ws * step].reshape(hs, step, ws, step).mean((1, 3)) > 0.5
    reach = np.zeros_like(s)
    reach[-1, :] = s[-1, :]                      # top row (bottom row first, so the last)
    reach[:, 0] |= s[:, 0]; reach[:, -1] |= s[:, -1]
    for _ in range(8 * (hs + ws)):
        g = reach.copy()
        g[1:] |= reach[:-1]; g[:-1] |= reach[1:]; g[:, 1:] |= reach[:, :-1]; g[:, :-1] |= reach[:, 1:]
        g &= s
        if (g == reach).all():
            break
        reach = g
    hole = s & ~reach
    # only small holes are shadowed cloud; a big enclosed patch is real sky seen through the cloud
    def grow(m, n, shrink=False):
        for _ in range(n):
            g = m.copy()
            if shrink:
                g[1:] &= m[:-1]; g[:-1] &= m[1:]; g[:, 1:] &= m[:, :-1]; g[:, :-1] &= m[:, 1:]
            else:
                g[1:] |= m[:-1]; g[:-1] |= m[1:]; g[:, 1:] |= m[:, :-1]; g[:, :-1] |= m[:, 1:]
            m = g
        return m
    big_holes = grow(grow(hole, HOLE_MAX, shrink=True), HOLE_MAX + 2) & hole
    hole = (hole & ~big_holes).astype(np.float32)
    big = np.zeros((h, w), np.float32)
    big[:hs * step, :ws * step] = np.repeat(np.repeat(hole, step, 0), step, 1)
    return np.clip(_box(big, 3) * 1.5, 0, 1)


def key_sky(px):
    """px: H x W x 4 floats, bottom row first (Blender order). Keys the clear blue sky out by
    saturation, removes the blue fringe, and fades the frame's sides and bottom."""
    rgb = px[..., :3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1e-4)
    skymask = (sat > 0.42) & (rgb[..., 2] > rgb[..., 0] + 0.08)
    sky = np.median(rgb[skymask], axis=0) if skymask.sum() > 500 else np.array([0.35, 0.55, 0.85])
    # blue-screen key: how much bluer than red, against this photo's own sky. Shadowed blue-grey
    # cloud bases are only a little bluer than red, the clear sky much more, so the bases stay.
    br = rgb[..., 2] - rgb[..., 0]
    k = max(float(np.median(br[skymask])) if skymask.sum() > 500 else 0.3, 0.1)
    a = 1.0 - _smooth(br, KEY_LO * k, KEY_HI * k)
    # Shadowed parts are about as blue as the sky, so colour alone punches holes in the clouds.
    # Fill only the holes: keyed-out pieces not connected to the open sky at the top or sides.
    # (Shadowed bases that touch the open sky stay cut; the towers sink deep enough into the deck
    # that those bases are hidden, as they would be seen from above the clouds.)
    h, w = a.shape
    fill = _holes(a < 0.5)
    # un-mix the sky from soft edges: pix = a*cloud + (1-a)*sky
    am = np.maximum(a, 0.05)[..., None]
    unmixed = np.clip((rgb - (1 - am) * sky) / am, 0, 1)
    # thin edges: un-mixing overshoots there (yellow fringe), so use a neutral grey of the brightness
    grey = np.repeat(rgb.max(-1, keepdims=True) * 0.97, 3, -1)
    kk = _smooth(a, 0.08, 0.45)[..., None]
    keyed = grey * (1 - kk) + unmixed * kk
    rgb = keyed * (1 - fill[..., None]) + rgb * fill[..., None]   # filled cloud keeps its own colour
    a = np.maximum(a, fill)
    yy = np.linspace(0, 1, h)[:, None]            # 0 = bottom row
    xx = np.linspace(0, 1, w)[None, :]
    a = a * _smooth(yy, 0.0, 0.18) * _smooth(xx, 0.0, 0.05) * _smooth(1 - xx, 0.0, 0.05)
    out = np.empty_like(px)
    out[..., :3] = rgb
    out[..., 3] = a
    return out, sky


def _keyed(path):
    folder, fn = os.path.split(path)
    cache = os.path.join(folder, "keyed", os.path.splitext(fn)[0] + ".png")
    if os.path.exists(cache) and os.path.getmtime(cache) >= os.path.getmtime(path):
        img = bpy.data.images.load(cache)
        img.alpha_mode = "STRAIGHT"
        return img
    src = bpy.data.images.load(path)
    w, h = src.size
    if w > PLATE_PX:
        src.scale(PLATE_PX, max(1, round(h * PLATE_PX / w)))
        w, h = src.size
    px = np.empty(w * h * 4, np.float32)
    src.pixels.foreach_get(px)
    out, sky = key_sky(px.reshape(h, w, 4))
    img = bpy.data.images.new(os.path.splitext(fn)[0] + "_keyed", w, h, alpha=True)
    img.pixels.foreach_set(out.ravel())
    os.makedirs(os.path.dirname(cache), exist_ok=True)
    img.filepath_raw = cache
    img.file_format = "PNG"
    img.save()
    img.alpha_mode = "STRAIGHT"
    bpy.data.images.remove(src)
    print("Keyed %s (%dx%d, sky %s, %.0f%% cloud)" % (fn, w, h, np.round(sky, 2), 100 * out[..., 3].mean()))
    return img


def _plate_material(img, haze):
    m = bpy.data.materials.new("Plate_" + img.name)
    nt, N, L = _nodes(m)
    N.remove(N["Principled BSDF"])
    tex = N.new("ShaderNodeTexImage"); tex.image = img; tex.extension = "CLIP"
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"
    mix.inputs["Factor"].default_value = haze
    L.new(tex.outputs["Color"], mix.inputs["A"]); mix.inputs["B"].default_value = (*HAZE, 1)
    tint = N.new("ShaderNodeMix"); tint.data_type = "RGBA"; tint.blend_type = "MULTIPLY"
    tint.inputs["Factor"].default_value = 1.0; tint.inputs["B"].default_value = (*PLATE_TINT, 1)
    L.new(mix.outputs["Result"], tint.inputs["A"])
    em = N.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = PLATE_GLOW
    L.new(tint.outputs["Result"], em.inputs["Color"])
    tr = N.new("ShaderNodeBsdfTransparent")
    sh = N.new("ShaderNodeMixShader")
    L.new(tex.outputs["Alpha"], sh.inputs["Fac"])
    L.new(tr.outputs[0], sh.inputs[1]); L.new(em.outputs[0], sh.inputs[2])
    L.new(sh.outputs[0], N["Material Output"].inputs["Surface"])
    return m


def towers(models, camera_name="ShotCam", count=14):
    """Far cumulus towers rising out of the deck all round the action, always turned to the camera."""
    folder = os.path.join(models, "clouds")
    files = sorted(os.path.join(folder, f) for f in os.listdir(folder)
                   if f.lower().endswith((".jpg", ".jpeg", ".png"))
                   and os.path.splitext(f)[0] not in SKIP) if os.path.isdir(folder) else []
    if not files:
        print("NOTE: no cloud photos in <models>/clouds, towers skipped")
        return []
    imgs = [_keyed(f) for f in files]
    cam = bpy.data.objects.get(camera_name)
    centre = T.c17(T.T_HIT).translation
    obs = []
    for i in range(count):
        img = imgs[i % len(imgs)]
        ang = 2 * math.pi * (i + 0.5 * RNG.random()) / count
        dist = 9000 + 7000 * RNG.random()
        height = 2600 + 2200 * RNG.random()
        w_px, h_px = img.size
        width = height * w_px / h_px
        base = Vector((centre.x + dist * math.cos(ang), centre.y + dist * math.sin(ang),
                       T.DECK_TOP - SINK * height))
        me = bpy.data.meshes.new("Tower%02d" % i)
        # a plane standing up (X across, Z up), its bottom edge at the origin; faces -Y
        me.from_pydata([(-width / 2, 0, 0), (width / 2, 0, 0), (width / 2, 0, height), (-width / 2, 0, height)],
                       [], [(0, 1, 2, 3)])
        uv = me.uv_layers.new()
        flip = RNG.random() < 0.5
        for li, (u, v) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            uv.data[li].uv = ((1 - u) if flip else u, v)
        ob = bpy.data.objects.new("Tower%02d" % i, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.location = base
        haze = min(0.5, 0.15 + (dist - 9000) / 7000 * 0.3)
        me.materials.append(_plate_material(img, haze))
        for v in ("visible_shadow", "visible_diffuse", "visible_glossy", "visible_transmission",
                  "visible_volume_scatter"):
            if hasattr(ob, v):
                setattr(ob, v, False)
        if cam:
            c = ob.constraints.new("LOCKED_TRACK")
            c.target = cam
            c.track_axis = "TRACK_NEGATIVE_Y"
            c.lock_axis = "LOCK_Z"
        obs.append(ob)
    print("Cloud towers: %d plates from %d photos, %.0f-%.0f km out" % (len(obs), len(imgs), 9, 16))
    return obs


def build(models):
    d = deck()
    s = slab()
    tw = towers(models)
    return d, s, tw
