"""Part 2, the climb: the ascent path, the coarse simulation of the whole pad cloud, the smoke
trail above it, the cloud layer the rocket punches through, and the cameras of shots 11-15.

Times here are "tt", seconds after liftoff (story time t = LIFTOFF_T + tt), unless named t.
"""
import bpy, math, os
import numpy as np
from mathutils import Vector, Matrix

# ---------------------------------------------------------------- the ascent
LIFT_ACC = 5.5                 # m/s2 straight up off the pad, as in part 1
STRAIGHT = 30.0                # s: after this the climb speeds up (the rocket gets lighter)
ACC2 = 6.09                    # m/s2 from then on: about 10 km at 60 s, 42 km at 120 s
PITCH_START, PITCH_MAX, PITCH_TAU = 8.0, 70.0, 90.0   # s, degrees from vertical, s: the turn east
DT = 0.05
_TT = np.arange(0.0, 200.0 + DT, DT)


def _alt(tt):
    tt = np.asarray(tt, float)
    a = 0.5 * LIFT_ACC * tt ** 2
    late = tt > STRAIGHT
    v30 = LIFT_ACC * STRAIGHT
    return np.where(late, 0.5 * LIFT_ACC * STRAIGHT ** 2 + v30 * (tt - STRAIGHT) + 0.5 * ACC2 * (tt - STRAIGHT) ** 2, a)


def _pitch(tt):
    """Degrees from vertical, tipping over toward +x (east, the sea)."""
    tt = np.asarray(tt, float)
    return np.where(tt > PITCH_START, PITCH_MAX * (1 - np.exp(-(tt - PITCH_START) / PITCH_TAU)), 0.0)


_Z = _alt(_TT)
_VZ = np.gradient(_Z, DT)
_X = np.concatenate([[0.0], np.cumsum(_VZ[:-1] * np.tan(np.radians(_pitch(_TT[:-1])))) * DT])


def path(tt):
    """(downrange x, height above the launch point, pitch in degrees) at tt seconds after liftoff."""
    tt = float(np.clip(tt, 0.0, _TT[-1]))
    return float(np.interp(tt, _TT, _X)), float(np.interp(tt, _TT, _Z)), float(_pitch(tt))


def rocket_matrix(z0, tt):
    """Where the rocket's origin (at the nozzle exits) is and how it is turned."""
    x, z, p = path(max(tt, 0.0))
    return Matrix.Translation((x, 0.0, z0 + z)) @ Matrix.Rotation(math.radians(p), 4, "Y")


def key_rocket(rocket, z0, t_liftoff, frames, story_fps):
    """Keys the rocket on every story frame: up, then over toward the sea."""
    for f in range(1, frames + 1):
        tt = (f - 1) / story_fps - t_liftoff
        x, z, p = path(max(tt, 0.0))
        rocket.location = (x, 0.0, z0 + z); rocket.rotation_euler = (0.0, math.radians(p), 0.0)
        rocket.keyframe_insert("location", frame=f); rocket.keyframe_insert("rotation_euler", index=1, frame=f)


# ---------------------------------------------------------------- the coarse simulation of the whole cloud
CLIMB_FPS = 30                 # story frames a second in the coarse simulation (time scale 2 in a 60 fps world)
CLIMB_END = 30.0               # s of story it covers (ignition to about 18 s after liftoff)
CLIMB_LO, CLIMB_HI = (-560.0, -420.0, 0.0), (680.0, 480.0, 520.0)   # its box round the pad (more room east)


def climb_frames():
    return int(round(CLIMB_END * CLIMB_FPS)) + 1


def f30(t):
    return int(round(t * CLIMB_FPS)) + 1


# The coarse grid (6-12 m cells) needs gentler heat than the fine one: with the fine simulation's
# values the hot gas shot to the top of the 520 m box within 2 s of the boosters lighting and filled
# half of it by 5 s after liftoff (measured, climb100). BETA: how hard hot gas rises; HEAT and DENS
# scale every source's temperature and smoke. SLS_CLIMBTUNE="beta=..,heat=..,dens=.." (test bakes only).
# Found with quick low-resolution bakes (18 Dec): the cause is the curl force ("vorticity"). At 0.6,
# and even at 0.05, smoke was thrown 150-300 m up within a second of the boosters lighting; at 0
# the cloud stays under 40 m for 2 s and reaches about 100 m 4 s after liftoff, and the rest is
# the column under the climbing rocket. Buoyancy, heat, smoke amount and jet speed did not matter.
# The bake's wavelet noise gives the billows instead.
CLIMB_TUNE = {"beta": 1.6, "heat": 1.0, "dens": 1.0, "vort": 0.0, "jet": 1.0}   # vort: curl force; jet: source speeds


def _tune():
    t = dict(CLIMB_TUNE)
    for kv in os.environ.get("SLS_CLIMBTUNE", "").split(","):
        if "=" in kv:
            k, v = kv.split("="); t[k.strip()] = float(v)
    return t


def climb_sources(S, E, dom, info, ez):
    """The same pad sources as the fine simulation, keyed in this simulation's frames, plus the
    rocket's own exhaust following it up out of the box (fire low down, then the white column)."""
    d = dom.modifiers["Fluid"].domain_settings
    d.time_scale = 60.0 / CLIMB_FPS          # the world runs at 60 frames a second: each frame here is 1/30 s
    tune = _tune()
    d.vorticity = tune["vort"]
    d.beta = tune["beta"]
    print("CLIMB TUNE", tune)
    def emit(name, size, loc, kind, dens, fuel, temp, vel, **k):
        return S.emitter(name, size, loc, kind, dens * tune["dens"], fuel, temp * tune["heat"],
                         tuple(v * tune["jet"] for v in vel), **k)
    srb = f30(E.SRB_T)
    for i, (x, y) in enumerate(info["engines"]):
        emit(f"FlowEngine{i}", (1.4, 2.2), (x, y, ez), "BOTH", 0.045, 0.3, 1.0, (0, 0, -65), start=f30(E.engine_time(i)))
    bx, by = info["booster_x"], info["booster_y"]
    for sx in (-1, 1):
        emit(f"FlowSRB{sx}", (1.9, 2.4), (sx * bx, by, ez), "BOTH", 0.7, 1.0, 2.5, (0, 0, -85), start=srb)
        emit(f"FlowSteamB{sx}", (4, 8, 3.5), (sx * 24, 1.0, 2.4), "SMOKE", 0.5, 0.0, 0.35, (sx * 12, 4, 1),
                  start=f30(E.SRB_T - 1.1), box=True)
        emit(f"FlowFire{sx}", (4, 9, 4.5), (sx * 19, -3.0, 2.6), "BOTH", 0.3, 1.0, 2.5, (sx * 50, -3, 5),
                  start=srb + 3, box=True)
        for j, (y, size, vel, temp, delay) in enumerate(((-5.0, (7, 7, 6.0), (36, 6, 7), 1.3, 2),
                                                           (4.0, (8, 8, 7.0), (30, 12, 9), 1.5, 5),
                                                           (11.0, (7, 8, 6.0), (24, 16, 6), 1.2, 8))):
            emit(f"FlowSteamC{sx}{j}", size, (sx * 33, y, 4.2), "SMOKE", 1.0, 0.0, temp,
                      (sx * vel[0], vel[1], vel[2]), start=srb + delay, box=True)
        for j, (x, y, up, delay) in enumerate(((54, 6, 15, 11), (66, 20, 12, 17))):
            emit(f"FlowColumn{sx}{j}", (11, 11, 6.0), (sx * x, y, 6.0), "SMOKE", 1.0, 0.0, 1.8,
                      (sx * 6, 5, up), start=srb + delay, box=True)
    # the rocket's exhaust, riding with it: both boosters' flames as one source under the rocket
    z0 = E.CTX_Z0
    o = emit("FlowClimb", (5.0, 8.0), (0.0, by, ez), "BOTH", 0.8, 0.8, 2.2, (0, 0, -60), start=f30(E.LIFTOFF_T))
    for f in range(f30(E.LIFTOFF_T), climb_frames() + 1):
        tt = (f - 1) / CLIMB_FPS - E.LIFTOFF_T
        m = rocket_matrix(z0, tt)
        o.location = m @ Vector((0.0, by, -6.0))
        o.keyframe_insert("location", frame=f)


# ---------------------------------------------------------------- the trail above the simulation box
TRAIL_FROM, TRAIL_TO, TRAIL_STEP = 9.0, 126.0, 0.5    # tt range the trail covers (to booster separation:
                                                      # the core's own engines leave almost none), and seconds per segment


def mat_trail(S):
    """White exhaust smoke: thick in the middle, soft at the edge, lumpy, thinning with age. Each
    segment's own "dens" (set every frame) says how thick it is now."""
    m, nt, out = S.node_mat("Trail")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
    x, y = sep.outputs["X"], sep.outputs["Y"]
    r2 = S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", x, x), S.mth(nt, "MULTIPLY", y, y))
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    # an uneven, billowing edge (big slow lumps push the edge in and out) and a soft, bell-like
    # profile: a flat-topped one read as a hard-sided slab from kilometres away (shot 14)
    mpb = nt.nodes.new("ShaderNodeMapping"); mpb.inputs["Scale"].default_value = (0.006, 0.006, 0.006)
    nt.links.new(geo.outputs["Position"], mpb.inputs["Vector"])
    billow = S.noise(nt, mpb.outputs[0], 1.0, 3, 0.5)
    r2e = S.mth(nt, "ADD", r2, S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", billow.outputs[0], 0.5), 1.2))
    core = S.mth(nt, "POWER", S.map_range(nt, r2e, 0.95, 0.0), 2.5)
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.03, 0.03, 0.03)
    nt.links.new(geo.outputs["Position"], mp.inputs["Vector"])
    n = S.noise(nt, mp.outputs[0], 1.0, 6, 0.6)
    lumps = S.map_range(nt, n.outputs[0], 0.32, 0.68)
    att = nt.nodes.new("ShaderNodeAttribute"); att.attribute_type = "OBJECT"; att.attribute_name = "dens"
    dens = S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", core, lumps), att.outputs["Fac"])
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    for nm in ("Density Attribute", "Temperature Attribute"):
        if nm in vol.inputs:
            vol.inputs[nm].default_value = ""
    nt.links.new(dens, vol.inputs["Density"])
    vol.inputs["Color"].default_value = (0.94, 0.94, 0.95, 1)
    vol.inputs["Anisotropy"].default_value = 0.45            # bright toward the low sun
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    return m


class Trail:
    """A chain of fog segments along the flight path, from the top of the simulation box up to
    where the rocket is now. Each starts as wide as the exhaust and spreads and thins with the
    time since the rocket passed; high up, in thin air, it spreads much faster."""
    def __init__(self, S, z0):
        self.z0 = z0
        self.mat = mat_trail(S)
        self.tts = np.arange(TRAIL_FROM, TRAIL_TO, TRAIL_STEP)
        self.segs = []
        for i, tt in enumerate(self.tts):
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=1.0, depth=2.0, location=(0, 0, -500))
            o = bpy.context.object; o.name = f"Trail{i:03d}"; o.data.materials.append(self.mat)
            o.visible_shadow = False; o["dens"] = 0.0; o.hide_render = True
            o.rotation_mode = "QUATERNION"
            self.segs.append(o)

    def update(self, tt_now, show=True):
        test_hide = tuple(h for h in os.environ.get("SLS_HIDE", "").split(",") if h)   # (test stills only)
        if test_hide and "Trail".startswith(test_hide):
            show = False
        for o, ta in zip(self.segs, self.tts):
            tb = ta + TRAIL_STEP
            if not show or tt_now <= ta:
                o.hide_render = True; continue
            tb = min(tb, tt_now)
            pa = rocket_matrix(self.z0, ta) @ Vector((0, 0, -8.0))
            pb = rocket_matrix(self.z0, tb) @ Vector((0, 0, -8.0))
            if pa.z < CLIMB_HI[2] - 60.0 and pb.z < CLIMB_HI[2] - 60.0:
                o.hide_render = True; continue                 # inside the simulation box: the simulation has it
            age = tt_now - 0.5 * (ta + tb)
            h = 0.5 * (pa.z + pb.z)
            thin = 1.0 + h / 6000.0                             # thinner air: it spreads faster
            r = 7.0 + 2.2 * thin * math.sqrt(max(age, 0.0)) * (3.0 + h / 4000.0)
            axis = pb - pa
            length = max(axis.length, 1.0)
            o.location = 0.5 * (pa + pb)
            o.rotation_quaternion = axis.to_track_quat("Z", "Y")
            o.scale = (r, r, length / 2 + r * 0.6)              # overlap the next segment softly
            o["dens"] = 0.09 * (7.0 / r) ** 1.2 / thin
            o.hide_render = False


# ---------------------------------------------------------------- the cloud layer the rocket punches through
CLOUD_Z, CLOUD_THICK = 4200.0, 520.0


def build_cloud_deck(S, z0):
    """A real volume of broken cloud at the height of the flat 'MidCloud' sheet, centred where the
    rocket crosses it, with the hole the rocket punches in it widening behind it."""
    tt_cross = float(np.interp(CLOUD_Z, _Z, _TT))
    x_c, _, _ = path(tt_cross)
    m, nt, out = S.node_mat("CloudDeck")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(geo.outputs["Position"], sep.inputs[0])
    z = sep.outputs["Z"]
    u = S.map_range(nt, z, CLOUD_Z - CLOUD_THICK / 2, CLOUD_Z + CLOUD_THICK / 2)     # 0 at the base, 1 at the top
    profile = S.mth(nt, "MULTIPLY", S.map_range(nt, u, 0.0, 0.15), S.mth(nt, "POWER", S.map_range(nt, u, 1.0, 0.25), 0.8))
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.0009, 0.0009, 0.0022)
    nt.links.new(geo.outputs["Position"], mp.inputs["Vector"])
    big = S.noise(nt, mp.outputs[0], 1.0, 4, 0.55)
    mp2 = nt.nodes.new("ShaderNodeMapping"); mp2.inputs["Scale"].default_value = (0.006, 0.006, 0.009)
    nt.links.new(geo.outputs["Position"], mp2.inputs["Vector"])
    fine = S.noise(nt, mp2.outputs[0], 1.0, 5, 0.6)
    shape = S.mth(nt, "ADD", big.outputs[0], S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", fine.outputs[0], 0.5), 0.35))
    cover = S.map_range(nt, S.mth(nt, "SUBTRACT", shape, S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", 1.0, profile), 0.3)), 0.48, 0.6)
    # the punched hole: clear round the flight line, widening with the time since the rocket passed
    hole_r = nt.nodes.new("ShaderNodeValue"); hole_r.name = "HoleR"; hole_r.outputs[0].default_value = 0.0
    dx = S.mth(nt, "SUBTRACT", sep.outputs["X"], x_c); dy = sep.outputs["Y"]
    d = S.mth(nt, "SQRT", S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", dx, dx), S.mth(nt, "MULTIPLY", dy, dy)))
    hole = S.mth(nt, "DIVIDE", d, S.mth(nt, "MAXIMUM", hole_r.outputs[0], 0.01))
    keep = S.map_range(nt, hole, 0.6, 1.3)
    # fades out 12-20 km from the crossing (into the flat cloud sheet beyond), so the deck has no
    # visible edge on the horizon (a 9 km box showed as hard steps there)
    keep = S.mth(nt, "MULTIPLY", keep, S.map_range(nt, d, 20000.0, 12000.0))
    dens = S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", cover, keep), 0.05)
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    for nm in ("Density Attribute", "Temperature Attribute"):
        if nm in vol.inputs:
            vol.inputs[nm].default_value = ""
    nt.links.new(dens, vol.inputs["Density"])
    vol.inputs["Color"].default_value = (0.97, 0.95, 0.96, 1)
    vol.inputs["Anisotropy"].default_value = 0.5
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x_c, 0.0, CLOUD_Z))
    o = bpy.context.object; o.name = "CloudDeck"; o.scale = (40000.0, 40000.0, CLOUD_THICK)
    o.data.materials.append(m); o.visible_shadow = False; o.hide_render = True
    o["tt_cross"] = tt_cross
    print(f"CLOUD DECK at {CLOUD_Z:.0f} m, crossed {tt_cross:.1f} s after liftoff, {x_c:.0f} m east")
    return o


def update_cloud_deck(o, tt_now, show):
    o.hide_render = not show
    if show:
        age = max(0.0, tt_now - o["tt_cross"])
        o.data.materials[0].node_tree.nodes["HoleR"].outputs[0].default_value = 0.0 if tt_now < o["tt_cross"] - 0.5 else 14.0 + 22.0 * age


# ---------------------------------------------------------------- the cameras of part 2
def _rocket_point(E, z0, t, local):
    return rocket_matrix(z0, t - E.LIFTOFF_T) @ Vector(local)


def cam_onboard_a(E, S, u, t):
    """Fixed to the core under the intertank, just off its front, looking straight down its side;
    a slight vibration (a few millimetres, fast), no shake."""
    z0 = E.CTX_Z0
    wob = Vector((0.006 * math.sin(t * 71.0), 0.004 * math.sin(t * 53.0 + 1.0), 0.0))
    loc = _rocket_point(E, z0, t, Vector((0.0, -5.0, 52.0)) + wob)
    aim = _rocket_point(E, z0, t, (0.0, -6.4, 0.0))
    return loc, aim, 14.0, 0.6


def cam_tower(E, S, u, t):
    """On the tower's top level, 25 m from the rocket, panning up with its engines."""
    z0 = E.CTX_Z0
    loc = Vector((-15.0, 17.5, 108.0))
    base = _rocket_point(E, z0, t, (0.0, 0.0, 0.0))
    aim = Vector((base.x, base.y, max(base.z + 16.0, 96.0 + 30.0 * u)))
    return loc, aim, 35.0, 0.55


def cam_long(E, S, u, t):
    """3 km south-west, 30 m up, tracking the rocket smoothly with a long lens."""
    z0 = E.CTX_Z0
    loc = Vector((-900.0, -2860.0, 30.0))
    aim = _rocket_point(E, z0, t, (0.0, 0.0, 10.0))
    return loc, aim, 300.0, 0.9


def cam_clouds(E, S, u, t):
    """Just above the cloud layer, 1.5 km to the side of where the rocket crosses it, tilting up."""
    x_c, _, _ = path(float(np.interp(CLOUD_Z, _Z, _TT)))
    loc = Vector((x_c - 300.0, -1500.0, CLOUD_Z + CLOUD_THICK / 2 + 120.0))
    aim = _rocket_point(E, E.CTX_Z0, t, (0.0, 0.0, 20.0))
    return loc, aim, 70.0, 1.0


def cam_chase(E, S, u, t):
    """Chasing 4 km away and a little below, so the rocket stands against the darkening sky."""
    p = _rocket_point(E, E.CTX_Z0, t, (0.0, 0.0, 0.0))
    return p + Vector((-1200.0, -3700.0, -900.0)), p + Vector((0.0, 0.0, 40.0)), 135.0, 1.0
