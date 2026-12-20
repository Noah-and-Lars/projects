"""Puts the story on the timeline: every plane, the missile, the torn engine, the bay doors, the
pilot's head and the one shot camera are keyed on every frame from timeline.py."""
import bpy, math
from mathutils import Vector, Matrix
import timeline as T
import planes
import missile_look

ENGINE_HINGE = Vector((-1.0, -14.2, 4.85))        # file metres, = planes.C17_ENGINE_BOX top rear
ENGINE_NOZZLE = Vector((-0.6, -14.2, 3.55))


def frame_of(t):
    """First video frame showing world time t."""
    f = t * T.FPS + 1
    return int(round(f if t <= T.T_HOLD else f + T.HOLD))


def _rig(root):
    rig = bpy.data.objects.new(root.name + "_Rig", None)
    root.users_collection[0].objects.link(rig)
    w = root.matrix_world.copy()
    root.parent = rig
    root.matrix_parent_inverse = Matrix()
    root.matrix_world = Matrix.LocRotScale(Vector(), w.to_quaternion(), w.to_scale())
    return rig


def _key(o, m, f):
    """Keys an unparented object's place; the rotation stays continuous from the last key (no
    360-degree jumps that would smear under motion blur)."""
    o.location = m.translation
    o.rotation_euler = m.to_3x3().normalized().to_euler("XYZ", o.rotation_euler.copy())
    o.keyframe_insert("location", frame=f)
    o.keyframe_insert("rotation_euler", frame=f)


def _linear(o):
    ad = o.animation_data
    if not ad or not ad.action:
        return
    try:
        fcs = [fc for l in ad.action.layers for s in l.strips for fc in s.channelbag(ad.action_slot).fcurves]
    except Exception:
        fcs = list(getattr(ad.action, "fcurves", []))
    for fc in fcs:
        for k in fc.keyframe_points:
            k.interpolation = "LINEAR"


def engine_rel(t, mid):
    """The torn engine's matrix in the C-17's rig space: at rest until the hit, then it tears half
    off, hanging nose-down from the pylon and fluttering."""
    a = T.smooth(t, T.T_HIT, T.T_HIT + 0.35)
    flutter = 0.0 if t <= T.T_HIT else 0.05 * math.sin((t - T.T_HIT) * 23) * (0.4 + 0.6 * math.exp(-(t - T.T_HIT)))
    R = (Matrix.Rotation(math.radians(30) * a + flutter, 4, "Y")
         @ Matrix.Rotation(math.radians(-14) * a, 4, "X") @ Matrix.Rotation(math.radians(9) * a + flutter, 4, "Z"))
    h = ENGINE_HINGE - mid
    return Matrix.Translation(h) @ R @ Matrix.Translation(-h)


def build(roots, ctx_extra=None):
    sc = bpy.context.scene
    c17_root, v1_root, v2_root = roots["C17"], roots["Viper1"], roots["Viper2"]
    mid = Vector(c17_root["mid"])
    rigs = {n: _rig(r) for n, r in roots.items()}
    fns = {"C17": T.c17, "Viper1": T.viper1, "Viper2": T.viper2}

    # the missile: re-based so its own +X points forward, then taken off the rail
    mis = bpy.data.objects["Viper1_Missile"]
    rigs["Viper1"].matrix_world = Matrix(); bpy.context.view_layer.update()
    w = mis.matrix_world.copy()
    S = w.to_3x3()
    mis.data.transform(S.to_4x4())
    lo = min(v.co.x for v in mis.data.vertices)
    missile_look.detail(mis)
    head_local = bpy.data.objects["Viper1_PilotHead"].matrix_world.translation.copy()

    # bay doors on the timeline (the model's own movement)
    planes.key_bay(v1_root, frame_of(T.T_BAY_OPEN), 18, "open")
    planes.key_bay(v1_root, frame_of(T.T_BAY_CLOSE), 40, "close")

    # rail-riding missile positions (rig space) for the frames of shot 4 before the drop
    f_open, f_drop = frame_of(T.T_BAY_OPEN) - 2, frame_of(T.T_DROP)
    on_rail = {}
    for f in range(f_open, f_drop + 1):
        sc.frame_set(f)
        on_rail[f] = mis.matrix_world.copy() @ S.inverted().to_4x4()
    rest = on_rail[f_open]
    mis.parent = None
    mis.rotation_mode = "XYZ"
    mis.scale = (1, 1, 1)
    drop = T.viper1(T.T_DROP) @ on_rail[f_drop]
    target = T.c17(T.T_HIT) @ (T.ENGINE_FRONT - mid)
    missile_at = lambda t: (T.viper1(t) @ on_rail.get(frame_of(t), rest) if t < T.T_DROP
                            else T.missile(t, drop, target))
    ctx = {"head_local": head_local, "missile_at": missile_at, "nozzle_local": Vector((lo, 0, 0)),
           "mid": mid, "target": target}

    engine = bpy.data.objects["C17_Engine4"]
    eng_rest = engine.matrix_world.copy()          # rig at the origin: rig space
    head = bpy.data.objects["Viper1_PilotHead"]
    cam = bpy.data.objects.new("ShotCam", bpy.data.cameras.new("ShotCam"))
    sc.collection.objects.link(cam)
    cam.data.clip_start, cam.data.clip_end = 0.05, 90000
    cam.data.sensor_fit = "VERTICAL"
    cam.data.sensor_height = 36.0
    sc.camera = cam
    ends = {s[2]: s[0] for s in T.SHOTS}

    for f in range(1, T.FRAMES + 1):
        t = T.world_t(f)
        for n, rig in rigs.items():
            _key(rig, fns[n](t), f)
        engine.matrix_basis = engine.matrix_parent_inverse.inverted() @ engine_rel(t, mid) @ eng_rest
        engine.keyframe_insert("location", frame=f); engine.keyframe_insert("rotation_euler", frame=f)
        if f >= f_open:
            _key(mis, missile_at(t), f)
        mis.hide_render = not (f_open <= f < frame_of(T.T_HIT))
        mis.keyframe_insert("hide_render", frame=f)
        head.rotation_euler = T.head_rot(t)
        head.keyframe_insert("rotation_euler", frame=f)
        m, lens = T.camera(f, ctx)
        _key(cam, m, f); cam.data.lens = lens; cam.data.keyframe_insert("lens", frame=f)
        if f in ends and f < T.FRAMES:           # just past a cut: keep the old shot's motion
            m, lens = T.camera(f + 0.5, ctx, shot=ends[f])
            _key(cam, m, f + 0.5)
    for o in list(rigs.values()) + [engine, mis, head, cam]:
        _linear(o)
    missile_look.flame(mis, frame_of(T.T_IGNITE), frame_of(T.T_HIT))   # parented to the missile: follows its keys
    sc.frame_set(1)
    print("ANIM keyed %d frames; hit at frame %d, ignition at %d" % (T.FRAMES, frame_of(T.T_HIT), frame_of(T.T_IGNITE)))
    ctx.update({"rigs": rigs, "engine": engine, "eng_rest": eng_rest, "missile": mis, "camera": cam})
    return ctx
