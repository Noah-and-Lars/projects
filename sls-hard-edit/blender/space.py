"""Part 3, space: the boosters burning out and separating, the Earth far below, and the cameras of
shots 16-19 (onboard c, separation onboard, separation from outside, a booster's view).

Times here are "tt", seconds after liftoff (story time t = LIFTOFF_T + tt), as in climb.py. The
separation is worked out in the rocket's own frame (the core flies on; the boosters fall back, drift
out and tumble), so the onboard and chase cameras, which ride with the rocket, see it directly.
Nothing here is simulated: nothing to bake.
"""
import bpy, math, os
import numpy as np
from mathutils import Vector, Matrix
import climb

# ---------------------------------------------------------------- the separation
SEP_TT = 126.0                 # s after liftoff the boosters let go (about 46 km up on this path)
TAILOFF = 12.0                 # s before that their flames start dying away
OUT_V = 7.0                    # m/s the separation motors push each booster outward
MOTOR_TAU = 0.35               # s the motors take to get it moving (so it starts smoothly)
BACK_ACC = 9.0                 # m/s2 the core pulls ahead of the boosters (it keeps thrusting, they do not)
TUMBLE = 6.0                   # degrees a second the nose tips outward (the nose motors push harder)
SPIN = 3.0                     # degrees a second each booster rolls about its own length
                               # (slow: shot 19 runs at up to 12x and rides on a booster)
BOOSTER_CM_Z = 24.0            # m above the nozzle exits: the point an empty booster turns about
EARTH_R = 6371000.0
# The real Earth (NASA imagery, cut to the launch region by tools/earth_crop.py into MODELS\earth):
PAD_LAT, PAD_LON = 28.6272, -80.6208          # LC-39B; the scene's +x is east, +y north, the pad at 0,0
EARTH_REGION = (-90.0, -66.0, 16.0, 42.0)     # west, east, south, north (degrees) the crops cover
EARTH_MAPS = ("earth_color.jpg", "earth_night.jpg", "earth_height.png")
CLOUD_H = 3000.0                              # m: the cloud layer's height above the ground


def tt_of(E, t):
    return t - E.LIFTOFF_T


def _s(dt):
    """Distance factor of a push that starts smoothly: ~dt once the motors have got going."""
    return dt - MOTOR_TAU * (1.0 - math.exp(-dt / MOTOR_TAU)) if dt > 0 else 0.0


def booster_matrix(side, tt):
    """The booster's place in the rocket's own frame: identity until separation, then pushed out,
    falling back and tumbling about its middle."""
    dt = tt - SEP_TT
    if dt <= 0:
        return Matrix.Identity(4)
    cm = Vector((side * 6.81, -0.17, BOOSTER_CM_Z))
    d = Vector((side * OUT_V * _s(dt), 0.0, -0.5 * BACK_ACC * dt * dt))
    tip = Matrix.Rotation(math.radians(side * TUMBLE * _s(dt)), 4, "Y")
    axis = Matrix.Translation(cm) @ Matrix.Rotation(math.radians(side * SPIN * dt), 4, "Z") @ Matrix.Translation(-cm)
    return Matrix.Translation(cm + d) @ tip @ Matrix.Translation(-cm) @ axis


def booster_world(E, side, tt):
    return climb.rocket_matrix(E.CTX_Z0, tt) @ booster_matrix(side, tt)


# ---------------------------------------------------------------- separation motor flashes
def mat_flash(S):
    """A short burst of glowing exhaust: bright at the motor, fading along the cone. "Amount" is
    keyed (0 = invisible)."""
    m, nt, out = S.node_mat("SepFlash")
    amt = nt.nodes.new("ShaderNodeValue"); amt.name = "Amount"; amt.outputs[0].default_value = 0.0
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    along = S.mth(nt, "POWER", S.map_range(nt, sep.outputs["Z"], 0.0, 1.0, 1.0, 0.0), 1.6)
    fac = S.mth(nt, "MINIMUM", S.mth(nt, "MULTIPLY", along, amt.outputs[0]), 1.0)
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.72, 0.42, 1)
    nt.links.new(S.mth(nt, "MULTIPLY", amt.outputs[0], 30.0), em.inputs["Strength"])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(fac, mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def build_flashes(S, parts):
    """Four motors at the aft skirt and four at the nose of each booster, on the side away from the
    core (where rocket_detail put the motor cases): each gets a cone of exhaust pointing outward,
    aft ones a little back, nose ones a little forward."""
    m = mat_flash(S)
    made = []
    for side, key in ((-1, "bl"), (1, "br")):
        booster = parts[key]
        ax, ay = side * 6.81, -0.17
        for z, r, lean in ((3.4, 2.35, -0.35), (49.6, 1.35, 0.35)):
            for i in range(4):
                a = math.radians((0 if side > 0 else 180) + (-36 + 24 * i))
                d = Vector((math.cos(a), math.sin(a), lean)).normalized()
                p = Vector((ax + r * math.cos(a), ay + r * math.sin(a), z))
                length = 7.0
                bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.25, radius2=1.6, depth=length, location=p + d * length / 2)
                o = bpy.context.object; o.name = f"SepFlash{side}{int(z)}{i}"
                o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
                o.data.materials.append(m); o.visible_shadow = False; o.hide_render = True
                o.parent = booster
                made.append(o)
        L = bpy.data.lights.new(f"SepLight{side}", "POINT"); L.color = (1.0, 0.75, 0.5); L.shadow_soft_size = 3.0; L.energy = 0.0
        lo = bpy.data.objects.new(L.name, L); lo.location = (ax + side * 4.0, ay, 26.0); lo.parent = booster
        lo.visible_camera = False      # it only lights the boosters: seen, it was a hard white ball beside one
        bpy.context.scene.collection.objects.link(lo)
        made.append(lo)
    return m, made


# ---------------------------------------------------------------- the Earth from high up
def mat_earth(S, x_coast):
    """Sea to the east, land to the west with a ragged coastline, broken cloud over both, and the
    air between: it thickens with distance from the camera into a pale glowing blue, so the far
    Earth fades into a bright limb. "EarthCam" is set to the camera's place every frame; "Glow" is
    how bright the air shines."""
    m, nt, out = S.node_mat("Earth")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    pos = geo.outputs["Position"]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(pos, sep.inputs[0])
    sc_l = nt.nodes.new("ShaderNodeMapping"); sc_l.inputs["Scale"].default_value = (1 / 90000.0,) * 3
    nt.links.new(pos, sc_l.inputs["Vector"])
    n_land = S.noise(nt, sc_l.outputs[0], 1.0, 8.0, 0.62)
    # the coast runs north-south just east of the pad, ragged by about 20 km
    coast = S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", x_coast, sep.outputs["X"]), 1 / 30000.0),
                  S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", n_land.outputs[0], 0.5), 1.3))
    land = S.map_range(nt, coast, -0.02, 0.02)
    sc_c = nt.nodes.new("ShaderNodeMapping"); sc_c.inputs["Scale"].default_value = (1 / 35000.0, 1 / 35000.0, 1 / 35000.0)
    nt.links.new(pos, sc_c.inputs["Vector"])
    n_cloud = S.noise(nt, sc_c.outputs[0], 1.0, 10.0, 0.6)
    cloud = S.map_range(nt, n_cloud.outputs[0], 0.56, 0.68)
    tint = S.noise(nt, sc_l.outputs[0], 6.0, 4.0, 0.5)
    land_col = S.ramp(nt, tint.outputs[0], [(0.3, (0.035, 0.05, 0.025)), (0.7, (0.075, 0.07, 0.04))])
    mix1 = nt.nodes.new("ShaderNodeMix"); mix1.data_type = "RGBA"
    nt.links.new(land, mix1.inputs["Factor"])
    mix1.inputs["A"].default_value = (0.012, 0.03, 0.075, 1)          # deep sea
    nt.links.new(land_col, mix1.inputs["B"])
    mix2 = nt.nodes.new("ShaderNodeMix"); mix2.data_type = "RGBA"
    nt.links.new(cloud, mix2.inputs["Factor"])
    nt.links.new(mix1.outputs["Result"], mix2.inputs["A"])
    mix2.inputs["B"].default_value = (0.78, 0.78, 0.80, 1)
    dif = nt.nodes.new("ShaderNodeBsdfDiffuse")
    nt.links.new(mix2.outputs["Result"], dif.inputs["Color"])
    # the air in front of it: 1 - exp(-distance / 350 km)
    camp = nt.nodes.new("ShaderNodeCombineXYZ"); camp.name = "EarthCam"
    vd = nt.nodes.new("ShaderNodeVectorMath"); vd.operation = "DISTANCE"
    nt.links.new(pos, vd.inputs[0]); nt.links.new(camp.outputs[0], vd.inputs[1])
    haze = S.mth(nt, "SUBTRACT", 1.0, S.mth(nt, "POWER", 2.71828, S.mth(nt, "MULTIPLY", vd.outputs["Value"], -1 / 350000.0)))
    glow = nt.nodes.new("ShaderNodeValue"); glow.name = "Glow"; glow.outputs[0].default_value = 0.35
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.42, 0.58, 0.95, 1)
    nt.links.new(glow.outputs[0], em.inputs["Strength"])
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(haze, mix.inputs[0]); nt.links.new(dif.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def _sock(nt, value):
    n = nt.nodes.new("ShaderNodeValue"); n.outputs[0].default_value = value
    return n.outputs[0]


def _vmath(nt, op, a, b=None):
    n = nt.nodes.new("ShaderNodeVectorMath"); n.operation = op
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (tuple, list, Vector)):
            n.inputs[i].default_value = tuple(v)
        else:
            nt.links.new(v, n.inputs[i])
    return n


def _earth_uv(S, nt, pos):
    """Latitude and longitude of a point on (or above) the Earth, as the crops' 0-1 picture
    coordinates. The pad is at the scene's 0,0 and the Earth's centre straight below it."""
    rel = _vmath(nt, "ADD", pos, (0.0, 0.0, EARTH_R)).outputs[0]
    v = _vmath(nt, "NORMALIZE", rel).outputs[0]
    p0 = math.radians(PAD_LAT)
    pole = (0.0, math.cos(p0), math.sin(p0))       # the Earth's axis, in the pad's east-north-up frame
    merid = (0.0, -math.sin(p0), math.cos(p0))     # toward the equator, on the pad's meridian
    lat = S.mth(nt, "ARCSINE", _vmath(nt, "DOT_PRODUCT", v, pole).outputs["Value"])
    east = _vmath(nt, "DOT_PRODUCT", v, (1.0, 0.0, 0.0)).outputs["Value"]
    north = _vmath(nt, "DOT_PRODUCT", v, merid).outputs["Value"]
    lon = S.mth(nt, "ADD", S.mth(nt, "ARCTAN2", east, north), math.radians(PAD_LON))
    w, e, s, n = (math.radians(a) for a in EARTH_REGION)
    u = S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", lon, w), 1.0 / (e - w))
    vv = S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", lat, s), 1.0 / (n - s))
    uv = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(u, uv.inputs[0]); nt.links.new(vv, uv.inputs[1])
    return uv.outputs[0], v


def _img(nt, path, uv, colour=True):
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(path, check_existing=True)
    t.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    t.extension = "CLIP"; t.interpolation = "Linear"
    nt.links.new(uv, t.inputs["Vector"])
    return t


def _to_sun(S):
    r, e = math.radians(S.SUN_ROT), math.radians(S.SUN_ELEV)
    return (math.sin(r) * math.cos(e), math.cos(r) * math.cos(e), math.sin(e))


def mat_earth_real(S, maps):
    """The Earth from NASA imagery: Blue Marble colour (December), dark water with a sun glint,
    Black Marble city lights on the night side, a little relief from the height map, and the air
    in front of it, thickening with distance into a pale blue glow that warms near the sunset
    line. Outside the cropped region (beyond the horizon) it falls back to deep sea. "EarthCam" is
    set to the camera's place every frame; "Glow" is how bright the air shines."""
    m, nt, out = S.node_mat("Earth")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    pos = geo.outputs["Position"]
    uv, up = _earth_uv(S, nt, pos)
    col = _img(nt, maps[0], uv)
    night = _img(nt, maps[1], uv)
    hgt = _img(nt, maps[2], uv, colour=False)
    inside = col.outputs["Alpha"]
    # water: bluer than it is red (the height map cannot tell: Florida is a few metres high)
    sep = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(col.outputs["Color"], sep.inputs[0])
    blue_minus_red = S.mth(nt, "SUBTRACT", sep.outputs[2], sep.outputs[0])
    water = S.mth(nt, "MAXIMUM", S.map_range(nt, blue_minus_red, 0.03, 0.12),
                  S.mth(nt, "SUBTRACT", 1.0, inside, clamp=True))
    # the map paints the sea floor's relief in pale blues; real open water is much darker
    # (the shallow banks round the Bahamas stay brighter, as they are)
    dark = nt.nodes.new("ShaderNodeMix"); dark.data_type = "RGBA"; dark.blend_type = "MULTIPLY"
    nt.links.new(water, dark.inputs["Factor"])
    nt.links.new(col.outputs["Color"], dark.inputs["A"]); dark.inputs["B"].default_value = (0.32, 0.36, 0.42, 1)
    base = nt.nodes.new("ShaderNodeMix"); base.data_type = "RGBA"
    nt.links.new(inside, base.inputs["Factor"])
    base.inputs["A"].default_value = (0.008, 0.02, 0.05, 1)
    nt.links.new(dark.outputs["Result"], base.inputs["B"])
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(base.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(S.map_range(nt, water, 0.0, 1.0, 0.9, 0.16), bsdf.inputs["Roughness"])   # glint on water
    nt.links.new(S.map_range(nt, water, 0.0, 1.0, 0.25, 0.6), bsdf.inputs["Specular IOR Level"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0; bump.inputs["Distance"].default_value = 9000.0
    nt.links.new(hgt.outputs["Color"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    # day and night: the sun's height over each point (the sunset line is where it crosses 0)
    sun_h = _vmath(nt, "DOT_PRODUCT", up, _to_sun(S)).outputs["Value"]
    nightness = S.map_range(nt, sun_h, 0.02, -0.04)
    lum = nt.nodes.new("ShaderNodeRGBToBW"); nt.links.new(night.outputs["Color"], lum.inputs[0])
    city = nt.nodes.new("ShaderNodeEmission"); city.inputs["Color"].default_value = (1.0, 0.72, 0.42, 1)
    nt.links.new(S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", lum.outputs[0], nightness), 3.0), city.inputs["Strength"])
    # the twilight sky's light on the day side ("SkyLight"): the low sun alone grazes the ground so
    # flatly that it would show nothing of it; the bright dusk sky above lights it softly
    sky = nt.nodes.new("ShaderNodeValue"); sky.name = "SkyLight"; sky.outputs[0].default_value = 0.6
    amb = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(base.outputs["Result"], amb.inputs["Color"])
    nt.links.new(S.mth(nt, "MULTIPLY", sky.outputs[0], S.mth(nt, "SUBTRACT", 1.0, nightness)), amb.inputs["Strength"])
    lit = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(bsdf.outputs[0], lit.inputs[0]); nt.links.new(amb.outputs[0], lit.inputs[1])
    ground = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(lit.outputs[0], ground.inputs[0]); nt.links.new(city.outputs[0], ground.inputs[1])
    # the air in front of it: 1 - exp(-distance / 500 km) (thinner than the drawn Earth's 350 km, so the land shows), blue, warmer near the sunset line,
    # and dimmer on the night side
    camp = nt.nodes.new("ShaderNodeCombineXYZ"); camp.name = "EarthCam"
    vd = nt.nodes.new("ShaderNodeVectorMath"); vd.operation = "DISTANCE"
    nt.links.new(pos, vd.inputs[0]); nt.links.new(camp.outputs[0], vd.inputs[1])
    haze = S.mth(nt, "SUBTRACT", 1.0, S.mth(nt, "POWER", 2.71828, S.mth(nt, "MULTIPLY", vd.outputs["Value"], -1 / 500000.0)))
    glow = nt.nodes.new("ShaderNodeValue"); glow.name = "Glow"; glow.outputs[0].default_value = 0.25
    warm = S.mth(nt, "MULTIPLY", S.map_range(nt, sun_h, 0.025, 0.0), 0.7)   # a narrow band along the sunset line
    tint = nt.nodes.new("ShaderNodeMix"); tint.data_type = "RGBA"
    nt.links.new(S.mth(nt, "MULTIPLY", warm, S.mth(nt, "SUBTRACT", 1.0, nightness)), tint.inputs["Factor"])
    tint.inputs["A"].default_value = (0.42, 0.58, 0.95, 1); tint.inputs["B"].default_value = (1.0, 0.45, 0.2, 1)
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(tint.outputs["Result"], em.inputs["Color"])
    nt.links.new(S.mth(nt, "MULTIPLY", glow.outputs[0], S.map_range(nt, nightness, 0.0, 1.0, 1.0, 0.12)), em.inputs["Strength"])
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(haze, mix.inputs[0]); nt.links.new(ground.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def mat_clouds(S):
    """The cloud layer: broken fields of cloud with clear gaps between, white where lit, see-through
    elsewhere; it drifts slowly ("EarthTime" is set to the story time every frame) and, as its own
    shell above the ground, throws long soft shadows in the low sun."""
    m, nt, out = S.node_mat("EarthClouds")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    tm = nt.nodes.new("ShaderNodeValue"); tm.name = "EarthTime"
    drift = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(S.mth(nt, "MULTIPLY", tm.outputs[0], 120.0), drift.inputs[0])          # m a second, to the east
    nt.links.new(S.mth(nt, "MULTIPLY", tm.outputs[0], 40.0), drift.inputs[1])
    p = _vmath(nt, "SUBTRACT", geo.outputs["Position"], drift.outputs[0]).outputs[0]
    def scaled(k):
        return _vmath(nt, "MULTIPLY", p, (k, k, k)).outputs[0]
    fields = S.map_range(nt, S.noise(nt, scaled(1 / 260000.0), 1.0, 3.0, 0.5).outputs[0], 0.45, 0.62)
    lumps = S.noise(nt, scaled(1 / 30000.0), 1.0, 8.0, 0.62).outputs[0]
    fine = S.noise(nt, scaled(1 / 5000.0), 1.0, 6.0, 0.6).outputs[0]
    shape = S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", lumps, 0.8), S.mth(nt, "MULTIPLY", fine, 0.2))
    cover = S.mth(nt, "MULTIPLY", fields, S.map_range(nt, shape, 0.5, 0.66))
    white = nt.nodes.new("ShaderNodeBsdfDiffuse"); white.inputs["Color"].default_value = (0.82, 0.82, 0.84, 1)
    clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(cover, mix.inputs[0]); nt.links.new(clear.outputs[0], mix.inputs[1]); nt.links.new(white.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def build_earth(S, E):
    """A cap of the real-sized Earth, 14 degrees across each way (the horizon from 50 km up is 7
    degrees away), centred under where the boosters separate. Its rings are close enough that the
    curve is smooth even at the horizon. The Earth's centre is 6371 km under the pad, so the flat
    ground near the pad and this sphere agree there."""
    x_s, _, _ = climb.path(SEP_TT)
    centre = Vector((0.0, 0.0, -EARTH_R))
    axis = Vector((x_s, 0.0, EARTH_R)).normalized()
    rot = Vector((0, 0, 1)).rotation_difference(axis).to_matrix()
    rings, segs, cap = 320, 384, math.radians(14.0)
    th = cap * (np.linspace(0.0, 1.0, rings + 1) ** 1.6)        # finer near the middle, under the camera
    ph = np.linspace(0.0, 2 * math.pi, segs, endpoint=False)
    T, P = np.meshgrid(th[1:], ph, indexing="ij")
    pts = np.stack([np.sin(T) * np.cos(P), np.sin(T) * np.sin(P), np.cos(T)], -1).reshape(-1, 3)
    pts = np.vstack([[0.0, 0.0, 1.0], pts])
    R = np.array(rot)
    verts = (pts @ R.T) * EARTH_R
    faces = [(0, 1 + j, 1 + (j + 1) % segs) for j in range(segs)]
    for i in range(rings - 1):
        a, b = 1 + i * segs, 1 + (i + 1) * segs
        faces += [(a + j, b + j, b + (j + 1) % segs, a + (j + 1) % segs) for j in range(segs)]
    me = bpy.data.meshes.new("Earth"); me.from_pydata(verts.tolist(), [], faces); me.update()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new("Earth", me); bpy.context.scene.collection.objects.link(o)
    o.location = centre
    d = os.path.join(getattr(S, "MODELS_DIR", None) or "", "earth")
    maps = [os.path.join(d, f) for f in EARTH_MAPS]
    real = all(os.path.isfile(f) for f in maps)
    o.data.materials.append(mat_earth_real(S, maps) if real else mat_earth(S, 1000.0))
    o.visible_shadow = False; o.hide_render = True
    print(f"EARTH cap {len(me.vertices)} points, centred {x_s / 1000:.1f} km east (separation at {SEP_TT:.0f} s,"
          f" {climb.path(SEP_TT)[1] / 1000:.1f} km up, pitch {climb.path(SEP_TT)[2]:.0f} deg),"
          f" {'NASA maps' if real else 'no maps in ' + d + ': drawn without them'}")
    if real:
        # the cloud layer: the same cap a little bigger, so it sits CLOUD_H over the ground
        cm = me.copy(); cm.name = "EarthClouds"; cm.materials.clear(); cm.materials.append(mat_clouds(S))
        cl = bpy.data.objects.new("EarthClouds", cm); bpy.context.scene.collection.objects.link(cl)
        cl.location = centre; cl.scale = ((EARTH_R + CLOUD_H) / EARTH_R,) * 3
        cl.hide_render = True
        o["clouds"] = cl.name
    return o


# ---------------------------------------------------------------- set-up, keys and the per-frame update
def _rides(o):
    while o is not None:
        if o.name == "Rocket":
            return True
        o = o.parent
    return False


def setup(S, E, c):
    """Builds part 3's pieces; called by edit.setup once everything else exists."""
    parts = c["info"]["parts"]
    c["boosters"] = {-1: parts["bl"], 1: parts["br"]}
    c["flash_mat"], c["flashes"] = build_flashes(S, parts)
    c["earth"] = build_earth(S, E)
    sun = bpy.data.objects.get("Sun")
    c["sun0"] = tuple(sun.data.color) if sun else None
    # everything on the ground: hidden in space (the Earth stands in for it)
    keep = ("Earth", "Trail", "SepFlash", "SepLight", "Cam", "Tag", "Sun")
    c["ground"] = [o for o in bpy.data.objects if not _rides(o) and not o.name.startswith(keep)]
    c["spacehid"] = []
    # (with how each was set up: SLS_HIDE / SLS_PLAIN may have hidden it for a test)
    c["riders"] = [(o, o.hide_render) for o in bpy.data.objects if _rides(o) and o.name.startswith(("Vapour", "PlumeSRB"))]


def animate(S, E, c):
    """The boosters' flames die away over the last seconds, then the separation motors fire."""
    def key(sock, pairs):
        for tt, v in pairs:
            E.key(sock, ((E.LIFTOFF_T + tt, v),))
    fire = c.get("fire")
    if fire:
        ig = fire["srb"].node_tree.nodes["Ignite"].outputs[0]
        key(ig, ((SEP_TT - TAILOFF, 3.8), (SEP_TT - 4.0, 2.2), (SEP_TT - 1.5, 0.5), (SEP_TT - 0.3, 0.0)))
        for L in bpy.data.lights:
            if L.name.startswith(("FireSRB", "FirePillar", "FireBack")):
                full = L.energy
                for tt, v in ((SEP_TT - TAILOFF, None), (SEP_TT - 0.3, 0.0)):
                    if v is None:
                        # hold whatever the climb had, then fade with the flame
                        L.keyframe_insert("energy", frame=E.story_frame(E.LIFTOFF_T + tt))
                    else:
                        L.energy = v; L.keyframe_insert("energy", frame=E.story_frame(E.LIFTOFF_T + tt))
                L.energy = full
    amt = c["flash_mat"].node_tree.nodes["Amount"].outputs[0]
    key(amt, ((SEP_TT - 0.02, 0.0), (SEP_TT + 0.06, 1.0), (SEP_TT + 0.5, 0.7), (SEP_TT + 1.0, 0.0)))
    for side in (-1, 1):
        L = bpy.data.lights[f"SepLight{side}"]
        for tt, v in ((SEP_TT - 0.02, 0.0), (SEP_TT + 0.06, 4.0e4), (SEP_TT + 0.5, 2.0e4), (SEP_TT + 1.0, 0.0)):
            L.energy = v; L.keyframe_insert("energy", frame=E.story_frame(E.LIFTOFF_T + tt))


def restore(c):
    """Shows again what the last space frame hid (called first thing for every frame)."""
    for name in c.get("spacehid", []):
        o = bpy.data.objects.get(name)
        if o:
            o.hide_render = False
    c["spacehid"] = []


def update(E, c, tt, space, cam_loc):
    """Booster places, the Earth, the camera's range and the light, for this frame."""
    for side, b in c["boosters"].items():
        b.matrix_basis = booster_matrix(side, tt)
    for o in c["flashes"]:
        if o.type != "LIGHT":
            o.hide_render = not space
    for o, base in c["riders"]:
        # no cold vapour off the tank up here, and the booster flame cones (dark after burn-out,
        # but still parented to the core where the boosters were) go once the boosters let go
        o.hide_render = base or (space and (o.name.startswith("Vapour") or tt > SEP_TT - 0.3))
    c["earth"].hide_render = not space
    clouds = bpy.data.objects.get(c["earth"].get("clouds", ""))
    if clouds:
        clouds.hide_render = not space
        clouds.data.materials[0].node_tree.nodes["EarthTime"].outputs[0].default_value = tt
    cam = c["cam"].data
    cam.clip_start, cam.clip_end = (1.0, 3.0e6) if space else (0.5, 400000.0)
    sun = bpy.data.objects.get("Sun")
    if sun and c.get("sun0"):
        sun.data.color = (1.0, 0.80, 0.62) if space else c["sun0"]   # above the thick air the sun is whiter
    w = bpy.context.scene.world.node_tree.nodes
    if "HorizonGlow" in w:
        w["HorizonGlow"].inputs[1].default_value = w["HorizonGlow"]["full"] * (0.2 if space else 1.0)
    if "HorizonDip" in w:
        # the real horizon's dip below level at the camera's height (the band hugs the Earth's limb)
        h = max(0.0, cam_loc.z - E.CTX_Z0) if space else 0.0
        w["HorizonDip"].outputs[0].default_value = math.sin(math.acos(EARTH_R / (EARTH_R + h)))
    if space:
        n = c["earth"].data.materials[0].node_tree.nodes["EarthCam"]
        for i in range(3):
            n.inputs[i].default_value = cam_loc[i]          # (the shader's Position is in world space too)


def hide_ground(c):
    for o in c["ground"]:
        if not o.hide_render:
            o.hide_render = True
            c["spacehid"].append(o.name)


# ---------------------------------------------------------------- the cameras of part 3
# These return (place, aim, lens, exposure[, up]): "up" (a direction) rolls the camera with what it
# is fixed to; without it the picture's top points to the sky.
def _r(E, t):
    return climb.rocket_matrix(E.CTX_Z0, tt_of(E, t))


def cam_onboard_c(E, S, u, t, lens=14.0):
    """Fixed to the core near the top, just off its front, looking down between the boosters at
    their dying flames and the Earth far below; a slight vibration. Rolls with the rocket: the
    core's side runs up from the bottom edge, a booster on each side."""
    M = _r(E, t)
    wob = Vector((0.005 * math.sin(t * 67.0), 0.004 * math.sin(t * 49.0 + 2.0), 0.0))
    loc = M @ (Vector((0.0, -5.2, 62.0)) + wob)
    aim = M @ Vector((0.0, -15.0, 0.0))
    up = M.to_3x3() @ Vector((0.0, -1.0, 0.0))
    return loc, aim, lens, 0.8, up


def cam_sep_onboard(E, S, u, t):
    """The same camera, a cut on the beat to a tighter crop: the motors flash and both boosters
    peel away and start to tumble."""
    return cam_onboard_c(E, S, u, t, lens=20.0)


def cam_sep_outside(E, S, u, t):
    """Alongside, 400 m out, riding with the core and arcing slowly round it: the core flies on
    over its four blue plumes while the boosters fall back and tumble, the Earth's limb behind."""
    M = _r(E, t)
    tt = tt_of(E, t)
    a = math.radians(-112.0 + 26.0 * E.ease(u))
    loc = M @ Vector((400.0 * math.cos(a), 400.0 * math.sin(a), -15.0))
    # aimed between the core's middle and the two boosters as they fall back, and turned so the
    # rocket stands up the tall frame (the Earth's limb runs across it at a slant)
    falling = sum((booster_world(E, s, tt) @ Vector((s * 6.81, -0.17, BOOSTER_CM_Z)) for s in (-1, 1)), Vector()) / 2
    aim = (M @ Vector((0.0, 0.0, 35.0)) + falling) / 2
    return loc, aim, 50.0, 0.9, M.to_3x3() @ Vector((0.0, 0.0, 1.0))


def cam_booster(E, S, u, t):
    """Fixed to the right booster near its nose, on its inner side (the side that faced the core:
    as the nose tips outward that side turns to face the core, so the booster never blocks it),
    looking at the core as it pulls away to a blue star. The view mostly follows the core (as if
    the camera were aimed by hand at the start); the booster's slow tumble and roll move it and
    turn the Earth."""
    tt = tt_of(E, t)
    W = booster_world(E, 1, tt)
    loc = W @ Vector((6.81 - 2.6, -0.17, 46.0))
    ahead = (W.to_3x3() @ Vector((0.0, 0.0, 1.0))).normalized()
    core = _r(E, t) @ Vector((0.0, 0.0, 30.0))
    to_core = (core - loc).normalized()
    look = (ahead * 0.1 + to_core * 0.9).normalized()
    # tipped toward the Earth (12 degrees while the core is near and big, easing to 26 as it shrinks)
    # and held mostly level (a little of the booster's roll stays): the limb runs across the lower
    # part of the frame under the core, not out of sight
    flat = Vector((look.x, look.y, 0.0)).normalized()
    el = math.asin(max(-1.0, min(1.0, look.z))) - math.radians(12.0 + 14.0 * E.ease(u))
    look = flat * math.cos(el) + Vector((0.0, 0.0, math.sin(el)))
    up = (Vector((0.0, 0.0, 0.7)) + 0.3 * (W.to_3x3() @ Vector((0.0, -1.0, 0.0)))).normalized()
    return loc, loc + look * 100.0, 18.0, 0.9, up
