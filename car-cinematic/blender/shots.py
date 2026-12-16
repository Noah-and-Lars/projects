"""The shots of the video and their timing.

Everything is counted in beats of the song. One number, BPM, turns beats into frames, so when
the real song is picked only that number changes and every cut moves with it.
The whole video is 32 beats (8 bars), which is 24 s at the stand-in 80 BPM, and loops.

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

# A soft lamp low beside the wheel that a shot shows, so the spokes, the brake disc and the
# calliper read against the dark wheel arch. The camera never sees the lamp itself, only what
# it lights. Places are in the car's own coordinates (X = towards its left, Y = towards its tail).
# "only": True = the lamp lights nothing but that wheel and its brake (else it would wash out the paint).
WHEEL_LIGHTS = {"S2": {"wheel": "FR", "at": (-2.2, -2.8, 0.45), "power": 22.0, "size": 0.5, "color": (0.80, 0.90, 1.0), "only": True},
                "S3": {"wheel": "RL", "at": (2.85, -0.70, 0.35), "power": 40.0, "size": 0.5, "color": (0.85, 0.92, 1.0), "only": False}}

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
        how[int(f)] = way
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
                way = how.get(int(round(k.co[0])))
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
        for side, x in (("L", 0.62), ("R", -0.62)):
            light = bpy.data.lights.new("Brake_" + side, "POINT")
            light.color = (1.0, 0.03, 0.01)
            light.shadow_soft_size = 0.05
            light.energy = 0.0
            ob = bpy.data.objects.new("Brake_" + side, light)
            ob.parent = state["car"]["root"]
            ob.location = (x, 2.32, 0.80)                    # just behind the rear lamps (the tail is at +Y)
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


def glide(name, f0, f1, lens, fstop, start, end):
    """A camera that moves in a straight line at constant speed from `start` to `end` between
    frames f0 and f1, always looking at its aim point and sharp at its focus point (both of
    which glide too). Becomes the active camera at frame f0."""
    sc = bpy.context.scene
    points = {}
    for what, size in (("Aim", 0.2), ("Focus", 0.1)):
        e = bpy.data.objects.new("%s_%s" % (name, what), None)
        e.empty_display_size = size
        sc.collection.objects.link(e)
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
    wet = state.get("outside", {}).get("beads")
    if wet:                                                  # dry in the hall, wet from here on
        for f, size in ((0, 0.0), (f0, 1.0)):
            wet.scale = (size, size, size)
            wet.keyframe_insert("scale", frame=f)
        for fc in fcurves(wet):
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"
            fc.update()
    return {"camera": cam, "frames": (f0, f1 - 1), "brake": brake}
