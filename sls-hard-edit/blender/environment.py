"""The land round the pad: scrubland, low trees, lagoons, a coastline with the sea to the east,
a few buildings and tanks, and haze that swallows everything toward the horizon.

Used by scene.py:  environment.build(scene_module)

One map, made with numpy (no image files), says where there is water, sand and thick scrub. The
ground material reads it, and the same map decides where trees stand, so trees never grow in
water. From the low pad camera the far ground is nearly edge-on, so what shows there is the
tree line, the buildings and the haze; the coast and lagoons are for cameras higher up.
"""
import bpy, bmesh, math, os
import numpy as np
from rocket_detail import fractal

EXTENT = 7000.0            # the map covers -EXTENT..EXTENT metres in x and y
COAST_X = 950.0            # the sea begins about this far east (+x) of the pad
HAZE_COLOR = (0.60, 0.29, 0.24)
HAZE_LEVEL = 0.36          # brightness of the haze (it should match the sky just above the horizon)
HAZE_DIST = 6000.0         # metres over which things fade about two thirds of the way into it
GROUND_Z = -6.0            # the land lies this far below the pad: the pad sits on a raised mound
MOUND_C, MOUND_HALF, MOUND_R = (0.0, 5.0), (140.0, 105.0), 50.0     # the mound's flat top (a rounded rectangle)
SLOPE, RAMP = 55.0, 170.0  # width of the mound's sides, and of the gentle ramp the crawlerway climbs
MAP = {}


def rounded(x, y, c, half, r):
    """Distance outside a rounded rectangle (negative inside)."""
    qx = np.abs(x - c[0]) - (half[0] - r); qy = np.abs(y - c[1]) - (half[1] - r)
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def ground_height(x, y):
    """Height of the ground: 0 on the mound's top, GROUND_Z away from it, with a long ramp to the south."""
    x = np.asarray(x, float); y = np.asarray(y, float)
    dist = rounded(x, y, MOUND_C, MOUND_HALF, MOUND_R)
    on_ramp = (y < MOUND_C[1]) * (1 - np.clip((np.abs(x) - 22.0) / 18.0, 0, 1))
    t = np.clip(dist / (SLOPE + (RAMP - SLOPE) * on_ramp), 0, 1)
    return GROUND_Z * t * t * (3 - 2 * t)


def outline(c, half, r, per_corner=12):
    """Points round a rounded rectangle, anticlockwise."""
    pts = []
    for (sx, sy, a0) in ((1, 1, 0.0), (-1, 1, 90.0), (-1, -1, 180.0), (1, -1, 270.0)):
        cx, cy = c[0] + sx * (half[0] - r), c[1] + sy * (half[1] - r)
        for k in range(per_corner + 1):
            a = math.radians(a0 + 90.0 * k / per_corner)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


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
    # how far the haze reaches is the scene's "haze_dist" property, so high shots can see further
    hd = nt.nodes.new("ShaderNodeAttribute"); hd.attribute_type = "VIEW_LAYER"; hd.attribute_name = "haze_dist"
    clear = S.mth(nt, "EXPONENT", S.mth(nt, "DIVIDE", S.mth(nt, "MULTIPLY", cd.outputs["View Distance"], -1.0),
                                        S.mth(nt, "MAXIMUM", hd.outputs["Fac"], 100.0)))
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
    # beyond the map (from about 5 km out) the land goes on, worked out in the material: the
    # coast running north and south, winding rivers and lakes, forest patches, and fields
    x, y = sep.outputs["X"], sep.outputs["Y"]
    edge = S.mth(nt, "MAXIMUM", S.mth(nt, "ABSOLUTE", x), S.mth(nt, "ABSOLUTE", y))
    far = S.map_range(nt, edge, EXTENT * 0.72, EXTENT * 0.97)
    coast_x = S.mth(nt, "ADD", COAST_X, S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", S.noise(nt, pos, 0.00012, 4, 0.55).outputs[0], 0.5), 5000.0))
    to_sea = S.mth(nt, "SUBTRACT", x, coast_x)
    river = S.map_range(nt, S.mth(nt, "ABSOLUTE", S.mth(nt, "SUBTRACT", S.noise(nt, pos, 0.00025, 3, 0.5).outputs[0], 0.5)), 0.010, 0.005)
    lake = S.map_range(nt, S.noise(nt, pos, 0.0004, 3, 0.5).outputs[0], 0.70, 0.715)
    water_f = S.mth(nt, "MAXIMUM", S.map_range(nt, to_sea, -40.0, 40.0), S.mth(nt, "MAXIMUM", river, lake))
    veg_f = S.map_range(nt, S.noise(nt, pos, 0.0006, 5, 0.6).outputs[0], 0.42, 0.62)
    sand_f = S.mth(nt, "MULTIPLY", S.map_range(nt, S.mth(nt, "ABSOLUTE", to_sea), 160.0, 20.0), S.mth(nt, "SUBTRACT", 1.0, water_f))
    lerp = lambda a, b: S.mth(nt, "ADD", a, S.mth(nt, "MULTIPLY", far, S.mth(nt, "SUBTRACT", b, a)))
    water, veg, sand = lerp(water, water_f), lerp(veg, veg_f), lerp(sand, sand_f)
    big = S.noise(nt, pos, 0.004, 8, 0.6).outputs[0]
    fine = S.noise(nt, pos, 0.08, 6, 0.7).outputs[0]
    fac = S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", veg, 0.55), S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", big, 0.25),
                                                                   S.mth(nt, "MULTIPLY", fine, 0.2)))
    land_col = S.ramp(nt, fac, [(0.18, (0.34, 0.29, 0.17)), (0.42, (0.20, 0.20, 0.10)), (0.75, (0.08, 0.11, 0.045))])
    # thickets: dark clumps tens of metres across with open, paler grass between them
    clump = S.map_range(nt, S.noise(nt, pos, 0.022, 6, 0.62).outputs[0], 0.47, 0.58)
    thick = S.mth(nt, "MULTIPLY", clump, S.map_range(nt, veg, 0.05, 0.45, 0.35, 1.0))
    mixt = nt.nodes.new("ShaderNodeMix"); mixt.data_type = "RGBA"
    nt.links.new(thick, mixt.inputs["Factor"]); nt.links.new(land_col, mixt.inputs["A"])
    mixt.inputs["B"].default_value = (0.022, 0.036, 0.014, 1)
    land_col = mixt.outputs["Result"]
    # fields far off: patchwork of paler cells in farmed areas, each its own shade
    cells = nt.nodes.new("ShaderNodeTexVoronoi"); cells.inputs["Scale"].default_value = 0.004
    nt.links.new(pos, cells.inputs["Vector"])
    farmed = S.mth(nt, "MULTIPLY", S.map_range(nt, S.noise(nt, pos, 0.00015, 3, 0.5).outputs[0], 0.50, 0.56),
                   S.mth(nt, "MULTIPLY", far, S.mth(nt, "SUBTRACT", 1.0, veg_f)))
    field_col = S.ramp(nt, cells.outputs["Color"], [(0.0, (0.30, 0.27, 0.15)), (0.5, (0.20, 0.23, 0.10)), (1.0, (0.36, 0.31, 0.19))])
    mixf = nt.nodes.new("ShaderNodeMix"); mixf.data_type = "RGBA"
    nt.links.new(farmed, mixf.inputs["Factor"]); nt.links.new(land_col, mixf.inputs["A"]); nt.links.new(field_col, mixf.inputs["B"])
    land_col = mixf.outputs["Result"]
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
    # a few distant towns: clusters of warm lights, which show through the haze more than the land
    dots = nt.nodes.new("ShaderNodeTexVoronoi"); dots.inputs["Scale"].default_value = 0.035
    nt.links.new(pos, dots.inputs["Vector"])
    town = S.mth(nt, "MULTIPLY", S.map_range(nt, S.noise(nt, pos, 0.00011, 3, 0.5).outputs[0], 0.665, 0.69),
                 S.mth(nt, "MULTIPLY", far, S.mth(nt, "SUBTRACT", 1.0, water_f)))
    lit = S.mth(nt, "MULTIPLY", S.map_range(nt, dots.outputs["Distance"], 0.12, 0.06),
                S.map_range(nt, S.mth(nt, "FRACT", S.mth(nt, "MULTIPLY", dots.outputs["Position"], 1.0)), 0.0, 1.0))
    lights = nt.nodes.new("ShaderNodeEmission"); lights.inputs["Color"].default_value = (1.0, 0.72, 0.42, 1)
    cd = nt.nodes.new("ShaderNodeCameraData")
    through = S.mth(nt, "EXPONENT", S.mth(nt, "MULTIPLY", cd.outputs["View Distance"], -0.35 / HAZE_DIST))
    nt.links.new(S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", town, lit), S.mth(nt, "MULTIPLY", through, 30.0)), lights.inputs["Strength"])
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(hazed(S, nt, mix.outputs[0]), add.inputs[0]); nt.links.new(lights.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs[0])
    return m


def horizon_clouds(S, radius=70000.0, height=3200.0):
    """A ring of low cloud far out along the horizon, so the land fades into cloud and haze
    instead of ending. Only the camera sees it. Puffy tops from noise round the ring."""
    m, nt, out = S.node_mat("HorizonCloud")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
    x, y, z = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]
    ang = S.mth(nt, "ARCTAN2", y, x)
    v = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(S.mth(nt, "MULTIPLY", S.mth(nt, "COSINE", ang), 9.0), v.inputs[0])
    nt.links.new(S.mth(nt, "MULTIPLY", S.mth(nt, "SINE", ang), 9.0), v.inputs[1])
    nt.links.new(S.mth(nt, "MULTIPLY", z, 3.0), v.inputs[2])           # z runs 0..1 on the ring
    n = S.noise(nt, v.outputs[0], 1.0, 6, 0.6).outputs[0]
    top = S.mth(nt, "ADD", 0.35, S.mth(nt, "MULTIPLY", n, 0.6))      # height of the cloud tops round the ring
    cover = S.mth(nt, "MULTIPLY", S.map_range(nt, S.mth(nt, "SUBTRACT", top, z), 0.0, 0.12),
                  S.map_range(nt, n, 0.30, 0.45))
    col = S.ramp(nt, z, [(0.0, (0.46, 0.27, 0.25)), (0.6, (0.62, 0.40, 0.38)), (1.0, (0.72, 0.52, 0.50))])
    em = nt.nodes.new("ShaderNodeEmission"); nt.links.new(col, em.inputs["Color"])
    em.inputs["Strength"].default_value = HAZE_LEVEL * 1.05
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(cover, mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    bm = bmesh.new()
    na = 256
    # built at unit size and scaled by the object, so its own coordinates run 0..1 up the ring
    rows = [[bm.verts.new((math.cos(math.tau * i / na), math.sin(math.tau * i / na), h))
             for i in range(na)] for h in (0.0, 1.0)]
    for i in range(na):
        j = (i + 1) % na
        bm.faces.new((rows[0][i], rows[0][j], rows[1][j], rows[1][i]))
    me = bpy.data.meshes.new("HorizonCloud"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("HorizonCloud", me); bpy.context.scene.collection.objects.link(o)
    o.location = (0.0, 0.0, GROUND_Z); o.scale = (radius, radius, height)
    me.materials.append(m)
    for k in ("visible_diffuse", "visible_glossy", "visible_shadow", "visible_transmission", "visible_volume_scatter"):
        setattr(o, k, False)
    return o


def trees(S, count=46000, reach=3000.0):
    """Scrub as plants, not blobs: every plant is a tuft of narrow pointed fronds fanning up and
    out from one spot (palmetto, bush or grass clump by size), a few of them tall enough to be
    small trees. They stand in thickets with bare ground between, never in water. Each frond takes
    its own colour, from dark green through olive to dry tan, so a thicket has a broken outline
    and a broken colour."""
    rng = np.random.default_rng(5)
    cx = rng.uniform(-reach, reach, count // 6); cy = rng.uniform(-reach, reach, count // 6)
    spread = rng.uniform(4.0, 20.0, cx.size)
    x = (cx[:, None] + rng.normal(0, 1, (cx.size, 60)) * spread[:, None]).ravel()
    y = (cy[:, None] + rng.normal(0, 1, (cx.size, 60)) * spread[:, None]).ravel()
    keep = (sample("water", x, y) < 0.2) & (sample("sand", x, y) < 0.3)
    keep &= rounded(x, y, MOUND_C, (238.0, 203.0), 80.0) > 0              # not on the mound, its road or fence
    keep &= ~((np.abs(x) < 34) & (y < 0))                                 # not on the crawlerway
    keep &= rng.uniform(0, 1, x.size) < (0.05 + sample("veg", x, y) ** 1.3)
    x, y = x[keep][:count], y[keep][:count]
    n = x.size
    fronds = 10
    size = rng.uniform(0.8, 1.6, n) ** 2 * (0.8 + 0.8 * sample("veg", x, y))     # mostly waist to twice head high
    size *= np.where(rng.uniform(0, 1, n) < 0.05, rng.uniform(2.0, 3.5, n), 1.0)  # a few small trees
    ang = rng.uniform(0, math.tau, (n, fronds))
    tilt = np.radians(rng.uniform(10.0, 75.0, (n, fronds)))
    length = size[:, None] * rng.uniform(0.6, 1.15, (n, fronds))
    out = np.stack([np.sin(tilt) * np.cos(ang), np.sin(tilt) * np.sin(ang), np.cos(tilt)], axis=2)
    side = np.stack([-np.sin(ang), np.cos(ang), np.zeros_like(ang)], axis=2)
    base = np.stack([x, y, ground_height(x, y) - 0.6], axis=1)[:, None, :]
    half = (length * rng.uniform(0.07, 0.14, (n, fronds)))[..., None] * side
    foot = base + out * (length * 0.08)[..., None]
    v = np.stack([foot + half, foot - half, base + out * length[..., None]], axis=2)   # (plants, fronds, 3 corners, xyz)
    nt_ = n * fronds
    me = bpy.data.meshes.new("Scrub")
    me.vertices.add(nt_ * 3); me.vertices.foreach_set("co", v.reshape(-1))
    me.loops.add(nt_ * 3); me.loops.foreach_set("vertex_index", np.arange(nt_ * 3))
    me.polygons.add(nt_)
    me.polygons.foreach_set("loop_start", np.arange(nt_) * 3)
    me.polygons.foreach_set("loop_total", np.full(nt_, 3))
    me.update(calc_edges=True)
    o = bpy.data.objects.new("Scrub", me); bpy.context.scene.collection.objects.link(o)
    m, nt, out_ = S.node_mat("Scrub")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    nt.links.new(S.ramp(nt, geo.outputs["Random Per Island"],
                        [(0.0, (0.015, 0.034, 0.012)), (0.45, (0.040, 0.066, 0.020)), (0.8, (0.10, 0.105, 0.036)),
                         (0.93, (0.27, 0.22, 0.11))]), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.8
    nt.links.new(hazed(S, nt, b.outputs[0]), out_.inputs[0])
    me.materials.append(m)
    print(f"ENV {n} plants")
    return o


def remote_cameras(S):
    """Remote cameras round the pad, as photographers leave them: small boxes on tripods and a few
    low protective housings. The one named RemoteCamTip is hinged at its feet, so it can be blown over."""
    body = mat_far(S, "CameraBody", (0.03, 0.03, 0.035), 0.5)
    made = None
    for i, (x, y, tip) in enumerate(((-34.0, -63.0, True), (-58.0, -52.0, False), (-12.0, -70.0, False), (22.0, -66.0, False),
                                      (-76.0, -24.0, False), (48.0, -58.0, False), (-66.0, 18.0, False), (-92.0, -60.0, False))):
        k = S.Kit()
        for a in (90.0, 210.0, 330.0):
            k.beam((0.45 * math.cos(math.radians(a)), 0.45 * math.sin(math.radians(a)), 0.0), (0.0, 0.0, 1.35), 0.04)
        k.box((-0.13, -0.2, 1.35), (0.13, 0.2, 1.6))
        k.box((-0.06, -0.38, 1.41), (0.06, -0.2, 1.54))                       # lens, pointing at the pad
        o = k.finish("RemoteCamTip" if tip else f"RemoteCam{i}", body)
        o.location = (x, y, float(ground_height(x, y)) + 0.05)
        o.rotation_euler = (0, 0, math.atan2(-y, -x) + math.pi / 2)
        made = o if tip else made
    k = S.Kit()
    for (x, y) in ((-44.0, -40.0), (30.0, -44.0), (-70.0, -70.0)):            # low housings
        k.box((x - 0.4, y - 0.35, 0.05), (x + 0.4, y + 0.35, 0.7))
    k.finish("CameraHousings", body)
    return made


def buildings(S, cam_xy, bearing):
    """A few plain buildings, two propellant spheres and a water tower, placed by direction and
    distance from the pad camera so they sit where its wide shot can see them."""
    def at(off, dist):
        a = math.radians(bearing + off)
        return cam_xy[0] + dist * math.cos(a), cam_xy[1] + dist * math.sin(a)

    # walls kept dark: pale boxes far off on dark ground read as panels floating in the air
    wall = mat_far(S, "FarWall", (0.09, 0.09, 0.09)); dark = mat_far(S, "FarDark", (0.08, 0.08, 0.085))
    white = mat_far(S, "FarWhite", (0.5, 0.5, 0.5), 0.5)
    lamp, lt, lo = S.node_mat("FarLamp")
    em = lt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.85, 0.6, 1)
    em.inputs["Strength"].default_value = 3.0; lt.links.new(em.outputs[0], lo.inputs[0])
    K = {k: S.Kit() for k in ("wall", "dark", "lamp", "white", "yard")}
    yard = mat_far(S, "FarYard", (0.22, 0.21, 0.19), 0.9)
    rng = np.random.default_rng(9)
    # (direction off the view axis in degrees, distance, width, depth, height)
    for off, dist, w, d, h in ((10.5, 2600, 150, 110, 95), (9.5, 820, 60, 26, 11), (-8.5, 700, 46, 24, 9),
                               (4.0, 1250, 90, 40, 16), (-4.5, 1050, 38, 22, 8), (7.0, 1500, 70, 30, 22),
                               (12.5, 1150, 50, 30, 12), (-11.0, 880, 34, 20, 7)):
        x, y = at(off, dist)
        if sample("water", x, y) > 0.3:
            continue
        K["wall"].box((x - w / 2, y - d / 2, GROUND_Z - 0.6), (x + w / 2, y + d / 2, h))
        K["yard"].box((x - w / 2 - 22, y - d / 2 - 18, GROUND_Z - 0.6), (x + w / 2 + 22, y + d / 2 + 18, GROUND_Z + 0.12))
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
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r, location=(x, y, r + 5.0 + GROUND_Z))
        s = bpy.context.object; s.name = "PropellantSphere"; s.data.materials.append(white)
        for p in s.data.polygons:
            p.use_smooth = True
        for k in range(6):
            a = math.tau * k / 6
            K["wall"].beam((x + r * 0.8 * math.cos(a), y + r * 0.8 * math.sin(a), GROUND_Z - 0.6),
                           (x + r * 0.7 * math.cos(a), y + r * 0.7 * math.sin(a), r + 3.0 + GROUND_Z), 0.7)
    x, y = at(5.5, 1320)                                                       # water tower
    K["white"].beam((x, y, GROUND_Z - 0.6), (x, y, 42.0), 4.5)
    K["white"].beam((x, y, 42.0), (x, y, 52.0), 15.0)
    for x, y in [at(off, dist) for off, dist, _ in ((-8.6, 660, 7.5), (9.0, 720, 6.5))] + [at(5.5, 1320)]:
        K["yard"].box((x - 26, y - 26, GROUND_Z - 0.6), (x + 26, y + 26, GROUND_Z + 0.12))
    for key, mat in (("wall", wall), ("dark", dark), ("lamp", lamp), ("white", white), ("yard", yard)):
        K[key].finish("Far_" + key, mat)


def flat(name, pts, z, mat):
    """A flat shape from a list of outline points."""
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((x, y, z)) for x, y in pts])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat)
    return o


def strip(name, left, right, mat, lift=0.07):
    """A ribbon lying on the ground between two lines of points (roads, tracks)."""
    bm = bmesh.new()
    rows = [(bm.verts.new((lx, ly, float(ground_height(lx, ly)) + lift)), bm.verts.new((rx, ry, float(ground_height(rx, ry)) + lift)))
            for (lx, ly), (rx, ry) in zip(left, right)]
    for (a0, b0), (a1, b1) in zip(rows[:-1], rows[1:]):
        bm.faces.new((a0, b0, b1, a1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p_ in me.polygons:
        p_.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat)
    return o


def mat_gravel(S):
    """The crawlerway: packed river rock, pale grey to tan pebbles a few centimetres across, with
    soot streaks blown along it from the pad, wet dark patches and puddles from the deluge water
    near the launcher (shiny, so they mirror the fire and the rocket), and scattered debris."""
    m, nt, out = S.node_mat("Crawlerway")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    geo = nt.nodes.new("ShaderNodeNewGeometry"); pos = geo.outputs["Position"]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(pos, sep.inputs[0])
    y = sep.outputs["Y"]
    peb = nt.nodes.new("ShaderNodeTexVoronoi"); peb.inputs["Scale"].default_value = 14.0
    nt.links.new(pos, peb.inputs["Vector"])
    # pale river rock (lighter than before: from the low camera it read as one dark flat floor)
    rock = S.ramp(nt, peb.outputs["Color"], [(0.0, (0.33, 0.32, 0.30)), (0.45, (0.52, 0.50, 0.46)),
                                               (0.8, (0.64, 0.60, 0.53)), (1.0, (0.42, 0.38, 0.33))])
    round_ = S.mth(nt, "POWER", S.map_range(nt, peb.outputs["Distance"], 0.55, 0.0), 0.6)
    # bigger stones and clusters a hand to a foot across, so the gravel still reads a few metres off
    big = nt.nodes.new("ShaderNodeTexVoronoi"); big.inputs["Scale"].default_value = 3.2
    nt.links.new(pos, big.inputs["Vector"])
    clump = S.map_range(nt, S.noise(nt, pos, 1.3, 4, 0.6).outputs[0], 0.35, 0.65, 0.78, 1.15)
    stones = S.mth(nt, "MULTIPLY", S.map_range(nt, big.outputs["Distance"], 0.5, 0.05, 0.85, 1.12), clump)
    near = S.map_range(nt, y, -110.0, -30.0)                                     # closer to the launcher
    # the crawler's tracks: on each gravel strip (centres at x = +-9.5) two tread paths 2.3 m wide,
    # packed flatter and a little darker, with the cleats' cross marks every 0.6 m, and water lying in them
    lx = S.mth(nt, "SUBTRACT", S.mth(nt, "ABSOLUTE", sep.outputs["X"]), 9.5)
    tread = S.map_range(nt, S.mth(nt, "ABSOLUTE", S.mth(nt, "SUBTRACT", S.mth(nt, "ABSOLUTE", lx), 2.0)), 1.25, 0.95)
    cleat = S.mth(nt, "MULTIPLY", tread, S.mth(nt, "POWER", S.mth(nt, "ABSOLUTE",
                  S.mth(nt, "SINE", S.mth(nt, "MULTIPLY", y, 2 * math.pi / 0.6))), 6.0))
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.0, 0.06, 1.0)
    nt.links.new(pos, mp.inputs["Vector"])
    streak = S.map_range(nt, S.noise(nt, mp.outputs[0], 0.6, 5, 0.6).outputs[0], 0.45, 0.7)
    soot = S.mth(nt, "MULTIPLY", streak, S.mth(nt, "ADD", 0.2, S.mth(nt, "MULTIPLY", near, 0.5)))
    wet = S.mth(nt, "MULTIPLY", S.map_range(nt, S.noise(nt, pos, 0.07, 5, 0.6).outputs[0], 0.44, 0.58), near)
    wet = S.mth(nt, "MAXIMUM", wet, S.mth(nt, "MULTIPLY", tread, S.mth(nt, "MULTIPLY", near, 0.55)))   # damp ruts
    pool = S.noise(nt, pos, 0.35, 3, 0.5).outputs[0]
    puddle = S.map_range(nt, S.mth(nt, "MULTIPLY", S.mth(nt, "ADD", wet, S.mth(nt, "MULTIPLY", tread, 0.25)), pool), 0.24, 0.32)
    junk = nt.nodes.new("ShaderNodeTexVoronoi"); junk.inputs["Scale"].default_value = 0.9
    nt.links.new(pos, junk.inputs["Vector"])
    debris = S.mth(nt, "MULTIPLY", S.map_range(nt, junk.outputs["Distance"], 0.07, 0.04),
                   S.mth(nt, "GREATER_THAN", S.mth(nt, "FRACT", S.mth(nt, "MULTIPLY", junk.outputs["Position"], 7.31)), 0.6))
    shade = S.mth(nt, "MULTIPLY", S.map_range(nt, round_, 0.0, 1.0, 0.65, 1.0), S.map_range(nt, soot, 0.0, 1.0, 1.0, 0.45))
    shade = S.mth(nt, "MULTIPLY", shade, stones)
    shade = S.mth(nt, "MULTIPLY", shade, S.map_range(nt, tread, 0.0, 1.0, 1.0, 0.86))
    shade = S.mth(nt, "MULTIPLY", shade, S.map_range(nt, cleat, 0.0, 1.0, 1.0, 0.7))
    shade = S.mth(nt, "MULTIPLY", shade, S.map_range(nt, wet, 0.0, 1.0, 1.0, 0.72))
    shade = S.mth(nt, "MULTIPLY", shade, S.map_range(nt, puddle, 0.0, 1.0, 1.0, 0.35))
    shade = S.mth(nt, "MULTIPLY", shade, S.map_range(nt, debris, 0.0, 1.0, 1.0, 0.2))
    grey = nt.nodes.new("ShaderNodeCombineColor")
    for i in range(3):
        nt.links.new(shade, grey.inputs[i])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    nt.links.new(rock, mix.inputs["A"]); nt.links.new(grey.outputs[0], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    # wet stone is glossy and catches the fire; standing water is a mirror
    nt.links.new(S.map_range(nt, S.mth(nt, "MAXIMUM", S.mth(nt, "MULTIPLY", wet, 0.8), puddle), 0.0, 1.0, 0.9, 0.03),
                 b.inputs["Roughness"])
    b.inputs["Specular IOR Level"].default_value = 0.6
    h = S.mth(nt, "SUBTRACT", S.mth(nt, "ADD", round_, S.mth(nt, "MULTIPLY", stones, 0.8)),
              S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", puddle, 1.6), S.mth(nt, "MULTIPLY", cleat, 0.5)))   # puddles fill the gaps flat
    nt.links.new(S.bump(nt, h, 0.6, 0.02), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def build_mound(S, ground):
    """The pad's surroundings, as at a real launch site: the launcher stands on a modest concrete
    hardstand on top of a low grassy mound; the exhaust leaves along concrete aprons at the two
    trench ends; the crawlerway's two light gravel tracks climb a ramp from the south; a road and
    a fence run round the foot of the mound, and a water tower stands beyond it."""
    # the mound itself: a grid of ground, flat on top and sloping down to the land
    xs = np.arange(-560.0, 561.0, 4.0); ys = np.arange(-640.0, 521.0, 4.0)
    X, Y = np.meshgrid(xs, ys)
    Z = ground_height(X, Y)
    nx, ny = len(xs), len(ys)
    me = bpy.data.meshes.new("Mound")
    me.vertices.add(nx * ny)
    me.vertices.foreach_set("co", np.stack([X, Y, Z], axis=2).reshape(-1))
    i = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None, :]).reshape(-1)
    quads = np.stack([i, i + 1, i + nx + 1, i + nx], axis=1)
    me.loops.add(quads.size); me.loops.foreach_set("vertex_index", quads.reshape(-1))
    me.polygons.add(len(quads))
    me.polygons.foreach_set("loop_start", np.arange(len(quads)) * 4)
    me.polygons.foreach_set("loop_total", np.full(len(quads), 4))
    me.polygons.foreach_set("use_smooth", np.ones(len(quads), bool))
    me.update(calc_edges=True)
    o = bpy.data.objects.new("Mound", me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(ground)
    # the hardstand: weathered concrete in big slabs, just round the launcher and tower
    conc = S.mat_concrete("PadConcrete", (0.50, 0.49, 0.46), 0.08, slabs=12.0)
    flat("Hardstand", outline((0.0, 8.0), (58.0, 58.0), 14.0), 0.04, conc)
    # concrete aprons where the exhaust leaves the flame trench, with low walls for the first stretch
    scorched = S.mat_concrete("TrenchConcrete", (0.20, 0.19, 0.18), 0.15)
    K = S.Kit()
    for sx in (-1, 1):
        K.box((min(sx * 20.5, sx * 112.0), -11.0, -0.6), (max(sx * 20.5, sx * 112.0), 11.0, 0.07))
        for sy in (-1, 1):
            K.box((min(sx * 20.5, sx * 62.0), sy * 11.0 - 0.4, 0.0), (max(sx * 20.5, sx * 62.0), sy * 11.0 + 0.4, 1.7))
    K.finish("TrenchAprons", scorched)
    # the crawlerway: two light grey gravel tracks with grass between, up the ramp from the south
    gravel = mat_gravel(S)
    ys_ = np.arange(-640.0, -29.0, 8.0)
    for cx in (-9.5, 9.5):
        strip("CrawlerTrack", [(cx - 3.6, y) for y in ys_], [(cx + 3.6, y) for y in ys_], gravel)
    # a road round the foot of the mound, and a fence outside it
    asphalt = mat_far(S, "Road", (0.07, 0.07, 0.075), 0.7)
    inner = outline(MOUND_C, (212.0, 177.0), 70.0); outer = outline(MOUND_C, (220.0, 185.0), 78.0)
    strip("PerimeterRoad", inner + inner[:1], outer + outer[:1], asphalt)
    fence = mat_far(S, "Fence", (0.45, 0.45, 0.45), 0.5)
    F = S.Kit()
    line = outline(MOUND_C, (232.0, 197.0), 90.0, per_corner=22)
    posts = []
    for (xa, ya), (xb, yb) in zip(line, line[1:] + line[:1]):
        n = max(1, int(math.hypot(xb - xa, yb - ya) / 8.0))
        for k in range(n):
            x, y = xa + (xb - xa) * k / n, ya + (yb - ya) * k / n
            if abs(x) < 26 and y < 0:
                posts.append(None); continue                  # the gate where the crawlerway comes through
            posts.append((x, y, float(ground_height(x, y))))
    for pa, pb in zip(posts, posts[1:] + posts[:1]):
        if pa is None:
            continue
        F.beam(pa, (pa[0], pa[1], pa[2] + 2.5), 0.09)
        if pb is not None:
            for h in (1.2, 2.4):
                F.beam((pa[0], pa[1], pa[2] + h), (pb[0], pb[1], pb[2] + h), 0.05)
    F.finish("Fence", fence)
    # the water tower for the deluge: a round tank on a round column, with struts
    wx, wy = 150.0, 190.0
    gz = float(ground_height(wx, wy))
    tower = mat_far(S, "WaterTower", (0.6, 0.6, 0.6), 0.5)
    for name, radius, z0, z1 in (("WaterColumn", 2.6, gz, 52.0), ("WaterTank", 9.0, 52.0, 66.0)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=radius, depth=z1 - z0, location=(wx, wy, (z0 + z1) / 2))
        o = bpy.context.object; o.name = name; o.data.materials.append(tower)
        for p_ in o.data.polygons:
            p_.use_smooth = len(p_.vertices) == 4
    bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=9.0, radius2=0.5, depth=3.0, location=(wx, wy, 67.5))
    bpy.context.object.name = "WaterRoof"; bpy.context.object.data.materials.append(tower)
    W = S.Kit()
    for k in range(6):
        a = math.tau * k / 6
        W.beam((wx + 13 * math.cos(a), wy + 13 * math.sin(a), gz), (wx + 7 * math.cos(a), wy + 7 * math.sin(a), 53.0), 0.8)
    W.finish("WaterStruts", tower)


def build(S):
    img = terrain()
    ground = mat_ground(S, img)
    bpy.context.scene["haze_dist"] = float(os.environ.get("SLS_HAZE_DIST", HAZE_DIST))
    bpy.ops.mesh.primitive_plane_add(size=400000, location=(0, 0, GROUND_Z - 0.05))
    g = bpy.context.object; g.name = "Ground"; g.data.materials.append(ground)
    build_mound(S, ground)
    remote_cameras(S)
    horizon_clouds(S)
    trees(S)
    cam = S.CAM_LOC; aim = S.CAM_AIM
    buildings(S, (cam[0], cam[1]), math.degrees(math.atan2(aim[1] - cam[1], aim[0] - cam[0])))
