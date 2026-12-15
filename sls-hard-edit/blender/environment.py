"""The land round the pad: scrubland, low trees, lagoons, a coastline with the sea to the east,
a few buildings and tanks, and haze that swallows everything toward the horizon.

Used by scene.py:  environment.build(scene_module)

One map, made with numpy (no image files), says where there is water, sand and thick scrub. The
ground material reads it, and the same map decides where trees stand, so trees never grow in
water. From the low pad camera the far ground is nearly edge-on, so what shows there is the
tree line, the buildings and the haze; the coast and lagoons are for cameras higher up.
"""
import bpy, bmesh, math
import numpy as np
from rocket_detail import fractal

EXTENT = 7000.0            # the map covers -EXTENT..EXTENT metres in x and y
COAST_X = 950.0            # the sea begins about this far east (+x) of the pad
HAZE_COLOR = (0.60, 0.29, 0.24)
HAZE_LEVEL = 0.36          # brightness of the haze (it should match the sky just above the horizon)
HAZE_DIST = 6000.0         # metres over which things fade about two thirds of the way into it
MAP = {}


def terrain():
    n = 2048
    xs = (np.arange(n) + 0.5) / n * 2 * EXTENT - EXTENT
    X, Y = np.meshgrid(xs, xs)                     # row = y, column = x; row 0 is the south edge
    coast = fractal(n, n, 2.4, 41); marsh = fractal(n, n, 2.1, 42); veg = fractal(n, n, 1.7, 43)
    r = np.hypot(X, Y)
    shore = X - (COAST_X + (coast - 0.5) * 520.0)                  # > 0: sea
    lagoon = (marsh - 0.63) * 2600.0 - np.clip(520.0 - r, 0, None) * 6.0   # > 0: lagoon, none near the pad
    depth = np.maximum(shore, lagoon)
    water = np.clip((depth + 6.0) / 12.0, 0, 1)
    sand = np.clip(1.0 - np.abs(depth + 22.0) / 30.0, 0, 1) * (1 - water)
    veg = np.clip((veg - 0.25) * 1.6, 0, 1) * (1 - water) * (1 - sand)
    MAP.update(water=water, sand=sand, veg=veg, n=n)
    px = np.ones((n, n, 4), np.float32)
    px[..., 0] = water; px[..., 1] = veg; px[..., 2] = sand
    img = bpy.data.images.new("TerrainMap", n, n, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(px.ravel())
    try:
        img.pack()
    except Exception:
        pass
    return img


def sample(name, x, y):
    n = MAP["n"]
    i = np.clip(((np.asarray(y) + EXTENT) / (2 * EXTENT) * n).astype(int), 0, n - 1)
    j = np.clip(((np.asarray(x) + EXTENT) / (2 * EXTENT) * n).astype(int), 0, n - 1)
    return MAP[name][i, j]


def hazed(S, nt, shader):
    """Fades a material into the horizon haze with distance from the camera."""
    cd = nt.nodes.new("ShaderNodeCameraData")
    clear = S.mth(nt, "EXPONENT", S.mth(nt, "MULTIPLY", cd.outputs["View Distance"], -1.0 / HAZE_DIST))
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*HAZE_COLOR, 1); em.inputs["Strength"].default_value = HAZE_LEVEL
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(clear, mix.inputs[0]); nt.links.new(em.outputs[0], mix.inputs[1]); nt.links.new(shader, mix.inputs[2])
    return mix.outputs[0]


def mat_far(S, name, color, rough=0.8):
    m, nt, out = S.node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough
    nt.links.new(hazed(S, nt, b.outputs[0]), out.inputs[0])
    return m


def mat_ground(S, img):
    """Scrub in patches of dry brown and dull green, pale sand at the water's edge, and water that
    mirrors the sky."""
    m, nt, out = S.node_mat("Ground")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    pos = geo.outputs["Position"]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(pos, sep.inputs[0])
    uv = nt.nodes.new("ShaderNodeCombineXYZ")
    for i, ax in enumerate(("X", "Y")):
        nt.links.new(S.map_range(nt, sep.outputs[ax], -EXTENT, EXTENT, 0.0, 1.0), uv.inputs[i])
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; t.extension = "EXTEND"; t.interpolation = "Cubic"
    nt.links.new(uv.outputs[0], t.inputs["Vector"])
    c = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(t.outputs["Color"], c.inputs[0])
    water, veg, sand = c.outputs[0], c.outputs[1], c.outputs[2]
    big = S.noise(nt, pos, 0.004, 8, 0.6).outputs[0]
    fine = S.noise(nt, pos, 0.08, 6, 0.7).outputs[0]
    fac = S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", veg, 0.55), S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", big, 0.25),
                                                                   S.mth(nt, "MULTIPLY", fine, 0.2)))
    land_col = S.ramp(nt, fac, [(0.18, (0.17, 0.15, 0.09)), (0.42, (0.08, 0.085, 0.04)), (0.75, (0.022, 0.036, 0.016))])
    mixc = nt.nodes.new("ShaderNodeMix"); mixc.data_type = "RGBA"
    nt.links.new(sand, mixc.inputs["Factor"]); nt.links.new(land_col, mixc.inputs["A"])
    mixc.inputs["B"].default_value = (0.36, 0.31, 0.22, 1)
    land = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(mixc.outputs["Result"], land.inputs["Base Color"]); land.inputs["Roughness"].default_value = 0.95
    nt.links.new(S.bump(nt, fine, 0.4, 0.3), land.inputs["Normal"])
    sea = nt.nodes.new("ShaderNodeBsdfPrincipled")
    sea.inputs["Base Color"].default_value = (0.012, 0.022, 0.03, 1); sea.inputs["Roughness"].default_value = 0.07
    ripple = S.noise(nt, pos, 0.35, 3, 0.5).outputs[0]
    nt.links.new(S.bump(nt, ripple, 0.08, 0.2), sea.inputs["Normal"])
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(water, mix.inputs[0]); nt.links.new(land.outputs[0], mix.inputs[1]); nt.links.new(sea.outputs[0], mix.inputs[2])
    nt.links.new(hazed(S, nt, mix.outputs[0]), out.inputs[0])
    return m


def trees(S, count=30000, reach=3000.0):
    """Low trees and bushes as one mesh of squashed blobs, thickest where the map says scrub."""
    rng = np.random.default_rng(5)
    # in clumps: thickets with bare ground between them, not an even scatter
    cx = rng.uniform(-reach, reach, count); cy = rng.uniform(-reach, reach, count)
    spread = rng.uniform(5.0, 22.0, count)
    x = (cx[:, None] + rng.normal(0, 1, (count, 14)) * spread[:, None]).ravel()
    y = (cy[:, None] + rng.normal(0, 1, (count, 14)) * spread[:, None]).ravel()
    keep = (sample("water", x, y) < 0.2) & (sample("sand", x, y) < 0.3)
    keep &= ~((np.abs(x) < 320) & (y > -350) & (y < 320))                 # not on the pad apron
    keep &= ~((np.abs(x) < 30) & (y < 0))                                 # not on the crawlerway
    keep &= rng.uniform(0, 1, x.size) < (0.03 + sample("veg", x, y) ** 1.5)
    x, y = x[keep][:count], y[keep][:count]
    n = x.size
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    bm.verts.ensure_lookup_table()
    base = np.array([v.co[:] for v in bm.verts])
    tri = np.array([[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    h = rng.uniform(0.8, 3.2, n) ** 2 * (0.5 + 0.7 * sample("veg", x, y))       # many low bushes, a few trees
    w = h * rng.uniform(0.9, 2.2, n)
    lump = 1.0 + 0.42 * rng.standard_normal((n, len(base), 1)).clip(-1, 1)     # ragged, not round
    v = base[None] * lump * np.stack([w, w, h * 0.6], axis=1)[:, None, :] / 1.0
    v[..., 0] += x[:, None]; v[..., 1] += y[:, None]; v[..., 2] += (h * 0.45 - 0.6)[:, None]
    f = (tri[None] + (np.arange(n) * len(base))[:, None, None]).reshape(-1, 3)
    me = bpy.data.meshes.new("Trees")
    me.vertices.add(n * len(base)); me.vertices.foreach_set("co", v.reshape(-1))
    me.loops.add(len(f) * 3); me.loops.foreach_set("vertex_index", f.reshape(-1))
    me.polygons.add(len(f))
    me.polygons.foreach_set("loop_start", np.arange(len(f)) * 3)
    me.polygons.foreach_set("loop_total", np.full(len(f), 3))
    me.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    me.update(calc_edges=True)
    o = bpy.data.objects.new("Trees", me); bpy.context.scene.collection.objects.link(o)
    m, nt, out = S.node_mat("Scrub")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    nt.links.new(S.ramp(nt, geo.outputs["Random Per Island"],
                        [(0.0, (0.006, 0.014, 0.006)), (0.6, (0.013, 0.022, 0.009)), (1.0, (0.026, 0.028, 0.012))]),
                 b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.9
    nt.links.new(hazed(S, nt, b.outputs[0]), out.inputs[0])
    me.materials.append(m)
    print(f"ENV {n} trees")
    return o


def buildings(S, cam_xy, bearing):
    """A few plain buildings, two propellant spheres and a water tower, placed by direction and
    distance from the pad camera so they sit where its wide shot can see them."""
    def at(off, dist):
        a = math.radians(bearing + off)
        return cam_xy[0] + dist * math.cos(a), cam_xy[1] + dist * math.sin(a)

    wall = mat_far(S, "FarWall", (0.42, 0.42, 0.42)); dark = mat_far(S, "FarDark", (0.12, 0.12, 0.13))
    white = mat_far(S, "FarWhite", (0.5, 0.5, 0.5), 0.5)
    lamp, lt, lo = S.node_mat("FarLamp")
    em = lt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.85, 0.6, 1)
    em.inputs["Strength"].default_value = 3.0; lt.links.new(em.outputs[0], lo.inputs[0])
    K = {k: S.Kit() for k in ("wall", "dark", "lamp", "white")}
    rng = np.random.default_rng(9)
    # (direction off the view axis in degrees, distance, width, depth, height)
    for off, dist, w, d, h in ((10.5, 2600, 150, 110, 95), (9.5, 820, 60, 26, 11), (-8.5, 700, 46, 24, 9),
                               (4.0, 1250, 90, 40, 16), (-4.5, 1050, 38, 22, 8), (7.0, 1500, 70, 30, 22),
                               (12.5, 1150, 50, 30, 12), (-11.0, 880, 34, 20, 7)):
        x, y = at(off, dist)
        if sample("water", x, y) > 0.3:
            continue
        K["wall"].box((x - w / 2, y - d / 2, -0.6), (x + w / 2, y + d / 2, h))
        K["dark"].box((x - w / 2 - 0.5, y - d / 2 - 0.5, h), (x + w / 2 + 0.5, y + d / 2 + 0.5, h + 0.8))
        for zz in np.arange(3.0, h - 2.0, 4.5):                               # rows of lit windows
            for k in range(int(w / 6)):
                if rng.random() < (0.16 if h < 40 else 0.04):
                    wx = x - w / 2 + 3 + k * 6
                    K["lamp"].box((wx - 1.0, y - d / 2 - 0.08, zz), (wx + 1.0, y - d / 2, zz + 1.3))
                    K["lamp"].box((x - w / 2 - 0.08, y - d / 2 + 2 + k * 3 % max(1, int(d - 4)), zz),
                                  (x - w / 2, y - d / 2 + 3.6 + k * 3 % max(1, int(d - 4)), zz + 1.3))
    for off, dist, r in ((-8.6, 660, 7.5), (9.0, 720, 6.5)):                   # propellant spheres
        x, y = at(off, dist)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r, location=(x, y, r + 5.0))
        s = bpy.context.object; s.name = "PropellantSphere"; s.data.materials.append(white)
        for p in s.data.polygons:
            p.use_smooth = True
        for k in range(6):
            a = math.tau * k / 6
            K["wall"].beam((x + r * 0.8 * math.cos(a), y + r * 0.8 * math.sin(a), -0.6),
                           (x + r * 0.7 * math.cos(a), y + r * 0.7 * math.sin(a), r + 3.0), 0.7)
    x, y = at(5.5, 1320)                                                       # water tower
    K["white"].beam((x, y, -0.6), (x, y, 42.0), 4.5)
    K["white"].beam((x, y, 42.0), (x, y, 52.0), 15.0)
    for key, mat in (("wall", wall), ("dark", dark), ("lamp", lamp), ("white", white)):
        K[key].finish("Far_" + key, mat)


def build(S):
    img = terrain()
    bpy.ops.mesh.primitive_plane_add(size=400000, location=(0, 0, -0.6))
    g = bpy.context.object; g.name = "Ground"; g.data.materials.append(mat_ground(S, img))
    trees(S)
    cam = S.CAM_LOC; aim = S.CAM_AIM
    buildings(S, (cam[0], cam[1]), math.degrees(math.atan2(aim[1] - cam[1], aim[0] - cam[0])))
