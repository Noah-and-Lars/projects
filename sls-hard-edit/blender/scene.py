"""Builds the SLS launch scene in Blender (run headless) and renders stills from it.

    blender -b -P blender\\scene.py -- --models DIR --cache DIR --bake --still FILE
        --models DIR     folder that holds nasa_sls_rocket_block_1\\ and rs-25_engine\\ (or set ROCKET_MODELS)
        --cache DIR      where the fire and smoke simulation is kept (or set SLS_CACHE); big, keep it out of the repo
        --bake           run the simulation first (needed once, and again after changing it)
        --still FILE     render one frame to FILE
        --frame 66       which simulation frame the still shows (30 frames = 1 second)
        --simframes 70   how many frames --bake simulates
        --res 0.5        scales the 1080x1920 frame          --samples 96   Cycles samples
        --vbounces 6     light bounces inside the smoke (fewer = faster but darker, greyer smoke)
        --simres 256     simulation detail (voxels on the long side)
        --noise 2        extra fine detail added on top of the simulation (2 = twice as fine, 0 = off)
        --engine CYCLES  or EEVEE (much faster, less exact light in the smoke)
        --repeat 2       render the frame again and time each pass (the first pass includes start-up work)
        --device GPU     OptiX, else CUDA; CPU to force the processor
        --nosim          no simulated smoke (quick look at rocket, pad and light)
        --nofire         no engine jets or fire light either (to check models and paint)
        --edit 1,192     the full edit (see edit.py): these video frames, with --frames DIR, or one of them
                         with --frame N --still FILE. --bake then bakes the edit's own, bigger simulation
        --pick 6,30,90   with --edit and --frames: render just these video frames (quick look at each shot)
        --climb          with --edit --bake --cache DIR: bake the coarse simulation of the whole pad cloud
                         for part 2 instead (climb.py: a much bigger box, 30 frames a second of story)
        --climbcache DIR with --edit: show that coarse simulation in the part 2 shots
        --anim 1,110     animate the launch test over these frames (ignition, liftoff, arms, camera)
        --frames DIR     with --anim: render every frame into DIR as f_0001.png ... (skips frames already there)
        --only 22,40     with --frames: render just these frames of the animation (to redo a few)
        --adaptive 0.02  Cycles noise threshold: higher stops sampling clean areas sooner (faster, grainier)
        --set a:1,b:2    set any other Cycles settings by name, e.g. volume_biased:True,volume_step_rate:3
        --force          render even if the graphics card is busy or another Blender is open
        --blend FILE     save the built scene to open in Blender
        --camloc x,y,z --camaim x,y,z --lens 56   another camera position, target and lens (mm)

Units are metres, z is up, the rocket stands on the origin with its two boosters along x.
Everything except the two downloaded models is made here in code. The models are never copied
into the repo: the script reads them from the folder given with --models.
"""
import bpy, bmesh, math, os, sys, time, random
import numpy as np
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rocket_detail
import environment
import edit

SLS_FILE = os.path.join("nasa_sls_rocket_block_1", "scene.gltf")
RS25_FILE = os.path.join("rs-25_engine", "scene.gltf")

MODEL_HEIGHT = 98.1       # m, real SLS Block 1; the model (with its display stand) is scaled to this
DECK_Z = 14.3             # top of the mobile launcher deck above the pad surface
LIFT = 2.6                # nozzle exits above the deck
ML_X = 20.5               # mobile launcher half width (x)
ML_Y0, ML_Y1 = -17.0, 33.0
HOLE_X, HOLE_Y = 11.6, 5.6  # half size of the exhaust hole in the deck
TOWER_Y = 21.0            # tower centre, behind the rocket (+y)
TOWER_W = 12.0
TOWER_H = 106.0
SUN_ROT = 250.0           # degrees; sky convention: direction to sun = (sin r, cos r)
SUN_ELEV = 1.5
FPS = 30
STEAM_GLOW = 0.11         # the steam's own soft white light (per unit of thickness)
HORIZON_GLOW = 1.5        # strength of the orange-red band along the horizon
FIRE_GLOW = 8.0           # brightness of the simulated fire (per metre of flame looked through)
SRB_START = 18            # frame at which the boosters light (core engines light at 1)
LIFTOFF = 20              # frame at which the rocket starts to rise
LIFT_ACC = 5.5            # m/s2, about what the real rocket manages off the pad
RAINBIRDS = ((-15.0, -9.0), (15.0, -9.0), (-15.0, 9.0), (15.0, 9.0), (-12.0, -11.5), (12.0, -11.5),
             (-18.0, 0.0), (18.0, 0.0))        # water nozzles on the deck (none straight in front of the engines)
CAM_LOC, CAM_AIM, CAM_LENS = (-128.0, -222.0, 4.2), (3.0, 2.0, 56.0), 56.0   # the wide pad shot
CUT = SRB_START           # launch test: frames before this are the engine close-up, the rest the wide shot
CLOSE_EXPOSURE = 0.5      # the close-up is exposed this much darker (as a multiplier), so the lit
                          # deck and plumes do not wash out to white
CLOSE_LOC, CLOSE_AIM, CLOSE_LENS = (-34.0, -46.0, 16.4), (0.0, -1.0, 17.6), 105.0
DOM_LO, DOM_HI = (-96.0, -56.0, 0.0), (96.0, 56.0, 56.0)   # box the smoke is simulated in
MODELS_DIR = None         # set by build() from --models


def args():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = {"still": None, "res": 1.0, "samples": 96, "blend": None, "device": "GPU",
           "models": os.environ.get("ROCKET_MODELS"), "cache": os.environ.get("SLS_CACHE"),
           "frame": 66, "simframes": 70, "simres": 256, "bake": False, "nosim": False, "nofire": False, "force": False, "exposure": 0.0,
           "camloc": None, "camaim": None, "lens": None, "vbounces": 6,
           "engine": "CYCLES", "repeat": 1, "noise": 2,
           "anim": None, "frames": None, "only": None, "adaptive": 0.02, "set": None, "edit": None, "pick": None,
           "climb": False, "climbcache": None}
    i = 0
    while i < len(a):
        k = a[i].lstrip("-")
        if "=" in k:
            k, v = k.split("=", 1)
            out[k] = v; i += 1
        elif k in ("bake", "nosim", "nofire", "force", "climb"):
            out[k] = True; i += 1
        else:
            out[k] = a[i + 1]; i += 2
    for k in ("res", "exposure", "adaptive"):
        out[k] = float(out[k])
    for k in ("samples", "frame", "simframes", "simres", "vbounces", "repeat", "noise"):
        out[k] = int(out[k])
    return out


# ---------------------------------------------------------------- node helpers
def node_mat(name):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    return m, nt, out


def mth(nt, op, a, b=None, clamp=False):
    n = nt.nodes.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def noise(nt, vec, scale, detail=4.0, rough=0.5, dims="3D"):
    n = nt.nodes.new("ShaderNodeTexNoise"); n.noise_dimensions = dims
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = rough
    if vec is not None:
        nt.links.new(vec, n.inputs["Vector"])
    return n


def map_range(nt, val, a, b, c=0.0, d=1.0, clamp=True):
    n = nt.nodes.new("ShaderNodeMapRange"); n.clamp = clamp
    n.inputs["From Min"].default_value = a; n.inputs["From Max"].default_value = b
    n.inputs["To Min"].default_value = c; n.inputs["To Max"].default_value = d
    nt.links.new(val, n.inputs["Value"])
    return n.outputs[0]            # (its .node gives the node, e.g. to set smoothstep)


def ramp(nt, fac, stops):
    n = nt.nodes.new("ShaderNodeValToRGB")
    el = n.color_ramp.elements
    while len(el) < len(stops):
        el.new(0.5)
    for e, (pos, col) in zip(el, stops):
        e.position = pos; e.color = (*col, 1)
    nt.links.new(fac, n.inputs[0])
    return n.outputs[0]


def bump(nt, height, strength, distance, normal=None):
    n = nt.nodes.new("ShaderNodeBump")
    n.inputs["Strength"].default_value = strength; n.inputs["Distance"].default_value = distance
    nt.links.new(height, n.inputs["Height"])
    if normal is not None:
        nt.links.new(normal, n.inputs["Normal"])
    return n.outputs[0]


def principled(name, color, metal=0.0, rough=0.5, coat=0.0):
    m, nt, out = node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


# ---------------------------------------------------------------- rocket materials
def mat_foam():
    """Orange spray-on foam of the core stage: blotchy, streaked, sprayed in bands, a bit rough."""
    m, nt, out = node_mat("Foam")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    obj = tc.outputs["Object"]
    blot = noise(nt, obj, 0.13, 5, 0.55).outputs[0]
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.7, 1.7, 0.045)
    nt.links.new(obj, mp.inputs["Vector"])
    streak = noise(nt, mp.outputs[0], 1.0, 4, 0.6).outputs[0]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(obj, sep.inputs[0])
    # spray passes: soft horizontal bands about every 0.6 m, wobbling a little
    phase = mth(nt, "ADD", mth(nt, "MULTIPLY", sep.outputs["Z"], 2 * math.pi / 0.6), mth(nt, "MULTIPLY", blot, 5.0))
    band = mth(nt, "ADD", mth(nt, "MULTIPLY", mth(nt, "SINE", phase), 0.5), 0.5)
    fac = mth(nt, "ADD", mth(nt, "ADD", mth(nt, "MULTIPLY", blot, 0.62), mth(nt, "MULTIPLY", streak, 0.26)),
              mth(nt, "MULTIPLY", band, 0.07))
    col = ramp(nt, fac, [(0.30, (0.33, 0.085, 0.016)), (0.50, (0.56, 0.165, 0.030)), (0.72, (0.72, 0.27, 0.055))])
    nt.links.new(col, b.inputs["Base Color"])
    fine = noise(nt, obj, 9.0, 6, 0.65).outputs[0]
    height = mth(nt, "ADD", fine, mth(nt, "MULTIPLY", band, 0.35))
    nt.links.new(bump(nt, height, 0.45, 0.03), b.inputs["Normal"])
    nt.links.new(map_range(nt, fine, 0.3, 0.7, 0.74, 0.9), b.inputs["Roughness"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def mat_paint(name, color, rough=0.4, coat=0.25, dirt=0.18):
    """Painted metal with faint grime so it is not a flat colour."""
    m, nt, out = node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.2, 1.2, 0.12)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    n = noise(nt, mp.outputs[0], 0.8, 6, 0.6).outputs[0]
    dark = tuple(c * (1 - dirt) for c in color)
    nt.links.new(ramp(nt, n, [(0.3, dark), (0.65, color)]), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def mat_worn(name, color, rough=0.55, dirt=0.25):
    """Painted steel on the launcher after many launches (the dark trim and the pale pipes and
    rails the engine close-ups look past; plain paint read as flat grey there): faint paint
    variation, rust running down the upright faces, chipped spots, soot that thickens toward the
    exhaust hole and the deck, and damp patches and drips that shine (so they catch the sparks)."""
    m, nt, out = node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    pos = geo.outputs["Position"]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(pos, sep.inputs[0])
    nrm = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(geo.outputs["Normal"], nrm.inputs[0])
    upright = map_range(nt, mth(nt, "ABSOLUTE", nrm.outputs["Z"]), 0.6, 0.3)
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.2, 1.2, 0.12)
    nt.links.new(pos, mp.inputs["Vector"])
    paint = ramp(nt, noise(nt, mp.outputs[0], 0.8, 6, 0.6).outputs[0],
                 [(0.3, tuple(c * (1 - dirt) for c in color)), (0.65, color)])
    # rust running down from the edges and bolts: long thin streaks on upright faces
    ms = nt.nodes.new("ShaderNodeMapping"); ms.inputs["Scale"].default_value = (3.0, 3.0, 0.07)
    nt.links.new(pos, ms.inputs["Vector"])
    streak = noise(nt, ms.outputs[0], 1.3, 5, 0.6).outputs[0]
    rustf = mth(nt, "MULTIPLY", map_range(nt, streak, 0.56, 0.74, 0.0, 0.75), upright)
    chips = map_range(nt, noise(nt, pos, 11.0, 3, 0.5).outputs[0], 0.66, 0.70, 0.0, 0.8)   # chipped paint
    rustf = mth(nt, "MAXIMUM", rustf, chips)
    rust = nt.nodes.new("ShaderNodeMix"); rust.data_type = "RGBA"
    nt.links.new(rustf, rust.inputs["Factor"]); nt.links.new(paint, rust.inputs["A"])
    rust.inputs["B"].default_value = (0.22, 0.09, 0.035, 1)
    # soot: heavy within a few metres of the exhaust hole and low down, in blotches
    dist = mth(nt, "SQRT", mth(nt, "ADD", mth(nt, "MULTIPLY", sep.outputs["X"], sep.outputs["X"]),
                               mth(nt, "MULTIPLY", sep.outputs["Y"], sep.outputs["Y"])))
    blot = noise(nt, pos, 0.5, 5, 0.65).outputs[0]
    soot = mth(nt, "MULTIPLY", map_range(nt, dist, 20.0, 8.0), map_range(nt, sep.outputs["Z"], DECK_Z + 10.0, DECK_Z + 0.5))
    soot = mth(nt, "MULTIPLY", soot, map_range(nt, blot, 0.3, 0.7, 0.45, 1.0))
    # damp: patches everywhere, and drips down the upright faces (shiny, a little darker)
    md = nt.nodes.new("ShaderNodeMapping"); md.inputs["Scale"].default_value = (2.0, 2.0, 0.15)
    nt.links.new(pos, md.inputs["Vector"])
    drip = mth(nt, "MULTIPLY", map_range(nt, noise(nt, md.outputs[0], 1.1, 4, 0.6).outputs[0], 0.58, 0.66), upright)
    damp = mth(nt, "MAXIMUM", map_range(nt, noise(nt, pos, 0.35, 4, 0.6).outputs[0], 0.55, 0.62), drip)
    shade = mth(nt, "MULTIPLY", map_range(nt, soot, 0.0, 1.0, 1.0, 0.2), map_range(nt, damp, 0.0, 1.0, 1.0, 0.65))
    col = nt.nodes.new("ShaderNodeVectorMath"); col.operation = "SCALE"
    nt.links.new(rust.outputs["Result"], col.inputs[0]); nt.links.new(shade, col.inputs["Scale"])
    nt.links.new(col.outputs[0], b.inputs["Base Color"])
    nt.links.new(map_range(nt, damp, 0.0, 1.0, rough, 0.1), b.inputs["Roughness"])
    fine = noise(nt, pos, 35.0, 3, 0.55).outputs[0]
    nt.links.new(bump(nt, mth(nt, "ADD", mth(nt, "MULTIPLY", fine, 0.3), mth(nt, "MULTIPLY", chips, -0.6)), 0.3, 0.01),
                 b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def mat_metal(name, color, rough=0.45, vary=0.25):
    m, nt, out = node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = noise(nt, tc.outputs["Object"], 1.6, 6, 0.6).outputs[0]
    nt.links.new(ramp(nt, n, [(0.3, tuple(c * (1 - vary) for c in color)), (0.7, color)]), b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 1.0
    nt.links.new(map_range(nt, n, 0.3, 0.7, rough - 0.08, rough + 0.12), b.inputs["Roughness"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def mat_rs25_nozzle():
    """Dull, slightly burnt silvery-bronze bell made of fine vertical cooling tubes."""
    m, nt, out = node_mat("RS25Nozzle")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    obj = tc.outputs["Object"]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(obj, sep.inputs[0])
    ang = mth(nt, "ARCTAN2", sep.outputs["Y"], sep.outputs["X"])
    tubes = mth(nt, "ADD", mth(nt, "MULTIPLY", mth(nt, "SINE", mth(nt, "MULTIPLY", ang, 270.0)), 0.5), 0.5)
    n = noise(nt, obj, 2.2, 6, 0.6).outputs[0]
    # heat tint: darker and bluer toward the exit, cleaner bronze higher up
    heat = mth(nt, "ADD", map_range(nt, sep.outputs["Z"], 0.0, 2.3, 0.0, 0.7), mth(nt, "MULTIPLY", n, 0.5))
    col = ramp(nt, heat, [(0.15, (0.13, 0.12, 0.13)), (0.45, (0.33, 0.25, 0.17)), (0.85, (0.52, 0.43, 0.32))])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
    nt.links.new(map_range(nt, tubes, 0.0, 1.0, 0.35, 0.0), mix.inputs["Factor"])
    nt.links.new(col, mix.inputs["A"]); mix.inputs["B"].default_value = (0.35, 0.33, 0.3, 1)
    nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 1.0
    nt.links.new(map_range(nt, n, 0.3, 0.7, 0.36, 0.55), b.inputs["Roughness"])
    nt.links.new(bump(nt, tubes, 0.6, 0.012), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


# ---------------------------------------------------------------- import
def import_joined(path, name):
    """Imports a glTF, bakes its transforms into the mesh and joins everything into one object."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH"]
    bpy.context.view_layer.update()
    for o in meshes:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    for o in new:
        if o.type != "MESH":
            bpy.data.objects.remove(o)
    return join(meshes, name)


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def bounds(o):
    n = len(o.data.vertices)
    c = np.empty(n * 3); o.data.vertices.foreach_get("co", c); c = c.reshape(-1, 3)
    return c.min(0), c.max(0)


def faces(me):
    n = len(me.polygons)
    c = np.empty(n * 3); me.polygons.foreach_get("center", c)
    nr = np.empty(n * 3); me.polygons.foreach_get("normal", nr)
    return c.reshape(-1, 3), nr.reshape(-1, 3)


def set_slots(o, mats, idx):
    o.data.materials.clear()
    for m in mats:
        o.data.materials.append(m)
    o.data.polygons.foreach_set("material_index", np.asarray(idx, dtype=np.int32))
    o.data.update()


def smooth(o, angle=35.0):
    me = o.data
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    try:
        me.set_sharp_from_angle(angle=math.radians(angle))
    except Exception as e:
        print("NOTE no sharp-from-angle:", e)
    me.update()


# ---------------------------------------------------------------- rocket
def build_rocket(models):
    """SLS from the grey model: drop its display stand, split it into core / upper / two boosters,
    paint each, and swap its plain engine cones for four detailed RS-25s."""
    sls = import_joined(os.path.join(models, SLS_FILE), "SLS")
    lo, hi = bounds(sls)
    s = MODEL_HEIGHT / (hi[2] - lo[2])
    sls.data.transform(Matrix.Translation((0, 0, -lo[2] * s)) @ Matrix.Scale(s, 4))
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0005)
    bpy.ops.mesh.separate(type="LOOSE")
    bpy.ops.object.mode_set(mode="OBJECT")
    groups = {"core": [], "upper": [], "bl": [], "br": []}
    nozzles = []
    for o in list(bpy.context.selected_objects):
        lo, hi = bounds(o)
        cx = (lo[0] + hi[0]) / 2
        if hi[0] - lo[0] > 18 and hi[2] < 3.5:          # the display stand
            bpy.data.objects.remove(o)
        elif hi[2] < 6.6 and abs(cx) < 4.5:             # plain engine cone
            nozzles.append(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]))
            bpy.data.objects.remove(o)
        elif abs(cx) > 4.6:
            groups["bl" if cx < 0 else "br"].append(o)
        elif lo[2] > 65.0:
            groups["upper"].append(o)
        else:
            groups["core"].append(o)
    base = min(n[2] for n in nozzles)                   # nozzle exit height in the model
    print(f"ROCKET scale {s:.4f}, nozzle exits at {base:.2f} m, engines {len(nozzles)}")

    foam = mat_foam()
    white = mat_paint("BoosterWhite", (0.80, 0.80, 0.78), rough=0.42, coat=0.2)
    upper_white = mat_paint("UpperWhite", (0.84, 0.84, 0.83), rough=0.32, coat=0.35, dirt=0.08)
    dark = mat_metal("BaseMetal", (0.07, 0.065, 0.06), rough=0.5)
    noz = mat_metal("BoosterNozzle", (0.10, 0.085, 0.07), rough=0.55)

    rocket = bpy.data.objects.new("Rocket", None)
    bpy.context.scene.collection.objects.link(rocket)
    parts = {}
    for key, name in (("core", "Core"), ("upper", "Upper"), ("bl", "BoosterL"), ("br", "BoosterR")):
        o = join(groups[key], name)
        o.data.transform(Matrix.Translation((0, 0, -base)))
        c, nr = faces(o.data)
        z = c[:, 2]
        if key == "core":        # orange foam; the underside of the engine section is bare dark metal
            set_slots(o, [foam, dark], ((z < 4.6) & (nr[:, 2] < -0.4)).astype(int))
        elif key == "upper":     # the cone under the upper stage is foam too; everything above is white
            set_slots(o, [foam, upper_white], (z > 72.8 - base).astype(int))
        else:                    # white booster, dark nozzle below the aft skirt
            set_slots(o, [white, noz], (z < 4.35 - base).astype(int))
        smooth(o)
        o.parent = rocket
        parts[key] = o

    rocket_detail.apply(sys.modules[__name__], rocket, parts)

    # Four RS-25s where the model's cones were.
    eng = import_joined(os.path.join(models, RS25_FILE), "RS25")
    restyle_rs25(eng)
    smooth(eng, 40)
    engines = []
    for i, (x, y, _) in enumerate(sorted(nozzles)):
        e = eng if i == 0 else eng.copy()               # linked copies share one mesh
        if i:
            bpy.context.scene.collection.objects.link(e)
        e.name = f"RS25_{i}"
        e.location = (x, y, 0)
        e.rotation_euler = (0, 0, math.atan2(y, x) + math.radians(35))
        e.parent = rocket
        engines.append(e)
    rocket_detail.engine_section(sys.modules[__name__], rocket, parts["core"], [(x, y) for x, y, _ in sorted(nozzles)])
    rocket.location = (0, 0, DECK_Z + LIFT)
    lo, hi = bounds(parts["br"])
    info = {"engines": [(x, y) for x, y, _ in sorted(nozzles)],
            "booster_x": rocket_detail.BOOSTER_X, "booster_y": rocket_detail.BOOSTER_Y,
            "parts": parts, "engine_objs": engines}
    return rocket, info


def restyle_rs25(o):
    """The model's black and red are not real: bronze tube-wall bell, dark grey machinery above."""
    me = o.data
    old = [s.material.name.split(".")[0] if s.material else "" for s in o.material_slots]
    n = len(me.polygons)
    mi = np.empty(n, dtype=np.int32); me.polygons.foreach_get("material_index", mi)
    c, _ = faces(me)
    low = c[:, 2] < 2.28                                  # the bell, below the throat ring
    names = np.array(old)[mi]
    new = [mat_rs25_nozzle(),                                                       # 0 bell
           mat_metal("RS25Band", (0.20, 0.17, 0.14), rough=0.5),                    # 1 stiffening bands
           mat_metal("RS25Dark", (0.035, 0.035, 0.038), rough=0.5),                 # 2 machinery
           mat_metal("RS25Pipe", (0.11, 0.11, 0.115), rough=0.42),                  # 3 pipes
           mat_metal("RS25Bolt", (0.30, 0.24, 0.15), rough=0.45),                   # 4 bolts
           principled("RS25Wrap", (0.02, 0.02, 0.022), metal=0.0, rough=0.8)]       # 5 clips, insulation
    idx = np.full(n, 2)
    idx[names == "metal_1"] = 3
    idx[names == "miedz"] = 4
    idx[names == "ciemny"] = 5
    idx[(names == "metal_2") & low] = 0
    idx[(names == "czerwone") & low] = 1
    idx[(names == "czerwone") & ~low] = 3
    set_slots(o, new, idx)


# ---------------------------------------------------------------- pad geometry kit
class Kit:
    """Collects boxes and beams into one mesh (far quicker than one object per part)."""
    def __init__(self):
        self.bm = bmesh.new()

    def _box(self, pts):
        v = [self.bm.verts.new(p) for p in pts]
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            self.bm.faces.new([v[i] for i in f])

    def box(self, lo, hi):
        self._box([(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])

    def beam(self, p0, p1, w, w2=None):
        p0, p1 = Vector(p0), Vector(p1)
        d = (p1 - p0)
        ax = d.normalized()
        side = ax.cross(Vector((0, 0, 1)))
        if side.length < 1e-4:
            side = Vector((1, 0, 0))
        side.normalize()
        up = side.cross(ax).normalized()
        a, b = side * w / 2, up * (w2 or w) / 2
        self._box([p + sa * a + sb * b for p in (p0, p1) for sa in (-1, 1) for sb in (-1, 1)])

    def pipe(self, p0, p1, r, sides=24):
        """A round pipe (smooth sides, flat ends), where a square beam read as a flat slab close up."""
        p0, p1 = Vector(p0), Vector(p1)
        ax = (p1 - p0).normalized()
        side = ax.cross(Vector((0, 0, 1)))
        if side.length < 1e-4:
            side = Vector((1, 0, 0))
        side.normalize()
        up = side.cross(ax).normalized()
        ring = [(side * math.cos(2 * math.pi * k / sides) + up * math.sin(2 * math.pi * k / sides)) * r for k in range(sides)]
        v0 = [self.bm.verts.new(p0 + d) for d in ring]
        v1 = [self.bm.verts.new(p1 + d) for d in ring]
        for k in range(sides):
            f = self.bm.faces.new((v0[k], v0[(k + 1) % sides], v1[(k + 1) % sides], v1[k])); f.smooth = True
        for p in (p0, p1):                                   # ends on their own vertices, so they stay flat
            self.bm.faces.new([self.bm.verts.new(p + d) for d in ring])

    def finish(self, name, mat):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me); self.bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        me.materials.append(mat)
        return o


def mat_concrete(name, tint=(0.42, 0.41, 0.39), scale=0.3, slabs=0.0):
    """Stained concrete. With slabs > 0 it is poured in squares that size, with dark joints,
    and scorched darker near the middle of the pad."""
    m, nt, out = node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    obj = tc.outputs["Object"]
    n = noise(nt, obj, scale, 10, 0.6).outputs[0]
    col = ramp(nt, n, [(0.3, tuple(c * 0.55 for c in tint)), (0.7, tint)])
    fine = noise(nt, obj, scale * 30, 4, 0.6).outputs[0]
    height = fine
    if slabs:
        sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(obj, sep.inputs[0])
        # Slabs laid like bricks (every other row shifted half a slab), with joints that wander a
        # little and are not all equally dark, so the floor is not a ruled grid.
        wander = noise(nt, obj, 0.05, 3, 0.5).outputs[0]
        row = mth(nt, "FLOOR", mth(nt, "DIVIDE", sep.outputs["Y"], slabs))
        shift = mth(nt, "MULTIPLY", mth(nt, "MODULO", row, 2.0), slabs / 2)
        xs = mth(nt, "ADD", mth(nt, "ADD", sep.outputs["X"], shift), mth(nt, "MULTIPLY", mth(nt, "SUBTRACT", wander, 0.5), 1.6))
        ys = mth(nt, "ADD", sep.outputs["Y"], mth(nt, "MULTIPLY", mth(nt, "SUBTRACT", wander, 0.5), 0.9))
        faint = map_range(nt, noise(nt, obj, 0.02, 4, 0.6).outputs[0], 0.3, 0.7, 0.25, 1.0)
        joint = None
        for coord in (xs, ys):
            f = mth(nt, "ABSOLUTE", mth(nt, "SUBTRACT", mth(nt, "FRACT", mth(nt, "DIVIDE", coord, slabs)), 0.5))
            j = mth(nt, "GREATER_THAN", f, 0.5 - 0.09 / slabs)
            joint = j if joint is None else mth(nt, "MAXIMUM", joint, j)
        joint = mth(nt, "MULTIPLY", joint, faint)
        wet = map_range(nt, noise(nt, obj, 0.045, 5, 0.6).outputs[0], 0.52, 0.62)       # puddles from the deluge
        wet = mth(nt, "MULTIPLY", wet, map_range(nt, mth(nt, "SQRT", mth(nt, "ADD", mth(nt, "MULTIPLY", sep.outputs["X"], sep.outputs["X"]),
                                                                         mth(nt, "MULTIPLY", sep.outputs["Y"], sep.outputs["Y"]))), 160.0, 60.0))
        # each slab a slightly different grey
        snap = nt.nodes.new("ShaderNodeVectorMath"); snap.operation = "SNAP"
        nt.links.new(obj, snap.inputs[0]); snap.inputs[1].default_value = (slabs, slabs, 1000.0)
        cell = nt.nodes.new("ShaderNodeTexWhiteNoise"); nt.links.new(snap.outputs[0], cell.inputs["Vector"])
        stain = noise(nt, obj, 0.035, 8, 0.7).outputs[0]
        dist = mth(nt, "SQRT", mth(nt, "ADD", mth(nt, "MULTIPLY", sep.outputs["X"], sep.outputs["X"]),
                                   mth(nt, "MULTIPLY", sep.outputs["Y"], sep.outputs["Y"])))
        shade = mth(nt, "MULTIPLY", map_range(nt, cell.outputs[0], 0.0, 1.0, 0.9, 1.05),
                    map_range(nt, stain, 0.25, 0.75, 0.5, 1.15))
        shade = mth(nt, "MULTIPLY", shade, map_range(nt, wet, 0.0, 1.0, 1.0, 0.55))
        shade = mth(nt, "MULTIPLY", shade, map_range(nt, dist, 25.0, 85.0, 0.45, 1.0))      # scorch
        shade = mth(nt, "MULTIPLY", shade, map_range(nt, joint, 0.0, 1.0, 1.0, 0.25))
        mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        nt.links.new(col, mix.inputs["A"])
        grey = nt.nodes.new("ShaderNodeCombineColor")
        for i in range(3):
            nt.links.new(shade, grey.inputs[i])
        nt.links.new(grey.outputs[0], mix.inputs["B"])
        col = mix.outputs["Result"]
        height = mth(nt, "SUBTRACT", fine, mth(nt, "MULTIPLY", joint, 3.0))
    nt.links.new(col, b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.85
    if slabs:
        nt.links.new(map_range(nt, wet, 0.0, 1.0, 0.85, 0.12), b.inputs["Roughness"])
    nt.links.new(bump(nt, height, 0.35, 0.02), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def mat_launcher(name, color, rough=0.6):
    """Painted steel plate for the launcher and tower: panel seams on a grid, grime that has run
    down the sides, darker blotches, and wet, shiny patches on top from the deluge water."""
    m, nt, out = node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    pos = geo.outputs["Position"]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(pos, sep.inputs[0])
    nrm = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(geo.outputs["Normal"], nrm.inputs[0])
    seam = None
    for ax, pitch in (("X", 2.05), ("Y", 2.085), ("Z", 1.9)):
        f = mth(nt, "ABSOLUTE", mth(nt, "SUBTRACT", mth(nt, "FRACT", mth(nt, "DIVIDE", sep.outputs[ax], pitch)), 0.5))
        line = mth(nt, "GREATER_THAN", f, 0.5 - 0.018 / pitch)
        line = mth(nt, "MULTIPLY", line, mth(nt, "LESS_THAN", mth(nt, "ABSOLUTE", nrm.outputs[ax]), 0.5))   # not on faces square to this axis
        seam = line if seam is None else mth(nt, "MAXIMUM", seam, line)
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.4, 1.4, 0.10)
    nt.links.new(pos, mp.inputs["Vector"])
    run = noise(nt, mp.outputs[0], 1.0, 6, 0.65).outputs[0]              # streaks that run downward
    blot = noise(nt, pos, 0.25, 5, 0.6).outputs[0]
    dirt = mth(nt, "MULTIPLY", map_range(nt, run, 0.35, 0.75, 1.0, 0.55), map_range(nt, blot, 0.3, 0.7, 0.8, 1.05))
    up = map_range(nt, nrm.outputs["Z"], 0.6, 0.9)
    wet = mth(nt, "MULTIPLY", up, map_range(nt, noise(nt, pos, 0.18, 4, 0.6).outputs[0], 0.42, 0.56))
    # damp drips down the upright faces too (shiny, so they catch the sparks' light)
    md = nt.nodes.new("ShaderNodeMapping"); md.inputs["Scale"].default_value = (2.0, 2.0, 0.15)
    nt.links.new(pos, md.inputs["Vector"])
    drip = map_range(nt, noise(nt, md.outputs[0], 1.1, 4, 0.6).outputs[0], 0.59, 0.67, 0.0, 0.85)
    wet = mth(nt, "MAXIMUM", wet, mth(nt, "MULTIPLY", drip, map_range(nt, mth(nt, "ABSOLUTE", nrm.outputs["Z"]), 0.6, 0.3)))
    # scorch: blackened deck and edges within a few metres of the exhaust hole
    hx = mth(nt, "DIVIDE", mth(nt, "ABSOLUTE", sep.outputs["X"]), HOLE_X + 4.5)
    hy = mth(nt, "DIVIDE", mth(nt, "ABSOLUTE", sep.outputs["Y"]), HOLE_Y + 4.5)
    scorch = mth(nt, "MULTIPLY", map_range(nt, mth(nt, "MAXIMUM", hx, hy), 1.0, 0.72),
                 map_range(nt, sep.outputs["Z"], DECK_Z - 9.0, DECK_Z - 2.0))
    scorch = mth(nt, "MULTIPLY", scorch, map_range(nt, blot, 0.2, 0.8, 0.55, 1.0))
    shade = mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", dirt, map_range(nt, seam, 0.0, 1.0, 1.0, 0.35)),
                map_range(nt, wet, 0.0, 1.0, 1.0, 0.5))
    shade = mth(nt, "MULTIPLY", shade, map_range(nt, scorch, 0.0, 1.0, 1.0, 0.22))
    # soot from many launches: everything is darker for the first twenty metres above the deck
    shade = mth(nt, "MULTIPLY", shade, map_range(nt, sep.outputs["Z"], DECK_Z + 1.0, DECK_Z + 22.0, 0.62, 1.0))
    base = nt.nodes.new("ShaderNodeRGB"); base.outputs[0].default_value = (*color, 1)
    sc_n = nt.nodes.new("ShaderNodeVectorMath"); sc_n.operation = "SCALE"
    nt.links.new(base.outputs[0], sc_n.inputs[0]); nt.links.new(shade, sc_n.inputs["Scale"])
    # rust where the grime has run, strongest below the seams
    rust = nt.nodes.new("ShaderNodeMix"); rust.data_type = "RGBA"
    nt.links.new(mth(nt, "MULTIPLY", map_range(nt, run, 0.5, 0.78, 0.0, 0.8), map_range(nt, nrm.outputs["Z"], 0.5, 0.2)),
                 rust.inputs["Factor"])
    nt.links.new(sc_n.outputs[0], rust.inputs["A"]); rust.inputs["B"].default_value = (0.20, 0.09, 0.04, 1)
    # a worn yellow keep-clear line painted on the deck round the exhaust hole, outside the ring main
    edge = mth(nt, "MAXIMUM", mth(nt, "SUBTRACT", mth(nt, "ABSOLUTE", sep.outputs["X"]), HOLE_X),
               mth(nt, "SUBTRACT", mth(nt, "ABSOLUTE", sep.outputs["Y"]), HOLE_Y))
    stripe = mth(nt, "MULTIPLY", mth(nt, "GREATER_THAN", edge, 3.55), mth(nt, "LESS_THAN", edge, 3.75))
    stripe = mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", stripe, map_range(nt, nrm.outputs["Z"], 0.8, 0.95)),
                 map_range(nt, noise(nt, pos, 3.0, 4, 0.6).outputs[0], 0.38, 0.5))               # worn through in places
    stripe = mth(nt, "MULTIPLY", stripe, map_range(nt, scorch, 0.0, 1.0, 0.8, 0.35))
    paint = nt.nodes.new("ShaderNodeMix"); paint.data_type = "RGBA"
    nt.links.new(stripe, paint.inputs["Factor"]); nt.links.new(rust.outputs["Result"], paint.inputs["A"])
    paint.inputs["B"].default_value = (0.42, 0.31, 0.05, 1)
    nt.links.new(paint.outputs["Result"], b.inputs["Base Color"])
    nt.links.new(map_range(nt, wet, 0.0, 1.0, rough, 0.08), b.inputs["Roughness"])
    b.inputs["Metallic"].default_value = 0.2
    # bolt heads: small raised dots in a regular grid, kept only beside the seams
    vor = nt.nodes.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value = 3.2
    vor.inputs["Randomness"].default_value = 0.0
    nt.links.new(pos, vor.inputs["Vector"])
    near_seam = None
    for ax, pitch in (("X", 2.05), ("Y", 2.085), ("Z", 1.9)):
        f = mth(nt, "ABSOLUTE", mth(nt, "SUBTRACT", mth(nt, "FRACT", mth(nt, "DIVIDE", sep.outputs[ax], pitch)), 0.5))
        band = mth(nt, "MULTIPLY", mth(nt, "GREATER_THAN", f, 0.5 - 0.16 / pitch),
                   mth(nt, "LESS_THAN", mth(nt, "ABSOLUTE", nrm.outputs[ax]), 0.5))
        near_seam = band if near_seam is None else mth(nt, "MAXIMUM", near_seam, band)
    bolt = mth(nt, "MULTIPLY", map_range(nt, vor.outputs["Distance"], 0.09, 0.05), near_seam)
    height = mth(nt, "ADD", mth(nt, "SUBTRACT", blot, mth(nt, "MULTIPLY", seam, 2.0)), mth(nt, "MULTIPLY", bolt, 1.5))
    nt.links.new(bump(nt, height, 0.5, 0.02), b.inputs["Normal"])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def skin_radius(z):
    """Rocket radius at height z above the nozzle exits (measured from the model)."""
    if z < 63.2:
        return 4.25
    if z < 70.4:
        return 4.2 + (2.7 - 4.2) * (z - 63.2) / 7.2
    if z < 81.5:
        return 2.9
    return 2.5


def sorted_box(p, q):
    """Two opposite corners in any order -> (low corner, high corner) for Kit.box."""
    return tuple(min(a, b) for a, b in zip(p, q)), tuple(max(a, b) for a, b in zip(p, q))


def build_pad():
    """Mobile launcher: deck with the exhaust hole, a tall grey tower behind the rocket with
    umbilical arms, service masts, the flame deflector below, and three lightning towers."""
    rng = random.Random(7)
    steel = mat_launcher("LauncherGrey", (0.36, 0.37, 0.38))
    dark = mat_worn("LauncherDark", (0.10, 0.10, 0.105), rough=0.7, dirt=0.3)
    light = mat_worn("TowerLight", (0.62, 0.63, 0.64), rough=0.55, dirt=0.25)
    white = mat_paint("PadWhite", (0.8, 0.8, 0.8), rough=0.5, coat=0.1, dirt=0.15)
    conc = mat_concrete("PadConcrete", (0.36, 0.35, 0.33), 0.08, slabs=12.0)
    gravel = mat_concrete("Crawlerway", (0.34, 0.29, 0.22), 1.5)
    lamp, lt, lo_ = node_mat("Floodlight")
    em = lt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.93, 0.8, 1)
    em.inputs["Strength"].default_value = 14.0; lt.links.new(em.outputs[0], lo_.inputs[0])
    beacon, bt, bo_ = node_mat("Beacon")
    em = bt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.05, 0.02, 1)
    em.inputs["Strength"].default_value = 25.0; bt.links.new(em.outputs[0], bo_.inputs[0])
    # darker, grimier plate for the boxes on the deck that the engine close-ups look past
    grime = mat_launcher("DeckGrime", (0.16, 0.16, 0.165), rough=0.7)
    K = {k: Kit() for k in ("steel", "dark", "light", "white", "conc", "gravel", "lamp", "beacon", "grime")}
    t = 7.6
    z0, z1 = DECK_Z - t, DECK_Z
    # deck: four blocks around the hole (also used, as a copy, to stop the smoke)
    blocks = [((-ML_X, ML_Y0, z0), (ML_X, -HOLE_Y, z1)), ((-ML_X, HOLE_Y, z0), (ML_X, ML_Y1, z1)),
              ((-ML_X, -HOLE_Y, z0), (-HOLE_X, HOLE_Y, z1)), ((HOLE_X, -HOLE_Y, z0), (ML_X, HOLE_Y, z1))]
    for lo, hi in blocks:
        K["steel"].box(lo, hi)
    # girders along the sides of the launcher, so it is not a plain box
    for x in np.arange(-ML_X, ML_X + 0.1, 4.1):
        for y in (ML_Y0 - 0.25, ML_Y1 + 0.25):
            K["steel"].box((x - 0.25, y - 0.25, z0), (x + 0.25, y + 0.25, z1))
    for y in np.arange(ML_Y0, ML_Y1 + 0.1, 4.17):
        for x in (-ML_X - 0.25, ML_X + 0.25):
            K["steel"].box((x - 0.25, y - 0.25, z0), (x + 0.25, y + 0.25, z1))
    for zz in (z0, (z0 + z1) / 2, z1 - 0.35):
        K["dark"].box((-ML_X - 0.35, ML_Y0 - 0.35, zz), (ML_X + 0.35, ML_Y0 - 0.2, zz + 0.35))
        K["dark"].box((-ML_X - 0.35, ML_Y0, zz), (-ML_X - 0.2, ML_Y1, zz + 0.35))
        K["dark"].box((ML_X + 0.2, ML_Y0, zz), (ML_X + 0.35, ML_Y1, zz + 0.35))
    # handrail round the deck
    for (a, b) in (((-ML_X, ML_Y0), (ML_X, ML_Y0)), ((-ML_X, ML_Y0), (-ML_X, ML_Y1)),
                   ((ML_X, ML_Y0), (ML_X, ML_Y1)), ((-ML_X, ML_Y1), (ML_X, ML_Y1))):
        for h in (0.55, 1.1):
            K["light"].beam((*a, z1 + h), (*b, z1 + h), 0.07)
        n = int((Vector(b) - Vector(a)).length / 2.5)
        for i in range(n + 1):
            p = Vector(a).lerp(Vector(b), i / n)
            K["light"].beam((p.x, p.y, z1), (p.x, p.y, z1 + 1.1), 0.07)
    # flame trench: walls under the long sides, so the exhaust can only leave at the two ends (-x, +x)
    trench = [((-ML_X, -10.4, 0.0), (ML_X, -9.2, z0)), ((-ML_X, 9.2, 0.0), (ML_X, 10.4, z0))]
    for lo, hi in trench:
        K["conc"].box(lo, hi)
    # pedestals the launcher rests on
    for x in (-16.5, 16.5):
        for y in (-13.5, 8.0, 29.5):
            K["conc"].box((x - 2.2, y - 2.2, 0), (x + 2.2, y + 2.2, z0))
    # beams across the hole carrying the booster support posts
    for sx in (-1, 1):
        for bx in (5.3, 9.3):
            K["dark"].box((sx * bx - 0.5, -HOLE_Y, z1 - 2.2), (sx * bx + 0.5, HOLE_Y, z1))
            for py in (-2.1, 2.1):
                K["grime"].box((sx * bx - 0.45, py - 0.45, z1), (sx * bx + 0.45, py + 0.45, z1 + LIFT + 1.85))
                for zz in (z1 + 0.3, z1 + LIFT + 1.55):                                       # bolted flanges
                    K["dark"].box((sx * bx - 0.56, py - 0.56, zz), (sx * bx + 0.56, py + 0.56, zz + 0.22))
    # tail service masts beside the core's base
    for sx in (-1, 1):
        K["grime"].box((sx * 3.4 - 1.4, 7.0, z1), (sx * 3.4 + 1.4, 9.8, z1 + 9.0))
        K["grime"].box((sx * 3.4 - 1.0, 5.2, z1 + 6.0), (sx * 3.4 + 1.0, 7.0, z1 + 9.6))
        # pipes and cable runs up the faces the close-ups see, held by bands
        for xx in (-0.95, -0.55, 0.4, 0.9):
            K["dark"].beam((sx * 3.4 + xx, 6.92, z1), (sx * 3.4 + xx, 6.92, z1 + 5.9), 0.13 if xx < 0 else 0.09)
        for zz in (z1 + 1.2, z1 + 3.4, z1 + 5.4):
            K["dark"].box((sx * 3.4 - 1.42, 6.85, zz), (sx * 3.4 + 1.42, 6.98, zz + 0.12))
        for xx in (-0.5, 0.5):
            K["dark"].box((sx * 3.4 + xx - 0.32, 6.86, z1 + 1.6), (sx * 3.4 + xx + 0.32, 6.98, z1 + 2.5))   # junction boxes
        K["dark"].beam((sx * 3.4, 5.2, z1 + 8.2), (sx * 2.6, 4.3, z1 + LIFT + 6.0), 0.5)
    # deck clutter: cabinets, pipe runs
    for _ in range(46):
        x = rng.uniform(-ML_X + 1.5, ML_X - 1.5); y = rng.uniform(ML_Y0 + 1.2, ML_Y1 - 1.2)
        if abs(x) < HOLE_X + 2 and abs(y) < HOLE_Y + 5 or (abs(x) < 7.5 and 14 < y < 28):
            continue
        if y < -4.0:               # the south strip stays clear: the engine close-ups look across it
            continue
        w, d, h = rng.uniform(0.8, 3.0), rng.uniform(0.8, 2.4), rng.uniform(0.7, 2.6)
        K[rng.choice(("steel", "grime", "dark"))].box((x - w / 2, y - d / 2, z1), (x + w / 2, y + d / 2, z1 + h))
    for y in (ML_Y0 + 2.0, ML_Y0 + 2.6, -HOLE_Y - 2.5):
        K["dark"].beam((-ML_X + 1, y, z1 + 0.35), (ML_X - 1, y, z1 + 0.35), 0.3)

    # ---- tower
    w = TOWER_W / 2
    ty0, ty1 = TOWER_Y - w, TOWER_Y + w
    top = z1 + TOWER_H
    corners = [(-w, ty0), (w, ty0), (w, ty1), (-w, ty1)]
    for (x, y) in corners:
        K["steel"].beam((x, y, z1), (x, y, top), 0.95)
    step = TOWER_H / 17
    for i in range(17):
        a, b = z1 + i * step, z1 + (i + 1) * step
        for k in range(4):
            (xa, ya), (xb, yb) = corners[k], corners[(k + 1) % 4]
            K["steel"].beam((xa, ya, b), (xb, yb, b), 0.5)
            K["steel"].beam((xa, ya, a), (xb, yb, b), 0.28)
            K["steel"].beam((xb, yb, a), (xa, ya, b), 0.28)
        K["dark"].box((-w + 0.3, ty0 + 0.3, b - 0.15), (w - 0.3, ty1 - 0.3, b + 0.1))       # floor
        for (a2, b2) in ((corners[0], corners[1]), (corners[1], corners[2]), (corners[3], corners[0])):
            K["light"].beam((*a2, b + 1.1), (*b2, b + 1.1), 0.07)                              # rail
        # equipment on some floors
        for _ in range(3):
            x = rng.uniform(-w + 1.2, w - 1.2); y = rng.uniform(ty0 + 1.2, ty1 - 1.2)
            if abs(x) < 3.4 and abs(y - TOWER_Y) < 3.4:
                continue
            K[rng.choice(("light", "steel"))].box((x - 0.8, y - 0.6, b + 0.1), (x + 0.8, y + 0.6, b + rng.uniform(1.0, 2.6)))
    K["light"].box((-2.8, TOWER_Y - 2.8, z1), (2.8, TOWER_Y + 2.8, top + 3.5))                # lift shaft
    for x in (-5.2, -4.6, 4.3, 5.0):
        K["dark"].beam((x, ty0 - 0.3, z1), (x, ty0 - 0.3, top - 4), 0.32)                     # pipes
    K["steel"].box((-w - 0.5, ty0 - 0.5, top), (w + 0.5, ty1 + 0.5, top + 0.6))
    K["white"].beam((0, TOWER_Y, top), (0, TOWER_Y, top + 17), 0.5)                           # mast
    # ---- arms from the tower to the rocket (heights above the nozzle exits). Each arm is its own
    # object, hinged at the tower, so it can swing clear at liftoff.
    rz = z1 + LIFT
    arms = []
    for zl, half, room in ((33.0, 1.0, False), (46.0, 1.3, False), (59.5, 1.3, False), (66.5, 1.1, False),
                           (74.5, 1.1, False), (80.6, 1.3, True)):
        z = rz + zl
        A = {k: Kit() for k in ("steel", "dark", "end")}
        y_end = skin_radius(zl) + (2.6 if room else 1.7)
        for xx in (-half, half):
            for zz in (0, 2 * half):
                A["steel"].beam((xx, ty0, z + zz), (xx, y_end, z + zz), 0.26)
        n = max(2, int((ty0 - y_end) / (2 * half)))
        for i in range(n):
            ya = ty0 + (y_end - ty0) * i / n; yb = ty0 + (y_end - ty0) * (i + 1) / n
            for xx in (-half, half):
                A["steel"].beam((xx, ya, z), (xx, yb, z + 2 * half), 0.16)
                A["steel"].beam((xx, yb, z), (xx, yb, z + 2 * half), 0.16)
            A["steel"].beam((-half, yb, z + 2 * half), (half, yb, z + 2 * half), 0.16)
            for xx in (-half, half):                                              # walkway rail
                A["steel"].beam((xx, ya, z + 1.1), (xx, yb, z + 1.1), 0.06)
        A["dark"].box((-half, y_end, z - 0.1), (half, ty0, z + 0.05))
        for xx in (-half + 0.25, half - 0.25):                                    # hoses along the arm
            A["dark"].beam((xx, ty0, z + 0.35), (xx, y_end + 0.3, z + 0.35), 0.2)
        if room:   # crew access arm ends in the white room at the capsule hatch
            A["end"].box((-1.9, skin_radius(zl) + 0.3, z - 0.3), (1.9, y_end + 0.4, z + 3.0))
        else:
            A["end"].box((-half - 0.2, y_end - 0.1, z - 0.2), (half + 0.2, y_end + 0.9, z + 2 * half + 0.2))
        hinge = Vector((half, ty0, z))
        root = None
        for key, mat in (("steel", steel), ("dark", dark), ("end", white if room else light)):
            ob = A[key].finish(f"Arm{len(arms)}_{key}", mat)
            ob.data.transform(Matrix.Translation(-hinge))
            if root is None:
                root = ob; ob.location = hinge
            else:
                ob.parent = root
        if not room:
            # the umbilical: hoses and cables from the arm's end plate across to the rocket, sagging a
            # little. A separate object hinged at the plate, so it can drop away when the arm lets go.
            hk = Kit()
            skin = skin_radius(zl) + 0.04
            for off, dz in ((-0.55, 0.9), (-0.2, 1.5), (0.15, 0.6), (0.5, 1.2)):
                mid = ((y_end + skin) / 2, z + dz - 0.22)
                hk.beam((off, y_end, z + dz), (off * 0.8, mid[0], mid[1]), 0.16)
                hk.beam((off * 0.8, mid[0], mid[1]), (off * 0.6, skin, z + dz - 0.1), 0.16)
            hk.box((-half * 0.7, skin, z + 0.3), (half * 0.7, skin + 0.12, z + 1.9))            # plate on the rocket's skin
            hose = hk.finish(f"Hose{len(arms)}", dark)
            pivot = Vector((0.0, y_end, z + 1.0))
            hose.data.transform(Matrix.Translation(-pivot))
            hose.parent = root; hose.location = pivot - hinge
        arms.append(root)
    # ---- pad surface, flame deflector, lightning towers
    # (the ground itself, the hardstand, the crawlerway and the mound are built in environment.py)
    for kx, ky in ((63, 262), (118, 96), (-130, -75)):
        h, a0, a1, lev = 150.0, 7.0, 1.6, 15
        for i in range(lev):
            za, zb = i * h / lev, (i + 1) * h / lev
            ra = a0 + (a1 - a0) * i / lev; rb = a0 + (a1 - a0) * (i + 1) / lev
            for k in range(4):
                sx, sy = ((-1, -1), (1, -1), (1, 1), (-1, 1))[k]
                tx, ty = ((-1, -1), (1, -1), (1, 1), (-1, 1))[(k + 1) % 4]
                K["steel"].beam((kx + sx * ra, ky + sy * ra, za), (kx + sx * rb, ky + sy * rb, zb), 0.55)
                K["steel"].beam((kx + sx * rb, ky + sy * rb, zb), (kx + tx * rb, ky + ty * rb, zb), 0.3)
                K["steel"].beam((kx + sx * ra, ky + sy * ra, za), (kx + tx * rb, ky + ty * rb, zb), 0.26)
        K["white"].beam((kx, ky, h), (kx, ky, h + 30), 1.0)
        K["beacon"].box((kx - 0.8, ky - 0.8, h + 30), (kx + 0.8, ky + 0.8, h + 31.6))
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):          # footings, for a tower that stands off the mound
            K["conc"].box((kx + sx * a0 - 1.0, ky + sy * a0 - 1.0, environment.GROUND_Z - 0.5), (kx + sx * a0 + 1.0, ky + sy * a0 + 1.0, 0.3))

    # ---- more tower detail: mid-height beams, stairs up the west face, pipes, floodlights
    for i in range(17):
        a, b = z1 + i * step, z1 + (i + 1) * step
        mid = (a + b) / 2
        for (xa, ya), (xb, yb) in ((corners[0], corners[1]), (corners[3], corners[0])):
            K["steel"].beam((xa, ya, mid), (xb, yb, mid), 0.2)
            K["steel"].beam(((xa + xb) / 2, (ya + yb) / 2, a), ((xa + xb) / 2, (ya + yb) / 2, b), 0.2)
        sx0 = -w - 1.7
        ya, yb = (ty0 + 1.2, ty1 - 1.2) if i % 2 == 0 else (ty1 - 1.2, ty0 + 1.2)
        K["dark"].beam((sx0, ya, a), (sx0, yb, b), 1.2, 0.14)                               # stair flight
        for off in (-0.6, 0.6):
            K["light"].beam((sx0 + off, ya, a + 1.05), (sx0 + off, yb, b + 1.05), 0.06)     # hand rails
        K["dark"].box((-w - 2.4, yb - 1.1, b - 0.1), (-w, yb + 1.1, b))                     # landing
        K["light"].beam((-w - 2.4, yb - 1.1, b + 1.05), (-w - 2.4, yb + 1.1, b + 1.05), 0.06)
        if i % 3 == 1:                                                                      # pipe rack, lights
            for face_y, xs in ((ty0 - 0.45, (-w, w)),):
                for dz in (1.9, 2.4, 2.9):
                    K["dark"].beam((xs[0], face_y, b + dz), (xs[1], face_y, b + dz), 0.24)
            for dz in (2.0, 2.6):
                K["dark"].beam((-w - 0.45, ty0, b + dz), (-w - 0.45, ty1, b + dz), 0.24)
            for lx in (-w - 0.5, w + 0.5):
                K["steel"].box((lx - 0.7, ty0 - 0.9, b + 3.3), (lx + 0.7, ty0 - 0.3, b + 4.3))
                K["lamp"].box((lx - 0.6, ty0 - 0.98, b + 3.4), (lx + 0.6, ty0 - 0.9, b + 4.2))
    for y in (ty0, ty1):
        K["steel"].beam((-w - 2.4, y, z1), (-w - 2.4, y, top), 0.22)                        # stair posts
    for y in (TOWER_Y - 2.0, TOWER_Y - 1.2, TOWER_Y + 2.4):
        K["dark"].beam((-w - 0.4, y, z1), (-w - 0.4, y, top - 3), 0.3)                      # pipes, west face
    for x in (-2.0, -1.2, 0.6, 1.5, 2.3):
        K["dark"].beam((x, ty0 - 0.35, z1), (x, ty0 - 0.35, top - 10), 0.22)                # pipes, rocket side
    K["beacon"].box((-0.5, TOWER_Y - 0.5, top + 17), (0.5, TOWER_Y + 0.5, top + 18))
    for i in range(17):
        a, b = z1 + i * step, z1 + (i + 1) * step
        for k in range(4):                                   # K-bracing and a mid post on every face
            (xa, ya), (xb, yb) = corners[k], corners[(k + 1) % 4]
            mx, my = (xa + xb) / 2, (ya + yb) / 2
            K["steel"].beam((mx, my, a), (xa, ya, (a + b) / 2), 0.16)
            K["steel"].beam((mx, my, a), (xb, yb, (a + b) / 2), 0.16)
            if k in (1, 2):                                  # the two faces the first pass left plain
                K["steel"].beam((xa, ya, (a + b) / 2), (xb, yb, (a + b) / 2), 0.2)
                K["steel"].beam((mx, my, a), (mx, my, b), 0.2)
            # railing with posts and a kick plate round every floor
            for h in (0.55, 1.1):
                K["light"].beam((xa, ya, b + h), (xb, yb, b + h), 0.05)
            for j in range(1, 6):
                px, py = xa + (xb - xa) * j / 6, ya + (yb - ya) * j / 6
                K["light"].beam((px, py, b + 0.1), (px, py, b + 1.1), 0.05)
            K["dark"].beam((xa, ya, b + 0.18), (xb, yb, b + 0.18), 0.04, 0.16)
        # lift doors on the shaft, a junction box and a work light on each floor
        K["dark"].box((-1.0, TOWER_Y - 2.86, b + 0.1), (1.0, TOWER_Y - 2.8, b + 2.3))
        K["steel"].box((-1.15, TOWER_Y - 2.9, b + 2.3), (1.15, TOWER_Y - 2.8, b + 2.5))
        jx = -w + 0.9 if i % 2 else w - 0.9
        K["light"].box((jx - 0.45, ty0 + 0.5, b + 0.8), (jx + 0.45, ty0 + 0.85, b + 1.9))
        K["lamp"].box((jx - 0.25, ty0 + 0.25, b + 2.6), (jx + 0.25, ty0 + 0.45, b + 2.8))
    for x in (-3.9, -3.3, 3.2):                              # cable trays climbing the rocket side
        K["dark"].beam((x, ty0 - 0.3, z1), (x, ty0 - 0.3, top - 6), 0.45, 0.1)
    for y in (TOWER_Y + 3.6, TOWER_Y + 4.4):                 # and the west side
        K["dark"].beam((-w - 0.35, y, z1), (-w - 0.35, y, top - 6), 0.1, 0.45)
    for x in (-2.3, 2.3):                                    # lift guide rails
        K["steel"].beam((x, TOWER_Y - 2.85, z1), (x, TOWER_Y - 2.85, top + 3), 0.12)
    # emergency escape: four baskets near the top on slide wires that run down to the ground far to the west
    for j in range(4):
        y = ty0 + 1.5 + j * 3.0
        za = top - 12.5
        K["dark"].beam((-w - 0.6, y, za + 2.6), (-340.0, y + 6.0 * j - 9.0, 1.0), 0.07)
        K["light"].box((-w - 2.2, y - 0.7, za), (-w - 0.6, y + 0.7, za + 1.3))
        K["dark"].beam((-w - 1.4, y, za + 1.3), (-w - 1.4, y, za + 2.55), 0.06)
        for py in (y - 0.7, y + 0.7):
            K["light"].beam((-w - 2.2, py, za + 1.3), (-w - 0.6, py, za + 2.0), 0.05)
    K["dark"].box((-w - 2.6, ty0, top - 12.7), (-w, ty1, top - 12.55))                          # their platform
    K["steel"].box((-4.5, TOWER_Y - 4.5, top + 0.6), (4.5, TOWER_Y + 4.5, top + 4.2))       # machine room
    K["steel"].beam((-w, ty0, top + 0.6), (-4.5, TOWER_Y - 4.5, top + 4.2), 0.3)
    K["steel"].beam((w, ty0, top + 0.6), (4.5, TOWER_Y - 4.5, top + 4.2), 0.3)

    # ---- more launcher detail
    for (x, y) in RAINBIRDS:
        # the deluge water cannons ("rainbirds"): a grimy steel standpipe with bolted flanges,
        # an elbow and a nozzle barrel aimed over the exhaust hole, fed by a pipe along the deck
        d = Vector((-x, -y, 0.0)).normalized()
        K["grime"].beam((x, y, z1), (x, y, z1 + 3.0), 0.62)
        for zz in (z1 + 0.25, z1 + 1.6, z1 + 2.9):
            K["dark"].box((x - 0.42, y - 0.42, zz), (x + 0.42, y + 0.42, zz + 0.12))
        K["grime"].beam((x, y, z1 + 3.0), (x + d.x * 0.6, y + d.y * 0.6, z1 + 3.55), 0.58)
        K["grime"].beam((x + d.x * 0.6, y + d.y * 0.6, z1 + 3.55), (x + d.x * 2.3, y + d.y * 2.3, z1 + 4.05), 0.42)
        K["dark"].beam((x + d.x * 2.15, y + d.y * 2.15, z1 + 4.0), (x + d.x * 2.45, y + d.y * 2.45, z1 + 4.09), 0.55)
        K["dark"].beam((x - d.x * 0.2, y - d.y * 0.2, z1 + 0.3), (x - d.x * 4.0, y - d.y * 4.0, z1 + 0.3), 0.36)
    for (x, y) in ((ML_X - 1, ML_Y0 + 1), (-ML_X + 1, ML_Y1 - 1), (ML_X - 1, ML_Y1 - 1)):
        K["steel"].beam((x, y, z1), (x, y, z1 + 15), 0.32)                                  # light masts
        K["steel"].box((x - 1.5, y - 0.3, z1 + 13.6), (x + 1.5, y + 0.3, z1 + 15.4))
        K["lamp"].box((x - 1.35, y - 0.4, z1 + 13.75), (x + 1.35, y - 0.3, z1 + 15.25))
    for x in np.arange(-ML_X + 0.6, ML_X - 3.5, 4.1):                                       # doors and vents
        if rng.random() < 0.6:
            K["dark"].box((x + 0.5, ML_Y0 - 0.07, z0 + 1.0), (x + 3.0, ML_Y0, z0 + rng.choice((3.2, 4.4))))
    for y in np.arange(ML_Y0 + 0.6, ML_Y1 - 3.5, 4.17):
        if rng.random() < 0.6:
            K["dark"].box((-ML_X - 0.07, y + 0.5, z0 + 1.0), (-ML_X, y + 3.0, z0 + rng.choice((3.2, 4.4))))
    for dz, r in ((5.6, 0.3), (6.2, 0.22)):                                                 # pipes along the sides
        K["light"].beam((-ML_X - 0.75, ML_Y0 - 0.75, z0 + dz), (ML_X + 0.75, ML_Y0 - 0.75, z0 + dz), r)
        K["light"].beam((-ML_X - 0.75, ML_Y0 - 0.75, z0 + dz), (-ML_X - 0.75, ML_Y1, z0 + dz), r)
    for x in (-12.0, 4.0, 13.0):
        K["light"].beam((x, ML_Y0 - 0.75, z0 + 5.6), (x, ML_Y0 - 0.75, 0.0), 0.3)
    for y in (-6.0, 12.0, 24.0):
        K["light"].beam((-ML_X - 0.75, y, z0 + 5.6), (-ML_X - 0.75, y, 0.0), 0.3)
    # ---- the two sides of the launcher that cameras look at (south, west): a catwalk with a rail
    # and brackets, cable trays, pipes of several sizes with flanges, risers, junction boxes,
    # ladders, a row of work lights under the deck edge
    def side_points(face, a):
        """A point on a side face at distance `a` along it, `out` metres proud of it."""
        if face == "south":
            return lambda out, zz: (-ML_X + a, ML_Y0 - out, zz)
        return lambda out, zz: (-ML_X - out, ML_Y0 + a, zz)

    for face, length in (("south", 2 * ML_X), ("west", ML_Y1 - ML_Y0)):
        P = lambda a, out, zz: side_points(face, a)(out, zz)
        zc = z0 + 3.4
        K["dark"].box(*sorted_box(P(0, 0.35, zc - 0.12), P(length, 1.7, zc)))                # catwalk floor
        for h in (0.55, 1.1):
            K["light"].beam(P(0, 1.65, zc + h), P(length, 1.65, zc + h), 0.06)
        for a in np.arange(0, length + 0.1, 2.05):
            K["light"].beam(P(a, 1.65, zc), P(a, 1.65, zc + 1.1), 0.06)
            if int(round(a / 2.05)) % 2 == 0:
                K["steel"].beam(P(a, 0.3, zc - 1.6), P(a, 1.6, zc - 0.12), 0.14)              # bracket
        for zz, w_, t_ in ((z1 - 1.0, 0.55, 0.12), (z1 - 1.55, 0.4, 0.1)):                   # cable trays
            K["dark"].box(*sorted_box(P(0.5, 0.3, zz), P(length - 0.5, 0.3 + w_, zz + t_)))
        for zz, r in ((z0 + 0.9, 0.42), (z0 + 1.7, 0.2), (z0 + 2.3, 0.14), (z1 - 2.4, 0.3)):  # pipes
            K["light" if r > 0.25 else "dark"].beam(P(0.3, 0.55 + r, zz), P(length - 0.3, 0.55 + r, zz), 2 * r)
            for a in np.arange(1.5, length, 3.4):
                K["steel"].beam(P(a, 0.55 + r, zz), P(a + 0.16, 0.55 + r, zz), 2 * r + 0.16)  # flanges
        for a in np.arange(3.0, length, 6.15):                                                # risers, lights
            K["dark"].beam(P(a, 0.5, z0 + 0.9), P(a, 0.5, z1 - 1.0), 0.18)
            K["lamp"].box(*sorted_box(P(a + 1.0, 0.1, z1 - 0.55), P(a + 1.6, 0.3, z1 - 0.4)))
        for _ in range(9):                                                                    # junction boxes
            a = rng.uniform(1.0, length - 2.0); zz = rng.uniform(z0 + 3.9, z1 - 2.9)
            K[rng.choice(("light", "steel"))].box(*sorted_box(P(a, 0.0, zz), P(a + rng.uniform(0.5, 1.2), rng.uniform(0.2, 0.45), zz + rng.uniform(0.5, 1.1))))
        for a in (length * 0.31, length * 0.78):                                              # ladders
            for off in (0.0, 0.5):
                K["light"].beam(P(a + off, 0.25, 0.0), P(a + off, 0.25, zc), 0.06)
            for zz in np.arange(0.4, zc, 0.4):
                K["light"].beam(P(a, 0.25, zz), P(a + 0.5, 0.25, zz), 0.04)
        # cross-bracing between the side girders, and vent grilles with slats above the catwalk
        for i, a in enumerate(np.arange(0.0, length - 4.0, 4.1)):
            if i % 2 == 0:
                K["steel"].beam(P(a + 0.3, 0.12, zc + 0.4), P(a + 3.8, 0.12, z1 - 0.5), 0.13)
                K["steel"].beam(P(a + 3.8, 0.12, zc + 0.4), P(a + 0.3, 0.12, z1 - 0.5), 0.13)
            elif rng.random() < 0.7:
                K["dark"].box(*sorted_box(P(a + 0.9, 0.0, zc + 1.6), P(a + 3.2, 0.05, zc + 2.9)))
                for zz in np.arange(zc + 1.7, zc + 2.85, 0.19):
                    K["light"].box(*sorted_box(P(a + 0.95, 0.04, zz), P(a + 3.15, 0.13, zz + 0.07)))
    # ---- on the deck: the sound-suppression water pipes (a ring main round the exhaust hole with a
    # feed to every nozzle), hatches with raised frames, more cable trays
    ring = ((-HOLE_X - 2.6, -HOLE_Y - 2.6), (HOLE_X + 2.6, -HOLE_Y - 2.6), (HOLE_X + 2.6, HOLE_Y + 2.6), (-HOLE_X - 2.6, HOLE_Y + 2.6))
    for i in range(4):
        (xa, ya), (xb, yb) = ring[i], ring[(i + 1) % 4]
        d = (Vector((xb, yb, 0)) - Vector((xa, ya, 0))).normalized() * 0.45                    # round, each run
        K["light"].pipe((xa - d.x, ya - d.y, z1 + 0.55), (xb + d.x, yb + d.y, z1 + 0.55), 0.45)   # past the corner
        for k_ in range(1, 6):
            px, py = xa + (xb - xa) * k_ / 6, ya + (yb - ya) * k_ / 6
            K["steel"].box((px - 0.6, py - 0.6, z1), (px + 0.6, py + 0.6, z1 + 0.25))             # saddle
    for (x, y) in RAINBIRDS:
        rx = max(-HOLE_X - 2.6, min(HOLE_X + 2.6, x)); ry = max(-HOLE_Y - 2.6, min(HOLE_Y + 2.6, y))
        K["light"].pipe((x, y, z1 + 0.5), (rx, ry, z1 + 0.5), 0.3)
        K["steel"].box((x - 1.0, y - 1.0, z1), (x + 1.0, y + 1.0, z1 + 0.35))                   # nozzle base
    for _ in range(16):
        x = rng.uniform(-ML_X + 2, ML_X - 2); y = rng.uniform(11.0, ML_Y1 - 2)
        if abs(x) < 7.5 and 14 < y < 28:
            continue
        w_ = rng.uniform(0.9, 1.6)
        K["dark"].box((x - w_ / 2 - 0.08, y - w_ / 2 - 0.08, z1), (x + w_ / 2 + 0.08, y + w_ / 2 + 0.08, z1 + 0.06))
        K["steel"].box((x - w_ / 2, y - w_ / 2, z1), (x + w_ / 2, y + w_ / 2, z1 + 0.1))
    for x in (-ML_X + 2.2, ML_X - 2.2):
        K["dark"].box((x - 0.3, ML_Y0 + 1.5, z1 + 0.25), (x + 0.3, ML_Y1 - 1.5, z1 + 0.37))
    # ---- the two tail service masts: corner posts, bands, a work platform with a rail, the
    # umbilical plate facing the core with its hoses, pipes up the back, a ladder
    for sx in (-1, 1):
        cx = sx * 3.4
        for dx_, yy in ((-1.45, 6.95), (1.45, 6.95), (-1.45, 9.85), (1.45, 9.85)):
            K["steel"].beam((cx + dx_, yy, z1), (cx + dx_, yy, z1 + 9.3), 0.22)
        for zz in (z1 + 2.2, z1 + 4.6, z1 + 7.0):
            K["steel"].box((cx - 1.52, 6.88, zz), (cx + 1.52, 9.92, zz + 0.18))
        K["dark"].box((cx - 1.9, 6.4, z1 + 4.6), (cx + 1.9, 10.4, z1 + 4.72))
        for (xa, ya), (xb, yb) in (((cx - 1.9, 6.4), (cx + 1.9, 6.4)), ((cx - 1.9, 10.4), (cx + 1.9, 10.4)),
                                   ((cx - 1.9, 6.4), (cx - 1.9, 10.4)), ((cx + 1.9, 6.4), (cx + 1.9, 10.4))):
            K["light"].beam((xa, ya, z1 + 5.75), (xb, yb, z1 + 5.75), 0.06)
            K["light"].beam((xa, ya, z1 + 4.72), (xa, ya, z1 + 5.75), 0.06)
        K["dark"].box((cx - 0.85, 5.02, z1 + 6.5), (cx + 0.85, 5.2, z1 + 9.1))                  # umbilical plate
        for off in (-0.5, 0.0, 0.5):
            K["dark"].beam((cx + off, 5.1, z1 + 7.4 + abs(off)), (cx * 0.72 + off * 0.6, 4.2, z1 + LIFT + 5.4 + abs(off)), 0.2)
        for xx in (cx - 0.9, cx - 0.3, cx + 0.6):
            K["dark"].beam((xx, 9.98, z1), (xx, 9.98, z1 + 8.6), 0.2)
        lx = cx + sx * 1.55
        for off in (0.0, 0.5):
            K["light"].beam((lx, 7.6 + off, z1), (lx, 7.6 + off, z1 + 9.0), 0.06)
        for zz in np.arange(z1 + 0.4, z1 + 9.0, 0.4):
            K["light"].beam((lx, 7.6, zz), (lx, 8.1, zz), 0.04)
    # girders under the deck, seen from a low camera: long ones along the launcher, cross ones over them
    for y in (ML_Y0 + 1.2, ML_Y0 + 4.0, 13.5, 20.0, 26.5, ML_Y1 - 1.2):
        K["steel"].box((-ML_X, y - 0.35, z0 - 1.3), (ML_X, y + 0.35, z0))
    for x in np.arange(-ML_X + 2.05, ML_X, 4.1):
        for ya, yb in ((ML_Y0, -10.4), (10.4, ML_Y1)):
            K["dark"].box((x - 0.2, ya, z0 - 0.8), (x + 0.2, yb, z0))
    for x in (-16.5, 16.5):                                                                   # pedestal braces
        for y in (-13.5, 8.0, 29.5):
            for sx_, sy_ in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                K["steel"].beam((x + sx_ * 2.2, y + sy_ * 2.2, z0 - 3.2), (x + sx_ * 4.6, y + sy_ * 4.6, z0 - 0.7), 0.3)
    # stairs from the ground to the deck at the near corner
    sxo, flights = -ML_X - 2.6, 4
    for i in range(flights):
        a, b = z1 * i / flights, z1 * (i + 1) / flights
        ya, yb = (ML_Y0 + 1.0, ML_Y0 + 9.0) if i % 2 == 0 else (ML_Y0 + 9.0, ML_Y0 + 1.0)
        K["dark"].beam((sxo, ya, a), (sxo, yb, b), 1.3, 0.14)
        for off in (-0.65, 0.65):
            K["light"].beam((sxo + off, ya, a + 1.05), (sxo + off, yb, b + 1.05), 0.06)
        K["dark"].box((sxo - 0.9, yb - 1.0, b - 0.1), (-ML_X - 0.5, yb + 1.0, b))
    for y in (ML_Y0 + 0.2, ML_Y0 + 9.8):
        for x in (sxo - 0.8, sxo + 0.8):
            K["steel"].beam((x, y, 0), (x, y, z1 + 1.1), 0.16)
    for x in (-16.5, 16.5):                                                                 # pedestal heads
        for y in (-13.5, 8.0, 29.5):
            K["steel"].box((x - 2.7, y - 2.7, z0 - 0.7), (x + 2.7, y + 2.7, z0))
    # ---- round the pad: floodlight poles
    for (x, y, h) in ((-74, -82, 30), (-18.5, -73, 30), (84, -40, 30), (-120, 60, 30)):
        K["steel"].beam((x, y, 0), (x, y, h), 0.45)
        K["steel"].box((x - 1.3, y - 0.4, h - 0.3), (x + 1.3, y + 0.4, h + 1.0))
        K["lamp"].box((x - 1.15, y - 0.5, h - 0.15), (x + 1.15, y - 0.4, h + 0.85))
    # lightning protection: wires strung between the tops of the three towers, sagging a little,
    # round and above the rocket, and one wire from each top down to an anchor in the ground
    # (their own object, "LightningWires", so a shot can keep them out of its camera)
    tops = [Vector((63.0, 262.0, 180.0)), Vector((118.0, 96.0, 180.0)), Vector((-130.0, -75.0, 180.0))]
    K["wire"] = Kit()
    for i in range(3):
        a, b = tops[i], tops[(i + 1) % 3]
        prev = a
        for k in range(1, 17):
            u = k / 16
            p = a.lerp(b, u); p.z -= 14.0 * 4 * u * (1 - u)
            K["wire"].beam(prev, p, 0.22); prev = p
        away = Vector((a.x, a.y - 30.0, 0.0)).normalized()
        foot = (a.x + away.x * 160.0, a.y + away.y * 160.0)
        K["wire"].beam(a, (foot[0], foot[1], float(environment.ground_height(*foot))), 0.18)
    objs = [K["steel"].finish("LauncherSteel", steel), K["dark"].finish("LauncherDark", dark),
            K["light"].finish("LauncherLight", light), K["white"].finish("LauncherWhite", white),
            K["conc"].finish("PadConcrete", conc), K["gravel"].finish("Crawlerway", gravel),
            K["lamp"].finish("Floodlights", lamp), K["beacon"].finish("Beacons", beacon),
            K["grime"].finish("LauncherGrime", grime), K["wire"].finish("LightningWires", dark)]
    # flame deflector: a wedge under the hole that splits the exhaust to the two booster sides (-x, +x)
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in ((-14, -8.5, 0), (14, -8.5, 0), (0, -8.5, 6.2), (-14, 8.5, 0), (14, 8.5, 0), (0, 8.5, 6.2))]
    for f in ((0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)):
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Deflector"); bm.to_mesh(me); bm.free()
    defl = bpy.data.objects.new("Deflector", me); bpy.context.scene.collection.objects.link(defl)
    me.materials.append(mat_concrete("DeflectorConcrete", (0.2, 0.19, 0.18), 0.2))
    # simple solid copy of the deck for the simulation
    ck = Kit()
    for lo, hi in blocks + trench:
        ck.box(lo, hi)
    coll = ck.finish("DeckCollider", steel)
    coll.hide_render = True; coll.display_type = "WIRE"
    return objs, [coll, defl], arms


# ---------------------------------------------------------------- fire and smoke
def fluid(o, kind):
    md = o.modifiers.new("Fluid", "FLUID")
    md.fluid_type = kind
    return md


def emitter(name, size, loc, kind, density, fuel, temp, vel, start=1, box=False):
    """A hidden shape that pours smoke (and fuel for fire) into the simulation at a set speed."""
    if box:
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        bpy.context.object.scale = size
        bpy.ops.object.transform_apply(scale=True)
    else:
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=size[0], depth=size[1], location=loc)
    o = bpy.context.object; o.name = name
    o.hide_render = True; o.display_type = "WIRE"
    f = fluid(o, "FLOW").flow_settings
    f.flow_type = kind; f.flow_behavior = "INFLOW"; f.flow_source = "MESH"
    f.density = density; f.fuel_amount = fuel; f.temperature = temp
    f.surface_distance = 1.0; f.volume_density = 1.0
    f.use_initial_velocity = True
    f.velocity_coord = vel; f.velocity_normal = 0.0; f.velocity_factor = 0.0
    f.subframes = 2
    if start > 1:
        f.use_inflow = False; f.keyframe_insert("use_inflow", frame=start - 1)
        f.use_inflow = True; f.keyframe_insert("use_inflow", frame=start)
    return o


def build_sim(cache, res, frames, info, colliders, upres=2, sources=None):
    """Mantaflow gas simulation round the pad. Exhaust from the four core engines and the two
    boosters goes down through the deck hole, hits the deflector and rolls out along the ground."""
    sc = bpy.context.scene
    lo = Vector(DOM_LO); hi = Vector(DOM_HI)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(lo + hi) / 2)
    dom = bpy.context.object; dom.name = "SmokeDomain"
    dom.scale = hi - lo
    bpy.ops.object.transform_apply(scale=True)
    d = fluid(dom, "DOMAIN").domain_settings
    d.domain_type = "GAS"
    d.resolution_max = res
    d.use_adaptive_domain = False
    d.use_adaptive_timesteps = True; d.cfl_condition = 3.0; d.timesteps_max = 6; d.timesteps_min = 1
    d.alpha = 0.6            # weight of dense smoke (keeps it rolling along the ground first)
    d.beta = 1.6             # hot gas rises
    d.vorticity = 0.5        # curls and billows
    d.use_dissolve_smoke = False
    d.burning_rate = 0.22; d.flame_smoke = 0.4; d.flame_vorticity = 0.9   # slow burn: long flames
    d.flame_ignition = 1.5; d.flame_max_temp = 3.0
    for side in ("front", "back", "left", "right", "top"):
        setattr(d, "use_collision_border_" + side, False)
    d.use_collision_border_bottom = True
    if upres > 1:            # wavelet detail finer than the simulation grid
        d.use_noise = True; d.noise_scale = upres
        d.noise_strength = 1.0; d.noise_pos_scale = 2.0; d.noise_time_anim = 0.1
    d.cache_type = "ALL"
    d.cache_directory = cache
    d.cache_frame_start = 1; d.cache_frame_end = frames
    d.cache_data_format = "OPENVDB"
    try:
        d.openvdb_cache_compress_type = "BLOSC"
    except Exception:
        pass
    sc.frame_start = 1; sc.frame_end = frames
    for c in colliders:
        e = fluid(c, "EFFECTOR").effector_settings
        e.effector_type = "COLLISION"; e.surface_distance = 0.3
    ez = DECK_Z + LIFT - 1.6
    bx = info["booster_x"]
    if sources:                                  # the full edit brings its own sources (edit.sources)
        sources(sys.modules[__name__], dom, info, ez)
        return dom
    # boosters: thick smoke and long fire, very fast
    for sx in (-1, 1):
        emitter(f"FlowSRB{sx}", (1.9, 2.4), (sx * bx, info["booster_y"], ez), "BOTH", 0.6, 1.0, 2.5, (0, 0, -85), start=SRB_START)
    # four hydrogen engines: mostly steam, less fire
    emitter("FlowCore", (3.6, 2.2), (0, 0, ez), "BOTH", 0.7, 0.8, 2.0, (0, 0, -65))
    # water flashing to steam at the far half of each trench exit (the near half is left to the fire)
    for sx in (-1, 1):
        emitter(f"FlowSteam{sx}", (6, 8, 5.0), (sx * 25, 5.0, 3.0), "SMOKE", 1.0, 0.0, 1.3, (sx * 30, 3, 4), start=4, box=True)
        # burning exhaust shooting out of the near half of each trench exit
        emitter(f"FlowFire{sx}", (4, 9, 4.5), (sx * 19, -3.0, 2.6), "BOTH", 0.25, 1.0, 2.5, (sx * 45, -3, 5),
                start=SRB_START + 4, box=True)
    # steam rolling out from under the back of the launcher, to rise behind the rocket and tower
    emitter("FlowBack", (22, 6, 4.0), (0, 17, 3.0), "SMOKE", 0.8, 0.0, 1.5, (0, 12, 2), start=10, box=True)
    return dom


def load_smoke(cache, frame, count=0):
    """Shows the baked simulation. The baked files are read as a plain volume, because Blender
    empties the simulation folder whenever a new simulation object is set up on it. The
    fine-detail files are used when the bake made them. With count > 0 the volume follows the
    timeline (file 1 on frame 1); otherwise it shows the one frame asked for."""
    def path(n):
        f = os.path.join(cache, "noise", f"fluid_noise_{n:04d}.vdb")
        return f if os.path.isfile(f) else os.path.join(cache, "data", f"fluid_data_{n:04d}.vdb")
    f = path(1 if count else frame)
    if not os.path.isfile(f):
        print("NOTE no simulation frame", frame, "in the cache folder: run once with --bake")
        return None
    v = bpy.data.volumes.new("Smoke"); v.filepath = f
    if count:
        v.is_sequence = True; v.frame_duration = count; v.frame_start = 1; v.frame_offset = 0
        v.sequence_mode = "EXTEND"
    o = bpy.data.objects.new("Smoke", v); bpy.context.scene.collection.objects.link(o)
    # the first frames of a sequence hold no smoke yet, so the grid names and voxel size are read
    # from the last frame
    probe = bpy.data.volumes.new("Probe"); probe.filepath = path(count if count else frame)
    probe.grids.load()
    names = [g.name for g in probe.grids]
    dens = next((n for n in names if "density" in n), "density")
    flame = next((n for n in names if "flame" in n), "flame")
    dx = probe.grids[0].matrix_object[0][0]        # voxel size; the grid starts at the box corner
    bpy.data.volumes.remove(probe)
    o.location = Vector(DOM_LO) + Vector((dx / 2,) * 3)
    v.materials.append(mat_smoke(dens, flame))
    print(f"SMOKE {'sequence of ' + str(count) if count else 'frame ' + str(frame)}, {os.path.basename(f)}, voxel {dx:.2f} m")
    return o


def load_climb_smoke(cache):
    """The coarse simulation of the whole pad cloud (part 2), as a second volume. It shares the
    fine one's material when there is one, so the per-shot view clearing and fire level apply to
    both. Its files are 30 a second of story: edit.goto offsets the sequence for each frame."""
    clm = edit.climb
    n = clm.climb_frames()
    def path(k):
        f = os.path.join(cache, "noise", f"fluid_noise_{k:04d}.vdb")
        return f if os.path.isfile(f) else os.path.join(cache, "data", f"fluid_data_{k:04d}.vdb")
    if not os.path.isfile(path(n)):
        print("NOTE no coarse simulation in", cache, ": bake it with --climb --bake")
        return None
    v = bpy.data.volumes.new("ClimbSmoke"); v.filepath = path(1)
    v.is_sequence = True; v.frame_duration = n; v.frame_start = 1; v.frame_offset = 0
    v.sequence_mode = "EXTEND"
    o = bpy.data.objects.new("ClimbSmoke", v); bpy.context.scene.collection.objects.link(o)
    probe = bpy.data.volumes.new("Probe"); probe.filepath = path(n); probe.grids.load()
    names = [g.name for g in probe.grids]
    dx = probe.grids[0].matrix_object[0][0]
    bpy.data.volumes.remove(probe)
    o.location = Vector(clm.CLIMB_LO) + Vector((dx / 2,) * 3)
    m = bpy.data.materials.get("SmokeAndFire")
    v.materials.append(m if m else mat_smoke(next((s for s in names if "density" in s), "density"),
                                             next((s for s in names if "flame" in s), "flame")))
    o.hide_render = True
    print(f"CLIMB SMOKE sequence of {n}, voxel {dx:.2f} m")
    return o


def mat_smoke(dens_name="density", flame_name="flame"):
    """Smoke and steam with a firm billowy edge: pale where thin, grey-brown where thick, so the
    low sun gives orange tops and dark shadows. The fire inside glows by temperature:
    white-hot where the simulation burns hardest, orange then deep red as it cools."""
    m, nt, out = node_mat("SmokeAndFire")
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    for name in ("Density Attribute", "Temperature Attribute"):
        if name in vol.inputs:
            vol.inputs[name].default_value = ""
    dens = nt.nodes.new("ShaderNodeAttribute"); dens.attribute_name = dens_name
    flame = nt.nodes.new("ShaderNodeAttribute"); flame.attribute_name = flame_name
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    n = noise(nt, geo.outputs["Position"], 1.1, 5, 0.6).outputs[0]
    dn = dens.outputs["Fac"]; fl = flame.outputs["Fac"]
    # thin wisps fade out, anything thicker turns solid; noise breaks the edge into small lumps
    # (kept small: this noise stands still while the smoke moves through it, and more of it shimmers)
    d = mth(nt, "ADD", dn, mth(nt, "MULTIPLY", mth(nt, "SUBTRACT", n, 0.5), 0.03))
    solid = nt.nodes.new("ShaderNodeMapRange"); solid.interpolation_type = "SMOOTHSTEP"; solid.name = "Solid"
    solid.inputs["From Min"].default_value = 0.06; solid.inputs["From Max"].default_value = 0.22   # thin haze stays clear
    nt.links.new(d, solid.inputs["Value"])
    total = mth(nt, "ADD", mth(nt, "MULTIPLY", solid.outputs[0], 1.6), mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", dn, solid.outputs[0]), 1.6))
    thin = map_range(nt, fl, 0.03, 0.4, 1.0, 0.05)          # burning gas is thin, so the fire shows
    # The real jets drag air down through the deck hole. The coarse simulation lets smoke well up
    # there instead and hide the engines, so smoke is faded out in a box above the deck.
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(geo.outputs["Position"], sep.inputs[0])
    x, y, z = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]
    keep = mth(nt, "MAXIMUM", map_range(nt, mth(nt, "ABSOLUTE", x), ML_X - 3, ML_X + 2), map_range(nt, y, 9.0, 14.0))
    keep = mth(nt, "MAXIMUM", keep, map_range(nt, y, ML_Y0 + 2, ML_Y0 - 3))
    keep = mth(nt, "MAXIMUM", keep, map_range(nt, z, DECK_Z + 7, DECK_Z + 13))
    keep = mth(nt, "MAXIMUM", keep, map_range(nt, z, DECK_Z + 0.5, DECK_Z - 0.5))
    # "DeckClear" (1 = box cleared, 0 = no clearing) is animated in the full edit: after the
    # boosters light the box closes, so the cloud can swallow the base
    clear = nt.nodes.new("ShaderNodeValue"); clear.name = "DeckClear"; clear.outputs[0].default_value = 1.0
    keep = mth(nt, "SUBTRACT", 1.0, mth(nt, "MULTIPLY", mth(nt, "SUBTRACT", 1.0, keep), clear.outputs[0]))
    # A view kept open for the camera, set per shot by the full edit (off by default):
    # - a clear bubble round the camera (smoke nearer than Bubble0 is gone, full from Bubble1 on),
    #   so a camera standing where the cloud has rolled over it still sees out;
    # - a clear tunnel from the camera to a point (radius ClearR, soft edge ClearSoft), so the
    #   rocket's base and its flames are never walled off by the cloud in front of them;
    # - a ceiling (full below Ceil0, gone above Ceil1), for a shot that should have clear sky overhead.
    # Only the smoke is cleared; the fire still shows.
    cam_pos = nt.nodes.new("ShaderNodeCombineXYZ"); cam_pos.name = "CamPos"
    clear_to = nt.nodes.new("ShaderNodeCombineXYZ"); clear_to.name = "ClearTo"
    vals = {}
    for nm, v in (("ClearR", 0.0), ("ClearSoft", 0.001), ("Bubble0", 0.0), ("Bubble1", 0.001),
                  ("Ceil0", 9000.0), ("Ceil1", 9001.0)):
        vn = nt.nodes.new("ShaderNodeValue"); vn.name = nm; vn.outputs[0].default_value = v; vals[nm] = vn.outputs[0]

    def vec(op, a, b=None):
        n = nt.nodes.new("ShaderNodeVectorMath"); n.operation = op
        nt.links.new(a, n.inputs[0])
        if b is not None:
            nt.links.new(b, n.inputs[1])
        return n

    pos = geo.outputs["Position"]
    ab = vec("SUBTRACT", clear_to.outputs[0], cam_pos.outputs[0]).outputs[0]
    ap = vec("SUBTRACT", pos, cam_pos.outputs[0]).outputs[0]
    along = mth(nt, "DIVIDE", vec("DOT_PRODUCT", ap, ab).outputs["Value"],
                mth(nt, "MAXIMUM", vec("DOT_PRODUCT", ab, ab).outputs["Value"], 1e-6), clamp=True)
    sc_n = nt.nodes.new("ShaderNodeVectorMath"); sc_n.operation = "SCALE"
    nt.links.new(ab, sc_n.inputs[0]); nt.links.new(along, sc_n.inputs["Scale"])
    off_axis = vec("LENGTH", vec("SUBTRACT", ap, sc_n.outputs[0]).outputs[0]).outputs["Value"]
    tunnel = nt.nodes.new("ShaderNodeMapRange"); tunnel.interpolation_type = "SMOOTHSTEP"
    nt.links.new(off_axis, tunnel.inputs["Value"]); nt.links.new(vals["ClearR"], tunnel.inputs["From Min"])
    nt.links.new(mth(nt, "ADD", vals["ClearR"], vals["ClearSoft"]), tunnel.inputs["From Max"])
    bubble = nt.nodes.new("ShaderNodeMapRange"); bubble.interpolation_type = "SMOOTHSTEP"
    nt.links.new(vec("LENGTH", ap).outputs["Value"], bubble.inputs["Value"])
    nt.links.new(vals["Bubble0"], bubble.inputs["From Min"]); nt.links.new(vals["Bubble1"], bubble.inputs["From Max"])
    ceil = nt.nodes.new("ShaderNodeMapRange"); ceil.interpolation_type = "SMOOTHSTEP"       # thinned away overhead
    nt.links.new(z, ceil.inputs["Value"]); nt.links.new(vals["Ceil0"], ceil.inputs["From Min"])
    nt.links.new(vals["Ceil1"], ceil.inputs["From Max"])
    ceil.inputs["To Min"].default_value = 1.0; ceil.inputs["To Max"].default_value = 0.0
    view = mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", tunnel.outputs[0], bubble.outputs[0]), ceil.outputs[0])
    nt.links.new(mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", total, thin), keep), view), vol.inputs["Density"])
    thick = nt.nodes.new("ShaderNodeMapRange"); thick.interpolation_type = "SMOOTHSTEP"
    thick.inputs["From Min"].default_value = 0.12; thick.inputs["From Max"].default_value = 0.65
    nt.links.new(dn, thick.inputs["Value"])
    nt.links.new(ramp(nt, thick.outputs[0], [(0.0, (0.97, 0.97, 0.97)), (1.0, (0.91, 0.91, 0.92))]), vol.inputs["Color"])
    vol.inputs["Anisotropy"].default_value = 0.2
    # above the deck the fire is the glowing jet cones, so the simulated fire is faded there too
    # "FireLevel" is animated in the launch test: hydrogen burns almost clear, so until the
    # boosters light the simulated fire is shown only faintly
    level = nt.nodes.new("ShaderNodeValue"); level.name = "FireLevel"; level.outputs[0].default_value = 1.0
    glow = mth(nt, "MULTIPLY", mth(nt, "POWER", fl, 1.5), mth(nt, "MULTIPLY", keep, FIRE_GLOW))
    glow = mth(nt, "MULTIPLY", glow, level.outputs[0])
    # "ClearFire" (0 to 1, set per shot): the view kept open clears the fire too. Looking straight
    # down into the exhaust hole, even faint fire adds up over its depth to a flat peach glow that
    # hides the blue jets.
    cf = nt.nodes.new("ShaderNodeValue"); cf.name = "ClearFire"; cf.outputs[0].default_value = 0.0
    glow = mth(nt, "MULTIPLY", glow, mth(nt, "SUBTRACT", 1.0, mth(nt, "MULTIPLY", cf.outputs[0], mth(nt, "SUBTRACT", 1.0, view))))
    nt.links.new(glow, vol.inputs["Emission Strength"])
    bb = nt.nodes.new("ShaderNodeBlackbody")
    nt.links.new(map_range(nt, fl, 0.0, 1.0, 1250, 3300), bb.inputs[0])
    nt.links.new(bb.outputs[0], vol.inputs["Emission Color"])
    # Steam is bright because light bounces round inside it many times. A few bounces cannot show
    # that, so the steam also gives off a little cool white light of its own: shadows stay light
    # grey instead of going brown-black, and the low orange sun does not stain it.
    own = nt.nodes.new("ShaderNodeEmission")
    own.inputs["Color"].default_value = (0.82, 0.89, 1.0, 1)
    nt.links.new(mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", total, thin), keep), view), STEAM_GLOW), own.inputs["Strength"])
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(vol.outputs[0], add.inputs[0]); nt.links.new(own.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs["Volume"])
    return m


def mat_plume(name, kind, strength):
    """The visible jet under a nozzle, as a glowing cone with no smoke in it.
    'srb': a booster's flame, white-hot at the nozzle, yellow then orange further down and at
           its ragged edge.
    'rs25': a hydrogen engine's plume, a faint see-through blue with shock diamonds, the bright
           discs strung along its axis.
    Two nodes are left for animating: "Ignite" (0 = out, 1 = lit) and "Flicker" (its W moves the
    turbulence)."""
    m, nt, out = node_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    dx = mth(nt, "SUBTRACT", sep.outputs["X"], 0.5); dy = mth(nt, "SUBTRACT", sep.outputs["Y"], 0.5)
    r = mth(nt, "MULTIPLY", mth(nt, "SQRT", mth(nt, "ADD", mth(nt, "MULTIPLY", dx, dx), mth(nt, "MULTIPLY", dy, dy))), 2.0)
    t = mth(nt, "SUBTRACT", 1.0, sep.outputs["Z"])                 # 0 at the nozzle, 1 at the far end
    taper = 0.42 if kind == "srb" else 0.66                         # nozzle radius / far-end radius
    rr = mth(nt, "DIVIDE", r, map_range(nt, t, 0.0, 1.0, taper, 1.0))   # 0 on the axis, 1 at the cone's edge
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (7, 7, 14) if kind == "srb" else (5, 5, 6)
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    n = noise(nt, mp.outputs[0], 1.0, 5, 0.6, "4D"); n.name = "Flicker"
    kw = nt.nodes.new("ShaderNodeValue"); kw.name = "FlickerW"; kw.outputs[0].default_value = 0.0   # keyed by the edit
    ign = nt.nodes.new("ShaderNodeValue"); ign.name = "Ignite"; ign.outputs[0].default_value = 1.0
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Density"].default_value = 0.0
    for nm in ("Density Attribute", "Temperature Attribute"):
        if nm in vol.inputs:
            vol.inputs[nm].default_value = ""
    wob = mth(nt, "SUBTRACT", n.outputs[0], 0.5)
    if kind == "srb":
        edge = mth(nt, "ADD", rr, mth(nt, "MULTIPLY", wob, map_range(nt, t, 0.0, 1.0, 0.25, 1.3)))
        core = map_range(nt, edge, 1.0, 0.05, 0.0, 1.0)
        fade = map_range(nt, t, 0.6, 1.0, 1.0, 0.0)
        fade.node.interpolation_type = "SMOOTHSTEP"
        # "Flight" (0 on the pad, 1 in the climb and space shots, set per shot): seen from far away
        # the even glow overexposed into a flat white tube. In flight the cone glows bell-shaped
        # across (bright only on the axis) and fades gradually along its length into the long tail
        # (build_plumes' "PlumeTail"), so the flame flares out instead of ending in a straight cut.
        flight = nt.nodes.new("ShaderNodeValue"); flight.name = "Flight"; flight.outputs[0].default_value = 0.0
        soft = map_range(nt, mth(nt, "MULTIPLY", edge, edge), 1.0, 0.0)
        soft.node.interpolation_type = "SMOOTHSTEP"
        # in flight it dims smoothly to nothing at its far end while the tail comes up over the same
        # stretch: at a quarter strength to the end it was a white stick cut off inside the tail
        fade2 = mth(nt, "POWER", map_range(nt, t, 0.0, 1.0, 1.0, 0.0), 2.0)

        def by_flight(a, b):
            return mth(nt, "ADD", a, mth(nt, "MULTIPLY", mth(nt, "SUBTRACT", b, a), flight.outputs[0]))
        core = by_flight(core, mth(nt, "POWER", soft, 2.0))
        fade = by_flight(fade, fade2)
        e = mth(nt, "MULTIPLY", mth(nt, "POWER", core, 1.15), fade)
        # the flicker: keyed in story time on the pad; in flight the story runs up to 19x faster
        # than the video and the flame's edge jumped to a new shape every frame, so "FlightW" (set
        # by the edit from the video frame) moves it there
        fw = nt.nodes.new("ShaderNodeValue"); fw.name = "FlightW"; fw.outputs[0].default_value = 0.0
        nt.links.new(by_flight(kw.outputs[0], fw.outputs[0]), n.inputs["W"])
        hot = mth(nt, "MULTIPLY", core, map_range(nt, t, 0.0, 0.9, 1.0, 0.3))
        bb = nt.nodes.new("ShaderNodeBlackbody")
        nt.links.new(map_range(nt, hot, 0.0, 1.0, 1300, 3700), bb.inputs[0])
        nt.links.new(bb.outputs[0], vol.inputs["Emission Color"])
    else:
        # Worked out in the cone's own metres (Object coordinates), not its bounding box, so the
        # glow is round and fades to nothing well inside the cone: no straight edge can show.
        # The cone: 17 m long, radius 1.15 at the nozzle (z +8.5) to 1.75 at the far end (z -8.5).
        so = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], so.inputs[0])
        t = map_range(nt, so.outputs["Z"], 8.5, -8.5, 0.0, 1.0)
        ro = mth(nt, "SQRT", mth(nt, "ADD", mth(nt, "MULTIPLY", so.outputs["X"], so.outputs["X"]),
                                 mth(nt, "MULTIPLY", so.outputs["Y"], so.outputs["Y"])))
        rr = mth(nt, "DIVIDE", ro, map_range(nt, t, 0.0, 1.0, 0.95, 1.45))   # 1 = 83% of the wall
        nt.links.new(kw.outputs[0], n.inputs["W"])
        mp2 = nt.nodes.new("ShaderNodeMapping"); mp2.inputs["Scale"].default_value = (1.4, 1.4, 0.35)
        nt.links.new(tc.outputs["Object"], mp2.inputs["Vector"])
        nt.links.new(mp2.outputs[0], n.inputs["Vector"])
        edge = mth(nt, "ADD", rr, mth(nt, "MULTIPLY", wob, 0.18))
        soft = map_range(nt, mth(nt, "MULTIPLY", edge, edge), 1.0, 0.0, 0.0, 1.0)  # 1 - r², clamped
        soft.node.interpolation_type = "SMOOTHSTEP"
        # "Long" (0 to 1, set per shot): the full plume, for the shot that looks down into the
        # exhaust hole: a brighter blue column that fades out much further down, and shock
        # diamonds that carry on down it instead of dying out after the first two or three
        lng = nt.nodes.new("ShaderNodeValue"); lng.name = "Long"; lng.outputs[0].default_value = 0.0
        far = map_range(nt, t, 0.0, 1.0, 1.0, 0.0)

        def lerp(a, b):
            return mth(nt, "ADD", a, mth(nt, "MULTIPLY", mth(nt, "SUBTRACT", b, a), lng.outputs[0]))
        body = lerp(mth(nt, "MULTIPLY", mth(nt, "POWER", soft, 4.0), mth(nt, "POWER", far, 1.6)),   # a narrow core, not a full column
                    mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", mth(nt, "POWER", soft, 3.0), mth(nt, "POWER", far, 0.7)), 4.0))
        # Much fainter: hydrogen burns nearly clear. At the old brightness the whole width washed out
        # to one flat pale blue and the fade was squeezed into the rim, so it read as a glass box.
        body = mth(nt, "MULTIPLY", body, 0.22)
        # shock diamonds: bright discs on the axis, fainter and wider apart down the plume
        phase = mth(nt, "MULTIPLY", mth(nt, "POWER", t, 0.8), 7.0)
        disc = mth(nt, "POWER", mth(nt, "MAXIMUM", mth(nt, "COSINE", mth(nt, "MULTIPLY", phase, 2 * math.pi)), 0.0), 8.0)
        disc = mth(nt, "MULTIPLY", disc, map_range(nt, rr, 0.6, 0.05, 0.0, 1.0))
        disc = mth(nt, "MULTIPLY", disc, lerp(mth(nt, "POWER", map_range(nt, t, 0.02, 0.8, 1.0, 0.0), 2.0),
                                              mth(nt, "MULTIPLY", mth(nt, "POWER", map_range(nt, t, 0.02, 1.0, 1.0, 0.0), 1.2), 0.6)))
        e = mth(nt, "ADD", mth(nt, "MULTIPLY", body, 0.22), mth(nt, "MULTIPLY", disc, 7.0))   # diamonds stand out
        mixc = nt.nodes.new("ShaderNodeMix"); mixc.data_type = "RGBA"
        nt.links.new(mth(nt, "MINIMUM", disc, 1.0), mixc.inputs["Factor"])
        mixc.inputs["A"].default_value = (0.16, 0.40, 1.0, 1); mixc.inputs["B"].default_value = (0.75, 0.88, 1.0, 1)
        # "Warm" (0 to 1): an engine catching on a cold start burns orange for a moment before
        # the clean blue hydrogen flame settles; the edit keys it
        warm = nt.nodes.new("ShaderNodeValue"); warm.name = "Warm"; warm.outputs[0].default_value = 0.0
        mixw = nt.nodes.new("ShaderNodeMix"); mixw.data_type = "RGBA"
        nt.links.new(warm.outputs[0], mixw.inputs["Factor"])
        nt.links.new(mixc.outputs["Result"], mixw.inputs["A"]); mixw.inputs["B"].default_value = (1.0, 0.45, 0.14, 1)
        nt.links.new(mixw.outputs["Result"], vol.inputs["Emission Color"])
    nt.links.new(mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", e, ign.outputs[0]), strength), vol.inputs["Emission Strength"])
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    return m


TAIL_LEN, TAIL_R0, TAIL_R1 = 220.0, 2.4, 22.0     # m: a booster flame's flight tail, and its radius at the nozzle and the far end


def mat_plume_tail():
    """A booster flame's long tail in flight: bright yellow just below the main flame, cooling to
    orange and fading out over 220 m, soft and lumpy at the edge (worked out in the cone's own
    metres, so it fades to nothing well inside the cone). "Level" (the flame's brightness, copied
    from the main flame's "Ignite" every frame) and "TailFlicker" (its W moves the lumps).
    One object holds both boosters' tails, each round its own axis ("TailBX": the boosters' x in
    the object's own metres): two overlapping tail cones showed thin dark lines where a ray grazed
    one cone's wall inside the other's glow."""
    m, nt, out = node_mat("PlumeTail")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    so = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], so.inputs[0])
    t = map_range(nt, so.outputs["Z"], TAIL_LEN / 2, -TAIL_LEN / 2)           # 0 at the nozzle, 1 at the far end
    bx = nt.nodes.new("ShaderNodeValue"); bx.name = "TailBX"; bx.outputs[0].default_value = 0.0
    dx = mth(nt, "SUBTRACT", mth(nt, "ABSOLUTE", so.outputs["X"]), bx.outputs[0])     # to the nearer booster's axis
    ro = mth(nt, "SQRT", mth(nt, "ADD", mth(nt, "MULTIPLY", dx, dx),
                             mth(nt, "MULTIPLY", so.outputs["Y"], so.outputs["Y"])))
    rr = mth(nt, "DIVIDE", ro, map_range(nt, t, 0.0, 1.0, TAIL_R0 * 0.85, TAIL_R1 * 0.85))
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.12, 0.12, 0.035)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    n = noise(nt, mp.outputs[0], 1.0, 5, 0.6, "4D"); n.name = "TailFlicker"
    edge = mth(nt, "ADD", rr, mth(nt, "MULTIPLY", mth(nt, "SUBTRACT", n.outputs[0], 0.5), 0.7))
    soft = map_range(nt, mth(nt, "MULTIPLY", edge, edge), 1.0, 0.0)
    soft.node.interpolation_type = "SMOOTHSTEP"
    come = map_range(nt, t, 0.0, 0.2, 0.3, 1.0); come.node.interpolation_type = "SMOOTHSTEP"
    along = mth(nt, "MULTIPLY", mth(nt, "POWER", map_range(nt, t, 0.0, 1.0, 1.0, 0.0), 1.6),
                come)                          # comes up over the main flame's 44 m as that dims away
    lvl = nt.nodes.new("ShaderNodeValue"); lvl.name = "Level"; lvl.outputs[0].default_value = 1.0
    e = mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", mth(nt, "POWER", soft, 2.0), along), lvl.outputs[0])
    bb = nt.nodes.new("ShaderNodeBlackbody")
    nt.links.new(map_range(nt, t, 0.0, 0.8, 2700, 1500), bb.inputs[0])
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Density"].default_value = 0.0
    for nm in ("Density Attribute", "Temperature Attribute"):
        if nm in vol.inputs:
            vol.inputs[nm].default_value = ""
    nt.links.new(bb.outputs[0], vol.inputs["Emission Color"])
    nt.links.new(mth(nt, "MULTIPLY", e, 1.6), vol.inputs["Emission Strength"])
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    return m


def build_plumes(rocket, info):
    """Jets under each nozzle and the lights that stand in for the fire's glow. The jets and the
    lights near the nozzles ride with the rocket; the lights in the trench stay on the pad.
    Returns what the launch animation needs to switch them on."""
    srb = mat_plume("PlumeSRB", "srb", 26.0)
    cores = []
    for sx in (-1, 1):
        length = 44.0
        bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=4.6, radius2=1.95, depth=length,
                                        location=(sx * info["booster_x"], info["booster_y"], -length / 2 + 0.15))
        o = bpy.context.object; o.name = f"PlumeSRB{sx}"; o.data.materials.append(srb); o.parent = rocket
        o.visible_shadow = False
    # in flight: each booster's flame flares out into a long, soft, yellow-orange tail (only the
    # climb and space shots show it; edit.goto widens it with height and dims it with the flame)
    tail_mat = mat_plume_tail()
    # one cone round both, its wall well outside where either glows (so nothing is cut at it)
    bx = info["booster_x"]
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=bx + TAIL_R1 * 1.25, radius2=bx + TAIL_R0 * 1.5, depth=TAIL_LEN,
                                    location=(0.0, info["booster_y"], -TAIL_LEN / 2 - 0.15))
    o = bpy.context.object; o.name = "PlumeTail"; o.data.materials.append(tail_mat); o.parent = rocket
    o.visible_shadow = False; o.hide_render = True; o["bx"] = bx
    tails = [o]
    for i, (x, y) in enumerate(info["engines"]):
        length = 17.0
        bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=1.75, radius2=1.15, depth=length,
                                        location=(x, y, -length / 2 + 0.1))
        cores.append(mat_plume(f"PlumeCore{i}", "rs25", 7.0))     # one each, so they can light in turn
        o = bpy.context.object; o.name = f"PlumeCore{i}"; o.data.materials.append(cores[-1]); o.parent = rocket
        o.visible_shadow = False
    lights = []
    bx, by = info["booster_x"], info["booster_y"]
    for name, loc, power, col, size, rides, start in (
            ("FireUnder", (0, 0, 3.6), 6.0e4, (1.0, 0.50, 0.18), 5.0, False, SRB_START),
            ("FireHole-1", (-bx, by, DECK_Z - 2.0), 1.1e5, (1.0, 0.62, 0.30), 3.0, False, SRB_START),   # the exhaust hole
            ("FireHole1", (bx, by, DECK_Z - 2.0), 1.1e5, (1.0, 0.62, 0.30), 3.0, False, SRB_START),     # glows from below
            ("FireExit-1", (-27, -2, 3.0), 4.0e4, (1.0, 0.48, 0.16), 4.0, False, SRB_START + 4),
            ("FireExit1", (27, -2, 3.0), 4.0e4, (1.0, 0.48, 0.16), 4.0, False, SRB_START + 4),
            ("FireSRB-1", (-bx, by - 3.4, -3.0), 1.6e4, (1.0, 0.70, 0.40), 2.0, True, SRB_START),
            ("FireSRB1", (bx, by - 3.4, -3.0), 1.6e4, (1.0, 0.70, 0.40), 2.0, True, SRB_START),
            ("FireBack", (0, 4.0, -2.2), 1.2e4, (1.0, 0.62, 0.3), 2.0, True, SRB_START),
            ("FireCore", (0, -4.2, -1.5), 1.2e3, (0.6, 0.75, 1.0), 1.5, True, 1)):
        L = bpy.data.lights.new(name, "POINT"); L.energy = power; L.color = col; L.shadow_soft_size = size
        lo = bpy.data.objects.new(name, L); lo.location = loc
        bpy.context.scene.collection.objects.link(lo)
        if rides:
            lo.parent = rocket
        lights.append((L, start))
    return {"srb": srb, "cores": cores, "lights": lights, "tails": tails}


def bake(dom, frames, cache):
    sc = bpy.context.scene
    bpy.ops.object.select_all(action="DESELECT")
    dom.select_set(True); bpy.context.view_layer.objects.active = dom
    sc.frame_set(1)
    t0 = time.time()
    r = bpy.ops.fluid.bake_all()
    n = len([f for f in os.listdir(os.path.join(cache, "data"))]) if os.path.isdir(os.path.join(cache, "data")) else 0
    print(f"BAKE {r} {frames} frames, {n} files, {time.time() - t0:.0f} s")


# ---------------------------------------------------------------- world, camera, render
def cloud_layer(name, height, scale, stretch, lo, hi, stops, strength, rot):
    """A flat sheet of cloud made of light only: the camera sees it, nothing else does."""
    m, mt, mo = node_mat(name)
    tc = mt.nodes.new("ShaderNodeTexCoord")
    mp = mt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.0, stretch, 1.0)
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(rot))
    mp.inputs["Location"].default_value = (height, -height * 2, 0)
    mt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    big = noise(mt, mp.outputs[0], scale, 9, 0.62).outputs[0]
    wisp = noise(mt, mp.outputs[0], scale * 8, 7, 0.7).outputs[0]
    mask = mth(mt, "MULTIPLY", map_range(mt, big, lo, hi), map_range(mt, wisp, 0.25, 0.75, 0.35, 1.0))
    sep = mt.nodes.new("ShaderNodeSeparateXYZ"); mt.links.new(tc.outputs["Object"], sep.inputs[0])
    dist = mth(mt, "SQRT", mth(mt, "ADD", mth(mt, "MULTIPLY", sep.outputs["X"], sep.outputs["X"]),
                               mth(mt, "MULTIPLY", sep.outputs["Y"], sep.outputs["Y"])))
    mask = mth(mt, "MULTIPLY", mask, map_range(mt, dist, height * 4, height * 13, 0.9, 0.0))
    # none straight overhead: seen from below the sheets read as a brown smoke ceiling. They are
    # for the sky toward the horizon; a camera looking steeply up gets clear dusk sky.
    mask = mth(mt, "MULTIPLY", mask, map_range(mt, dist, height * 0.7, height * 2.2, 0.0, 1.0))
    em = mt.nodes.new("ShaderNodeEmission")
    mt.links.new(ramp(mt, big, stops), em.inputs["Color"])
    em.inputs["Strength"].default_value = strength
    tr = mt.nodes.new("ShaderNodeBsdfTransparent")
    mx = mt.nodes.new("ShaderNodeMixShader")
    mt.links.new(mask, mx.inputs[0]); mt.links.new(tr.outputs[0], mx.inputs[1]); mt.links.new(em.outputs[0], mx.inputs[2])
    mt.links.new(mx.outputs[0], mo.inputs[0])
    try:
        m.surface_render_method = "BLENDED"          # EEVEE: see-through
    except Exception:
        pass
    bpy.ops.mesh.primitive_plane_add(size=height * 28, location=(0, 0, height))
    c = bpy.context.object; c.name = name; c.data.materials.append(m)
    for k in ("visible_diffuse", "visible_glossy", "visible_shadow", "visible_transmission", "visible_volume_scatter"):
        setattr(c, k, False)


def build_world():
    """Sunset: the sun 1.5 degrees up on the camera's left, a physical sky, a band of orange and
    red along the horizon (strongest toward the sun), and two sheets of cloud."""
    sc = bpy.context.scene
    w = bpy.data.worlds.new("Sunset"); sc.world = w
    if not w.node_tree:
        w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    sky = nt.nodes.new("ShaderNodeTexSky")
    for kind in ("MULTIPLE_SCATTERING", "NISHITA"):
        try:
            sky.sky_type = kind; break
        except TypeError:
            pass
    for k, v in (("sun_disc", False), ("sun_elevation", math.radians(SUN_ELEV)), ("sun_rotation", math.radians(SUN_ROT)),
                 ("altitude", 10.0), ("air_density", 1.5), ("aerosol_density", 4.0), ("dust_density", 4.0),
                 ("ozone_density", 3.0)):
        try:
            setattr(sky, k, v)
        except Exception:
            pass
    bg = nt.nodes.new("ShaderNodeBackground")
    nt.links.new(sky.outputs[0], bg.inputs[0])
    # horizon band
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    # "HorizonDip": how far the horizon sits below level (the sine of the angle), set in the space
    # shots from the camera's height (6.9 degrees at 46 km), so the band and the mask below follow it
    dip = nt.nodes.new("ShaderNodeValue"); dip.name = "HorizonDip"; dip.outputs[0].default_value = 0.0
    z = mth(nt, "ADD", sep.outputs["Z"], dip.outputs[0])
    # nothing shines up from below the horizon (EEVEE does not let the ground block that light)
    above = map_range(nt, z, -0.05, -0.005, 0.08, 1.0)
    nt.links.new(mth(nt, "MULTIPLY", above, 0.17), bg.inputs["Strength"])
    up = mth(nt, "MAXIMUM", z, 0.0)
    band = mth(nt, "POWER", mth(nt, "SUBTRACT", 1.0, up, clamp=True), 13.0)
    r = math.radians(SUN_ROT)
    toward = mth(nt, "ADD", mth(nt, "MULTIPLY", sep.outputs["X"], math.sin(r)), mth(nt, "MULTIPLY", sep.outputs["Y"], math.cos(r)))
    amount = mth(nt, "MULTIPLY", mth(nt, "MULTIPLY", band, above), map_range(nt, toward, -1.0, 1.0, 0.45, 1.6))
    glow = nt.nodes.new("ShaderNodeBackground")
    nt.links.new(ramp(nt, band, [(0.15, (0.75, 0.22, 0.30)), (0.55, (1.0, 0.30, 0.08)), (1.0, (1.0, 0.16, 0.03))]), glow.inputs[0])
    hg = mth(nt, "MULTIPLY", amount, HORIZON_GLOW)
    hg.node.name = "HorizonGlow"; hg.node["full"] = HORIZON_GLOW      # (space shots turn the band down)
    nt.links.new(hg, glow.inputs["Strength"])
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(bg.outputs[0], add.inputs[0]); nt.links.new(glow.outputs[0], add.inputs[1])
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(add.outputs[0], out.inputs[0])
    sun = bpy.data.lights.new("Sun", "SUN"); sun.energy = 4.2; sun.color = (1.0, 0.40, 0.14); sun.angle = math.radians(1.2)
    so = bpy.data.objects.new("Sun", sun); sc.collection.objects.link(so)
    e = math.radians(SUN_ELEV)
    to_sun = Vector((math.sin(r) * math.cos(e), math.cos(r) * math.cos(e), math.sin(e)))
    so.rotation_euler = (-to_sun).to_track_quat("-Z", "Y").to_euler()
    # pad floodlights on the rocket (the poles and lamp boxes are built with the pad)
    for name, loc, power in (("FloodLeft", (-74, -82, 30), 7.0e5), ("FloodRight", (-18.5, -73, 30), 4.5e5)):
        L = bpy.data.lights.new(name, "SPOT"); L.energy = power; L.color = (1.0, 0.9, 0.76)
        L.spot_size = math.radians(62); L.spot_blend = 0.5; L.shadow_soft_size = 1.0
        try:
            L.volume_factor = 0.0          # floodlights do not light the smoke (they made white blobs in it)
        except Exception:
            pass
        lo = bpy.data.objects.new(name, L); lo.location = loc; sc.collection.objects.link(lo)
        lo.rotation_euler = (Vector((0, 0, 62)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    cloud_layer("HighCloud", 8500, 0.00005, 2.0, 0.5, 0.74, [(0.45, (1.0, 0.25, 0.12)), (0.75, (1.0, 0.55, 0.30))], 1.5, 28)
    cloud_layer("MidCloud", 4200, 0.00012, 3.0, 0.56, 0.72, [(0.5, (0.30, 0.12, 0.16)), (0.8, (0.85, 0.28, 0.12))], 0.55, 12)


def build_camera(loc=None, aim=None, lens=None):
    """Default: the wide pad shot, from low down and far away with a long lens."""
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("Cam"); cam.lens = float(lens or CAM_LENS); cam.sensor_fit = "VERTICAL"; cam.sensor_height = 36
    cam.clip_start = 0.5; cam.clip_end = 400000
    co = bpy.data.objects.new("Cam", cam); sc.collection.objects.link(co)
    sc.camera = co
    co.location = [float(v) for v in loc.split(",")] if loc else CAM_LOC
    target = Vector([float(v) for v in aim.split(",")]) if aim else Vector(CAM_AIM)
    co.rotation_euler = (target - co.location).to_track_quat("-Z", "Y").to_euler()
    return co, target


def animate_launch(rocket, arms, fire, cam, target, first, last):
    """The launch test: the four core engines light on frame 1, the boosters on SRB_START, the
    rocket leaves on LIFTOFF and climbs at LIFT_ACC, the arms swing clear, and the camera tilts
    up after the rocket and eases a little closer. Everything is smooth: no shake."""
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = first, last
    z0 = rocket.location.z

    def rise(f):
        t = max(0.0, (f - LIFTOFF) / FPS)
        return 0.5 * LIFT_ACC * t * t

    for f in range(first, last + 1):
        rocket.location.z = z0 + rise(f)
        rocket.keyframe_insert("location", index=2, frame=f)
    for a in arms:
        for f, ang in ((SRB_START - 2, 0.0), (SRB_START + 14, 36.0), (SRB_START + 36, 72.0)):
            a.rotation_euler.z = math.radians(ang)
            a.keyframe_insert("rotation_euler", index=2, frame=f)
    if fire:
        lit = [(m, 1 + 3 * i, 6) for i, m in enumerate(fire["cores"])] + [(fire["srb"], SRB_START, 8)]
        for mat, start, ramp in lit:               # the four engines light a tenth of a second apart
            v = mat.node_tree.nodes["Ignite"].outputs[0]
            for f, val in ((start - 1, 0.0), (start + ramp, 1.0)):
                v.default_value = val; v.keyframe_insert("default_value", frame=f)
            w = mat.node_tree.nodes["FlickerW"].outputs[0]
            for f in range(first - 5, last + 10, 5):
                w.default_value = f * 0.2; w.keyframe_insert("default_value", frame=f)
        for L, start in fire["lights"]:
            full = L.energy
            for f, val in ((start - 1, 0.0), (start + 12, full)):
                L.energy = val; L.keyframe_insert("energy", frame=f)
    # Two shots with a hard cut between them. Before CUT: close on the engines from the deck's
    # corner, pushing steadily in (already moving on the first frame). From CUT: the wide pad shot.
    smoke = bpy.data.materials.get("SmokeAndFire")
    if smoke:
        v = smoke.node_tree.nodes["FireLevel"].outputs[0]
        # The trench fire's sources switch on at SRB_START + 4. Its brightness stays low until
        # then and builds over the next 18 frames, so it grows instead of popping in.
        for f, val in ((SRB_START - 1, 0.06), (SRB_START + 3, 0.06), (SRB_START + 22, 1.0)):
            v.default_value = val; v.keyframe_insert("default_value", frame=f)
    loc0 = cam.location.copy(); lens0 = cam.data.lens
    toward = (Vector((0.0, 0.0, loc0.z)) - loc0); toward.z = 0; toward.normalize()
    c_loc, c_aim = Vector(CLOSE_LOC), Vector(CLOSE_AIM)
    c_dir = (c_aim - c_loc).normalized()
    for f in range(first, last + 1):
        if f < CUT:
            k = (f - 1) / max(1, CUT - 2)
            cam.location = c_loc + c_dir * 9.0 * k
            aim = c_aim + Vector((0, 0, 0.8 * k))
            cam.data.lens = CLOSE_LENS
        else:
            k = min(1.0, max(0.0, (f - CUT) / max(1, last - CUT)))
            k = k * k * (3 - 2 * k)
            cam.location = loc0 + toward * 14.0 * k
            aim = target + Vector((0, 0, 0.5 * rise(f)))
            cam.data.lens = lens0
        cam.rotation_euler = (aim - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_euler", frame=f)
        cam.data.keyframe_insert("lens", frame=f)
        sc.cycles.film_exposure = CLOSE_EXPOSURE if f < CUT else 1.0
        sc.keyframe_insert("cycles.film_exposure", frame=f)


def setup_eevee(samples):
    """EEVEE: rasterised, far faster than Cycles. Its fog (smoke, fire) is worked out on a coarse
    grid in front of the camera, so the range and detail of that grid are set for a far-away pad."""
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    for k, v in (("taa_render_samples", samples), ("use_raytracing", True), ("use_shadows", True),
                 ("volumetric_start", 20.0), ("volumetric_end", 700.0), ("use_volume_custom_range", True),
                 ("volumetric_tile_size", "2"), ("volumetric_samples", 256),
                 ("volumetric_sample_distribution", 0.35), ("volumetric_ray_depth", 16),
                 ("use_volumetric_shadows", True), ("volumetric_shadow_samples", 64),
                 ("volumetric_light_clamp", 0.0), ("shadow_ray_count", 2), ("shadow_step_count", 8),
                 ("shadow_pool_size", "1024")):
        try:
            setattr(sc.eevee, k, v)
        except Exception as e:
            print("NOTE eevee setting", k, "skipped:", type(e).__name__)
    # EEVEE keeps all shadows in one buffer, and it overflows with every fire light casting one:
    # only the sun and the two floodlights cast shadows here.
    for L in bpy.data.lights:
        L.use_shadow = not L.name.startswith("Fire")


def setup_render(res, samples, device, exposure, vbounces=6, engine="CYCLES", adaptive=0.02, extra=None):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    if device.upper() == "GPU":
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
            try:
                prefs.compute_device_type = kind
                prefs.get_devices()
                if any(d.type == kind for d in prefs.devices):
                    for d in prefs.devices:
                        d.use = d.type == kind
                    sc.cycles.device = "GPU"
                    print("DEVICE", kind)
                    break
            except TypeError:
                pass
        else:
            print("DEVICE none found, rendering on CPU")
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = adaptive
    sc.cycles.adaptive_min_samples = 8
    sc.render.use_persistent_data = True
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    # Ray-marched volumes instead of the newer null-scattering default: on this smoke it gave the
    # same picture about ten times faster.
    for k, v in (("volume_biased", True), ("volume_step_rate", 2.5), ("volume_max_steps", 512), ("denoising_use_gpu", True)):
        try:
            setattr(sc.cycles, k, v)
        except Exception:
            pass
    sc.cycles.max_bounces = 10; sc.cycles.volume_bounces = vbounces; sc.cycles.transparent_max_bounces = 8
    sc.render.resolution_x = int(1080 * res); sc.render.resolution_y = int(1920 * res)
    sc.render.resolution_percentage = 100
    if sc.render.fps != edit.STORY_FPS:
        sc.render.fps = FPS
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        print("NOTE look not found, using the default")
    sc.view_settings.exposure = exposure
    sc.render.image_settings.file_format = "PNG"
    if engine.upper() == "EEVEE":
        setup_eevee(samples)
    for pair in (extra or "").split(","):                # --set name:value,... sets any Cycles setting
        if ":" in pair:
            k, v = pair.split(":", 1)
            try:
                setattr(sc.cycles, k, {"True": True, "False": False}.get(v, v) if not v.replace(".", "").isdigit()
                        else (float(v) if "." in v else int(v)))
            except Exception as e:
                print("NOTE cycles setting", k, "not set:", e)
    print("ENGINE", sc.render.engine)


def setup_glow():
    """Soft glow round the very brightest parts (the fire), as a camera lens would give."""
    sc = bpy.context.scene
    try:
        tree = bpy.data.node_groups.new("Glow", "CompositorNodeTree")
        sc.compositing_node_group = tree
        tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        rl = tree.nodes.new("CompositorNodeRLayers")
        g = tree.nodes.new("CompositorNodeGlare")
        out = tree.nodes.new("NodeGroupOutput")
        try:
            g.inputs["Type"].default_value = "Bloom"
        except Exception:
            g.glare_type = "BLOOM"
        for k, v in (("Threshold", 4.0), ("Strength", 0.22), ("Size", 0.4), ("Saturation", 0.9)):
            if k in g.inputs:
                g.inputs[k].default_value = v
        tree.links.new(rl.outputs["Image"], g.inputs["Image"])
        tree.links.new(g.outputs["Image"], out.inputs[0])
        sc.render.use_compositing = True
    except Exception as e:
        print("NOTE no glow:", e)


def card_in_use():
    """The graphics card is shared with another project. Returns a short reason if something else
    is working it right now, else None. (Looks at the card's load and at other Blender windows.)
    The same check as car-cinematic/blender/shoot.py, so the two projects never render at once,
    with one exception the person allowed: this project's own processor-only bake may be running."""
    import subprocess
    quiet = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    try:
        loads = []
        for _ in range(3):
            out = subprocess.run(["nvidia-smi", "--query-gpu=utilization.gpu", "--format=csv,noheader,nounits"],
                                 capture_output=True, text=True, timeout=10, creationflags=quiet).stdout
            loads.append(int(out.strip().splitlines()[0]))
            time.sleep(0.4)
        if min(loads) > 25:
            return "the graphics card is already %d %% busy" % min(loads)
    except Exception:
        pass
    # Another Blender is allowed in one case only (the person's standing rule): it is this
    # project's own simulation bake, which uses the processor and not the graphics card. A bake is
    # known by its command line: this scene.py with --bake and without --still or --frames.
    try:
        ps = ("Get-CimInstance Win32_Process -Filter \"Name='blender.exe'\" | "
              "ForEach-Object { \"$($_.ProcessId)|$($_.CommandLine)\" }")
        out = subprocess.run(["powershell", "-NoProfile", "-Command", ps],
                             capture_output=True, text=True, timeout=30, creationflags=quiet).stdout
        mine = os.path.abspath(__file__).lower().replace("\\", "/")
        for line in out.splitlines():
            pid, _, cmd = line.partition("|")
            if not pid.strip().isdigit() or int(pid) == os.getpid():
                continue
            c = cmd.lower().replace("\\", "/")
            own_bake = mine in c and "--bake" in c and "--still" not in c and "--frames" not in c
            if not own_bake:
                return "another Blender is open"
    except Exception:
        try:
            out = subprocess.run(["tasklist", "/FI", "IMAGENAME eq blender.exe", "/NH"],
                                 capture_output=True, text=True, timeout=10, creationflags=quiet).stdout
            if sum(1 for line in out.splitlines() if line.lower().startswith("blender.exe")) > 1:
                return "another Blender is open"
        except Exception:
            pass
    return None


def build(o):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global DOM_LO, DOM_HI
    if o["edit"]:
        edit.configure(sys.modules[__name__])
        bpy.context.scene.render.fps = edit.STORY_FPS
        o["simframes"] = edit.sim_frames()            # the fine pad simulation covers part 1 only
        if o["climb"]:                                # the coarse one: a bigger box, its own frames
            DOM_LO, DOM_HI = edit.climb.CLIMB_LO, edit.climb.CLIMB_HI
            o["simframes"] = edit.climb.climb_frames()
    if not o["models"]:
        sys.exit("Give the folder with the two downloaded models: --models DIR")
    global MODELS_DIR
    MODELS_DIR = os.path.abspath(o["models"])          # (space.py finds the Earth maps in MODELS\earth)
    rocket, info = build_rocket(MODELS_DIR)
    edit.CTX_Z0 = rocket.location.z
    _, colliders, arms = build_pad()
    environment.build(sys.modules[__name__])
    build_world()
    cam, target = build_camera(o["camloc"], o["camaim"], o["lens"])
    fire = None if o["nofire"] else build_plumes(rocket, info)
    span = [int(v) for v in o["anim"].split(",")] if o["anim"] else None
    setup_render(o["res"], o["samples"], o["device"], o["exposure"], o["vbounces"], o["engine"], o["adaptive"], o["set"])
    setup_glow()
    dom = None
    if not o["nosim"]:
        if not o["cache"]:
            sys.exit("Give a folder for the simulation: --cache DIR (or use --nosim)")
        cache = os.path.abspath(o["cache"])
        os.makedirs(cache, exist_ok=True)
        if o["bake"]:
            if o["edit"]:
                bpy.context.scene.render.fps = edit.STORY_FPS      # the simulation steps at the world's 60 a second
            src = None
            if o["edit"]:
                src = (lambda S_, d, i, ez: edit.climb.climb_sources(S_, edit, d, i, ez)) if o["climb"] else edit.sources
            dom = build_sim(cache, o["simres"], o["simframes"], info, colliders, o["noise"], src)
            bake(dom, o["simframes"], cache)
            dom.hide_render = True
            if o["climb"]:
                return rocket, dom                    # the coarse bake is all this run is for
        load_smoke(cache, o["frame"], o["simframes"] if (span or o["edit"]) else 0)
    if o["edit"] and o["climbcache"]:
        load_climb_smoke(os.path.abspath(o["climbcache"]))
    if span:
        animate_launch(rocket, arms, fire, cam, target, span[0], span[1])
    if o["edit"]:
        edit.setup(sys.modules[__name__], {"rocket": rocket, "info": info, "arms": arms, "fire": fire, "cam": cam,
                                           "climbsmoke": bpy.data.objects.get("ClimbSmoke")})
        edit.goto(max(1, min(o["frame"], max(edit.CTX["line"]))))
        if o["camloc"] and o["camaim"]:            # a test camera on the edit's world at that frame
            cam.location = [float(v) for v in o["camloc"].split(",")]
            aim = Vector([float(v) for v in o["camaim"].split(",")])
            cam.rotation_euler = (aim - cam.location).to_track_quat("-Z", "Y").to_euler()
            cam.data.lens = float(o["lens"] or cam.data.lens)
    else:
        bpy.context.scene.frame_set(o["frame"])
    return rocket, dom


if __name__ == "__main__":
    o = args()
    if (o["still"] or ((o["anim"] or o["edit"]) and o["frames"])) and not o["force"]:
        busy = card_in_use()                   # checked first, before anything is built or loaded
        if busy:
            print("RENDER not started:", busy, flush=True)
            sys.exit(3)
    build(o)
    if o["blend"]:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(o["blend"]))
    if o["still"]:
        bpy.context.scene.render.filepath = os.path.abspath(o["still"])
        for i in range(o["repeat"]):
            t0 = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"RENDER_SECONDS pass {i + 1}: {time.time() - t0:.1f}")
    elif o["edit"] and o["frames"]:
        a, b = [int(v) for v in o["edit"].split(",")]
        pick = [int(v) for v in o["pick"].split(",")] if o["pick"] else None
        edit.render(a, b, os.path.abspath(o["frames"]), pick)
    elif o["anim"] and o["frames"]:
        sc = bpy.context.scene
        os.makedirs(os.path.abspath(o["frames"]), exist_ok=True)
        sc.render.filepath = os.path.join(os.path.abspath(o["frames"]), "f_")
        sc.render.use_overwrite = False                  # an interrupted render carries on where it stopped
        if o["only"]:
            sc.frame_start, sc.frame_end = [int(v) for v in o["only"].split(",")]
        n = sc.frame_end - sc.frame_start + 1
        t0 = time.time()
        bpy.ops.render.render(animation=True)
        dt = time.time() - t0
        print(f"ANIM_SECONDS {dt:.0f} for {n} frames, {dt / n:.1f} per frame")
