"""The shots of the video and their timing.

Everything is counted in beats of the song. One number, BPM, turns beats into frames, so when
the real song is picked only that number changes and every cut moves with it.
The whole video is 32 beats (8 bars), which is 24 s at the stand-in 80 BPM, and loops.

Shot 1 (beats 0 to 6): the dark warehouse, the camera already creeping towards the car when the
video starts; on beat 2 the headlights flick on. The camera passes through the framing of the
first still two thirds of the way through.
"""
import bpy
from mathutils import Vector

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
