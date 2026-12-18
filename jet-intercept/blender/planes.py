"""The aircraft: import, real size in metres, gear up, markings, the missile as its own object.

World axes for the whole video: +X is the direction of flight, +Z is up, so a camera on the -Y
side sees the planes fly from screen left to screen right.
Model files are read from the models folder (`<models>/C-17B/scene.gltf`, `<models>/F-22/scene.gltf`)
and never changed."""
import bpy, os, re
from mathutils import Vector, Matrix, Euler
import marks

F22_SCALE = 6.85                 # the F-22 file is about 1/6.85 of the real 18.9 m
F22_POSE = 180                   # file frame with the bay shut (bay doors and rail are posed from here)
F22_GEAR_UP = 1                  # file frame with the gear up: the file lowers it over frames 50-140
F22_BAY_OPEN = (180, 276)        # file frames: bay doors open (190-226), rail swings out (226-276)
F22_BAY_CLOSE = (301, 351)       # file frames: rail swings back in, then the doors shut
F22_BAY_NODES = ("Cube.064_83", "Cube.058_88", "Cube.061_89", "Cube.062_90")   # 4 bay doors
F22_RAIL = "Cube.068_76"         # right rail (its missile is the one that drops)
F22_UNKNOWN = "Circle_47"        # part that starts beside the jet: looks like ground equipment
F22_MISSILE = ("Object_141", "Object_142", "Object_143")
F22_SKIN = ("Body", "Body_1", "Body.001", "Body_cabin", "Tail", "Gray_nose")
C17_GEAR_MAT = "polygon.0"       # nose gear and the four main bogies
# the outer right engine (the camera side): the one the missile hits. Box in file metres (nose +X,
# right wing -Y), measured from the nacelle's faces; below the wing so the pylon stays on it.
C17_ENGINE_BOX = ((-1.0, -16.4, 2.2), (6.6, -12.0, 4.85))


def base(name):
    return re.sub(r"\.\d{3}$", "", name)


def _import(path, name):
    if not os.path.isfile(path):
        raise SystemExit("Model not found: %s" % path)
    before = set(bpy.data.objects)
    # the importer turns the file's animation seconds into frames at the scene's frame rate: import
    # at 24 fps so the F-22's file frames below (measured at 24) stay true, then put 30 back
    r = bpy.context.scene.render
    fps, base = r.fps, r.fps_base
    r.fps, r.fps_base = 24, 1.0
    bpy.ops.import_scene.gltf(filepath=path)
    r.fps, r.fps_base = fps, base
    new = [o for o in bpy.data.objects if o not in before]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
    root = bpy.data.objects.new(name, None)
    root.empty_display_size = 5
    col.objects.link(root)
    for o in new:
        if o.parent is None:
            o.parent = root
    return root, new, col


def _bbox(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs if o.type == "MESH" and o.visible_get()
           for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    return lo, hi


def _centre_on_root(root, objs):
    """Moves the model so the root sits at the middle of its bounding box."""
    bpy.context.view_layer.update()
    lo, hi = _bbox(objs)
    mid = root.matrix_world.inverted() @ ((lo + hi) / 2)      # in the root's own space
    root["mid"] = list(mid)                                    # file point p is now at p - mid (C-17)
    for o in objs:
        if o.parent == root:
            o.matrix_parent_inverse = Matrix.Translation(-mid) @ o.matrix_parent_inverse
    bpy.context.view_layer.update()
    return hi - lo


# ---------------------------------------------------------------- C-17
def build_c17(models):
    root, objs, col = _import(os.path.join(models, "C-17B", "scene.gltf"), "C17")
    gear = [o for o in objs if o.type == "MESH" and any(s.material and s.material.name == C17_GEAR_MAT
                                                         for s in o.material_slots)]
    for o in gear:
        o.hide_render = o.hide_viewport = True
    engine = _split_box(root, objs, C17_ENGINE_BOX, "C17_Engine4")
    size = _centre_on_root(root, objs + [engine])
    imgs = {img for o in objs if o.type == "MESH" for s in o.material_slots if s.material and s.material.use_nodes
            for n in s.material.node_tree.nodes if n.type == "TEX_IMAGE" and n.image for img in [n.image]}
    cleaned = marks.clean_c17(sorted(imgs, key=lambda i: i.name))
    print("C17 size %.1f x %.1f x %.1f m, gear hidden: %d objects, markings swapped in: %s"
          % (size.x, size.y, size.z, len(gear), ", ".join(cleaned)))
    root["kind"] = "C17"
    return root


def _split_box(root, objs, box, name):
    """Moves every face whose centre is inside box (file coordinates, metres) out of the model into
    one new object (the model is loose triangles, so a box is the only way to cut a part out).
    Its origin goes to the box's top-rear-middle: the pylon attachment, where it will hinge."""
    import bmesh
    lo, hi = Vector(box[0]), Vector(box[1])
    pivot = Vector((lo.x, (lo.y + hi.y) / 2, hi.z))
    parts = []
    for o in [o for o in objs if o.type == "MESH" and o.visible_get()]:
        mw = o.matrix_world
        inside = [all(lo[i] < (mw @ p.center)[i] < hi[i] for i in range(3)) for p in o.data.polygons]
        if not any(inside):
            continue
        cut = o.data.copy()
        for me, keep_inside in ((cut, True), (o.data, False)):
            bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if inside[f.index] != keep_inside], context="FACES")
            bm.to_mesh(me); bm.free()
        cut.transform(Matrix.Translation(-(mw.inverted() @ pivot)) @ Matrix())   # pivot at the origin
        part = bpy.data.objects.new(name + "_" + o.name, cut)
        root.users_collection[0].objects.link(part)
        part.matrix_world = mw @ Matrix.Translation(mw.inverted() @ pivot)
        parts.append(part)
    if not parts:
        raise SystemExit("Engine box found no faces")
    with bpy.context.temp_override(active_object=parts[0], selected_editable_objects=parts, selected_objects=parts):
        bpy.ops.object.join()
    eng = parts[0]
    eng.name = eng.data.name = name
    w = eng.matrix_world.copy()
    eng.parent = root
    eng.matrix_parent_inverse = root.matrix_world.inverted()
    eng.matrix_world = w
    print("%s: %d faces cut out, hinge at %s" % (name, len(eng.data.polygons), tuple(round(v, 1) for v in pivot)))
    return eng


# ---------------------------------------------------------------- F-22
def _sample(objs, frames):
    sc = bpy.context.scene
    out = {o: {} for o in objs}
    for f in frames:
        sc.frame_set(f)
        for o in objs:
            out[o][f] = o.matrix_basis.copy()
    return out


def build_f22(models, name, bay=False, insignia=True):
    """One fighter. Gear up and bay shut (frozen at file frame F22_POSE). With bay=True the bay
    doors and the right rail keep their movement from the file as stored samples, put on our own
    timeline by key_bay(); the right missile becomes its own object `<name>_Missile`."""
    root, objs, col = _import(os.path.join(models, "F-22", "scene.gltf"), name)
    by = {base(o.name): o for o in objs}
    anim = [o for o in objs if o.animation_data and o.animation_data.action]
    bay_objs = [by[n] for n in F22_BAY_NODES + (F22_RAIL,)]
    samples = _sample(bay_objs, range(F22_BAY_OPEN[0], F22_BAY_CLOSE[1] + 1)) if bay else {}
    pose = _sample(anim, [F22_GEAR_UP, F22_POSE])
    for o in anim:                    # everything from the gear-up frame, except the bay doors and rail
        o.animation_data_clear()
        o.matrix_basis = pose[o][F22_POSE if o in bay_objs else F22_GEAR_UP]
    bpy.context.scene.frame_set(1)
    unk = by.get(F22_UNKNOWN)
    if unk:
        for o in [unk] + list(unk.children_recursive):
            o.hide_render = o.hide_viewport = True
    # real size, nose along +X
    root.scale = (F22_SCALE,) * 3
    root.rotation_euler = (0, 0, 1.5708)
    bpy.context.view_layer.update()
    size = _centre_on_root(root, objs)
    root["kind"] = "F22"
    missile = None
    if bay:
        root["bay_frames"] = list(F22_BAY_OPEN + F22_BAY_CLOSE)
        bpy.app.driver_namespace.setdefault("jet_bay", {})[name] = {o.name: samples[o] for o in bay_objs}
        missile = _split_missile(by, name)
        objs = list(root.children_recursive)          # the join removed two of the parts
    if insignia:
        _f22_insignia(root, objs, name)
    print("%s size %.1f x %.1f x %.1f m, bay %s, missile %s" % (name, size.x, size.y, size.z,
          "animated" if bay else "shut", missile.name if missile else "-"))
    return root


def key_bay(root, frame, frames_long=30, phase="open"):
    """Keys the bay on the scene timeline with the model's own movement: phase "open" plays the
    file's frames F22_BAY_OPEN (doors open, then the rail swings out), "close" plays
    F22_BAY_CLOSE (rail in, then the doors shut), squeezed into `frames_long` scene frames from
    `frame`. Call both, open first, to get the whole cycle."""
    data = bpy.app.driver_namespace["jet_bay"][root.name]
    f0, f1 = F22_BAY_OPEN if phase == "open" else F22_BAY_CLOSE

    def key(o, m, f):
        o.matrix_basis = m
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("rotation_quaternion" if o.rotation_mode == "QUATERNION" else "rotation_euler", frame=f)
    for oname, per in data.items():
        o = bpy.data.objects[oname]
        key(o, per[f0], frame - 1)
        for k in range(frames_long + 1):
            key(o, per[round(f0 + (f1 - f0) * k / frames_long)], frame + k)


def pose_bay(root, t, phase="open"):
    """Static bay pose for test stills: phase "open", t = 0 (shut) to 1 (doors open, rail out);
    phase "close", t = 0 (open, rail out) to 1 (shut again)."""
    data = bpy.app.driver_namespace["jet_bay"][root.name]
    f0, f1 = F22_BAY_OPEN if phase == "open" else F22_BAY_CLOSE
    for oname, per in data.items():
        bpy.data.objects[oname].matrix_basis = per[round(f0 + (f1 - f0) * t)]
    bpy.context.view_layer.update()


def _split_missile(by, name):
    parts = [by[n] for n in F22_MISSILE if n in by]
    if not parts:
        return None
    keep = parts[0]
    with bpy.context.temp_override(active_object=keep, selected_editable_objects=parts,
                                   selected_objects=parts):
        bpy.ops.object.join()
    keep.name = name + "_Missile"
    keep.data.name = name + "_Missile"
    return keep


def _ray(origin, direction):
    dg = bpy.context.evaluated_depsgraph_get()
    hit, loc, nor, _, ob, _ = bpy.context.scene.ray_cast(dg, origin, direction)
    return (loc, nor, ob) if hit else (None, None, None)


def _f22_insignia(root, objs, name):
    """Fictional rust-red insignia, projected: both sides of the fuselage behind the cockpit and
    the outer wings (top and bottom)."""
    img = marks.insignia_image("rust")
    bpy.context.view_layer.update()
    lo, hi = _bbox(objs)
    L = hi.x - lo.x
    zmid = (lo.z + hi.z) / 2
    spots = []
    x = hi.x - 0.43 * L                                   # behind the cockpit, over the intake
    for side in (1, -1):
        for dz in (0.0, -0.3, -0.6, 0.3, -0.9, -1.2):       # first height that meets the fuselage side
            loc, nor, ob = _ray(Vector((x, side * 30, zmid + dz)), Vector((0, -side, 0)))
            if loc and abs(loc.y) < 2.2:                    # the fuselage, not a wing or tail
                spots.append(("side%+d" % side, loc, Euler((1.5708, 0, 0)), 0.42, 0.5))
                break
    x = hi.x - 0.74 * L                                   # outer wing
    for side in (1, -1):
        y = side * 0.33 * (hi.y - lo.y)
        loc, nor, ob = _ray(Vector((x, y, hi.z + 20)), Vector((0, 0, -1)))
        if loc:
            spots.append(("wing%+d" % side, loc, Euler((0, 0, 0)), 0.55, 0.6))
    mats = {s.material for o in objs if o.type == "MESH" for s in o.material_slots
            if s.material and base(s.material.name) in F22_SKIN}
    for tag, loc, rot, r, depth in spots:
        p = bpy.data.objects.new("%s_Decal_%s" % (name, tag), None)
        p.empty_display_type = "CUBE"
        root.users_collection[0].objects.link(p)
        p.matrix_world = Matrix.LocRotScale(loc, rot, Vector((r, r, depth)))
        p.parent = root
        p.matrix_parent_inverse = root.matrix_world.inverted()
        for m in mats:
            marks.add_decal(m, p, img)
    print("%s insignia at %s" % (name, ", ".join(t for t, *_ in spots) or "NONE (rays missed)"))
