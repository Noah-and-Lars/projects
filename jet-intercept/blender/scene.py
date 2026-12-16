"""INTERCEPT: the master scene (metres, 30 fps, 1080x1920) and test stills.

    blender -b -P jet-intercept/blender/scene.py -- --models MODELS                    # build only
    blender -b -P jet-intercept/blender/scene.py -- --models MODELS --views all --stills OUT --res 0.5

MODELS is the folder holding `C-17B/` and `F-22/` (or set the environment variable JET_MODELS).
OUT must be outside the repo. A build-only run needs no graphics card. Stills check the card first
and refuse if it is busy or another Blender is open (the card is shared with two other projects)."""
import bpy, os, sys, time, math, argparse
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import marks, planes, pilot, timeline, animate, fx    # noqa: E402

FPS = 30
FRAMES = 630                    # about 21 s (plan of 16 Dec: everything above the clouds)
C17_SPEED = 230.0               # m/s
F22_SPEED = 260.0
ALTITUDE = 6000.0               # metres, for the sky; the scene itself sits around z = 0
SUN_ELEVATION = 24.0            # degrees
SUN_HEADING = 200.0             # degrees, from +X toward +Y: low sun from front-left of the camera

# reference layout (frame 1): the C-17 at the origin, the two fighters far behind-left
LAYOUT = {"C17": (0, 0, 0), "Viper1": (-160, -45, -6), "Viper2": (-185, -80, -2)}

# test cameras: target object (or "<obj>+x,y,z"), camera offset from the target, lens mm
VIEWS = {
    "c17_side":  ("C17",                  (4, -100, 6), 30, None),
    "c17_above": ("C17",                  (-45, -70, 50), 30, None),
    "c17_tail":  ("C17+-24,0,5",          (-22, -40, 8), 45, None),
    "f22_side":  ("Viper1",               (0, -33, 3), 28, None),
    "f22_above": ("Viper1",               (-9, -15, 27), 28, None),
    "f22_bay":   ("Viper1",               (5, -13, -8), 30, "drop"),
    "f22_closing": ("Viper1",             (5, -13, -8), 30, "closing"),
    "cockpit":   ("Viper1_PilotHead",     (1.2, -2.8, 0.6), 35, None),
}


def opts():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--models", default=os.environ.get("JET_MODELS"))
    p.add_argument("--views", default="", help="comma list of test views, or 'all'")
    p.add_argument("--stills", default="", help="folder for test stills (outside the repo)")
    p.add_argument("--res", type=float, default=0.5)
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--save", default="", help="save the built scene as a .blend (outside the repo)")
    p.add_argument("--pick", default="", help="video frames to render through the shot camera, e.g. 30,90,150")
    p.add_argument("--noanim", action="store_true", help="planes only, no story (faster build)")
    return p.parse_args(argv)


def setup_render(sc, res, samples):
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.scale_length = 1.0
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, FRAMES
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    sc.render.resolution_percentage = int(round(res * 100))
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.use_denoising = True
    try:
        cy.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    cy.transparent_max_bounces = 96
    sc.render.use_motion_blur = True
    sc.render.motion_blur_shutter = 0.5
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast" if "AgX - Medium High Contrast" in \
        [l.identifier for l in type(sc.view_settings).bl_rna.properties["look"].enum_items] else "None"


def build_world(sc):
    w = bpy.data.worlds.new("Sky")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    sky = nt.nodes.new("ShaderNodeTexSky")
    for t in ("MULTIPLE_SCATTERING", "NISHITA"):
        try:
            sky.sky_type = t
            break
        except Exception:
            continue
    for k, v in (("sun_elevation", math.radians(SUN_ELEVATION)), ("sun_rotation", math.radians(SUN_HEADING)),
                 ("altitude", ALTITUDE), ("air_density", 1.0), ("aerosol_density", 1.6)):
        if hasattr(sky, k):
            setattr(sky, k, v)
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.35
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sc.collection.objects.link(sun)
    sun.data.energy = 4.0
    sun.data.angle = math.radians(0.6)
    el, hd = math.radians(SUN_ELEVATION), math.radians(SUN_HEADING)
    d = Vector((math.cos(el) * math.cos(hd), math.cos(el) * math.sin(hd), math.sin(el)))   # toward the sun
    sun.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    # stand-in cloud deck far below (the whole video stays above the clouds), until the plates come in
    bpy.ops.mesh.primitive_plane_add(size=60000, location=(0, 0, timeline.DECK_TOP))
    deck = bpy.context.active_object
    deck.name = "CloudDeckStandIn"
    m = bpy.data.materials.new("CloudDeckStandIn")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.85, 0.87, 0.9, 1)
    b.inputs["Roughness"].default_value = 1.0
    deck.data.materials.append(m)
    return sun


def place_pilot(root, name):
    """Helmet centre under the canopy's highest part, found with a ray from above."""
    glass = [o for o in root.children_recursive if o.type == "MESH"
             and any(s.material and planes.base(s.material.name).startswith("Glass") for s in o.material_slots)]
    if not glass:
        print("NOTE %s: no canopy found, pilot not placed" % name)
        return None
    lo, hi = planes._bbox(glass)
    x = hi.x - 0.52 * (hi.x - lo.x)
    loc, _, ob = planes._ray(Vector((x, 0, hi.z + 10)), Vector((0, 0, -1)))
    top = loc.z if loc else hi.z
    head = Vector((x, 0, top - 0.26))
    col = root.users_collection[0]
    proot, phead = pilot.build(name, col, head)
    proot.parent = root
    proot.matrix_parent_inverse = root.matrix_world.inverted()
    print("%s pilot: helmet at %s, canopy %.2f m long" % (name, tuple(round(v, 2) for v in head), hi.x - lo.x))
    return proot


def build(o):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    if not o.models:
        sys.exit("Give the models folder: --models DIR (or set JET_MODELS)")
    models = os.path.abspath(o.models)
    setup_render(sc, o.res, o.samples)
    # each model is built at the origin (its rays must not hit another plane), then moved away
    roots = []
    for name, bay in (("Viper1", True), ("Viper2", False)):
        r = planes.build_f22(models, name, bay=bay)
        place_pilot(r, name)
        r.location = LAYOUT[name]
        bpy.context.view_layer.update()
        roots.append(r)
    v1, v2 = roots
    c17 = planes.build_c17(models)
    c17.location = LAYOUT["C17"]
    build_world(sc)
    bpy.context.view_layer.update()
    roots = {"C17": c17, "Viper1": v1, "Viper2": v2}
    if not o.noanim:
        ctx = animate.build(roots)
        fx.build(ctx)
    return roots


def _target(spec):
    name, _, off = spec.partition("+")
    p = bpy.data.objects[name].matrix_world.translation.copy()
    if off:
        p += Vector([float(v) for v in off.split(",")])
    return p


def camera_for(view):
    tgt_spec, offset, lens, _ = VIEWS[view]
    tgt = _target(tgt_spec)
    cam = bpy.data.objects.get("TestCam") or bpy.data.objects.new("TestCam", bpy.data.cameras.new("TestCam"))
    if cam.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(cam)
    cam.location = tgt + Vector(offset)
    cam.rotation_euler = (tgt - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    cam.data.clip_start = 0.05
    cam.data.clip_end = 80000
    bpy.context.scene.camera = cam
    return cam


def card_in_use():
    """Same check as the car and rocket projects: refuse if the card is over 25 % busy or another
    Blender is open."""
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
    try:
        out = subprocess.run(["tasklist", "/FI", "IMAGENAME eq blender.exe", "/NH"],
                             capture_output=True, text=True, timeout=10, creationflags=quiet).stdout
        if sum(1 for line in out.splitlines() if line.lower().startswith("blender.exe")) > 1:
            return "another Blender is open"
    except Exception:
        pass
    return None


def use_gpu(sc):
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                sc.cycles.device = "GPU"
                return kind
        except Exception:
            continue
    sc.cycles.device = "CPU"
    return "CPU"


def stills(o, roots):
    names = list(VIEWS) if o.views == "all" else [v for v in o.views.split(",") if v]
    picks = [int(v) for v in o.pick.split(",") if v]
    if not names and not picks:
        return
    if not o.stills:
        sys.exit("Give a folder for the stills: --stills DIR (outside the repo)")
    why = card_in_use()
    if why:
        sys.exit("NOT RENDERING: %s. Wait for the card." % why)
    sc = bpy.context.scene
    print("device:", use_gpu(sc))
    os.makedirs(o.stills, exist_ok=True)
    for v in names:
        when = VIEWS[v][3]
        f = 1
        if o.noanim and when:
            planes.pose_bay(roots["Viper1"], 1.0 if when == "drop" else 0.5, "open" if when == "drop" else "close")
        elif when:
            f = {"drop": animate.frame_of(timeline.T_DROP) - 1,
                 "closing": animate.frame_of(timeline.T_BAY_CLOSE) + 22}[when]
        sc.frame_set(f)
        camera_for(v)
        sc.render.filepath = os.path.join(os.path.abspath(o.stills), v + ".png")
        t = time.time()
        bpy.ops.render.render(write_still=True)
        print("STILL %s %.1f s" % (v, time.time() - t))
    for f in picks:
        sc.camera = bpy.data.objects["ShotCam"]
        sc.frame_set(f)
        sc.render.filepath = os.path.join(os.path.abspath(o.stills), "f%04d_shot%s.png" % (f, timeline.shot_at(f)))
        t = time.time()
        bpy.ops.render.render(write_still=True)
        print("FRAME %d (shot %s) %.1f s" % (f, timeline.shot_at(f), time.time() - t))


if __name__ == "__main__":
    o = opts()
    roots = build(o)
    if o.save:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(o.save))
    stills(o, roots)
    print("BUILD OK")
