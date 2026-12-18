"""The full edit: the beat grid, the shots and their cameras, and what happens when.

Used by scene.py with  --edit FIRST,LAST  (video frames, 30 a second).

Two clocks:
- VIDEO frames are what gets rendered: 30 a second, every cut on a beat of the song (BPM below is
  the one constant all the times come from).
- STORY time is what happens in the world, in seconds from the first engine lighting. The world
  (rocket, arms, lights, simulated smoke) is animated at STORY_FPS = 60 frames a second, so that
  half-speed slow motion still shows a new simulation frame on every video frame. Each video frame
  simply looks at the world at one story time; a shot's "speed" says how fast story time runs.
Because the camera is set afresh for every video frame, shots can overlap or jump in story time.
"""
import ast, bpy, bmesh, math, os, time
import numpy as np
from mathutils import Vector, Matrix
import climb
import space
import pit
import pad_detail

BPM = 150.0                    # stand-in until the real song's tempo is measured
FPS_OUT = 30
STORY_FPS = 60
BEAT = 60.0 / BPM
G = 9.81

# The person's ask: "way slower ... each engine gets its own cold start ... poof, poof, poof, boom".
# The four RS-25s light one at a time, 7 beats (2.8 s) apart, each a cold start (sparks, a flash,
# a burst of white vapour, the flame catching orange, then the blue plume settling). Then the
# boosters BOOM 7 beats after the last. (Cinematic licence: the real stagger is a fraction of a second.)
ENGINE_GAP = 7                                 # beats between engines
ENGINE_T = [(2 + ENGINE_GAP * i) * BEAT for i in range(4)]   # 0.8, 3.6, 6.4, 9.2 s: the first inside 1 s
ENGINE_ORDER = (0, 2, 3, 1)                    # which engine lights each time: front left, front
                                               # right, back right, back left (as the shots show them)
POOF_LEN = 0.35                                # seconds the cold-start burst of vapour pours out
DELUGE_T = 17.5 * BEAT                         # the water comes on between the third and fourth engine
SRB_T = (2 + 4 * ENGINE_GAP) * BEAT            # both boosters light on the drop (beat 30, 12.0 s)
LIFTOFF_T = SRB_T + 0.07
LIFT_ACC = 5.5                                 # m/s2
DOM_LO, DOM_HI = (-125.0, -85.0, 0.0), (125.0, 85.0, 96.0)   # the bigger box the smoke is simulated in
TAG = "MACHINES AT FULL POWER #3"
TAG_LINES = "MACHINES AT\nFULL POWER #3"
CTX = {}
CTX_Z0 = 0.0                                   # the rocket's starting height (set by scene.py once it is built)


def engine_time(i):
    return ENGINE_T[ENGINE_ORDER.index(i)]


def rise(t):
    """Height climbed (m) at story time t: 0.5 * LIFT_ACC * tt^2 off the pad, then the ascent in climb.py."""
    return climb.path(max(0.0, t - LIFTOFF_T))[1]


def story_frame(t):
    return int(round(t * STORY_FPS)) + 1


def _fcurves(action):
    """An action's F-curves (Blender 5 keeps them in layers, strips and channel bags)."""
    if hasattr(action, "layers") and len(action.layers):
        return [fc for layer in action.layers for strip in layer.strips
                for bag in strip.channelbags for fc in bag.fcurves]
    return list(getattr(action, "fcurves", []))


def beat_frame(b):
    return int(round(b * BEAT * FPS_OUT)) + 1


def ease(u):
    u = min(1.0, max(0.0, u))
    return u * u * (3 - 2 * u)


# ---------------------------------------------------------------- the shots
# Each camera function gets u (0 at the shot's first frame, towards 1 at its end) and the story
# time t, and returns (where the camera is, what it looks at, lens in mm, exposure multiplier).
def cam_boom1(S, u, t):
    # engine 1 (front left), from the deck corner; pushing in all through the shot
    loc, aim = Vector((-34.0, -46.0, 16.4)), Vector((-2.3, -1.9, 17.9))
    return loc + (aim - loc).normalized() * 9.0 * u, aim, 105.0, 0.5


def cam_boom2(S, u, t):
    # engine 2 (front right), same line of sight, closer and longer lens
    loc, aim = Vector((-34.0, -46.0, 16.4)), Vector((2.3, -1.9, 17.9))
    return loc + (Vector((-2.3, -1.9, 17.9)) - loc).normalized() * (6.0 + 6.0 * u), aim, 150.0, 0.5


def cam_boom3(S, u, t):
    # under the bells, looking up at the first engine's plume settling
    return Vector((5.5, -12.5, 15.0 + 0.8 * u)), Vector((1.0, 0.6, 18.5)), 60.0, 0.45


def cam_boom4(S, u, t):
    # the wait: all four burning, seen from above the front of the deck and looking down into the
    # exhaust hole, so the flames show their full length; easing back. (From front-on at deck
    # height the deck's front edge hid everything more than 2 m below the nozzles: ray tests show
    # this spot sees each plume from 2 m to 9-11 m down.)
    aim = Vector((0.0, 0.0, 13.5))
    loc = Vector((6.0, -13.0, 30.0))
    return loc + (loc - aim).normalized() * 3.0 * ease(u), aim, 55.0, 0.5


def cam_boom4_deck(S, u, t):
    # the wait, the earlier way: front-on at deck height, all four burning, easing back
    return Vector((0.0, -36.0 - 4.0 * ease(u), 17.6)), Vector((0.0, 0.0, 17.9)), 85.0, 0.5


# Which view the wait uses: "hole" (from above, down into the exhaust hole) or "deck" (front-on
# at deck height, the fallback High Command set: if the hole view still reads as a flat glow, the
# deck view with the long plumes is final). SLS_WAIT=hole|deck overrides it, for test stills only.
WAIT_VIEW = "hole"


def cam_e3(S, u, t):
    # engine 3 (back right), seen in the gap between the front right bell and the right booster,
    # from low on the deck; pushing in slowly. (From the deck corner the booster's posts hid it.)
    # (a little darker and tilted up a touch: the pale deck edge in front filled the lower third)
    loc, aim = Vector((4.2, -15.0, 15.3)), Vector((3.0, 1.9, 18.2))
    return loc + (aim - loc).normalized() * 3.0 * u, aim, 45.0, 0.38


def cam_e4(S, u, t):
    # engine 4 (back left), past the front left bell, low on the deck, trucking slowly right
    loc = Vector((-24.0 + 2.5 * u, -30.0, 15.6))
    return loc, Vector((-2.3 + 0.6 * u, 1.9, 18.2)), 70.0, 0.5


def cam_vapour(S, u, t):
    return Vector((-40.0, -45.0, 66.0 - 6.0 * u)), Vector((0.0, 0.0, 62.0 - 5.0 * u)), 85.0, 0.8


def _wide(S, push, lift):
    loc0 = Vector(S.CAM_LOC)
    toward = Vector((-loc0.x, -loc0.y, 0.0)).normalized()
    return loc0 + toward * push, Vector(S.CAM_AIM) + Vector((0, 0, lift)), S.CAM_LENS, 1.0


def cam_deluge(S, u, t):
    return _wide(S, 6.0 * u, 0.0)


def cam_drop(S, u, t):
    loc, aim, lens, _ = _wide(S, 6.0 + 8.0 * u, 0.5 * rise(t))
    return loc, aim, lens, 1.0 - 0.3 * ease((t - SRB_T) / 0.5)        # stop down a little as the fire comes up


def cam_liftoff_low(S, u, t):
    # 72 m south of the pad, almost on the ground, looking steeply up. The camera tilts up more
    # slowly than the rocket climbs, so the rocket rises through the frame on its flames.
    return Vector((-10.0, -72.0, 1.8)), Vector((0.0, 0.0, 30.0 + 0.55 * rise(t) + 8.0 * ease(u))), 24.0, 0.42


SHOTS = [
    # beats, speed (story seconds per video second), camera
    # real time from the first frame to the drop; each engine's poof lands 2 beats into its own shot
    {"name": "poof 1", "beats": 4, "speed": lambda u: 1.0, "cam": cam_boom1},
    {"name": "settle 1", "beats": 3, "speed": lambda u: 1.0, "cam": cam_boom3},
    {"name": "poof 2", "beats": 4, "speed": lambda u: 1.0, "cam": cam_boom2},
    {"name": "vapour", "beats": 3, "speed": lambda u: 1.0, "cam": cam_vapour},
    {"name": "poof 3", "beats": 4, "speed": lambda u: 1.0, "cam": cam_e3},
    {"name": "deluge", "beats": 3, "speed": lambda u: 1.0, "cam": cam_deluge},
    # "mist": how thick the deluge mist looks in this shot, "spray": the share of the water drops
    # drawn (close-ups at deck level look through all of it, which whited them out)
    {"name": "poof 4", "beats": 4, "speed": lambda u: 1.0, "cam": cam_e4, "mist": 0.12, "spray": 0.04,
     "view": lambda S, t: {"bubble": (8.0, 22.0)}},
    # the wait: a clear tunnel from the camera to the bottom of the hole, fire included ("fire":
    # the simulated fire in the trench glowed a flat peach and hid the flames), steam at the sides;
    # "plume" 1 = the full-length flames with their row of shock diamonds; "soot": a black, matte
    # hole behind them; no ice and no deluge drops (seen from above they fall toward the lens,
    # cannot streak, and read as pale paper flakes)
    {"name": "the wait", "beats": 5, "speed": lambda u: 1.0, "cam": cam_boom4, "mist": 0.0, "spray": 0.0,
     "plume": 1.0, "soot": 0.9, "ice": {"keep": 0.0}, "pit": True,      # "pit": the pit's detail (pit.py)
     "view": lambda S, t: {"to": (0.0, 0.0, -1.0), "r": 7.0, "soft": 8.0, "bubble": (8.0, 20.0), "fire": 1.0}}
    if os.environ.get("SLS_WAIT", WAIT_VIEW) == "hole" else
    # the deck view: the deck hides the flames' lower part, so only their top 2-3 m shows, but at
    # full "Long" strength with the diamonds; ice seen from the side streaks, so it stays, fewer and
    # smaller, without the big sheets; no deluge drops (they were the paper flakes)
    {"name": "the wait", "beats": 5, "speed": lambda u: 1.0, "cam": cam_boom4_deck, "mist": 0.0, "spray": 0.0,
     "plume": 1.0, "ice": {"keep": 0.3, "scale": 0.4, "sheets": False, "blur": 2.0},
     "view": lambda S, t: {"to": (0.0, 0.0, 15.5), "r": 6.0, "soft": 8.0, "bubble": (8.0, 24.0)}},
    # "view": the smoke is kept out of a tunnel from the camera to a point ("to", radius "r", soft
    # edge "soft"), out of a bubble round the camera ("bubble": gone nearer than the first
    # distance, full from the second) and thinned away above a height ("ceiling": full below the
    # first height, gone above the second), see mat_smoke in scene.py
    {"name": "the drop", "beats": 4, "speed": lambda u: 0.5, "cam": cam_drop,
     "view": lambda S, t: {"to": (0.0, -6.0, S.DECK_Z + 3.0), "r": 10.0, "soft": 30.0}},
    # the cut skips half a second of story, and the speed ramps up to real time, so the climb shows
    {"name": "liftoff from below", "beats": 4, "t0": SRB_T + 1.3, "speed": lambda u: 0.6 + 0.4 * ease(u / 0.6), "cam": cam_liftoff_low,
     "view": lambda S, t: {"to": (0.0, 0.0, 24.0 + rise(t)), "r": 26.0, "soft": 24.0, "bubble": (55.0, 100.0),
                               "ceiling": (40.0, 72.0)}},        # no smoke overhead: clear dusk sky above the steam
    # ---- part 2, the climb (climb.py). "climb": these use the coarse simulation of the whole pad
    # cloud and the trail; "haze": how far the land fades (high views need it far); "deck": the
    # cloud layer volume is shown. Each shot picks its own moment ("t0") and speed.
    {"name": "onboard a", "beats": 4, "t0": LIFTOFF_T + 3.0, "speed": lambda u: 3.0, "cam": lambda S, u, t: climb.cam_onboard_a(_E(), S, u, t),
     "climb": True,
     # close to the coarse cloud the usual firm edge showed as hard cut-outs against the dark
     # ground; here thin smoke turns solid gradually, so the cloud stays soft white
     "view": lambda S, t: {"solid": (0.0, 0.5)}},
    {"name": "tower fly-by", "beats": 4, "t0": LIFTOFF_T + 4.3, "speed": lambda u: 0.5 + 12.0 * abs(u - 0.45) ** 1.5,
     "cam": lambda S, u, t: climb.cam_tower(_E(), S, u, t), "climb": True,
     # from the tower the lightning wire overhead cuts across the sky above the rocket as a bright line
     "camhide": ("LightningWires",),
     # the camera sits in the real cloud, round the hot exhaust gas: without a clear way to the
     # rocket, fire included ("fire"), the shot glowed all white
     "view": lambda S, t: {"to": (0.0, 0.0, 30.0 + rise(t)), "r": 22.0, "soft": 20.0, "bubble": (20.0, 60.0),
                           "solid": (0.0, 0.5), "fire": 1.0}},
    {"name": "long view", "beats": 4, "t0": LIFTOFF_T + 10.0, "speed": lambda u: 3.75, "cam": lambda S, u, t: climb.cam_long(_E(), S, u, t),
     "climb": True, "haze": 20000.0,
     "view": lambda S, t: {"solid": (0.0, 0.5)}},       # soft, not hard cotton-ball lumps
    # (starts with the whole rocket still under the layer; it bursts out of the top at about u = 0.6)
    {"name": "through the clouds", "beats": 4, "t0": LIFTOFF_T + 37.0, "speed": lambda u: 3.0,
     "cam": lambda S, u, t: climb.cam_clouds(_E(), S, u, t), "climb": True, "haze": 40000.0, "deck": True},
    {"name": "darkening sky", "beats": 4, "t0": LIFTOFF_T + 70.0, "speed": lambda u: 18.75,
     "cam": lambda S, u, t: climb.cam_chase(_E(), S, u, t), "climb": True, "haze": 40000.0},
    # ---- part 3, space (space.py): 14 beats, video frames 697-864. "space": the ground is hidden
    # and the real-sized Earth shown; the boosters burn out and separate (SEP_TT, 126 s after
    # liftoff, about 46 km up). Shot 18 is the one rendered in both Cycles and EEVEE to compare.
    {"name": "onboard c", "beats": 3, "t0": LIFTOFF_T + space.SEP_TT - 10.0, "speed": lambda u: 6.0,
     "cam": lambda S, u, t: space.cam_onboard_c(_E(), S, u, t), "space": True},
    # the motors fire on the beat after the cut (0.8 s of story in at 2x)
    {"name": "separation onboard", "beats": 3, "t0": LIFTOFF_T + space.SEP_TT - 0.8, "speed": lambda u: 2.0,
     "cam": lambda S, u, t: space.cam_sep_onboard(_E(), S, u, t), "space": True},
    {"name": "separation outside", "beats": 4, "t0": LIFTOFF_T + space.SEP_TT + 1.4, "speed": lambda u: 2.5,
     "cam": lambda S, u, t: space.cam_sep_outside(_E(), S, u, t), "space": True},
    # speeding up, so the core shrinks to a blue star; then the cut back to shot 1 closes the loop
    {"name": "booster's view", "beats": 4, "t0": LIFTOFF_T + space.SEP_TT + 5.5, "speed": lambda u: 3.0 + 9.0 * ease(u),
     "cam": lambda S, u, t: space.cam_booster(_E(), S, u, t), "space": True,
     # the camera rides 7 m off this booster: late in the shot its tumble swings the booster's dark
     # side into the top of the frame as a flat slab, so the camera does not see it (shadows stay)
     "camhide": ("BoosterR",), "star": True},
]


def _E():
    import sys
    return sys.modules[__name__]


def timeline():
    """For every video frame: (shot number, u, story time)."""
    out, t, b = {}, 0.0, 0
    for k, sh in enumerate(SHOTS):
        f0, f1 = beat_frame(b), beat_frame(b + sh["beats"])
        if "t0" in sh:
            t = sh["t0"]
        for i in range(f1 - f0):
            u = i / (f1 - f0)
            out[f0 + i] = (k, u, t)
            t += sh["speed"](u) / FPS_OUT
        b += sh["beats"]
    return out


def story_frames():
    """Story frames the world is animated over (all shots)."""
    return story_frame(max(t for _, _, t in timeline().values())) + 2


def sim_frames():
    """Story frames the fine pad simulation covers: only the shots that use it (part 1)."""
    return story_frame(max(t for k, _, t in timeline().values()
                           if not (SHOTS[k].get("climb") or SHOTS[k].get("space")))) + 2


# ---------------------------------------------------------------- simulation sources
def sources(S, dom, info, ez):
    """Much more smoke than the launch test. Before the boosters: each engine's exhaust as it
    lights, and steam once the deluge water is on. From the drop: the two boosters, burning exhaust
    out of the trench ends, and great volumes of steam pushed out all round the launcher's base,
    hot enough to billow up past the platform. Start frames are story frames (60 a second)."""
    d = dom.modifiers["Fluid"].domain_settings
    d.vorticity = 0.75           # more curl, for puffier clouds
    f = story_frame
    srb = f(SRB_T)
    # Before the drop there is very little: hydrogen exhaust is thin, and the pad must stay in view.
    for i, (x, y) in enumerate(info["engines"]):
        t0 = engine_time(i)
        # the steady exhaust is thinner than when the engines ran 3 s before the boosters: over
        # 11 s it piled up until the deck-level close-ups were solid grey
        S.emitter(f"FlowEngine{i}", (1.4, 2.2), (x, y, ez), "BOTH", 0.045, 0.3, 1.0, (0, 0, -65), start=f(t0))
        # the cold start: one thick burst of white vapour out of the bell, pushed outward all round
        # as well as down, so it blooms round the nozzle before the exhaust settles
        o = S.emitter(f"FlowPoof{i}", (1.9, 2.6), (x, y, ez + 0.5), "SMOKE", 0.7, 0.0, 0.6, (0, 0, -18), start=f(t0))
        fs = o.modifiers["Fluid"].flow_settings
        fs.velocity_normal = 9.0
        fs.use_inflow = False; fs.keyframe_insert("use_inflow", frame=f(t0 + POOF_LEN))
    bx, by = info["booster_x"], info["booster_y"]
    for sx in (-1, 1):
        S.emitter(f"FlowSRB{sx}", (1.9, 2.4), (sx * bx, by, ez), "BOTH", 0.7, 1.0, 2.5, (0, 0, -85), start=srb)
        # the deluge water flashing to steam: low, white, hugging the ground at the trench ends
        S.emitter(f"FlowSteamB{sx}", (4, 8, 3.5), (sx * 24, 1.0, 2.4), "SMOKE", 0.5, 0.0, 0.35, (sx * 12, 4, 1),
                  start=f(max(DELUGE_T + 0.5, SRB_T - 1.1)), box=True)   # as long before the drop as it always was
        # from the drop: burning exhaust on the near half of each trench end...
        S.emitter(f"FlowFire{sx}", (4, 9, 4.5), (sx * 19, -3.0, 2.6), "BOTH", 0.3, 1.0, 2.5, (sx * 50, -3, 5),
                  start=srb + 6, box=True)
        # ...and steam beyond it in three bursts of different size, speed and moment, so the cloud
        # comes out in puffs and not as one flat sheet. They all lean away from the camera (+y),
        # as if a light wind blew from behind it, which keeps the air between camera and rocket clear.
        for j, (y, size, vel, temp, delay) in enumerate(((-5.0, (7, 7, 6.0), (36, 6, 7), 1.3, 4),
                                                           (4.0, (8, 8, 7.0), (30, 12, 9), 1.5, 9),
                                                           (11.0, (7, 8, 6.0), (24, 16, 6), 1.2, 15))):
            S.emitter(f"FlowSteamC{sx}{j}", size, (sx * 33, y, 4.2), "SMOKE", 1.0, 0.0, temp,
                      (sx * vel[0], vel[1], vel[2]), start=srb + delay, box=True)
        # further out, two hot sources feed a rising puffy column at each side
        for j, (x, y, up, delay) in enumerate(((54, 6, 15, 22), (66, 20, 12, 34))):
            S.emitter(f"FlowColumn{sx}{j}", (11, 11, 6.0), (sx * x, y, 6.0), "SMOKE", 1.0, 0.0, 1.8,
                      (sx * 6, 5, up), start=srb + delay, box=True)


# ---------------------------------------------------------------- cold vapour
def mat_vapour(S, name, r_skin, r_out, z_top, z_len, amount, z_centre):
    """White cold vapour clinging to the rocket and sliding down it: wisps of noise that scroll
    downward, thickest at the skin and just under where it vents, gone a few metres out."""
    m, nt, out = S.node_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
    x, y = sep.outputs["X"], sep.outputs["Y"]
    z = S.mth(nt, "ADD", sep.outputs["Z"], z_centre)          # height on the rocket, not on this cylinder
    r = S.mth(nt, "SQRT", S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", x, x), S.mth(nt, "MULTIPLY", y, y)))
    flow = nt.nodes.new("ShaderNodeValue"); flow.name = "Flow"
    level = nt.nodes.new("ShaderNodeValue"); level.name = "Vent"; level.outputs[0].default_value = 1.0
    vec = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(S.mth(nt, "MULTIPLY", S.mth(nt, "DIVIDE", x, r), 2.4), vec.inputs[0])
    nt.links.new(S.mth(nt, "MULTIPLY", S.mth(nt, "DIVIDE", y, r), 2.4), vec.inputs[1])
    nt.links.new(S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", z, 0.11), flow.outputs[0]), vec.inputs[2])
    n = S.noise(nt, vec.outputs[0], 1.0, 5, 0.6, "4D")
    nt.links.new(S.mth(nt, "MULTIPLY", flow.outputs[0], 0.35), n.inputs["W"])
    wisp = S.map_range(nt, n.outputs[0], 0.50, 0.80)
    near = S.mth(nt, "POWER", S.map_range(nt, r, r_skin, r_out, 1.0, 0.0), 1.6)
    below = S.mth(nt, "MULTIPLY", S.map_range(nt, z, z_top - z_len, z_top, 0.0, 1.0), S.map_range(nt, z, z_top + 1.5, z_top, 0.0, 1.0))
    dens = S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", wisp, near), S.mth(nt, "MULTIPLY", below, level.outputs[0]))
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    for nm in ("Density Attribute", "Temperature Attribute"):
        if nm in vol.inputs:
            vol.inputs[nm].default_value = ""
    nt.links.new(S.mth(nt, "MULTIPLY", dens, amount), vol.inputs["Density"])
    vol.inputs["Color"].default_value = (0.95, 0.96, 0.98, 1)
    vol.inputs["Anisotropy"].default_value = 0.3
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    return m


def build_vapour(S, rocket):
    mats = []
    for name, r_skin, r_out, z_top, z_len, amount in (("VapourCore", 4.2, 7.0, 62.0, 46.0, 0.16),
                                                       ("VapourUpper", 2.8, 5.0, 82.0, 17.0, 0.18)):
        centre = z_top - z_len / 2 + 1.0
        m = mat_vapour(S, name, r_skin, r_out, z_top, z_len, amount, centre)
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r_out, depth=z_len + 2.0, location=(0, 0, centre))
        o = bpy.context.object; o.name = name; o.data.materials.append(m)
        o.parent = rocket; o.visible_shadow = False
        mats.append(m)
    return mats


def build_vents(S):
    """Thin white vapour venting before ignition: a plume rising and drifting from a stack on top
    of each propellant sphere, and cold vapour pouring down from where each umbilical hose meets
    the rocket. One small fog cylinder each, shaped by noise in its own coordinates; "Vent" (0 to 1)
    turns them all on and off, "Flow" moves the wisps along."""
    m, nt, out = S.node_mat("VentPuff")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
    x, y, z = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]
    u = S.map_range(nt, z, -1.0, 1.0, 0.0, 1.0)                      # 0 at the vent, 1 at the far end
    r = S.mth(nt, "SQRT", S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", x, x), S.mth(nt, "MULTIPLY", y, y)))
    width = S.mth(nt, "ADD", 0.18, S.mth(nt, "MULTIPLY", u, 0.8))     # narrow at the vent, spreading out
    core = S.mth(nt, "POWER", S.mth(nt, "MAXIMUM", S.mth(nt, "SUBTRACT", 1.0, S.mth(nt, "DIVIDE", r, width)), 0.0), 1.3)
    level = nt.nodes.new("ShaderNodeValue"); level.name = "Vent"; level.outputs[0].default_value = 1.0
    flow = nt.nodes.new("ShaderNodeValue"); flow.name = "Flow"
    vec = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(S.mth(nt, "MULTIPLY", x, 1.6), vec.inputs[0]); nt.links.new(S.mth(nt, "MULTIPLY", y, 1.6), vec.inputs[1])
    nt.links.new(S.mth(nt, "SUBTRACT", S.mth(nt, "MULTIPLY", z, 1.4), flow.outputs[0]), vec.inputs[2])
    n = S.noise(nt, vec.outputs[0], 1.6, 5, 0.6, "4D")
    nt.links.new(S.mth(nt, "MULTIPLY", flow.outputs[0], 0.3), n.inputs["W"])
    wisp = S.map_range(nt, n.outputs[0], 0.42, 0.72)
    fade = S.mth(nt, "MULTIPLY", S.map_range(nt, u, 0.0, 0.08), S.map_range(nt, u, 1.0, 0.45))
    dens = S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", core, wisp), S.mth(nt, "MULTIPLY", fade, level.outputs[0]))
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    for nm in ("Density Attribute", "Temperature Attribute"):
        if nm in vol.inputs:
            vol.inputs[nm].default_value = ""
    nt.links.new(S.mth(nt, "MULTIPLY", dens, 0.9), vol.inputs["Density"])
    vol.inputs["Color"].default_value = (0.95, 0.96, 0.99, 1)
    vol.inputs["Anisotropy"].default_value = 0.3
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    made = []

    def plume(name, base, length, radius, down, lean):
        # the cylinder runs from the vent (local z = -1) to the far end (z = +1)
        direction = Vector((lean[0], lean[1], -1.0 if down else 1.0)).normalized()
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=1.0, depth=2.0,
                                            location=Vector(base) + direction * (length / 2))
        o = bpy.context.object; o.name = name
        o.rotation_mode = "QUATERNION"; o.rotation_quaternion = direction.to_track_quat("Z", "Y")
        o.scale = (radius, radius, length / 2)
        o.data.materials.append(m); o.visible_shadow = False
        made.append(o)

    for i, sph in enumerate(o for o in bpy.data.objects if o.name.startswith("PropellantSphere")):
        top = sph.matrix_world.translation + Vector((0, 0, sph.dimensions.z / 2 + 2.0))
        plume(f"VentSphere{i}", top, 26.0, 7.0, False, (0.35, 0.15))
    for o in [o for o in bpy.data.objects if o.name.startswith("Hose")]:
        corners = [o.matrix_world @ Vector(c) for c in o.bound_box]
        near = min(corners, key=lambda p: p.x * p.x + p.y * p.y)        # the end at the rocket
        plume(f"Vent{o.name}", near, 9.0, 2.0, True, (near.x * 0.04, near.y * 0.04))
    print(f"VENTS {len(made)}")
    return m


def build_poofs(S, rocket, info):
    """The close-up half of each engine's cold start: a ring of thick white vapour that blooms out
    of the bell's mouth, lit orange for a moment as the flame catches, then thins, frays and sinks.
    (The simulation carries the big, slow part of the same burst; this gives the crisp first second
    that a 1 m simulation grid cannot.) One fog ball per engine, in its own material:
    "Puff" is its age (0 to 1), "Amount" its thickness, "Glow" the orange light of the flame in it."""
    made = []
    z_exit = rocket.location.z + 0.1
    for i, (x, y) in enumerate(info["engines"]):
        m, nt, out = S.node_mat(f"Poof{i}")
        tc = nt.nodes.new("ShaderNodeTexCoord")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs[0])
        px, py, pz = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]
        age = nt.nodes.new("ShaderNodeValue"); age.name = "Puff"
        amount = nt.nodes.new("ShaderNodeValue"); amount.name = "Amount"
        glow = nt.nodes.new("ShaderNodeValue"); glow.name = "Glow"
        rxy = S.mth(nt, "SQRT", S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", px, px), S.mth(nt, "MULTIPLY", py, py)))
        # a fat smoke ring (the vortex a burst leaves a nozzle as) round a thinner filled middle
        dr = S.mth(nt, "SUBTRACT", rxy, 0.55)
        d2 = S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", dr, dr), S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", pz, pz), 1.6))
        ring = S.mth(nt, "POWER", S.map_range(nt, d2, 0.22, 0.0), 1.4)
        r3 = S.mth(nt, "SQRT", S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", rxy, rxy), S.mth(nt, "MULTIPLY", pz, pz)))
        # (the filled middle is thin: when it was thicker the ball filled the frame evenly, a grey wall)
        fill = S.mth(nt, "MULTIPLY", S.map_range(nt, r3, 0.95, 0.25), 0.15)
        shape = S.mth(nt, "MAXIMUM", ring, fill)
        mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (3.0, 3.0, 3.0)
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        n = S.noise(nt, mp.outputs[0], 1.0, 6, 0.62, "4D")
        nt.links.new(S.mth(nt, "MULTIPLY", age.outputs[0], 1.8), n.inputs["W"])
        # big billows: a coarse noise breaks the ring into separate lumps with clear air between
        mp2 = nt.nodes.new("ShaderNodeMapping"); mp2.inputs["Scale"].default_value = (1.1, 1.1, 1.4)
        nt.links.new(tc.outputs["Object"], mp2.inputs["Vector"])
        n2 = S.noise(nt, mp2.outputs[0], 1.0, 2, 0.5, "4D")
        nt.links.new(S.mth(nt, "ADD", S.mth(nt, "MULTIPLY", age.outputs[0], 0.9), 3.7), n2.inputs["W"])
        lumps = S.map_range(nt, n2.outputs[0], 0.38, 0.62)
        # frays more as it ages: the threshold climbs, so only the thick knots are left at the end;
        # the steep ramp gives the billows hard-ish edges and dark gaps rather than an even haze
        lo = S.mth(nt, "ADD", 0.40, S.mth(nt, "MULTIPLY", age.outputs[0], 0.2))
        wisp = S.mth(nt, "DIVIDE", S.mth(nt, "MAXIMUM", S.mth(nt, "SUBTRACT", n.outputs[0], lo), 0.0), 0.2)
        dens = S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", S.mth(nt, "MINIMUM", wisp, 1.0), lumps), shape)
        vol = nt.nodes.new("ShaderNodeVolumePrincipled")
        for nm in ("Density Attribute", "Temperature Attribute"):
            if nm in vol.inputs:
                vol.inputs[nm].default_value = ""
        nt.links.new(S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", dens, amount.outputs[0]), 2.0), vol.inputs["Density"])
        vol.inputs["Color"].default_value = (0.95, 0.96, 1.0, 1)
        vol.inputs["Anisotropy"].default_value = 0.3
        vol.inputs["Emission Color"].default_value = (1.0, 0.48, 0.16, 1)
        nt.links.new(S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", dens, glow.outputs[0]), amount.outputs[0]),
                     vol.inputs["Emission Strength"])
        nt.links.new(vol.outputs[0], out.inputs["Volume"])
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(x, y, z_exit - 0.6))
        o = bpy.context.object; o.name = f"Poof{i}"; o.data.materials.append(m)
        o.visible_shadow = False
        t0 = engine_time(i)
        for t, s, dz in ((t0 - 0.02, 0.4, -0.6), (t0 + 0.08, 1.9, -0.9), (t0 + 0.5, 4.2, -1.6), (t0 + 1.8, 6.5, -3.0)):
            o.scale = (s, s, s * 0.75); o.location.z = z_exit + dz
            o.keyframe_insert("scale", frame=story_frame(t)); o.keyframe_insert("location", index=2, frame=story_frame(t))
        for t, hide in ((t0 - 0.05, True), (t0 - 0.02, False), (t0 + 2.0, False), (t0 + 2.05, True)):
            o.hide_render = hide; o.keyframe_insert("hide_render", frame=story_frame(t))
        key(age.outputs[0], ((t0, 0.0), (t0 + 2.0, 1.0)))
        key(amount.outputs[0], ((t0 - 0.02, 0.0), (t0 + 0.05, 1.0), (t0 + 0.6, 0.75), (t0 + 2.0, 0.0)))
        key(glow.outputs[0], ((t0 - 0.02, 0.0), (t0 + 0.04, 1.6), (t0 + 0.25, 0.6), (t0 + 0.7, 0.0)))
        made.append(o)
    print(f"POOFS {len(made)}")
    return made


def soot_hole():
    """A "Soot" value (0 to 1, set per shot) on the flame deflector and the trench: at 1 they are
    soot-black and matte. The wait looks straight down into the hole, where the pale wet concrete,
    lit by the floodlight and mirroring the lit core stage, washed the blue flames out."""
    for name in ("DeflectorConcrete", "TrenchConcrete"):
        m = bpy.data.materials.get(name)
        if not m or "Soot" in m.node_tree.nodes:
            continue
        nt = m.node_tree
        out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
        if not out.inputs["Surface"].is_linked:
            continue
        src = out.inputs["Surface"].links[0].from_socket
        soot = nt.nodes.new("ShaderNodeValue"); soot.name = "Soot"; soot.outputs[0].default_value = 0.0
        black = nt.nodes.new("ShaderNodeBsdfDiffuse"); black.inputs["Color"].default_value = (0.012, 0.011, 0.010, 1)
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(soot.outputs[0], mix.inputs[0])
        nt.links.new(src, mix.inputs[1]); nt.links.new(black.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])


def build_mist(S):
    """The deluge as most of it is seen: rolling white mist and spray lying low over the deck,
    thickest where the jets land round the exhaust hole, and spilling down the launcher's sides.
    A block of fog shaped by noise that drifts; "Mist" (0 to 1) turns it on, "Flow" moves it."""
    m, nt, out = S.node_mat("DelugeMist")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(geo.outputs["Position"], sep.inputs[0])
    x, y, z = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]
    level = nt.nodes.new("ShaderNodeValue"); level.name = "Mist"; level.outputs[0].default_value = 0.0
    flow = nt.nodes.new("ShaderNodeValue"); flow.name = "Flow"
    h = S.mth(nt, "SUBTRACT", z, S.DECK_Z)
    on_deck = S.mth(nt, "MULTIPLY", S.map_range(nt, S.mth(nt, "ABSOLUTE", x), S.ML_X + 0.5, S.ML_X - 2.5),
                    S.mth(nt, "MULTIPLY", S.map_range(nt, y, S.ML_Y0 - 0.5, S.ML_Y0 + 2.5), S.map_range(nt, y, 15.0, 11.0)))
    above = S.mth(nt, "MULTIPLY", S.mth(nt, "POWER", S.map_range(nt, h, 7.5, 0.0), 1.6), S.map_range(nt, h, -0.3, 0.3))
    over = S.mth(nt, "MULTIPLY", on_deck, above)                               # lying on the deck
    spill = S.mth(nt, "MULTIPLY", S.mth(nt, "SUBTRACT", 1.0, on_deck),          # falling down the sides
                  S.mth(nt, "MULTIPLY", S.map_range(nt, h, -7.5, 1.0, 0.0, 0.8), S.map_range(nt, h, 2.5, 0.5)))
    hx = S.mth(nt, "DIVIDE", S.mth(nt, "ABSOLUTE", x), S.HOLE_X + 6.0)
    hy = S.mth(nt, "DIVIDE", S.mth(nt, "ABSOLUTE", y), S.HOLE_Y + 7.0)
    landing = S.map_range(nt, S.mth(nt, "MAXIMUM", hx, hy), 1.7, 0.7, 0.35, 1.0)
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.16, 0.16, 0.3)
    nt.links.new(geo.outputs["Position"], mp.inputs["Vector"])
    n = S.noise(nt, mp.outputs[0], 1.0, 5, 0.6, "4D")
    nt.links.new(flow.outputs[0], n.inputs["W"])
    wisp = S.map_range(nt, n.outputs[0], 0.36, 0.68)
    # "MistShot" is set per shot (not keyed): deck-level close-ups look through the whole mist box,
    # which whited them out, so they see it thinner
    per_shot = nt.nodes.new("ShaderNodeValue"); per_shot.name = "MistShot"; per_shot.outputs[0].default_value = 1.0
    dens = S.mth(nt, "MULTIPLY", S.mth(nt, "MULTIPLY", S.mth(nt, "ADD", over, spill), landing),
                 S.mth(nt, "MULTIPLY", wisp, S.mth(nt, "MULTIPLY", level.outputs[0], per_shot.outputs[0])))
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    for nm in ("Density Attribute", "Temperature Attribute"):
        if nm in vol.inputs:
            vol.inputs[nm].default_value = ""
    nt.links.new(S.mth(nt, "MULTIPLY", dens, 0.55), vol.inputs["Density"])
    vol.inputs["Color"].default_value = (0.96, 0.97, 1.0, 1)
    vol.inputs["Anisotropy"].default_value = 0.3
    own = nt.nodes.new("ShaderNodeEmission")                                   # as if lit by the pad's floodlights
    own.inputs["Color"].default_value = (0.9, 0.93, 1.0, 1)
    nt.links.new(S.mth(nt, "MULTIPLY", dens, 0.09), own.inputs["Strength"])
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(vol.outputs[0], add.inputs[0]); nt.links.new(own.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs["Volume"])
    lo = (-S.ML_X - 6.0, S.ML_Y0 - 6.0, S.DECK_Z - 8.0); hi = (S.ML_X + 6.0, 16.0, S.DECK_Z + 8.0)
    bpy.ops.mesh.primitive_cube_add(size=1, location=[(a + b) / 2 for a, b in zip(lo, hi)])
    o = bpy.context.object; o.name = "DelugeMist"; o.scale = [b - a for a, b in zip(lo, hi)]
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(m); o.visible_shadow = False
    return m


# ---------------------------------------------------------------- ice and water (worked out, not simulated)
def blob_base():
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    bm.verts.ensure_lookup_table()
    v = np.array([p.co[:] for p in bm.verts]); f = np.array([[q.index for q in face.verts] for face in bm.faces])
    bm.free()
    return v, f


def blob_mesh(name, n, base, tri, mat):
    me = bpy.data.meshes.new(name)
    me.vertices.add(n * len(base))
    f = (tri[None] + (np.arange(n) * len(base))[:, None, None]).reshape(-1, 3)
    me.loops.add(len(f) * 3); me.loops.foreach_set("vertex_index", f.reshape(-1))
    me.polygons.add(len(f))
    me.polygons.foreach_set("loop_start", np.arange(len(f)) * 3)
    me.polygons.foreach_set("loop_total", np.full(len(f), 3))
    me.update(calc_edges=True)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat)
    return o


def fall(tau, vt):
    """Distance fallen after tau seconds with air drag (vt = the speed it settles at)."""
    return vt * (tau - (vt / G) * (1 - np.exp(-G * tau / vt)))


class Ice:
    """Frost and ice shaken off the tanks, as in real launch footage: a few big flat sheets and
    chunks that tumble and catch the light, more medium pieces, and a lot of fine frost powder.
    It comes off the cold spots (the two LOX feedlines and their brackets, the intertank, the
    joints between stages), in a burst each time an engine lights and a great shower when the
    boosters light. Some sheets break into smaller pieces on the way down.
    Every piece has a time it comes loose, a place and a push; after that its path is plain
    falling with air drag, so any story time can be worked out directly, with nothing to bake."""
    BRACKETS = np.arange(11.0, 50.0, 4.4)                     # heights of the feedline brackets
    JOINTS = ((8.9, 4.3), (43.9, 4.35), (48.7, 4.35), (60.6, 4.3), (63.2, 4.3), (70.4, 2.85), (73.9, 2.95), (81.2, 2.95))

    def __init__(self, S, rocket_z0, count=2600):
        rng = np.random.default_rng(17)
        groups = [(ENGINE_T[i], 0.25, 0.08) for i in range(4)] + [(SRB_T, 0.5, 0.42), (LIFTOFF_T + 0.4, 1.8, 0.26)]
        born = np.concatenate([t0 + span * rng.uniform(0, 1, int(count * share)) ** 1.6 for t0, span, share in groups])
        n = born.size
        # where on the rocket: feedlines and brackets, intertank, stage joints, a little elsewhere
        where = rng.choice(4, n, p=(0.28, 0.27, 0.33, 0.12))
        ang = rng.uniform(0, math.tau, n); zl = rng.uniform(6.0, 62.0, n); rad = np.full(n, 4.25)
        feed = where == 0
        side = np.where(rng.uniform(0, 1, n) < 0.55, -1.0, 1.0)           # both feedlines
        ang[feed] = (side * math.pi / 2 + rng.normal(0, 0.09, n))[feed]
        at_bracket = rng.uniform(0, 1, n) < 0.6
        zl[feed] = np.where(at_bracket, rng.choice(self.BRACKETS, n) + rng.normal(0, 0.25, n), rng.uniform(10.0, 50.0, n))[feed]
        rad[feed] = 5.0
        tank = where == 1
        zl[tank] = rng.uniform(44.0, 48.6, n)[tank]; rad[tank] = 4.4
        joint = where == 2
        j = rng.integers(0, len(self.JOINTS), n)
        zl[joint] = (np.array(self.JOINTS)[j, 0] + rng.normal(0, 0.12, n))[joint]
        rad[joint] = np.array(self.JOINTS)[j, 1][joint]
        # what kind of piece: 0 = sheet, 1 = chunk, 2 = frost powder
        kind = rng.choice(3, n, p=(0.025, 0.25, 0.725))      # only a few big sheets
        size = np.select([kind == 0, kind == 1], [rng.uniform(0.18, 0.5, n), rng.uniform(0.04, 0.14, n)], rng.uniform(0.008, 0.03, n))
        thin = np.select([kind == 0, kind == 1], [rng.uniform(0.04, 0.10, n), rng.uniform(0.2, 0.6, n)], rng.uniform(0.3, 1.0, n))
        vt = np.select([kind == 0, kind == 1], [rng.uniform(14.0, 26.0, n), rng.uniform(20.0, 38.0, n)], rng.uniform(2.5, 7.0, n))
        up = LIFT_ACC * np.maximum(0, born - LIFTOFF_T)                   # the rocket's own speed when it lets go
        p0 = np.stack([rad * np.cos(ang), rad * np.sin(ang), rocket_z0 + zl + 0.5 * LIFT_ACC * np.maximum(0, born - LIFTOFF_T) ** 2], axis=1)
        out = rng.uniform(0.4, 2.6, n); slip = rng.uniform(-1.0, 1.0, n)
        vh = np.stack([out * np.cos(ang) - slip * np.sin(ang), out * np.sin(ang) + slip * np.cos(ang)], axis=1)
        w0 = rng.uniform(-0.6, 1.2, n) - up                               # downward speed at the start
        # some sheets break up on the way down: each becomes four chunks at the place and speed it had
        breaks = np.where((kind == 0) & (rng.uniform(0, 1, n) < 0.45))[0]
        # fine frost falls so slowly it would hang in the air for many seconds; with the engines now
        # seconds apart it piled up into a snowstorm, so the powder melts away after a couple of seconds
        self.die = np.where(kind == 2, born + rng.uniform(0.9, 1.8, n), 1e9)
        kids = {k: [] for k in ("born", "p0", "vh", "w0", "vt", "size", "thin")}
        for i in breaks:
            tb = rng.uniform(0.35, 1.6)
            self.die[i] = born[i] + tb
            pos, hv, w = self._state(np.array([tb]), p0[i:i + 1], vh[i:i + 1], w0[i:i + 1], vt[i:i + 1])
            for _ in range(4):
                kids["born"].append(born[i] + tb); kids["p0"].append(pos[0])
                kids["vh"].append(hv[0] + rng.normal(0, 0.9, 2)); kids["w0"].append(w[0] + rng.normal(0, 0.8))
                kids["vt"].append(rng.uniform(20.0, 36.0)); kids["size"].append(size[i] * rng.uniform(0.25, 0.5))
                kids["thin"].append(rng.uniform(0.12, 0.4))
        if breaks.size:
            born = np.concatenate([born, kids["born"]]); p0 = np.vstack([p0, kids["p0"]]); vh = np.vstack([vh, kids["vh"]])
            w0 = np.concatenate([w0, kids["w0"]]); vt = np.concatenate([vt, kids["vt"]])
            size = np.concatenate([size, kids["size"]]); thin = np.concatenate([thin, kids["thin"]])
            self.die = np.concatenate([self.die, np.full(len(kids["born"]), 1e9)])
        n = self.n = born.size
        self.born, self.p0, self.vh, self.w0, self.vt = born, p0, vh, w0, vt
        # for shots that see fewer pieces: the big sheets, and a fixed random order to drop pieces by
        self.sheet = np.concatenate([kind == 0, np.zeros(n - kind.size, bool)])
        self.rank = np.random.default_rng(29).uniform(0, 1, n)
        axis = rng.standard_normal((n, 3)); self.axis = axis / np.linalg.norm(axis, axis=1, keepdims=True)
        self.spin = rng.uniform(1.5, 8.0, n) * np.where(size > 0.2, 0.6, 1.0)
        base, tri = blob_base()
        # every piece its own jagged outline, squashed flat by its thinness
        jag = rng.uniform(0.55, 1.45, (n, len(base), 1))
        self.shape = base[None] * jag * np.stack([size, size * rng.uniform(0.5, 1.0, n), size * thin], axis=1)[:, None, :]
        m, nt, o = S.node_mat("Ice")
        b = nt.nodes.new("ShaderNodeBsdfPrincipled")
        b.inputs["Base Color"].default_value = (0.86, 0.93, 1.0, 1)       # icy, a little blue, not paper white
        b.inputs["Roughness"].default_value = 0.16                        # flat faces glint as they tumble
        b.inputs["IOR"].default_value = 1.31
        b.inputs["Transmission Weight"].default_value = 0.75              # light passes through
        # "fade" is set for every piece on every frame: a fast piece is drawn stretched along its
        # path and proportionally more see-through, which is what motion blur would show
        fade = nt.nodes.new("ShaderNodeAttribute"); fade.attribute_name = "fade"
        tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(fade.outputs["Fac"], mix.inputs[0])
        nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(b.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], o.inputs[0])
        self.obj = blob_mesh("Ice", n, base, tri, m)
        self.obj.visible_shadow = False
        self.fade = self.obj.data.attributes.new("fade", "FLOAT", "POINT")
        self.per = len(base); self.extent = size
        print(f"ICE {n} pieces: {int((kind == 0).sum())} sheets ({breaks.size} of them break up), "
              f"{int((kind == 1).sum()) + 4 * breaks.size} chunks, {int((kind == 2).sum())} frost")

    @staticmethod
    def _state(tau, p0, vh, w0, vt):
        """Place, sideways speed and downward speed after tau seconds of falling with drag."""
        tau = np.asarray(tau, float)
        slow = 0.8                                                     # seconds for the sideways push to die away
        e = np.exp(-G * tau / vt)
        pos = p0.copy()
        pos[:, :2] += vh * (slow * (1 - np.exp(-tau / slow)))[:, None]
        pos[:, 2] -= vt * tau - (vt - w0) * (vt / G) * (1 - e)
        return pos, vh * np.exp(-tau / slow)[:, None], vt - (vt - w0) * e

    def update(self, t, rate=1.0, keep=1.0, scale=1.0, sheets=True, blur=1.0):
        """rate = story seconds per video second (0.5 in half-speed slow motion): the streaks are as
        long as the piece travels while the shutter is open (half of one video frame).
        Per shot: keep = share of the pieces drawn, scale = their size, sheets = whether the big
        flat sheets show, blur = longer streaks (2 = as if the shutter stayed open the whole frame)."""
        tau = t - self.born
        live = (tau > 0) & (t < self.die) & (self.rank < keep)
        if not sheets:
            live &= ~self.sheet
        tau = np.maximum(tau, 0)
        pos, hv, w = self._state(tau, self.p0, self.vh, self.w0, self.vt)
        live &= pos[:, 2] > -3.0
        a = (self.spin * tau)[:, None, None]
        k = self.axis[:, None, :]
        v = self.shape * scale
        v = v * np.cos(a) + np.cross(k, v) * np.sin(a) + k * (k * v).sum(axis=2, keepdims=True) * (1 - np.cos(a))
        vel = np.concatenate([hv, -w[:, None]], axis=1)
        speed = np.linalg.norm(vel, axis=1)
        streak = speed * rate * 0.5 * blur / FPS_OUT
        along = vel / np.maximum(speed, 1e-6)[:, None]
        v = v + np.sign((v * along[:, None, :]).sum(axis=2, keepdims=True)) * along[:, None, :] * (streak / 2)[:, None, None]
        ext = self.extent * scale
        self.fade.data.foreach_set("value", np.repeat(np.clip(ext / (ext + streak), 0.12, 1.0) * 0.92, self.per))
        v = v + pos[:, None, :]
        v[~live] = (0.0, 0.0, -400.0)
        self.obj.data.vertices.foreach_set("co", v.reshape(-1))
        self.obj.data.update()


class Deluge:
    """The water deluge: arcs of spray from the nozzles on the deck toward the exhaust hole. Each
    drop flies a plain arc and starts again, so it loops for as long as the water is on."""
    def __init__(self, S, per_nozzle=1600):
        rng = np.random.default_rng(23)
        noz = np.array(S.RAINBIRDS)
        n = self.n = len(noz) * per_nozzle
        src = np.repeat(noz, per_nozzle, axis=0)
        self.p0 = np.stack([src[:, 0], src[:, 1], np.full(n, S.DECK_Z + 3.9)], axis=1)
        aim = np.arctan2(-src[:, 1], -src[:, 0]) + rng.normal(0, 0.22, n)
        elev = rng.uniform(0.45, 0.95, n); speed = rng.uniform(12.0, 17.0, n) + rng.normal(0, 0.6, n)
        self.v0 = np.stack([speed * np.cos(elev) * np.cos(aim), speed * np.cos(elev) * np.sin(aim), speed * np.sin(elev)], axis=1)
        self.life = (self.v0[:, 2] + np.sqrt(self.v0[:, 2] ** 2 + 2 * G * 4.4)) / G    # until it is back on the deck
        self.phase = rng.uniform(0, 1, n) * self.life
        self.size = rng.uniform(0.04, 0.11, n)
        self.base, tri = blob_base()
        m, nt, o = S.node_mat("Spray")
        b = nt.nodes.new("ShaderNodeBsdfPrincipled")
        b.inputs["Base Color"].default_value = (0.85, 0.9, 0.95, 1); b.inputs["Roughness"].default_value = 0.25
        tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mix = nt.nodes.new("ShaderNodeMixShader")
        fade = nt.nodes.new("ShaderNodeAttribute"); fade.attribute_name = "fade"   # set per drop, per frame
        nt.links.new(fade.outputs["Fac"], mix.inputs[0])
        nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(b.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], o.inputs[0])
        self.obj = blob_mesh("Spray", n, self.base, tri, m)
        self.obj.visible_shadow = False
        self.fade = self.obj.data.attributes.new("fade", "FLOAT", "POINT")

    def update(self, t, rate=1.0, keep=1.0):
        """Each drop is drawn as a streak as long as it travels while the shutter is open, and
        fainter the longer the streak: heavy water in motion, not bright points.
        keep: the share of drops drawn (close-ups with a long lens show only some, or the arcs in
        front of the engines read as a snowstorm)."""
        on = t - DELUGE_T - self.phase * 0.6
        on = np.where(np.arange(self.n) % 1000 < keep * 1000, on, -1.0)
        tau = np.mod(np.maximum(on, 0), self.life)
        pos = self.p0 + self.v0 * tau[:, None]
        pos[:, 2] -= 0.5 * G * tau ** 2
        vel = self.v0 - np.array([0, 0, G]) * tau[:, None]
        speed = np.linalg.norm(vel, axis=1)
        streak = speed * rate * 0.5 / FPS_OUT
        along = vel / np.maximum(speed, 1e-6)[:, None]
        v = self.base[None] * self.size[:, None, None]
        v = v + np.sign((v * along[:, None, :]).sum(axis=2, keepdims=True)) * along[:, None, :] * (streak / 2)[:, None, None]
        # dense and solid as it leaves the nozzle, breaking up and thinning along the arc
        thin = np.clip(1.0 - 0.75 * tau / self.life, 0.2, 1.0)
        self.fade.data.foreach_set("value", np.repeat(np.clip(self.size / (self.size + streak), 0.1, 1.0) * 0.6 * thin, len(self.base)))
        v = v + pos[:, None, :]
        v[on <= 0] = (0.0, 0.0, -400.0)
        self.obj.data.vertices.foreach_set("co", v.reshape(-1))
        self.obj.data.update()


class Sparks:
    """The hydrogen burn-off igniters ("sparklers"): showers of bright sparks thrown sideways just
    under the engine nozzles, from before the first engine lights until the last one has. Each
    spark flies a short arc and is drawn as a glowing streak along its path."""
    def __init__(self, S, rocket_z0, count=450):
        rng = np.random.default_rng(31)
        src = np.array([(-5.2, -5.3), (5.2, -5.3), (-5.2, 5.3), (5.2, 5.3), (0.0, -5.5), (0.0, 5.5)])
        n = self.n = count
        k = rng.integers(0, len(src), n)
        self.p0 = np.stack([src[k, 0], src[k, 1], np.full(n, rocket_z0 - 1.3)], axis=1)
        aim = np.arctan2(-src[k, 1], -src[k, 0]) + rng.normal(0, 0.38, n)
        elev = rng.normal(0.12, 0.22, n); speed = rng.uniform(13.0, 27.0, n)
        self.v0 = np.stack([speed * np.cos(elev) * np.cos(aim), speed * np.cos(elev) * np.sin(aim), speed * np.sin(elev)], axis=1)
        self.life = rng.uniform(0.22, 0.6, n); self.phase = rng.uniform(0, 1, n) * self.life
        self.size = rng.uniform(0.008, 0.018, n)
        self.end = ENGINE_T[-1] + 0.12
        self.base, tri = blob_base()
        m, nt, o = S.node_mat("Sparks")
        em = nt.nodes.new("ShaderNodeEmission"); bb = nt.nodes.new("ShaderNodeBlackbody"); bb.inputs[0].default_value = 2700
        nt.links.new(bb.outputs[0], em.inputs["Color"]); em.inputs["Strength"].default_value = 40.0
        nt.links.new(em.outputs[0], o.inputs[0])
        self.obj = blob_mesh("Sparks", n, self.base, tri, m)
        self.obj.visible_shadow = False

    def update(self, t, rate=1.0):
        tau = np.mod(t + 20.0 - self.phase, self.life)
        born = t - tau                                    # when this spark left the igniter
        pos = self.p0 + self.v0 * tau[:, None]
        pos[:, 2] -= 0.5 * G * tau ** 2
        vel = self.v0 - np.array([0, 0, G]) * tau[:, None]
        speed = np.linalg.norm(vel, axis=1)
        streak = speed * rate * 0.3 / FPS_OUT
        along = vel / np.maximum(speed, 1e-6)[:, None]
        v = self.base[None] * (self.size * (1 - 0.6 * tau / self.life))[:, None, None]
        v = v + np.sign((v * along[:, None, :]).sum(axis=2, keepdims=True)) * along[:, None, :] * (streak / 2)[:, None, None]
        v = v + pos[:, None, :]
        v[born > self.end] = (0.0, 0.0, -400.0)
        self.obj.data.vertices.foreach_set("co", v.reshape(-1))
        self.obj.data.update()


class Birds:
    """A small flock on the ground beside the pad that takes off and scatters when the boosters
    light. Each bird is two flapping triangles; its path is a straight climb away from the pad."""
    def __init__(self, S, count=18):
        rng = np.random.default_rng(41)
        n = self.n = count
        self.p0 = np.stack([rng.uniform(-78.0, -38.0, n), rng.uniform(-118.0, -84.0, n), np.full(n, 0.25)], axis=1)
        away = self.p0[:, :2] / np.linalg.norm(self.p0[:, :2], axis=1, keepdims=True)
        turn = rng.normal(0, 0.5, n)
        head = np.stack([away[:, 0] * np.cos(turn) - away[:, 1] * np.sin(turn), away[:, 0] * np.sin(turn) + away[:, 1] * np.cos(turn)], axis=1)
        self.vel = np.concatenate([head * rng.uniform(8.0, 14.0, (n, 1)), rng.uniform(2.5, 6.0, (n, 1))], axis=1)
        self.t0 = SRB_T + rng.uniform(0.05, 0.45, n)
        self.rate = rng.uniform(5.0, 8.0, n); self.phase = rng.uniform(0, math.tau, n)
        self.head = head
        me = bpy.data.meshes.new("Birds")
        me.vertices.add(n * 6)
        me.loops.add(n * 6); me.loops.foreach_set("vertex_index", np.arange(n * 6))
        me.polygons.add(n * 2)
        me.polygons.foreach_set("loop_start", np.arange(n * 2) * 3)
        me.polygons.foreach_set("loop_total", np.full(n * 2, 3))
        me.update(calc_edges=True)
        self.obj = bpy.data.objects.new("Birds", me); bpy.context.scene.collection.objects.link(self.obj)
        me.materials.append(S.principled("Bird", (0.015, 0.015, 0.018), rough=0.7))
        self.obj.visible_shadow = False

    def update(self, t):
        tau = np.maximum(t - self.t0, 0)
        pos = self.p0 + self.vel * tau[:, None]
        flying = (t > self.t0)
        flap = np.where(flying, np.radians(55.0) * np.sin(math.tau * self.rate * tau + self.phase), np.radians(-70.0))
        f3 = np.concatenate([self.head, np.zeros((self.n, 1))], axis=1)
        side = np.stack([-self.head[:, 1], self.head[:, 0], np.zeros(self.n)], axis=1)
        up = np.array([0.0, 0.0, 1.0])
        nose, tail = pos + f3 * 0.22, pos - f3 * 0.2
        v = np.empty((self.n, 6, 3))
        for j, sgn in enumerate((-1.0, 1.0)):
            tip = pos + sgn * side * (0.42 * np.cos(flap))[:, None] + up * (0.42 * np.sin(flap))[:, None] - f3 * 0.05
            v[:, 3 * j], v[:, 3 * j + 1], v[:, 3 * j + 2] = nose, tail, tip
        self.obj.data.vertices.foreach_set("co", v.reshape(-1))
        self.obj.data.update()


# ---------------------------------------------------------------- series tag
def build_tag(S):
    """The series tag: bold white capitals on two lines, with a soft dark halo behind them so it
    reads over a bright frame. Blender's own font, thickened (no font files needed). The halo is
    two wider copies of the text that darken what is behind them a little each."""
    made = []
    for name, offset, dark in (("Tag", 0.028, None), ("TagHalo1", 0.07, 0.22), ("TagHalo2", 0.13, 0.12)):
        cu = bpy.data.curves.new(name, "FONT"); cu.body = TAG_LINES; cu.align_x = "LEFT"; cu.size = 1.0
        cu.offset = offset; cu.space_line = 1.05
        o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o)
        m, nt, out = S.node_mat(name)
        if dark is None:
            em = nt.nodes.new("ShaderNodeEmission"); em.name = "Glow"
            em.inputs["Color"].default_value = (1, 1, 1, 1)
            nt.links.new(em.outputs[0], out.inputs[0])
        else:
            tr = nt.nodes.new("ShaderNodeBsdfTransparent"); hold = nt.nodes.new("ShaderNodeEmission")
            hold.inputs["Strength"].default_value = 0.0
            mix = nt.nodes.new("ShaderNodeMixShader"); mix.name = "Halo"; mix.inputs[0].default_value = dark
            nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(hold.outputs[0], mix.inputs[2])
            nt.links.new(mix.outputs[0], out.inputs[0])
            m["dark"] = dark
        cu.materials.append(m)
        for k in ("visible_diffuse", "visible_glossy", "visible_shadow", "visible_transmission", "visible_volume_scatter"):
            setattr(o, k, False)
        made.append(o)
    bpy.context.view_layer.update()
    xs = [v[0] for v in made[0].bound_box]
    made[0]["width"] = max(xs) - min(xs)                 # width of the text at size 1
    return made


def place_tag(tags, cam, lens, exposure, frame):
    """Top left, clear of the right 12% and bottom 18% of the frame, for the first second only.
    Capital letters about 2% of the frame's height, fading out over the last few frames."""
    last = FPS_OUT
    for o in tags:
        o.hide_render = frame > last
    if frame > last:
        return
    d = 1.5
    h = d * 36.0 / lens; w = h * 0.5625
    size = min(0.0285 * h, 0.78 * w / tags[0]["width"])
    fade = min(1.0, (last - frame + 1) / 4.0)
    for i, o in enumerate(tags):
        # each halo sits a hair behind the text and a little lower, like a soft drop shadow
        drop = (0.0, 0.0, 0.0) if i == 0 else (0.0025 * h * i, -0.003 * h * i, -0.002 * i)
        o.matrix_world = cam.matrix_world @ Matrix.Translation((-w / 2 + 0.065 * w + drop[0], h / 2 - 0.075 * h + drop[1], -d + drop[2])) @ Matrix.Scale(size, 4)
        m = o.data.materials[0]
        if i == 0:
            m.node_tree.nodes["Glow"].inputs["Strength"].default_value = 1.6 * fade / exposure
        else:
            m.node_tree.nodes["Halo"].inputs[0].default_value = m["dark"] * fade


# ---------------------------------------------------------------- story animation
def key(sock, pairs):
    for t, v in pairs:
        sock.default_value = v
        sock.keyframe_insert("default_value", frame=story_frame(t))


def animate(S, c, frames):
    """Everything that happens in the world, keyed in story frames."""
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, frames
    rocket = c["rocket"]
    z0 = rocket.location.z
    climb.key_rocket(rocket, z0, LIFTOFF_T, frames, STORY_FPS)       # up, then over toward the sea
    for a in c["arms"]:
        for t, ang in ((SRB_T - 0.05, 0.0), (SRB_T + 0.5, 36.0), (SRB_T + 1.2, 72.0)):
            a.rotation_euler.z = math.radians(ang)
            a.keyframe_insert("rotation_euler", index=2, frame=story_frame(t))
    # one of the remote cameras near the pad is knocked over by the blast
    tip = bpy.data.objects.get("RemoteCamTip")
    if tip:
        for t, ang in ((SRB_T + 0.55, 0.0), (SRB_T + 0.85, 55.0), (SRB_T + 1.0, 88.0)):
            tip.rotation_euler.x = math.radians(ang)
            tip.keyframe_insert("rotation_euler", index=0, frame=story_frame(t))
    # as each arm lets go, its hoses drop away from the rocket and hang from the arm's end
    for o in bpy.data.objects:
        if o.name.startswith("Hose"):
            for t, ang in ((SRB_T - 0.06, 0.0), (SRB_T + 0.25, 55.0), (SRB_T + 0.6, 82.0), (SRB_T + 0.9, 74.0)):
                o.rotation_euler.x = math.radians(ang)
                o.keyframe_insert("rotation_euler", index=0, frame=story_frame(t))
    fire = c["fire"]
    if fire:
        # each engine's cold start: a flash, the flame stuttering as it catches (orange at first,
        # "Warm"), then the clear blue plume settling over about a second and a half
        for i, m in enumerate(fire["cores"]):
            t0 = engine_time(i)
            # (the peak is capped: higher, the flash clipped to a flat white blob that hid the bell)
            # In the wait before the drop all four throttle up, so the plumes and their shock
            # diamonds read clearly: hot and loud, waiting for the boosters.
            key(m.node_tree.nodes["Ignite"].outputs[0], ((t0 - 0.02, 0.0), (t0 + 0.04, 1.9), (t0 + 0.16, 0.5), (t0 + 0.3, 1.4),
                                                       (t0 + 0.45, 0.8), (t0 + 0.8, 1.9), (t0 + 1.5, 1.7),
                                                       (max(t0 + 1.6, SRB_T - 2.1), 1.7),
                                                       (max(t0 + 2.2, SRB_T - 1.3), 2.6)))
            key(m.node_tree.nodes["Warm"].outputs[0], ((t0 - 0.02, 1.0), (t0 + 0.4, 0.75), (t0 + 1.1, 0.0)))
        # the boosters come up to full thrust in a fraction of a second: blinding white-hot pillars
        key(fire["srb"].node_tree.nodes["Ignite"].outputs[0], ((SRB_T - 0.02, 0.0), (SRB_T + 0.2, 1.8), (LIFTOFF_T + 0.5, 3.8)))
        for m in fire["cores"] + [fire["srb"]]:
            w = m.node_tree.nodes["FlickerW"].outputs[0]
            for f in range(1, frames + 12, 10):
                w.default_value = f * 0.1; w.keyframe_insert("default_value", frame=f)
        for L, _ in fire["lights"]:
            full = L.energy
            if L.name == "FireCore":
                L.energy = 0.0                       # replaced by one flash light per engine
                continue
            t0 = SRB_T + (0.12 if "Exit" in L.name else 0.0)
            peak = full * (6.0 if "SRB" in L.name else 1.0)       # the flames' own light, strong once it has left
            for t, v in ((t0 - 0.02, 0.0), (t0 + 0.4, full), (LIFTOFF_T + 0.8, peak)):
                L.energy = v; L.keyframe_insert("energy", frame=story_frame(t))
        # two more lights down each booster flame, so the pillar lights the steam, the launcher and
        # the rocket's base along its whole length
        for sx in (-1, 1):
            for dz, power in ((-9.0, 0.9e5), (-20.0, 0.7e5)):
                L = bpy.data.lights.new(f"FirePillar{sx}{int(-dz)}", "POINT"); L.color = (1.0, 0.80, 0.55); L.shadow_soft_size = 2.5
                lo = bpy.data.objects.new(L.name, L)
                lo.location = (sx * c["info"]["booster_x"], c["info"]["booster_y"] - 2.5, dz); lo.parent = rocket
                sc.collection.objects.link(lo)
                for t, v in ((SRB_T - 0.02, 0.0), (SRB_T + 0.3, power * 0.25), (LIFTOFF_T + 0.8, power)):
                    L.energy = v; L.keyframe_insert("energy", frame=story_frame(t))
        for i, (x, y) in enumerate(c["info"]["engines"]):
            L = bpy.data.lights.new(f"EngineFlash{i}", "POINT"); L.color = (0.6, 0.78, 1.0); L.shadow_soft_size = 1.2
            lo = bpy.data.objects.new(L.name, L); lo.location = (x * 1.25, y * 1.25 - 0.4, -1.2); lo.parent = rocket
            sc.collection.objects.link(lo)
            t0 = engine_time(i)
            for t, v in ((t0 - 0.02, 0.0), (t0 + 0.03, 1.3e4), (t0 + 0.12, 5.0e3), (t0 + 0.35, 1.6e3)):
                L.energy = v; L.keyframe_insert("energy", frame=story_frame(t))
            # the flame catching: a warm light under the bell for the first second, lighting the poof
            L = bpy.data.lights.new(f"EngineCatch{i}", "POINT"); L.color = (1.0, 0.55, 0.25); L.shadow_soft_size = 1.5
            lo = bpy.data.objects.new(L.name, L); lo.location = (x, y, -2.0); lo.parent = rocket
            sc.collection.objects.link(lo)
            for t, v in ((t0 - 0.02, 0.0), (t0 + 0.05, 3.5e3), (t0 + 0.3, 1.5e3), (t0 + 1.0, 0.0)):
                L.energy = v; L.keyframe_insert("energy", frame=story_frame(t))
    smoke = bpy.data.materials.get("SmokeAndFire")
    if smoke:
        nodes = smoke.node_tree.nodes
        key(nodes["FireLevel"].outputs[0], ((0.0, 0.06), (SRB_T + 0.12, 0.06), (SRB_T + 0.75, 0.4)))
        # the cleared box over the deck stays almost fully cleared, so the rocket is never hidden
        key(nodes["DeckClear"].outputs[0], ((0.0, 1.0), (SRB_T + 0.8, 1.0), (SRB_T + 2.0, 0.8)))
    if c.get("mist"):
        nodes = c["mist"].node_tree.nodes
        key(nodes["Mist"].outputs[0], ((0.0, 0.0), (DELUGE_T, 0.0), (DELUGE_T + 0.9, 1.0), (LIFTOFF_T + 0.3, 1.0), (LIFTOFF_T + 1.3, 0.4)))
        fl = nodes["Flow"].outputs[0]
        for f in range(1, frames + 12, 10):
            fl.default_value = f / STORY_FPS * 0.5; fl.keyframe_insert("default_value", frame=f)
    if c.get("vents"):
        nodes = c["vents"].node_tree.nodes
        key(nodes["Vent"].outputs[0], ((0.0, 1.0), (SRB_T - 0.1, 1.0), (SRB_T + 0.25, 0.0)))
        fl = nodes["Flow"].outputs[0]
        for f in range(1, frames + 12, 10):
            fl.default_value = f / STORY_FPS * 0.8; fl.keyframe_insert("default_value", frame=f)
    for m in c.get("vapour", []):
        nodes = m.node_tree.nodes
        flow = nodes["Flow"].outputs[0]
        for f in range(1, frames + 12, 10):
            flow.default_value = f / STORY_FPS * 0.55; flow.keyframe_insert("default_value", frame=f)
        key(nodes["Vent"].outputs[0], ((0.0, 1.0), (LIFTOFF_T + 0.3, 1.0), (LIFTOFF_T + 2.2, 0.3)))
    space.animate(S, _E(), c)                        # the boosters burning out, the separation motors


# ---------------------------------------------------------------- set-up and rendering
def configure(S):
    """Called before the scene is built: the edit's bigger smoke box and its 60-a-second world."""
    S.DOM_LO, S.DOM_HI = DOM_LO, DOM_HI


def setup(S, c):
    sc = bpy.context.scene
    sc.render.fps = STORY_FPS
    c["vapour"] = build_vapour(S, c["rocket"])
    c["ice"] = Ice(S, c["rocket"].location.z)
    c["deluge"] = Deluge(S)
    c["mist"] = build_mist(S)
    soot_hole()
    c["vents"] = build_vents(S)
    c["sparks"] = Sparks(S, c["rocket"].location.z)
    c["birds"] = Birds(S)
    c["poofs"] = build_poofs(S, c["rocket"], c["info"])
    c["trail"] = climb.Trail(S, c["rocket"].location.z)
    c["deck"] = climb.build_cloud_deck(S, c["rocket"].location.z)
    c["haze0"] = sc.get("haze_dist", 6000.0)
    c["sky"] = next((n for n in sc.world.node_tree.nodes if n.type == "TEX_SKY"), None)
    if os.environ.get("SLS_PLAIN"):
        # for measuring render cost only: leave out the effects worked out in this file
        for o in bpy.data.objects:
            if o.name.startswith(("Ice", "Spray", "DelugeMist", "Vent", "Vapour", "Sparks", "Birds", "Poof")):
                o.hide_render = True
        print("PLAIN: effects left out")
    # the launcher walls' detail for the engine close-ups (pad_detail.py; before SLS_HIDE, so it can hide them)
    pad_detail.build(S)
    if os.environ.get("SLS_HIDE"):
        # for finding things only: hide every object whose name starts with one of these (comma list)
        hide = tuple(os.environ["SLS_HIDE"].split(","))
        for o in bpy.data.objects:
            if o.name.startswith(hide):
                o.hide_render = True
        print("HIDDEN:", hide)
    c["tag"] = build_tag(S)
    # the pit's detail, for the wait only (SLS_NOPIT=1 leaves it out, for before/after stills)
    c["pit"] = None if os.environ.get("SLS_NOPIT") else pit.build(S, c["info"])
    space.setup(S, _E(), c)                         # part 3: separation, the Earth (after all else exists)
    c["line"] = timeline()
    animate(S, c, story_frames())
    CTX.update(c); CTX["S"] = S
    return c


def goto(frame):
    """Puts the world and the camera where video frame `frame` needs them."""
    c, S = CTX, CTX["S"]
    sc = bpy.context.scene
    k, u, t = c["line"][frame]
    sh = SHOTS[k]
    in_space = bool(sh.get("space"))
    space.restore(c)                                  # show what the last space frame hid
    # the fine pad simulation for part 1, the coarse simulation of the whole cloud for part 2 (its
    # files are 30 a second: the sequence is shifted so the right file shows at this story time)
    if bpy.data.objects.get("Smoke"):
        hidden = os.environ.get("SLS_HIDE", "") and "Smoke".startswith(tuple(os.environ["SLS_HIDE"].split(",")))
        bpy.data.objects["Smoke"].hide_render = bool(sh.get("climb")) or in_space or bool(hidden)
    cs = c.get("climbsmoke")
    if cs:
        test_hide = tuple(h for h in os.environ.get("SLS_HIDE", "").split(",") if h)
        cs.hide_render = not sh.get("climb") or bool(test_hide and cs.name.startswith(test_hide))
        # Blender clamps a sequence's frame to its length BEFORE it adds the offset, so an offset
        # loaded file "length + offset" for every story frame past the length (all of part 2: the
        # cloud ran backwards in time). Moving the sequence's start instead loads the wanted file.
        cs.data.frame_offset = 0
        cs.data.frame_start = story_frame(t) - min(climb.f30(t), climb.climb_frames()) + 1
        # which file shows (None: hidden); render() starts the renderer afresh when it changes
        c["cloud_file"] = min(climb.f30(t), climb.climb_frames()) if not cs.hide_render else None
    sc.frame_set(story_frame(t))
    # objects this shot's camera must not see (still in shadows and reflections)
    hide_cam = set(sh.get("camhide", ()))
    for name in {n for s2 in SHOTS for n in s2.get("camhide", ())}:
        ob = bpy.data.objects.get(name)
        if ob:
            for o in [ob, *ob.children_recursive]:
                if o.type != "LIGHT":         # (lights keep their own: the separation light is never seen)
                    o.visible_camera = name not in hide_cam
    # The rocket goes where it is at exactly this story time, not at the nearest keyed story frame:
    # the riding cameras are worked out for the exact time, and high up the rocket moves about 12 m
    # a story frame, so on some frames a booster's camera ended up inside or beside its booster.
    # (Its keys stay for the bakes; here they are muted and the place is set directly.)
    rocket = c["rocket"]
    if rocket.animation_data and rocket.animation_data.action:
        for fc in _fcurves(rocket.animation_data.action):
            if fc.data_path in ("location", "rotation_euler"):
                fc.mute = True
    x, z, p = climb.path(max(t - LIFTOFF_T, 0.0))
    rocket.location = (x, 0.0, CTX_Z0 + z); rocket.rotation_euler = (0.0, math.radians(p), 0.0)
    shot_cam = sh["cam"](S, u, t)
    loc, aim, lens, exposure = shot_cam[:4]
    up = shot_cam[4] if len(shot_cam) > 4 else None   # onboard cameras roll with what they are fixed to
    if os.environ.get("SLS_TESTCAM"):
        # for trying camera places only: "x,y,z;ax,ay,az;lens" replaces the shot's camera
        p = os.environ["SLS_TESTCAM"].split(";")
        loc, aim, lens = Vector([float(v) for v in p[0].split(",")]), Vector([float(v) for v in p[1].split(",")]), float(p[2])
        up = None
    cam = c["cam"]
    cam.location = loc
    if up is None:
        cam.rotation_euler = (aim - loc).to_track_quat("-Z", "Y").to_euler()
    else:
        back = (loc - aim).normalized()
        right = Vector(up).cross(back).normalized()
        cam.rotation_euler = Matrix((right, back.cross(right), back)).transposed().to_euler()
    cam.data.lens = lens
    sc.cycles.film_exposure = exposure
    for name in ("DeflectorConcrete", "TrenchConcrete"):
        m = bpy.data.materials.get(name)
        if m and "Soot" in m.node_tree.nodes:
            m.node_tree.nodes["Soot"].outputs[0].default_value = sh.get("soot", 0.0)
    for i in range(4):
        m = bpy.data.materials.get(f"PlumeCore{i}")
        if m and "Long" in m.node_tree.nodes:
            m.node_tree.nodes["Long"].outputs[0].default_value = sh.get("plume", 0.0)
    # the booster flames in flight (climb and space shots): soft across, fading along, and a long
    # flaring tail that widens as the air thins and dies with the flame (scene.mat_plume_tail)
    fire = c.get("fire")
    if fire:
        flying = bool(sh.get("climb") or sh.get("space"))
        sn = fire["srb"].node_tree.nodes
        if "Flight" in sn:
            sn["Flight"].outputs[0].default_value = 1.0 if flying else 0.0
        if "FlightW" in sn:
            sn["FlightW"].outputs[0].default_value = frame / 30.0 * 1.5      # video time, not story time
        level = sn["Ignite"].outputs[0].default_value / 3.8          # (3.8 = full thrust)
        height = max(0.0, c["rocket"].location.z - CTX_Z0)
        for o in fire.get("tails", []):
            o.hide_render = not flying or level < 0.02
            # wider and a little longer in thin air, but the same light spread over more of it: as
            # bright per metre it became a glowing sausage at 10 km and whited out the space shots
            wide = min(1.0 + height / 8000.0, 4.0)
            o.scale = (wide, wide, min(1.0 + height / 20000.0, 1.5))
            tn = o.data.materials[0].node_tree.nodes
            tn["Level"].outputs[0].default_value = min(level, 1.0) / (wide * wide)
            tn["TailFlicker"].inputs["W"].default_value = frame / 30.0 * 0.8   # video time: story time ran up
            if "TailBX" in tn:                                                 # to 19x faster and the end jumped
                tn["TailBX"].outputs[0].default_value = o.get("bx", 0.0) / wide
    c["ice"].update(t, SHOTS[k]["speed"](u), **sh.get("ice", {})); c["deluge"].update(t, SHOTS[k]["speed"](u), SHOTS[k].get("spray", 1.0))
    c["sparks"].update(t, SHOTS[k]["speed"](u)); c["birds"].update(t)
    smoke = bpy.data.materials.get("SmokeAndFire")
    if smoke:
        v = SHOTS[k]["view"](S, t) if "view" in SHOTS[k] else {}
        if os.environ.get("SLS_VIEW"):              # for trying clearing values only: a dict literal
            v = ast.literal_eval(os.environ["SLS_VIEW"])
        nodes = smoke.node_tree.nodes
        for i in range(3):
            nodes["CamPos"].inputs[i].default_value = loc[i]
            nodes["ClearTo"].inputs[i].default_value = v.get("to", (loc[0], loc[1], loc[2] - 1.0))[i]
        nodes["ClearR"].outputs[0].default_value = v.get("r", 0.0)
        nodes["ClearSoft"].outputs[0].default_value = v.get("soft", 0.001)
        nodes["Bubble0"].outputs[0].default_value = v.get("bubble", (0.0, 0.001))[0]
        nodes["Bubble1"].outputs[0].default_value = v.get("bubble", (0.0, 0.001))[1]
        nodes["Ceil0"].outputs[0].default_value = v.get("ceiling", (9000.0, 9001.0))[0]
        nodes["Ceil1"].outputs[0].default_value = v.get("ceiling", (9000.0, 9001.0))[1]
        if "Solid" in nodes:                          # where the smoke turns from clear to solid
            sol = v.get("solid", (0.06, 0.22))
            nodes["Solid"].inputs["From Min"].default_value = sol[0]
            nodes["Solid"].inputs["From Max"].default_value = sol[1]
        if "ClearFire" in nodes:
            nodes["ClearFire"].outputs[0].default_value = v.get("fire", 0.0)
    if c.get("mist"):
        c["mist"].node_tree.nodes["MistShot"].outputs[0].default_value = SHOTS[k].get("mist", 1.0)
    # part 2: the trail, the cloud layer, the sky darkening with the camera's height, far haze
    tt = t - LIFTOFF_T
    high = bool(sh.get("climb")) or in_space
    c["trail"].update(tt, high)
    climb.update_cloud_deck(c["deck"], tt, bool(sh.get("deck")))
    if c.get("sky") is not None:
        c["sky"].altitude = min(59000.0, max(10.0, loc.z)) if high else 10.0
    sc["haze_dist"] = sh.get("haze", 40000.0 if in_space else c["haze0"])
    pit.update(c.get("pit"), bool(sh.get("pit")), t, loc)
    # part 3: the boosters' places (back on the rocket for every earlier frame), the Earth, the light
    space.update(_E(), c, tt, in_space, loc)
    if in_space:
        space.hide_ground(c)
    bpy.context.view_layer.update()
    core_star(c, sh, u, t, loc, lens, exposure)
    bpy.context.view_layer.update()
    place_tag(c["tag"], cam, lens, exposure, frame)
    return k, t


STAR_R = 0.03       # the glow's radius as a share of the distance (about 3% of the frame's half-width at 18 mm)
STAR_GLOW = 3.5     # its brightness at full (the middle still burns white, the rest is a soft blue halo)


def core_star(c, sh, u, t, cam_loc, lens, exposure):
    """Shot 19: as the core pulls away and shrinks to a speck, a soft blue-white glow round its
    engines grows in, so the last second ends on a small blue star over the Earth's limb, not on
    near-empty black. A flat disc that always faces the camera; it lights nothing else."""
    o = bpy.data.objects.get("CoreStar")
    if o is None:
        if not sh.get("star"):
            return
        S = c["S"]
        me = bpy.data.meshes.new("CoreStar")
        bm = bmesh.new()
        bmesh.ops.create_circle(bm, cap_ends=True, segments=32, radius=1.0)
        bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new("CoreStar", me); bpy.context.scene.collection.objects.link(o)
        m, nt, out = S.node_mat("CoreStar")
        tc = nt.nodes.new("ShaderNodeTexCoord")
        ln = nt.nodes.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"
        nt.links.new(tc.outputs["Object"], ln.inputs[0])
        fall = nt.nodes.new("ShaderNodeMapRange"); fall.interpolation_type = "SMOOTHSTEP"
        fall.inputs["From Min"].default_value = 1.0; fall.inputs["From Max"].default_value = 0.0
        nt.links.new(ln.outputs["Value"], fall.inputs["Value"])
        # a small hot middle and a halo dying away (exp(-8 r)), cut softly at the disc's edge
        ex = nt.nodes.new("ShaderNodeMath"); ex.operation = "MULTIPLY"; ex.inputs[1].default_value = -8.0
        nt.links.new(ln.outputs["Value"], ex.inputs[0])
        ep = nt.nodes.new("ShaderNodeMath"); ep.operation = "EXPONENT"; nt.links.new(ex.outputs[0], ep.inputs[0])
        sq = nt.nodes.new("ShaderNodeMath"); sq.operation = "MULTIPLY"
        nt.links.new(ep.outputs[0], sq.inputs[0]); nt.links.new(fall.outputs[0], sq.inputs[1])
        lvl = nt.nodes.new("ShaderNodeValue"); lvl.name = "StarLevel"
        st = nt.nodes.new("ShaderNodeMath"); st.operation = "MULTIPLY"
        nt.links.new(sq.outputs[0], st.inputs[0]); nt.links.new(lvl.outputs[0], st.inputs[1])
        em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.62, 0.78, 1.0, 1.0)
        nt.links.new(st.outputs[0], em.inputs["Strength"])
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        add = nt.nodes.new("ShaderNodeAddShader")
        nt.links.new(tr.outputs[0], add.inputs[0]); nt.links.new(em.outputs[0], add.inputs[1])
        nt.links.new(add.outputs[0], out.inputs[0])
        me.materials.append(m)
        for k in ("visible_diffuse", "visible_glossy", "visible_shadow", "visible_transmission", "visible_volume_scatter"):
            setattr(o, k, False)
    o.hide_render = not sh.get("star")
    if o.hide_render:
        return
    p = space._r(_E(), t) @ Vector((0.0, 0.0, -4.0))          # just below the core's engines
    d = (p - cam_loc).length
    r = STAR_R * d * 18.0 / lens
    o.matrix_world = Matrix.Translation(p - (p - cam_loc).normalized() * min(30.0, 0.05 * d)) @ \
        (cam_loc - p).to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Scale(r, 4)
    grow = max(0.0, min(1.0, (u - 0.25) / 0.45))
    grow = grow * grow * (3.0 - 2.0 * grow)
    o.data.materials[0].node_tree.nodes["StarLevel"].outputs[0].default_value = STAR_GLOW * grow / max(exposure, 0.05)


def render(first, last, outdir, pick=None):
    sc = bpy.context.scene
    os.makedirs(outdir, exist_ok=True)
    t0 = time.time(); done = 0; per_shot = {}
    shown = "none yet"
    for frame in (pick or range(first, last + 1)):
        path = os.path.join(outdir, f"f_{frame:04d}.png")
        if os.path.isfile(path):
            continue                                  # an interrupted render carries on where it stopped
        k, t = goto(frame)
        # The renderer keeps the scene between frames (much faster), but it does not see the coarse
        # cloud switch to another file: it kept drawing the first frame's young, small cloud, so
        # all of part 2 showed it, cut off with dark ground round it. A new file: start afresh.
        cf = CTX.get("cloud_file")
        sc.render.use_persistent_data = cf is None or cf == shown
        shown = cf
        sc.render.filepath = path
        t1 = time.time()
        bpy.ops.render.render(write_still=True)
        per_shot.setdefault(k, []).append(time.time() - t1)
        done += 1
    dt = time.time() - t0
    for k in sorted(per_shot):
        v = per_shot[k]
        print(f"SHOT {k + 1} ({SHOTS[k]['name']}): {len(v)} frames, {sum(v) / len(v):.1f} s per frame", flush=True)
    print(f"EDIT_SECONDS {dt:.0f} for {done} frames, {dt / max(done, 1):.1f} per frame", flush=True)
