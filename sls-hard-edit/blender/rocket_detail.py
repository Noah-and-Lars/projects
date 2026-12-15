"""Close-up detail for the SLS model, without changing its shape.

Most of it is painted, not modelled, to keep render time down: for each part a detail map is
made with numpy (no image files) and wrapped round the part's axis. In each map
    red   = height (bumps: foam lumps, seams, bolt heads, panel lines)
    green = shade  (0.5 = unchanged, lower = darker: streaks, grime round joints)
    blue  = a second colour (lighter foam repair patches; dark hatches and ports on white parts)
A few small parts are real geometry: cable raceway and pressure lines on the core, ribs, rings and
separation motors on the boosters, adapter rings, the escape tower's motor nozzles, and a US flag.

Used by scene.py:  rocket_detail.apply(scene_module, rocket, parts)
Heights are metres above the engine nozzle exits; angles are measured round the rocket's axis.
"""
import bpy, bmesh, math
import numpy as np

TAU = 2 * math.pi
BOOSTER_X, BOOSTER_Y = 6.81, -0.17     # booster axis in the model (the right one; the left is mirrored in x)
BOOSTER_R, CORE_R = 2.0, 4.2
CAM_U = 0.133          # where the pad camera looks at the core, as a fraction of the way round
CORE_Z, BOOST_Z = 72.0, 54.0
UP_Z0, UP_Z = 62.0, 36.0


# ---------------------------------------------------------------- painting helpers
def fractal(h, w, beta=2.0, seed=0, stretch=(1.0, 1.0)):
    """Tileable fractal noise in 0..1 (white noise shaped in frequency space).
    stretch > 1 on an axis smears the pattern along that axis."""
    rng = np.random.default_rng(seed)
    f = np.fft.rfft2(rng.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * stretch[0]
    fx = np.fft.rfftfreq(w)[None, :] * stretch[1]
    k = np.sqrt(fx * fx + fy * fy); k[0, 0] = 1.0
    f *= k ** (-beta / 2); f[0, 0] = 0
    n = np.fft.irfft2(f, s=(h, w))
    return (n - n.min()) / (n.max() - n.min())


def grid(h, w, z0, zspan):
    z = (z0 + (np.arange(h) + 0.5) / h * zspan)[:, None]
    u = ((np.arange(w) + 0.5) / w)[None, :]
    return z, u


def ring(z, at, sigma):
    return np.exp(-((z - at) / sigma) ** 2)


def vline(u, at, sigma):
    d = np.abs(u - at); d = np.minimum(d, 1 - d)
    return np.exp(-(d / sigma) ** 2)


def box(z, u, z0, z1, u0, u1, soft_z, soft_u):
    d = np.abs(u - (u0 + u1) / 2); d = np.minimum(d, 1 - d)
    a = np.clip(((u1 - u0) / 2 - d) / soft_u, 0, 1)
    b = np.clip(np.minimum(z - z0, z1 - z) / soft_z, 0, 1)
    return a * b


def bolts(z, u, at, circ, pitch, size):
    """A row of bolt heads round the part at height `at`."""
    du = ((u * circ / pitch) % 1.0 - 0.5) * pitch
    return np.exp(-((du / size) ** 2 + ((z - at) / size) ** 2))


def to_image(name, r, g, b):
    h, w = r.shape
    px = np.ones((h, w, 4), np.float32)
    px[..., 0] = np.clip(r, 0, 1); px[..., 1] = np.clip(g, 0, 1); px[..., 2] = np.clip(b, 0, 1)
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(px.ravel())
    try:
        img.pack()
    except Exception:
        pass
    return img


# ---------------------------------------------------------------- measuring the model
def profile(o, axis_x=0.0, dz=0.05, pick=0.5, axis_y=0.0):
    """Radius of a part round its axis at each height (the `pick` quantile of its vertices,
    so 0.5 follows the skin and ignores pipes and struts). Returns (heights, radii)."""
    n = len(o.data.vertices)
    c = np.empty(n * 3); o.data.vertices.foreach_get("co", c); c = c.reshape(-1, 3)
    r = np.hypot(c[:, 0] - axis_x, c[:, 1] - axis_y)
    zi = np.floor(c[:, 2] / dz).astype(int)
    lo, hi = zi.min(), zi.max()
    zs = (np.arange(lo, hi + 1) + 0.5) * dz
    rs = np.full(hi - lo + 1, np.nan)
    order = np.argsort(zi)
    zi, r = zi[order], r[order]
    starts = np.searchsorted(zi, np.arange(lo, hi + 2))
    for i in range(hi - lo + 1):
        seg = r[starts[i]:starts[i + 1]]
        if len(seg) >= 6:
            rs[i] = np.quantile(seg, pick)
    ok = ~np.isnan(rs)
    rs = np.interp(zs, zs[ok], rs[ok])
    return zs, rs


def find_rings(zs, rs, body, z0, z1, proud=0.03):
    """Heights where the part bulges out past its body radius (joint rings)."""
    out, run = [], []
    for z, r in zip(zs, rs):
        if z0 < z < z1 and r > body + proud:
            run.append(z)
        elif run:
            out.append(sum(run) / len(run)); run = []
    return out


# ---------------------------------------------------------------- the maps
def core_map(seams):
    """Foam on the core stage and the cone above it: lumpy, sprayed in bands, raised closeout
    strips where the tank sections join, a few sanded repair patches, faint dark streaks."""
    h, w = 4096, 2048
    z, u = grid(h, w, 0.0, CORE_Z)
    lumps = fractal(h, w, 0.9, 1)                    # popcorn texture
    broad = fractal(h, w, 2.6, 2)
    height = 0.42 + (lumps - 0.5) * 0.42 + (broad - 0.5) * 0.22
    height += 0.05 * np.sin(TAU * z / 0.55 + 7.0 * broad)         # spray passes
    shade = 0.5 + (fractal(h, w, 2.2, 3, stretch=(14.0, 1.0)) - 0.5) * 0.5    # vertical streaks
    shade += (broad - 0.5) * 0.25
    for zs in seams:
        height += 0.30 * ring(z, zs, 0.11)
        shade -= 0.10 * ring(z, zs, 0.30) - 0.16 * ring(z, zs, 0.09)
    for uu in (0.02, 0.36, 0.69):                    # lengthwise closeouts on the tanks
        height += 0.16 * vline(u, uu, 0.0035) * (z > 6) * (z < 62)
    patch = np.zeros((h, w))
    rng = np.random.default_rng(11)
    for _ in range(18):
        zc, uc = rng.uniform(8, 68), rng.uniform(0, 1)
        hz, wu = rng.uniform(0.5, 1.8), rng.uniform(0.012, 0.045)
        patch = np.maximum(patch, box(z, u, zc - hz / 2, zc + hz / 2, uc - wu / 2, uc + wu / 2, 0.08, 0.003)
                           * rng.uniform(0.35, 1.0))
    height = height * (1 - 0.6 * patch) + 0.40 * 0.6 * patch      # patches are sanded smoother
    shade -= 0.10 * np.clip((z - 60.5) / 2.5, 0, 1) * (z < 63.3)  # darker, older foam near the top joint
    return to_image("CoreDetail", height, shade, patch)


def booster_map(rings):
    """White booster: bolt rows either side of each joint ring, thin factory seams, grime round
    the joints, stiffener lines on the aft skirt, panel seams on the nose cone."""
    h, w = 4096, 1024
    z, u = grid(h, w, 0.0, BOOST_Z)
    circ = TAU * BOOSTER_R
    height = 0.45 + (fractal(h, w, 1.4, 5) - 0.5) * 0.05
    shade = 0.5 + (fractal(h, w, 2.2, 6, stretch=(10.0, 1.0)) - 0.5) * 0.34
    dark = np.zeros((h, w))
    for zr in rings:
        for off in (-0.2, 0.2):
            bl = bolts(z, u, zr + off, circ, 0.17, 0.04)
            height += 0.40 * bl; shade -= 0.16 * bl
        shade -= 0.15 * ring(z, zr, 0.45) + 0.12 * ring(z, zr, 0.1)
    allr = sorted(rings)
    for a, b in zip(allr[:-1], allr[1:]):
        if b - a > 1.5:
            for k in range(1, int((b - a) / 1.45) + 1):
                zs = a + k * (b - a) / (int((b - a) / 1.45) + 1)
                height -= 0.22 * ring(z, zs, 0.025)
                shade -= 0.24 * ring(z, zs, 0.035)
    nose = z > 48.6
    for uu in (0.125, 0.375, 0.625, 0.875):
        height -= 0.22 * vline(u, uu, 0.0035) * nose
        shade -= 0.22 * vline(u, uu, 0.003) * nose
    for zs in (49.6, 51.2):
        height -= 0.2 * ring(z, zs, 0.025)
        shade -= 0.22 * ring(z, zs, 0.035)
        height += 0.35 * bolts(z, u, zs + 0.12, circ, 0.2, 0.03)
    skirt = z < 4.1
    for zs in (2.15, 2.9, 3.6):
        height += 0.3 * ring(z, zs, 0.045) * skirt
        height += 0.35 * bolts(z, u, zs + 0.14, circ * 1.4, 0.2, 0.035)
    shade -= 0.12 * np.clip((3.0 - z) / 1.2, 0, 1) * skirt        # soot low on the skirt
    return to_image("BoosterDetail", height, shade, dark)


def upper_map():
    """White upper part: ring seams with bolt rows where the sections join, lengthwise panel
    seams (three on the service module panels, four on the pointed fairing over the capsule),
    small hatches, a dark window in the fairing, rings and dark ports up the escape tower."""
    h, w = 2048, 2048
    z, u = grid(h, w, UP_Z0, UP_Z)
    height = 0.45 + (fractal(h, w, 1.4, 7) - 0.5) * 0.04
    shade = 0.5 + (fractal(h, w, 2.2, 8, stretch=(8.0, 1.0)) - 0.5) * 0.16
    dark = np.zeros((h, w))
    circ = TAU * 2.85
    for zs in (70.5, 71.7, 73.9, 76.1, 78.6, 81.2):
        height -= 0.28 * ring(z, zs, 0.03)
        shade -= 0.08 * ring(z, zs, 0.14) + 0.26 * ring(z, zs, 0.035)
        for off in (-0.13, 0.13):
            bl = bolts(z, u, zs + off, circ, 0.16, 0.035)
            height += 0.35 * bl; shade -= 0.14 * bl
    sm = (z > 73.9) & (z < 81.2)                     # three panels round the service module
    for k in range(3):
        height -= 0.28 * vline(u, CAM_U - 0.09 + k / 3, 0.0022) * sm
        shade -= 0.26 * vline(u, CAM_U - 0.09 + k / 3, 0.002) * sm
    og = (z > 81.2) & (z < 88.6)                     # four panels on the fairing over the capsule
    for k in range(4):
        height -= 0.28 * vline(u, CAM_U + 0.045 + k / 4, 0.0026) * og
        shade -= 0.26 * vline(u, CAM_U + 0.045 + k / 4, 0.0024) * og
    for zs in (83.3, 85.4, 87.2):
        height -= 0.22 * ring(z, zs, 0.03) * og
        shade -= 0.24 * ring(z, zs, 0.035) * og
    rng = np.random.default_rng(21)
    for _ in range(10):                              # small access hatches: an outline groove
        zc, uc = rng.uniform(71.0, 80.5), rng.uniform(0, 1)
        hz, wu = rng.uniform(0.35, 0.7), rng.uniform(0.012, 0.03)
        outer = box(z, u, zc - hz / 2, zc + hz / 2, uc - wu / 2, uc + wu / 2, 0.03, 0.0012)
        inner = box(z, u, zc - hz / 2 + 0.04, zc + hz / 2 - 0.04, uc - wu / 2 + 0.002, uc + wu / 2 - 0.002, 0.03, 0.0012)
        height -= 0.25 * (outer - inner)
        shade -= 0.22 * np.clip(outer - inner, 0, 1)
    win = box(z, u, 83.9, 84.6, CAM_U - 0.105, CAM_U - 0.075, 0.05, 0.003)   # hatch window
    dark = np.maximum(dark, win); height -= 0.2 * win
    tower = z > 88.6
    for zs in np.arange(89.2, 96.5, 0.9):
        height += 0.3 * ring(z, zs, 0.04) * tower
        shade -= 0.14 * ring(z, zs, 0.05) * tower
    for k in range(8):                               # steering motor ports near the tip
        port = box(z, u, 94.25, 94.45, k / 8 + 0.03, k / 8 + 0.05, 0.03, 0.004)
        dark = np.maximum(dark, 0.7 * port)
    shade -= 0.10 * ring(z, 88.6, 0.5)
    return to_image("UpperDetail", height, shade, dark)


def flag_image():
    """US flag, 13 stripes and 50 stars, drawn with numpy. Slightly faded."""
    h, w = 500, 950
    y = ((np.arange(h) + 0.5) / h)[:, None]; x = ((np.arange(w) + 0.5) / w * 1.9)[None, :]
    img = np.zeros((h, w, 3))
    red, white, blue = (0.62, 0.07, 0.10), (0.86, 0.86, 0.84), (0.09, 0.10, 0.28)
    stripe = np.floor(y * 13).astype(int) % 2 == 0          # bottom stripe is red
    img[:] = np.where((stripe & (x > -1))[..., None], red, white)
    canton = (y > 6 / 13) & (x < 0.76)
    img[np.broadcast_to(canton, (h, w))] = blue
    star = np.zeros((h, w), bool)
    R, rin = 0.0616 / 2 * 1.25, 0.0616 / 2 * 1.25 * 0.382
    for row in range(1, 10):
        for col in range(1, 12):
            if (row + col) % 2:
                continue
            cx, cy = 0.76 * col / 12, 6 / 13 + (7 / 13) * row / 10
            dx, dy = x - cx, y - cy
            rho = np.hypot(dx, dy)
            phi = (np.arctan2(dx, dy) % (TAU / 5))
            phi = np.minimum(phi, TAU / 5 - phi)            # angle from the nearest point
            edge = R * rin * math.sin(math.pi / 5) / (R * np.sin(phi) + rin * np.sin(math.pi / 5 - phi))
            star |= rho < edge
    img[star] = white
    img *= (0.9 + 0.1 * fractal(h, w, 2.0, 31))[..., None]
    px = np.ones((h, w, 4), np.float32); px[..., :3] = img
    im = bpy.data.images.new("Flag", w, h, alpha=False)
    im.pixels.foreach_set(px.ravel())
    try:
        im.pack()
    except Exception:
        pass
    return im


# ---------------------------------------------------------------- materials
def wrap(S, nt, img, axis_x, z0, zspan, axis_y=0.0):
    """Reads a detail map wrapped round the part's axis. Returns (height, shade, second colour)."""
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
    x = S.mth(nt, "SUBTRACT", sep.outputs["X"], axis_x)
    y = S.mth(nt, "SUBTRACT", sep.outputs["Y"], axis_y)
    u = S.mth(nt, "ADD", S.mth(nt, "DIVIDE", S.mth(nt, "ARCTAN2", y, x), TAU), 0.5)
    v = S.mth(nt, "DIVIDE", S.mth(nt, "SUBTRACT", sep.outputs["Z"], z0), zspan)
    uv = nt.nodes.new("ShaderNodeCombineXYZ"); nt.links.new(u, uv.inputs[0]); nt.links.new(v, uv.inputs[1])
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; t.interpolation = "Cubic"; t.extension = "REPEAT"
    nt.links.new(uv.outputs[0], t.inputs["Vector"])
    c = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(t.outputs["Color"], c.inputs[0])
    return c.outputs[0], c.outputs[1], c.outputs[2], tc.outputs["Object"]


def scaled(S, nt, color, factor):
    n = nt.nodes.new("ShaderNodeVectorMath"); n.operation = "SCALE"
    nt.links.new(color, n.inputs[0]); nt.links.new(factor, n.inputs["Scale"])
    return n.outputs[0]


def blend(nt, fac, a, b):
    n = nt.nodes.new("ShaderNodeMix"); n.data_type = "RGBA"
    nt.links.new(fac, n.inputs["Factor"]); nt.links.new(a, n.inputs["A"])
    if isinstance(b, tuple):
        n.inputs["B"].default_value = (*b, 1)
    else:
        nt.links.new(b, n.inputs["B"])
    return n.outputs["Result"]


def mat_foam(S, img, name="Foam", tone=1.0):
    """Orange spray-on foam: mottled colour, bumpy lumps, bands, closeouts, patches, streaks."""
    m, nt, out = S.node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    height, shade, patch, obj = wrap(S, nt, img, 0.0, 0.0, CORE_Z)
    blot = S.noise(nt, obj, 0.13, 5, 0.55).outputs[0]
    mottle = S.noise(nt, obj, 1.6, 5, 0.65).outputs[0]
    fac = S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", blot, 0.5), S.mth(nt, "MULTIPLY", mottle, 0.5))
    col = S.ramp(nt, fac, [(0.30, (0.36 * tone, 0.095 * tone, 0.018)), (0.50, (0.56 * tone, 0.17 * tone, 0.030)),
                           (0.72, (0.70 * tone, 0.26 * tone, 0.052))])
    col = scaled(S, nt, col, S.map_range(nt, shade, 0.0, 1.0, 0.45, 1.55))
    col = blend(nt, S.mth(nt, "MULTIPLY", patch, 0.55), col, (0.74, 0.40, 0.13))
    nt.links.new(col, b.inputs["Base Color"])
    fine = S.noise(nt, obj, 26.0, 4, 0.7).outputs[0]
    h = S.mth(nt, "ADD", height, S.mth(nt, "MULTIPLY", fine, 0.18))
    nt.links.new(S.bump(nt, h, 1.0, 0.07), b.inputs["Normal"])
    nt.links.new(S.map_range(nt, fine, 0.3, 0.7, 0.78, 0.92), b.inputs["Roughness"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def mat_painted(S, name, img, axis_x, z0, zspan, color, rough=0.4, coat=0.25, depth=0.02, axis_y=0.0):
    """White paint over metal, with the part's detail map: seams, bolts, grime, dark openings."""
    m, nt, out = S.node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    height, shade, dark, obj = wrap(S, nt, img, axis_x, z0, zspan, axis_y)
    base = nt.nodes.new("ShaderNodeRGB"); base.outputs[0].default_value = (*color, 1)
    col = scaled(S, nt, base.outputs[0], S.map_range(nt, shade, 0.0, 1.0, 0.35, 1.65))
    col = blend(nt, dark, col, (0.02, 0.022, 0.028))
    nt.links.new(col, b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    nt.links.new(S.bump(nt, height, 0.8, depth), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


# ---------------------------------------------------------------- added parts
def polar(r, deg, z):
    a = math.radians(deg)
    return (r * math.cos(a), r * math.sin(a), z)


def u_to_deg(u):
    return (u - 0.5) * 360.0


def tube(name, p0, p1, r0, r1, mat, parent, verts=14):
    """A tapered tube between two points (motor cases, nozzles)."""
    p0, p1 = S_Vector(p0), S_Vector(p1)
    d = p1 - p0
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r0, radius2=r1, depth=d.length, location=(p0 + p1) / 2)
    o = bpy.context.object; o.name = name
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = S_Vector((0, 0, 1)).rotation_difference(d.normalized())
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = len(p.vertices) == 4
    o.parent = parent
    return o


def band(name, r, z, height, thick, mat, parent, verts=72):
    """A flat ring round the rocket (adapter rings, skirt rings)."""
    bm = bmesh.new()
    for i in range(verts):
        a0, a1 = TAU * i / verts, TAU * (i + 1) / verts
        q = []
        for a in (a0, a1):
            for rr in (r, r + thick):
                for zz in (z - height / 2, z + height / 2):
                    q.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), zz)))
        # outer face, top, bottom
        bm.faces.new((q[2], q[6], q[7], q[3])); bm.faces.new((q[1], q[3], q[7], q[5])); bm.faces.new((q[0], q[4], q[6], q[2]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat); o.parent = parent
    return o


def vbox(k, deg, r_in, r_out, half_width, z0, z1):
    """An upright box lying against the rocket's skin at the given angle."""
    a = math.radians(deg)
    n = (math.cos(a), math.sin(a)); t = (-math.sin(a), math.cos(a))
    k._box([(n[0] * rr + t[0] * w, n[1] * rr + t[1] * w, z)
            for rr in (r_in, r_out) for w in (-half_width, half_width) for z in (z0, z1)])


def add_core_parts(S, parts, foam_light, steel):
    """Cable raceway (a long covered duct) and two thin pressure lines down the core."""
    core = parts["core"]
    k = S.Kit(); kp = S.Kit()
    r = CORE_R - 0.01
    deg = u_to_deg(0.055)
    z = 5.2
    while z < 61.5:                                   # raceway in 2.3 m covers with a small gap
        z1 = min(z + 2.3, 61.6)
        vbox(k, deg, r - 0.05, r + 0.22, 0.26, z, z1 - 0.07)
        vbox(k, deg, r - 0.05, r + 0.26, 0.34, z1 - 0.22, z1 - 0.07)                         # clamp band
        z = z1
    for uu, top in ((0.295, 60.0), (0.315, 47.0)):    # pressure lines beside the LOX feedline
        d = u_to_deg(uu)
        kp.beam(polar(r + 0.16, d, 6.0), polar(r + 0.16, d, top), 0.13)
        for zz in np.arange(7.0, top, 2.6):
            k.beam(polar(r, d, zz), polar(r + 0.2, d, zz), 0.2, 0.12)                           # standoffs
    o = k.finish("CoreRaceway", foam_light); o.parent = core
    o = kp.finish("CoreLines", steel); o.parent = core


def add_booster_parts(S, side, booster, zs, rs, white, steel, dark):
    """Ribs and rings on the aft skirt, tunnel clamps, and the small separation motors."""
    ax, ay = side * BOOSTER_X, BOOSTER_Y

    def rad(z):
        return float(np.interp(z, zs, rs))

    k = S.Kit()
    z_top, z_bot = 3.95, 2.05                         # the flared aft skirt
    for i in range(28):
        a = TAU * i / 28
        p0 = (ax + (rad(z_top) + 0.03) * math.cos(a), ay + (rad(z_top) + 0.03) * math.sin(a), z_top)
        p1 = (ax + (rad(z_bot) + 0.03) * math.cos(a), ay + (rad(z_bot) + 0.03) * math.sin(a), z_bot)
        k.beam(p0, p1, 0.07, 0.12)
    out = 1.0 if side > 0 else -1.0
    for zz in np.arange(8.0, 46.0, 3.1):              # clamps on the systems tunnel down the outer side
        k.box((ax + out * (BOOSTER_R - 0.02) - 0.2, ay - 0.42, zz), (ax + out * (BOOSTER_R - 0.02) + 0.2, ay + 0.42, zz + 0.22))
    o = k.finish(f"BoosterRibs{side}", white); o.parent = booster
    for zz, hh in ((z_top + 0.05, 0.16), (z_bot + 0.02, 0.2), (2.95, 0.1)):
        b = band(f"SkirtRing{side}", rad(zz) + 0.01, zz, hh, 0.07, white, booster, 48)
        b.location.x = ax; b.location.y = ay
    # separation motors: four on the aft skirt and four on the nose, on the side away from the core
    for i in range(4):
        a = math.radians((0 if side > 0 else 180) + (-36 + 24 * i))
        ca, sa = math.cos(a), math.sin(a)
        r0, r1 = rad(3.0) + 0.14, rad(3.75) + 0.14
        tube(f"SepMotorAft{side}{i}", (ax + r0 * ca, ay + r0 * sa, 3.0), (ax + r1 * ca, ay + r1 * sa, 3.75), 0.13, 0.13, steel, booster, 10)
        r0, r1 = rad(49.2) + 0.1, rad(50.0) + 0.1
        tube(f"SepMotorNose{side}{i}", (ax + r0 * ca, ay + r0 * sa, 49.2), (ax + r1 * ca, ay + r1 * sa, 50.0), 0.11, 0.11, steel, booster, 10)
    # the nozzle's exit ring
    b = band(f"NozzleRing{side}", rad(0.25) + 0.01, 0.2, 0.18, 0.06, dark, booster, 48)
    b.location.x = ax; b.location.y = ay


def add_upper_parts(S, upper, zs, rs, ring_mat, dark):
    """Adapter rings where the upper sections join, and the escape tower's four motor nozzles."""
    def rad(z):
        return float(np.interp(z, zs, rs))

    for zz, hh in ((63.25, 0.3), (70.4, 0.26), (73.9, 0.2), (81.2, 0.22), (88.55, 0.18)):
        band("AdapterRing", rad(zz) + 0.015, zz, hh, 0.06, ring_mat, upper)
    # abort motor nozzles: four, angled out and down, just under the tower's wide collar
    z_n = 88.95
    for i in range(4):
        a = math.radians(45 + 90 * i)
        ca, sa = math.cos(a), math.sin(a)
        r0 = rad(z_n + 0.3) + 0.02
        top = (r0 * ca, r0 * sa, z_n + 0.35)
        bot = ((r0 + 0.2) * ca, (r0 + 0.2) * sa, z_n - 0.1)
        tube(f"AbortNozzle{i}", bot, top, 0.19, 0.11, ring_mat, upper, 14)
    # jettison motor nozzles: four small ones higher up
    for i in range(4):
        a = math.radians(90 * i)
        ca, sa = math.cos(a), math.sin(a)
        r0 = rad(92.4) + 0.02
        tube(f"JettisonNozzle{i}", ((r0 + 0.1) * ca, (r0 + 0.1) * sa, 92.3), (r0 * ca, r0 * sa, 92.52), 0.07, 0.045, ring_mat, upper, 10)


def add_flag(S, core, zs, rs):
    """A small US flag on the core stage, on the side the pad camera sees."""
    z0, width = 37.6, 2.5
    height = width / 1.9
    r = CORE_R + 0.03
    half = width / r / 2
    mid = math.radians(u_to_deg(CAM_U + 0.02))
    n = 14
    bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap")
    cols = []
    for i in range(n + 1):
        a = mid - half + 2 * half * i / n
        cols.append((bm.verts.new((r * math.cos(a), r * math.sin(a), z0)),
                     bm.verts.new((r * math.cos(a), r * math.sin(a), z0 + height))))
    for i in range(n):
        f = bm.faces.new((cols[i][0], cols[i + 1][0], cols[i + 1][1], cols[i][1]))
        for loop, (uu, vv) in zip(f.loops, ((i / n, 0), ((i + 1) / n, 0), ((i + 1) / n, 1), (i / n, 1))):
            loop[uv].uv = (uu, vv)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Flag"); bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new("Flag", me); bpy.context.scene.collection.objects.link(o)
    m, nt, out = S.node_mat("Flag")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = flag_image(); t.extension = "EXTEND"
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.7
    fine = S.noise(nt, None, 30.0, 4, 0.7)
    tc = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Object"], fine.inputs["Vector"])
    nt.links.new(S.bump(nt, fine.outputs[0], 0.4, 0.02), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    me.materials.append(m)
    o.visible_shadow = False
    o.parent = core
    return o


S_Vector = None


def apply(S, rocket, parts):
    """Paints and dresses the rocket. S is the scene module (for its node and mesh helpers)."""
    global S_Vector
    from mathutils import Vector
    S_Vector = Vector
    core, upper = parts["core"], parts["upper"]
    czs, crs = profile(core, 0.0, 0.1, 0.5)
    uzs, urs = profile(upper, 0.0, 0.05, 0.7)
    bzs, brs = profile(parts["br"], BOOSTER_X, 0.04, 0.5, BOOSTER_Y)
    body = float(np.median(brs[(bzs > 10) & (bzs < 40)]))
    rings = find_rings(bzs, brs, body, 4.3, 48.5)
    print(f"DETAIL booster body radius {body:.2f} m, {len(rings)} joint rings at", [round(r, 1) for r in rings])
    print("DETAIL upper radius at 64/68/72/76/80/84/88/90/93:",
          [round(float(np.interp(z, uzs, urs)), 2) for z in (64, 68, 72, 76, 80, 84, 88, 90, 93)])

    seams = [8.9, 15.4, 21.9, 28.4, 34.9, 41.4, 43.9, 48.7, 53.2, 57.6, 60.6, 63.2]
    core_img = core_map(seams)
    foam = mat_foam(S, core_img)
    foam_light = mat_foam(S, core_img, "FoamCover", tone=1.18)
    core.data.materials[0] = foam
    upper.data.materials[0] = foam
    upper.data.materials[1] = mat_painted(S, "UpperWhite", upper_map(), 0.0, UP_Z0, UP_Z, (0.84, 0.84, 0.83),
                                          rough=0.32, coat=0.35, depth=0.018)
    bimg = booster_map(rings)
    whites = {}
    for side, key in ((-1, "bl"), (1, "br")):
        whites[side] = mat_painted(S, f"BoosterWhite{side}", bimg, side * BOOSTER_X, 0.0, BOOST_Z,
                                   (0.80, 0.80, 0.78), rough=0.42, coat=0.2, depth=0.022, axis_y=BOOSTER_Y)
        parts[key].data.materials[0] = whites[side]
    steel = S.mat_metal("DetailSteel", (0.35, 0.35, 0.36), rough=0.4)
    ring_mat = S.mat_metal("AdapterRing", (0.45, 0.45, 0.46), rough=0.42)
    dark = S.mat_metal("NozzleDark", (0.05, 0.045, 0.04), rough=0.45)
    add_core_parts(S, parts, foam_light, steel)
    for side, key in ((-1, "bl"), (1, "br")):
        zs2, rs2 = (bzs, brs)
        add_booster_parts(S, side, parts[key], zs2, rs2, whites[side], steel, dark)
    add_upper_parts(S, upper, uzs, urs, ring_mat, dark)
    add_flag(S, core, czs, crs)


# ---------------------------------------------------------------- engine section (seen in the opening close-ups)
SHIELD_Z = 3.28          # the base heat shield above the nozzle exits (measured again on the model)
SKIRT_R = 4.66           # radius of the skirt's lip at the heat shield (measured again on the model)


def _coords(S, nt):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
    return tc.outputs["Object"], sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]


def _near_engines(S, nt, x, y, engines, r0, r1):
    """1 within r0 of any engine's axis, fading to 0 at r1."""
    best = None
    for ex, ey in engines:
        dx = S.mth(nt, "SUBTRACT", x, ex); dy = S.mth(nt, "SUBTRACT", y, ey)
        d = S.mth(nt, "SQRT", S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", dx, dx), S.mth(nt, "MULTIPLY", dy, dy)))
        best = d if best is None else S.mth(nt, "MINIMUM", best, d)
    return S.map_range(nt, best, r0, r1)


def mat_quilt(S, name, color, pitch, engines, soot=0.75, puff=0.5):
    """Quilted thermal blanket: puffy stitched panels of uneven size and shape, each a slightly
    different off-white to light grey and sheen, grey in the stitched seams, and scorched dark
    round the engines."""
    m, nt, out = S.node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    obj, x, y, z = _coords(S, nt)
    # stitched panels laid like bricks, rows of varying height, each panel puffed up in the middle,
    # plus a finer line of quilting stitches across each panel
    vec = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(x, vec.inputs[0]); nt.links.new(S.mth(nt, "ADD", y, z), vec.inputs[1])
    bricks = []
    for scale, mortar, smooth in ((1.0 / pitch, 0.16, 1.0), (3.0 / pitch, 0.02, 1.0)):
        br = nt.nodes.new("ShaderNodeTexBrick")
        br.offset = 0.5; br.squash = 0.7; br.squash_frequency = 3
        br.inputs["Scale"].default_value = scale
        br.inputs["Mortar Size"].default_value = mortar; br.inputs["Mortar Smooth"].default_value = smooth
        br.inputs["Brick Width"].default_value = 0.9; br.inputs["Row Height"].default_value = 0.4
        br.inputs["Color1"].default_value = (0, 0, 0, 1); br.inputs["Color2"].default_value = (1, 1, 1, 1)
        nt.links.new(vec.outputs[0], br.inputs["Vector"])
        bricks.append(br)
    pillow = S.mth(nt, "POWER", S.mth(nt, "SUBTRACT", 1.0, bricks[0].outputs["Fac"]), 0.5)
    stitch = S.mth(nt, "MAXIMUM", S.map_range(nt, bricks[0].outputs["Fac"], 0.8, 1.0),
                   S.mth(nt, "MULTIPLY", bricks[1].outputs["Fac"], 0.3))
    rnd = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(bricks[0].outputs["Color"], rnd.inputs[0])
    lumpy = S.noise(nt, obj, 1.2 / pitch, 2, 0.4).outputs[0]
    blot = S.noise(nt, obj, 0.9, 5, 0.6).outputs[0]
    sooty = S.mth(nt, "MULTIPLY", _near_engines(S, nt, x, y, engines, 1.6, 0.8),
                  S.map_range(nt, blot, 0.3, 0.7, 0.55, 1.0))
    base = nt.nodes.new("ShaderNodeRGB"); base.outputs[0].default_value = (*color, 1)
    shade = S.mth(nt, "MULTIPLY", S.map_range(nt, rnd.outputs[0], 0.0, 1.0, 0.94, 1.04),
                  S.map_range(nt, blot, 0.3, 0.7, 0.85, 1.05))
    shade = S.mth(nt, "MULTIPLY", shade, S.map_range(nt, sooty, 0.0, 1.0, 1.0, 1.0 - soot))
    col = scaled(S, nt, base.outputs[0], shade)
    col = blend(nt, S.mth(nt, "MULTIPLY", sooty, 0.45), col, (0.06, 0.04, 0.025))         # browner near the engines
    nt.links.new(col, b.inputs["Base Color"])
    nt.links.new(S.map_range(nt, rnd.outputs[1], 0.0, 1.0, 0.62, 0.9), b.inputs["Roughness"])   # sheen varies panel to panel
    h = S.mth(nt, "SUBTRACT", S.mth(nt, "ADD", pillow, S.mth(nt, "MULTIPLY", lumpy, 0.08)), S.mth(nt, "MULTIPLY", stitch, 0.15))
    nt.links.new(S.bump(nt, h, puff, 0.03), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def mat_frost_line(S):
    """Insulated propellant line: pale grey wrap, patches of white frost and darker damp bands."""
    m, nt, out = S.node_mat("FrostLine")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    obj, x, y, z = _coords(S, nt)
    frost = S.map_range(nt, S.noise(nt, obj, 4.0, 5, 0.65).outputs[0], 0.42, 0.62)
    col = S.ramp(nt, frost, [(0.0, (0.30, 0.30, 0.31)), (1.0, (0.86, 0.88, 0.92))])
    nt.links.new(col, b.inputs["Base Color"])
    nt.links.new(S.map_range(nt, frost, 0.0, 1.0, 0.45, 0.9), b.inputs["Roughness"])
    nt.links.new(S.bump(nt, S.noise(nt, obj, 30.0, 3, 0.6).outputs[0], 0.35, 0.01), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def boat_tail(S, core, engines):
    """The engine section's flared skirt above the heat shield: the core's foam with vertical
    panel seams, two ring seams and soot creeping up from the base."""
    foam = core.data.materials[0]
    m = foam.copy(); m.name = "BoatTail"
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    src = b.inputs["Base Color"].links[0].from_socket
    obj, x, y, z = _coords(S, nt)
    ang = S.mth(nt, "DIVIDE", S.mth(nt, "ARCTAN2", y, x), TAU)
    f = S.mth(nt, "ABSOLUTE", S.mth(nt, "SUBTRACT", S.mth(nt, "FRACT", S.mth(nt, "MULTIPLY", ang, 16.0)), 0.5))
    seam = S.mth(nt, "GREATER_THAN", f, 0.488)
    for zr in (4.45, 5.35):
        seam = S.mth(nt, "MAXIMUM", seam, S.mth(nt, "LESS_THAN", S.mth(nt, "ABSOLUTE", S.mth(nt, "SUBTRACT", z, zr)), 0.022))
    soot = S.mth(nt, "MULTIPLY", S.map_range(nt, z, 4.3, SHIELD_Z),
                 S.map_range(nt, S.noise(nt, obj, 0.8, 5, 0.6).outputs[0], 0.3, 0.7, 0.5, 1.0))
    col = blend(nt, S.mth(nt, "MULTIPLY", seam, 0.7), src, (0.06, 0.025, 0.01))
    col = blend(nt, S.mth(nt, "MULTIPLY", soot, 0.65), col, (0.03, 0.025, 0.02))
    nt.links.new(col, b.inputs["Base Color"])
    me = core.data
    n = len(me.polygons)
    cen = np.empty(n * 3); nrm = np.empty(n * 3)
    me.polygons.foreach_get("center", cen); me.polygons.foreach_get("normal", nrm)
    cen = cen.reshape(-1, 3); nrm = nrm.reshape(-1, 3)
    idx = np.empty(n, dtype=np.int32); me.polygons.foreach_get("material_index", idx)
    me.materials.append(m)
    pick = (cen[:, 2] < 5.6) & (nrm[:, 2] > -0.4) & (idx == 0)
    idx[pick] = len(me.materials) - 1
    me.polygons.foreach_set("material_index", idx)
    return m


def engine_boots(S, rocket, engines, mat):
    """Flexible heat-shield boots: a wrinkled fabric bag round the top of each engine, hanging
    from the heat shield, which lets the engine gimbal."""
    bm = bmesh.new()
    na, nz = 160, 16
    for ex, ey in engines:
        # hangs from just under the heat shield, and stays well inside the skirt's lip all round
        top_r = min(1.12, SKIRT_R - 0.3 - math.hypot(ex, ey))
        rows = []
        for j in range(nz + 1):
            t = j / nz
            zz = SHIELD_Z - 0.01 - 0.45 * t
            row = []
            for i in range(na):
                a = TAU * i / na
                r = top_r - 0.26 * t + 0.05 * math.sin(math.pi * t)                   # bulging bag
                r += 0.022 * math.sin(a * 11 + 2.0 * t + ex) * math.sin(math.pi * t) # soft folds
                r += 0.008 * math.sin(a * 23 + 4.0 * t + ey) * math.sin(math.pi * t)
                row.append(bm.verts.new((ex + r * math.cos(a), ey + r * math.sin(a), zz - 0.02 * math.sin(a * 5 + ex))))
            rows.append(row)
        for j in range(nz):
            for i in range(na):
                i1 = (i + 1) % na
                bm.faces.new((rows[j][i], rows[j][i1], rows[j + 1][i1], rows[j + 1][i]))
        bm.faces.new(list(reversed(rows[nz])))          # closed underneath, round the engine
    me = bpy.data.meshes.new("EngineBoots"); bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new("EngineBoots", me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat); o.parent = rocket
    return o


def engine_plumbing(S, rocket, engines, line, dark, chrome):
    """Between and round the engines: two gimbal actuators per engine (a dark cylinder with a
    shiny rod and end fittings), two insulated feed lines dropping into each engine's powerhead,
    brackets, and the feed manifold running between the engines."""
    V = S_Vector
    K = S.Kit()
    for i, (ex, ey) in enumerate(engines):
        c = V((ex, ey, 0.0))
        out = V((ex, ey, 0.0)).normalized()
        tan = V((-out.y, out.x, 0.0))
        for d in (out, tan if i % 2 else -tan):
            top = c + d * min(1.4, SKIRT_R - 0.25 - math.hypot(ex, ey)) + V((0, 0, SHIELD_Z - 0.02))
            bot = c + d * 0.86 + V((0, 0, 2.38))
            mid = top.lerp(bot, 0.58)
            tube(f"Actuator{i}", top, mid, 0.105, 0.105, dark, rocket, 16)
            tube(f"ActuatorRod{i}", mid, bot, 0.045, 0.045, chrome, rocket, 12)
            for p in (top, bot):
                K.box(tuple(p - V((0.11, 0.11, 0.06))), tuple(p + V((0.11, 0.11, 0.06))))
        inward = -out
        for side, rad in ((-0.38, 0.13), (0.38, 0.1)):
            a = c + inward * 1.15 + tan * side + V((0, 0, SHIELD_Z))
            b = c + inward * 0.95 + tan * (side * 0.6) + V((0, 0, 2.95))
            e = c + inward * 0.62 + tan * (side * 0.4) + V((0, 0, 2.6))
            tube(f"FeedLine{i}", a, b, rad, rad, line, rocket, 14)
            tube(f"FeedLine{i}", b, e, rad, rad, line, rocket, 14)
            K.box(tuple(b - V((0.16, 0.16, 0.05))), tuple(b + V((0.16, 0.16, 0.05))))   # bracket
    xs = sorted({round(x, 2) for x, _ in engines}); ys = sorted({round(y, 2) for _, y in engines})
    for x in xs:                                   # manifold between the engines on each side
        tube("Manifold", (x * 0.62, ys[0] * 0.45, SHIELD_Z - 0.2), (x * 0.62, ys[-1] * 0.45, SHIELD_Z - 0.2), 0.14, 0.14, line, rocket, 16)
    for y in ys:
        tube("Manifold", (xs[0] * 0.45, y * 0.62, SHIELD_Z - 0.32), (xs[-1] * 0.45, y * 0.62, SHIELD_Z - 0.32), 0.12, 0.12, line, rocket, 16)
    for x in xs:
        for y in ys:
            K.box((x * 0.62 - 0.1, y * 0.45 - 0.1, SHIELD_Z - 0.34), (x * 0.62 + 0.1, y * 0.45 + 0.1, SHIELD_Z))
    o = K.finish("EngineFittings", dark); o.parent = rocket
    return o


def engine_section(S, rocket, core, engines):
    """Dresses the base of the core stage above the four RS-25s."""
    global S_Vector
    from mathutils import Vector
    S_Vector = Vector
    # measure the heat shield's height and the lip's radius on the model itself
    global SHIELD_Z, SKIRT_R
    co = np.empty(len(core.data.vertices) * 3); core.data.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    rr = np.hypot(co[:, 0], co[:, 1])
    SHIELD_Z = float(co[rr < 3.5, 2].min())
    SKIRT_R = float(rr[co[:, 2] < SHIELD_Z + 0.1].max())
    print(f"DETAIL heat shield at {SHIELD_Z:.3f} m, skirt lip radius {SKIRT_R:.2f} m")
    shield = mat_quilt(S, "HeatShield", (0.06, 0.055, 0.05), 1.1, engines, soot=0.55, puff=0.22)
    core.data.materials[1] = shield
    boat_tail(S, core, engines)
    boots = mat_quilt(S, "EngineBoot", (0.15, 0.145, 0.135), 0.55, engines, soot=0.4, puff=0.12)
    engine_boots(S, rocket, engines, boots)
    line = mat_frost_line(S)
    dark = S.mat_metal("ActuatorDark", (0.06, 0.06, 0.065), rough=0.45)
    chrome = S.mat_metal("ActuatorRod", (0.75, 0.75, 0.76), rough=0.15)
    engine_plumbing(S, rocket, engines, line, dark, chrome)
