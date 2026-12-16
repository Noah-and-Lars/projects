"""The shots of the video and their timing.

Everything is counted in beats of the song. One number, BPM, turns beats into frames, so when
the real song is picked only that number changes and every cut moves with it.
The whole video is 32 beats (8 bars), which is 24 s at the stand-in 80 BPM, and loops.

The numbers of each shot stand at the top of this file, with what the shot shows.

Shot 1 (beats 0 to 6): the dark warehouse, the camera already creeping towards the car when the
video starts; on beat 2 the headlights flick on. The camera passes through the framing of the
first still two thirds of the way through.
"""
import math

import bpy
from mathutils import Matrix, Vector

import stage

BPM = 80.0
FPS = 30
TOTAL_BEATS = 32

SHOT1 = (0.0, 6.0)             # first and last beat
SHOT1_PUSH = 1.1               # metres the camera creeps forward during the shot
SHOT1_RISE = 0.10              # metres it rises meanwhile
SHOT1_STILL_AT = 2.0 / 3.0     # share of the shot after which it is exactly at the still's framing
LIGHTS_FLICK = 1.5             # beat of the short first flicker
LIGHTS_ON = 2.0                # beat on which the headlights come on for good
DUST_DRIFT = (0.012, 0.016, -0.010)    # metres per second the dust floats

# Shot 2 (beats 6 to 12): a long lens glides forward along the car's right side at door-handle
# height, between the car and the window wall. Places are in metres: where the camera is, the
# point it looks at, and the point that is sharp.
SHOT2 = (6.0, 12.0)
SHOT2_LENS = 70.0
SHOT2_FSTOP = 4.0
SHOT2_FROM = {"camera": (5.6, 2.30, 0.70), "aim": (8.9, 3.45, 0.72), "focus": (8.4, 3.40, 0.60)}
SHOT2_TO = {"camera": (7.5, 2.30, 0.70), "aim": (10.6, 3.45, 0.68), "focus": (10.2, 3.40, 0.60)}
SHOT2_EXPOSURE = 0.0           # stops; darker than shot 1, because here the moon shines straight onto the floor

# Shot 3 (beats 12 to 16): outside, just through the barn door, in the rain. A long lens low
# over the wet ground looks at the rear wheel while the car rolls forward; on beat 14 the brake
# lights come on and the car rolls to a stop.
SHOT3 = (12.0, 16.0)
SHOT3_CAR = (21.9, 7.55)       # the middle of the car when the shot starts
SHOT3_SPEED = 0.30             # metres per second it rolls
SHOT3_BRAKE = 14.0             # beat on which the brake lights come on
SHOT3_STOP = 15.0              # beat on which the car stands still
SHOT3_LENS = 85.0
SHOT3_FSTOP = 4.0
SHOT3_FROM = {"camera": (18.30, 11.90, 0.28), "aim": (20.45, 8.55, 0.70)}
SHOT3_TO = {"camera": (18.65, 11.90, 0.28), "aim": (20.80, 8.55, 0.70)}
SHOT3_SHARP = (0.95, 1.43, 0.37)   # what is sharp, in the car's own coordinates: the left rear wheel
SHOT3_EXPOSURE = 0.5

BRAKE_GLOW = 28.0              # brightness of the rear lamp glass with the brakes on (lights only: stage.TAILLIGHT_GLOW)
BRAKE_POWER = 12.0             # watts of red light each rear lamp throws on the ground and the rain
WHEEL_RADIUS = {"F": 0.35, "R": 0.37}

# Shots 4a and 4b (beats 16 to 20 and 20 to 24): the car drives away from the hall over the wet
# yard, at a steady speed, in rain and fog. Both cameras ride along with the car, so their
# places are in the car's own coordinates (X = towards its left, Y = towards its tail, Z = up).
# 4a: a wide lens low beside the front left wheel, looking back along the car.
# 4b: a longer lens ahead of the car on its right, looking back into the headlights.
ROAD_SPEED = 15.0              # metres per second (at this speed the spokes blur and turn the right way on film)
ROAD_START = 30.0              # how far east (X) the car is when a road shot starts
ROAD_EXPOSURE = 0.5
SHOT4A = (16.0, 20.0)
SHOT4A_LENS = 24.0
SHOT4A_FSTOP = 4.0
SHOT4A_FROM = {"camera": (2.30, -2.70, 0.22), "aim": (0.55, -0.60, 0.55), "focus": (0.95, -1.26, 0.35)}
SHOT4A_TO = {"camera": (2.10, -3.10, 0.26), "aim": (0.55, -0.60, 0.55), "focus": (0.95, -1.26, 0.35)}
SHOT4A_BEAMS = (8.0, 0.0, 1.0, 1.0)  # headlights: degrees below level, degrees to the left, times normal power, softness of the beam's edge (0..1)
SHOT4B = (20.0, 24.0)
SHOT4B_LENS = 50.0
SHOT4B_FSTOP = 2.8
SHOT4B_BEAMS = (8.0, 7.0, 0.6, 1.0)
SHOT4B_FROM = {"camera": (-2.20, -8.00, 0.85), "aim": (0.00, -1.20, 0.62), "focus": (0.00, -2.10, 0.60)}
SHOT4B_TO = {"camera": (-1.90, -7.00, 0.80), "aim": (0.00, -1.20, 0.62), "focus": (0.00, -2.10, 0.60)}

# Shot 5 (beats 24 to 29): a long lens low over the road stands still and turns after the car
# as it drives away; the fog is thicker here, so the rear lights fade into it.
SHOT5 = (24.0, 29.0)
SHOT5_LENS = 85.0
SHOT5_FSTOP = 2.8
SHOT5_CAMERA = (68.0, 7.10, 0.28)
SHOT5_CAR = 76.0               # how far east (X) the car's middle is when the shot starts
SHOT5_LOOKS_AT = (0.0, 2.20, 0.70)   # the middle of the tail, in the car's own coordinates
SHOT5_BEAMS = (1.5, 0.0, 6.0, 1.0)   # far-reaching: they light up the fog ahead
SHOT5_LAMPS = 0.15             # share of the yard and distant lamps left, so the night stays black and not brown
SHOT5_GLOW = {"at": (175.0, 9.5, 8.0), "power": 13000.0, "size": 0.5, "color": (0.55, 0.72, 1.0)}   # one distant light far down the road, only a glow in the fog: the car is a dark shape in front of it
SHOT5_RED = 5.0                # watts of red light each rear lamp throws on the road and the spray
SHOT5_FOG = 0.028              # fog per metre during this shot (the yard's own: outside.FOG_DENSITY)

# Shot 6 (beats 29 to 32): back in the hall, behind the car, pulling slowly back; on beat 30.5
# all its lights go out. The last frame cuts to frame 0: the same dark hall, lights off.
SHOT6 = (29.0, 32.0)
SHOT6_LENS = 42.0
SHOT6_FSTOP = 2.8
SHOT6_FROM = {"camera": (2.60, 5.50, 0.62), "aim": (8.00, 4.40, 0.85), "focus": (7.20, 4.60, 0.70)}
SHOT6_TO = {"camera": (2.00, 5.60, 0.66), "aim": (8.00, 4.40, 0.85), "focus": (7.20, 4.60, 0.70)}
LIGHTS_OUT = 30.5

# A soft lamp low beside the wheel that a shot shows, so the spokes, the brake disc and the
# calliper read against the dark wheel arch. The camera never sees the lamp itself, only what
# it lights. Places are in the car's own coordinates (X = towards its left, Y = towards its tail).
# "only": True = the lamp lights nothing but that wheel and its brake (else it would wash out the paint).
WHEEL_LIGHTS = {"S2": {"wheel": "FR", "at": (-2.2, -2.8, 0.45), "power": 22.0, "size": 0.5, "color": (0.80, 0.90, 1.0), "only": True},
                "S3": {"wheel": "RL", "at": (2.85, -0.70, 0.35), "power": 40.0, "size": 0.5, "color": (0.85, 0.92, 1.0), "only": False},
                "S4a": {"wheel": "FL", "at": (3.2, -2.2, 0.75), "power": 60.0, "size": 0.7, "color": (0.80, 0.90, 1.0), "only": False}}

MOTION_BLUR = 0.5              # share of each frame the shutter is open (0 = no motion blur)


def frame(beat):
    return int(round(beat * 60.0 / BPM * FPS))


def fcurves(idblock):
    """All animation curves of a data block (Blender 5 keeps them in layers)."""
    ad = idblock.animation_data
    if not ad or not ad.action:
        return []
    out = []
    for layer in ad.action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                out.extend(bag.fcurves)
    return out


def straight(idblock):
    """Straight lines between keys: constant speed, no easing in or out, so a move is already
    under way on its first frame and still under way on its last."""
    for fc in fcurves(idblock):
        for k in fc.keyframe_points:
            k.interpolation = "LINEAR"
        fc.update()


def key(owner, path, f, value=None, index=-1):
    if value is not None:
        setattr(owner, path, value)
    owner.keyframe_insert(path, frame=f, index=index)


def timeline():
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start = 0
    sc.frame_end = frame(TOTAL_BEATS) - 1
    sc.render.use_motion_blur = MOTION_BLUR > 0.0
    sc.render.motion_blur_shutter = MOTION_BLUR
    sc.render.motion_blur_position = "START"   # the shutter opens on the frame: nothing smears across a cut


def axles(state):
    """Gives every wheel an axle to turn on (made once). Returns {"FL": axle, ...}."""
    car = state["car"]
    if "axles" in car:
        return car["axles"]
    root = car["root"]
    bpy.context.view_layer.update()
    out = {}
    for tag in ("FL", "FR", "RL", "RR"):
        wheel = car["wheels"]["Wheel_" + tag]
        centre = sum((wheel.matrix_world @ Vector(c) for c in wheel.bound_box), Vector()) / 8.0
        axle = bpy.data.objects.new("Axle_" + tag, None)
        axle.empty_display_size = 0.15
        bpy.context.scene.collection.objects.link(axle)
        axle.parent = root
        axle.location = root.matrix_world.inverted() @ centre
        out[tag] = axle
    bpy.context.view_layer.update()
    for tag, axle in out.items():
        wheel = car["wheels"]["Wheel_" + tag]
        where = wheel.matrix_world.copy()
        wheel.parent = axle
        wheel.matrix_parent_inverse = axle.matrix_world.inverted()
        wheel.matrix_basis = where
    car["axles"] = out
    return out


def drive(state, keys):
    """Puts the car somewhere at certain frames and turns its wheels to match.
    keys: (frame, (x, y), heading in degrees, metres rolled so far, how it gets to the next key):
    "HOLD" stays until the next key and jumps, "STEADY" is constant speed, "SLOWING" rolls out
    to a stop at the next key."""
    root = state["car"]["root"]
    turning = axles(state)
    how = {}
    for f, at, heading, rolled, way in keys:
        how[round(f, 2)] = way
        root.location = (at[0], at[1], 0.0)
        root.rotation_euler = (0.0, 0.0, math.radians(heading))
        root.keyframe_insert("location", frame=f)
        root.keyframe_insert("rotation_euler", frame=f)
        for tag, axle in turning.items():
            axle.rotation_euler = (rolled / WHEEL_RADIUS[tag[0]], 0.0, 0.0)
            axle.keyframe_insert("rotation_euler", frame=f)
    for ob in [root] + list(turning.values()):
        for fc in fcurves(ob):
            for k in fc.keyframe_points:
                way = how.get(round(k.co[0], 2))
                if way == "HOLD":
                    k.interpolation = "CONSTANT"
                elif way == "STEADY":
                    k.interpolation = "LINEAR"
                elif way == "SLOWING":
                    k.interpolation = "QUAD"
                    k.easing = "EASE_OUT"
            fc.update()


def brake_lights(state, keys):
    """Keys the brake lights. `keys` is a list of (frame, 0..1): 0 = only the dim tail lights."""
    lights = state["lights"]
    if "brake" not in lights:
        lights["brake"] = []
        for side, x in (("L", 0.72), ("R", -0.72)):
            light = bpy.data.lights.new("Brake_" + side, "POINT")
            light.color = (1.0, 0.03, 0.01)
            light.shadow_soft_size = 0.10
            light.energy = 0.0
            ob = bpy.data.objects.new("Brake_" + side, light)
            ob.parent = state["car"]["root"]
            ob.location = (x, 2.32, 0.70)                    # just behind the rear lamps (the tail is at +Y)
            bpy.context.scene.collection.objects.link(ob)
            lights["brake"].append(ob)
    for lamp in lights["brake"]:
        for f, v in keys:
            key(lamp.data, "energy", f, BRAKE_POWER * v)
        straight(lamp.data)
    for o in state["car"]["body"].values():
        for m in o.data.materials:
            node = m.node_tree.nodes.get("LampPower") if m and m.node_tree else None
            if not node:
                continue
            s = node.inputs["To Min"]
            for f, v in keys:
                s.default_value = stage.TAILLIGHT_GLOW + (BRAKE_GLOW - stage.TAILLIGHT_GLOW) * v
                s.keyframe_insert("default_value", frame=f)
            straight(m.node_tree)
            return


def yard(state, keys):
    """Opens or shuts the barn door and switches the lamps outside with it. keys: (frame, open?).
    While the door is shut the yard is dark, so nothing out there changes the light in the hall."""
    out = state.get("outside")
    if not out:
        return
    for f, is_open in keys:
        for leaf in out["door"]:
            leaf.rotation_euler = (0.0, 0.0, leaf["open"] if is_open else 0.0)
            leaf.keyframe_insert("rotation_euler", frame=f)
        for lamp in out["lamps"]:
            lamp.data.energy = lamp["power"] if is_open else 0.0
            lamp.data.keyframe_insert("energy", frame=f)
    for block in list(out["door"]) + [lamp.data for lamp in out["lamps"]]:
        for fc in fcurves(block):
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"
            fc.update()


def wheel_light(state, tag, f0, f1):
    """Switches on the soft lamp beside a shot's wheel for frames f0 .. f1 - 1 (see WHEEL_LIGHTS)."""
    spec = WHEEL_LIGHTS[tag]
    light = bpy.data.lights.new(tag + "_WheelLight", "AREA")
    light.shape = "DISK"
    light.size = spec["size"]
    light.color = spec["color"]
    ob = bpy.data.objects.new(tag + "_WheelLight", light)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = state["car"]["root"]
    ob.location = spec["at"]
    ob.visible_camera = False
    if spec["only"]:
        lit = bpy.data.collections.new(tag + "_WheelOnly")
        for part in ("Wheel_", "Calliper_"):
            lit.objects.link(state["car"]["wheels"][part + spec["wheel"]])
        ob.light_linking.receiver_collection = lit
    look = ob.constraints.new("TRACK_TO")
    look.target = axles(state)[spec["wheel"]]
    look.track_axis = "TRACK_NEGATIVE_Z"
    look.up_axis = "UP_Y"
    for f, power in ((0, 0.0), (f0, spec["power"]), (f1, 0.0)):
        key(light, "energy", f, power)
    for fc in fcurves(light):
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"
        fc.update()
    return ob


def rain_drops(state, keys):
    """Shows or hides the water drops standing on the paint. keys: (frame, wet?)."""
    wet = state.get("outside", {}).get("beads")
    if not wet:
        return
    for f, on in keys:
        size = 1.0 if on else 0.0
        wet.scale = (size, size, size)
        wet.keyframe_insert("scale", frame=f)
    for fc in fcurves(wet):
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"
        fc.update()


def spray(state, keys):
    """Shows or hides the water the tyres throw up. keys: (frame, on?)."""
    drops = state.get("outside", {}).get("spray")
    if not drops:
        return
    for f, on in keys:
        size = 1.0 if on else 0.0
        drops.scale = (size, size, size)
        drops.keyframe_insert("scale", frame=f)
    for fc in fcurves(drops):
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"
        fc.update()


def lamp_level(state, f, share):
    """From frame f on all lamps outside burn at this share of their normal power."""
    for lamp in state.get("outside", {}).get("lamps", []):
        lamp.data.energy = lamp["power"] * share
        lamp.data.keyframe_insert("energy", frame=f)
        for fc in fcurves(lamp.data):
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"
            fc.update()


def beams(state, f0, f1, aim):
    """Points the headlights somewhere else for frames f0 .. f1 - 1. aim: (degrees below level,
    degrees to the car's left, times normal power, softness of the beam's edge)."""
    dip, turn, times, soft = aim
    normal = (stage.HEADLIGHT_DIP, stage.HEADLIGHT_TURN)
    for lamp in state["lights"]["head"]:
        for f, (d, t) in ((0, normal), (f0, (dip, turn)), (f1, normal)):
            key(lamp, "rotation_euler", f, (math.radians(d - 90.0), 0.0, math.radians(t)))
        for fc in fcurves(lamp):
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"
            fc.update()
        blend = lamp.data.get("blend", lamp.data.spot_blend)
        lamp.data["blend"] = blend
        for f, v in ((0, blend), (f0 - 0.01, blend), (f0, soft), (f1 - 0.01, soft), (f1, blend)):
            key(lamp.data, "spot_blend", f, v)
        power = stage.HEADLIGHT_POWER
        for f, v in ((f0 - 0.01, 1.0), (f0, times), (f1 - 0.01, times), (f1, 1.0)):
            key(lamp.data, "energy", f, power * v)
        straight(lamp.data)


def fog(state, keys):
    """How thick the fog in the yard is from a frame on. keys: (frame, density per metre or
    None for the yard's own)."""
    box = state.get("outside", {}).get("fog")
    if not box:
        return
    tree = box.data.materials[0].node_tree
    socket = next(n for n in tree.nodes if n.type == "VOLUME_SCATTER").inputs["Density"]
    for f, density in keys:
        socket.default_value = box["density"] if density is None else density
        socket.keyframe_insert("default_value", frame=f)
    for fc in fcurves(tree):
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"
        fc.update()
    socket.default_value = box["density"]


def road(state, f0, f1, start_x):
    """The car drives east along the road line at ROAD_SPEED from frame f0 until just before
    frame f1 (so the next shot can put it somewhere else on its own first frame)."""
    import outside
    car = state["car"]
    rolled = car.get("rolled", 1.0)
    last = f1 - 0.01
    far = ROAD_SPEED * (last - f0) / FPS
    drive(state, [(f0, (start_x, outside.ROAD_Y), 90.0, rolled, "STEADY"),
                  (last, (start_x + far, outside.ROAD_Y), 90.0, rolled + far, "HOLD")])
    car["rolled"] = rolled + far
    return start_x + far


def glide(name, f0, f1, lens, fstop, start, end, rides=None):
    """A camera that moves in a straight line at constant speed from `start` to `end` between
    frames f0 and f1, always looking at its aim point and sharp at its focus point (both of
    which glide too). Becomes the active camera at frame f0. With `rides` (the car) the camera
    and its points travel with the car and all places are in the car's own coordinates."""
    sc = bpy.context.scene
    points = {}
    for what, size in (("Aim", 0.2), ("Focus", 0.1)):
        e = bpy.data.objects.new("%s_%s" % (name, what), None)
        e.empty_display_size = size
        sc.collection.objects.link(e)
        e.parent = rides
        if what.lower() in start:
            key(e, "location", f0, start[what.lower()])
            key(e, "location", f1, end[what.lower()])
            straight(e)
        points[what] = e
    cam = bpy.data.cameras.new(name + "_Camera")
    cam.lens = lens
    cam.clip_start, cam.clip_end = 0.05, 300.0
    cam.dof.use_dof = True
    cam.dof.focus_object = points["Focus"]
    cam.dof.aperture_fstop = fstop
    ob = bpy.data.objects.new(name + "_Camera", cam)
    sc.collection.objects.link(ob)
    ob.parent = rides
    look = ob.constraints.new("TRACK_TO")
    look.target = points["Aim"]
    look.track_axis = "TRACK_NEGATIVE_Z"
    look.up_axis = "UP_Y"
    key(ob, "location", f0, start["camera"])
    key(ob, "location", f1, end["camera"])
    straight(ob)
    marker = sc.timeline_markers.new(name, frame=f0)
    marker.camera = ob
    return ob


def exposure(f, stops):
    """From frame f on the picture is this bright (jumps on the cut, no fade)."""
    view = bpy.context.scene.view_settings
    view.exposure = stops
    view.keyframe_insert("exposure", frame=f)
    for fc in fcurves(bpy.context.scene):
        if fc.data_path == "view_settings.exposure":
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"
            fc.update()


def headlight_switch(state, keys):
    """Keys the car's lamps. `keys` is a list of (frame, brightness 0..1)."""
    power = stage.HEADLIGHT_POWER
    for lamp in state["lights"]["head"]:
        for f, v in keys:
            key(lamp.data, "energy", f, power * v)
        straight(lamp.data)
    for o in state["car"]["body"].values():
        for m in o.data.materials:
            node = m.node_tree.nodes.get("LampPower") if m and m.node_tree else None
            if not node:
                continue
            for socket, full in (("To Max", stage.HEADLIGHT_GLOW * 2.0), ("To Min", stage.TAILLIGHT_GLOW)):
                s = node.inputs[socket]
                for f, v in keys:
                    s.default_value = full * v
                    s.keyframe_insert("default_value", frame=f)
            straight(m.node_tree)
            return


def shot1(state):
    """Dark warehouse, slow push towards the car, headlights flick on."""
    sc = bpy.context.scene
    f0, f1 = frame(SHOT1[0]), frame(SHOT1[1])
    still = stage.CAMERA_STILL
    loc, aim = Vector(still["location"]), Vector(still["aim"])
    forward = (aim - loc)
    forward.z = 0.0
    forward.normalize()
    travel = forward * SHOT1_PUSH + Vector((0.0, 0.0, SHOT1_RISE))
    start, end = loc - travel * SHOT1_STILL_AT, loc + travel * (1.0 - SHOT1_STILL_AT)

    target = bpy.data.objects.new("S1_Aim", None)
    target.empty_display_size = 0.2
    target.location = aim
    sc.collection.objects.link(target)
    focus = bpy.data.objects.new("S1_Focus", None)
    focus.empty_display_size = 0.1
    focus.location = still["focus"]
    sc.collection.objects.link(focus)

    cam = bpy.data.cameras.new("S1_Camera")
    cam.lens = still["lens"]
    cam.clip_start, cam.clip_end = 0.05, 200.0
    cam.dof.use_dof = True
    cam.dof.focus_object = focus
    cam.dof.aperture_fstop = still["fstop"]
    ob = bpy.data.objects.new("S1_Camera", cam)
    sc.collection.objects.link(ob)
    look = ob.constraints.new("TRACK_TO")
    look.target = target
    look.track_axis = "TRACK_NEGATIVE_Z"
    look.up_axis = "UP_Y"
    key(ob, "location", f0, start)
    key(ob, "location", f1, end)
    straight(ob)

    marker = sc.timeline_markers.new("S1", frame=f0)
    marker.camera = ob
    sc.camera = ob
    exposure(f0, stage.EXPOSURE)

    flick, on = frame(LIGHTS_FLICK), frame(LIGHTS_ON)
    headlight_switch(state, [(f0, 0.0), (flick - 1, 0.0), (flick, 0.7), (flick + 2, 0.7), (flick + 3, 0.0),
                             (on - 1, 0.0), (on + 2, 1.0)])

    dust = state.get("dust")
    if dust:
        seconds = (frame(TOTAL_BEATS) - 1) / float(FPS)
        key(dust, "location", 0, (0.0, 0.0, 0.0))
        key(dust, "location", frame(TOTAL_BEATS) - 1, tuple(d * seconds for d in DUST_DRIFT))
        straight(dust)
    sc.frame_set(f0)
    return {"camera": ob, "frames": (f0, f1 - 1), "lights_on": on}


def shot2(state):
    """Slow glide along the car's side: the windows and light beams slide over the paint."""
    f0, f1 = frame(SHOT2[0]), frame(SHOT2[1])
    cam = glide("S2", f0, f1, SHOT2_LENS, SHOT2_FSTOP, SHOT2_FROM, SHOT2_TO)
    exposure(f0, SHOT2_EXPOSURE)
    wheel_light(state, "S2", f0, f1)
    return {"camera": cam, "frames": (f0, f1 - 1)}


def shot3(state):
    """Outside in the rain: the rear wheel rolls past, the brake lights come on, the car stops."""
    f0, f1 = frame(SHOT3[0]), frame(SHOT3[1])
    brake, stop = frame(SHOT3_BRAKE), frame(SHOT3_STOP)
    cam = glide("S3", f0, f1, SHOT3_LENS, SHOT3_FSTOP, SHOT3_FROM, SHOT3_TO)
    sharp = bpy.data.objects["S3_Focus"]
    sharp.parent = state["car"]["root"]
    sharp.location = SHOT3_SHARP
    exposure(f0, SHOT3_EXPOSURE)

    x, y = SHOT3_CAR
    steady = SHOT3_SPEED * (brake - f0) / FPS
    slowing = SHOT3_SPEED * (stop - brake) / FPS / 2.0       # braking evenly: half the distance
    drive(state, [(0, stage.CAR_SPOT[:2], stage.CAR_HEADING, 0.0, "HOLD"),
                  (f0, (x, y), 90.0, 0.0, "STEADY"),
                  (brake, (x + steady, y), 90.0, steady, "SLOWING"),
                  (stop, (x + steady + slowing, y), 90.0, steady + slowing, "HOLD")])
    brake_lights(state, [(0, 0.0), (brake - 1, 0.0), (brake + 1, 1.0)])
    yard(state, [(0, False), (f0, True)])
    wheel_light(state, "S3", f0, f1)
    rain_drops(state, [(0, False), (f0, True)])              # dry in the hall, wet from here on
    return {"camera": cam, "frames": (f0, f1 - 1), "brake": brake}


def shot4a(state):
    """On the road: low beside the front wheel, looking back along the car."""
    f0, f1 = frame(SHOT4A[0]), frame(SHOT4A[1])
    cam = glide("S4a", f0, f1, SHOT4A_LENS, SHOT4A_FSTOP, SHOT4A_FROM, SHOT4A_TO, rides=state["car"]["root"])
    exposure(f0, ROAD_EXPOSURE)
    road(state, f0, f1, ROAD_START)
    brake_lights(state, [(f0 - 0.01, 1.0), (f0, 0.0)])       # brakes off: the car drives on
    spray(state, [(0, False), (f0, True)])
    beams(state, f0, f1, SHOT4A_BEAMS)
    wheel_light(state, "S4a", f0, f1)
    return {"camera": cam, "frames": (f0, f1 - 1)}


def shot4b(state):
    """On the road: ahead of the car, looking back into its headlights."""
    f0, f1 = frame(SHOT4B[0]), frame(SHOT4B[1])
    cam = glide("S4b", f0, f1, SHOT4B_LENS, SHOT4B_FSTOP, SHOT4B_FROM, SHOT4B_TO, rides=state["car"]["root"])
    exposure(f0, ROAD_EXPOSURE)
    road(state, f0, f1, ROAD_START)
    beams(state, f0, f1, SHOT4B_BEAMS)
    return {"camera": cam, "frames": (f0, f1 - 1)}


def shot5(state):
    """The car drives away into the fog; the camera stays behind and watches the rear lights fade."""
    f0, f1 = frame(SHOT5[0]), frame(SHOT5[1])
    here = {"camera": SHOT5_CAMERA}
    cam = glide("S5", f0, f1, SHOT5_LENS, SHOT5_FSTOP, here, here)
    for what in ("Aim", "Focus"):                            # both stay on the car's tail
        point = bpy.data.objects["S5_" + what]
        point.parent = state["car"]["root"]
        point.location = SHOT5_LOOKS_AT
    exposure(f0, ROAD_EXPOSURE)
    road(state, f0, f1, SHOT5_CAR)
    fog(state, [(0, None), (f0, SHOT5_FOG), (f1, None)])
    beams(state, f0, f1, SHOT5_BEAMS)
    lamp_level(state, f0, SHOT5_LAMPS)
    spec = SHOT5_GLOW
    glow = bpy.data.lights.new("S5_Glow", "POINT")
    glow.color = spec["color"]
    glow.shadow_soft_size = spec["size"]
    ob = bpy.data.objects.new("S5_Glow", glow)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = spec["at"]
    ob.visible_glossy = False                                # no hard white dot in the wet road, only the glow
    reds = []
    for side, x in (("L", 0.72), ("R", -0.72)):              # the rear lamps' red on the fog, the spray and the road
        red = bpy.data.lights.new("S5_Red_" + side, "POINT")
        red.color = (1.0, 0.03, 0.01)
        red.shadow_soft_size = 0.10
        at = bpy.data.objects.new("S5_Red_" + side, red)
        bpy.context.scene.collection.objects.link(at)
        at.parent = state["car"]["root"]
        at.location = (x, 2.32, 0.70)
        at.visible_glossy = False                            # the lamp glass itself is what mirrors in the road
        reds.append(red)
    for lamp, power in [(glow, spec["power"])] + [(red, SHOT5_RED) for red in reds]:
        for f, v in ((f0 - 0.01, 0.0), (f0, power), (f1 - 0.01, power), (f1, 0.0)):
            key(lamp, "energy", f, v)
        straight(lamp)
    return {"camera": cam, "frames": (f0, f1 - 1)}


def shot6(state):
    """Back in the hall behind the car; its lights go out; cut to frame 0."""
    f0, f1 = frame(SHOT6[0]), frame(SHOT6[1])
    out = frame(LIGHTS_OUT)
    cam = glide("S6", f0, f1, SHOT6_LENS, SHOT6_FSTOP, SHOT6_FROM, SHOT6_TO)
    exposure(f0, stage.EXPOSURE)
    drive(state, [(f0, stage.CAR_SPOT[:2], stage.CAR_HEADING, 0.0, "HOLD")])
    yard(state, [(f0, False)])
    spray(state, [(f0, False)])
    rain_drops(state, [(f0, False)])
    headlight_switch(state, [(out - 1, 1.0), (out + 1, 0.0)])
    return {"camera": cam, "frames": (f0, f1 - 1), "lights_out": out}
