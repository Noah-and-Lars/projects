# Blender background prep for the BMW M4 CSL (CC BY 4.0, Mpgs Studios).
# Run:  blender -b --factory-startup -P prep_bmw.py -- <in.gltf> <out_dir>
# 1. import, apply transforms, scale to real length (4.80 m)
# 2. delete objects that can't be seen from any camera around the car (engine internals, hidden bolts ...)
#    glass/transparent materials don't block the view (so the cabin stays); views from below count too
#    (the floor reflection shows the car from underneath)
# 3. split every mesh into pieces under 19,500 triangles (spatial bisection, no decimation)
# 4. export pieces into several GLB files under ~18 MB each + a JSON list of each piece's material look
import bpy, bmesh, sys, os, json, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT = argv[0], argv[1]
os.makedirs(OUT, exist_ok=True)
REAL_LENGTH = 4.80
MAX_TRIS = 19500
log = open(os.path.join(OUT, "prep_log.txt"), "w")
def say(*a):
    s = " ".join(str(x) for x in a); print(s); log.write(s + "\n"); log.flush()

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
say("imported meshes", len(meshes))

# apply all transforms so every mesh is in world space, then drop the empties
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
for o in meshes:
    mw = o.matrix_world.copy()
    o.parent = None
    o.matrix_world = mw
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.context.scene.objects):
    if o.type != "MESH":
        bpy.data.objects.remove(o, do_unlink=True)

def tri_count(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)

# bounds and scale to real length (longest horizontal axis)
def bounds(objs):
    mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        for v in o.data.vertices:
            for i in range(3):
                mn[i] = min(mn[i], v.co[i]); mx[i] = max(mx[i], v.co[i])
    return mn, mx
mn, mx = bounds(meshes)
size = mx - mn
say("raw size", tuple(round(x, 3) for x in size))
length = max(size.x, size.y)
s = REAL_LENGTH / length
centre = (mn + mx) / 2
for o in meshes:
    for v in o.data.vertices:
        v.co = (v.co - Vector((centre.x, centre.y, mn.z))) * s   # centre on the floor, wheels at z=0
mn, mx = bounds(meshes)
size = mx - mn
say("scaled size (m)", tuple(round(x, 3) for x in size), "length axis", "X" if size.x > size.y else "Y")

# ---- weld + smooth by angle ----
# the source body is built from separate quads with flat normals, which Roblox shows as "pixel squares".
# Weld coincident vertices, drop the custom normals, shade smooth and keep only real creases (> SMOOTH_DEG) sharp.
SMOOTH_DEG = 35
v_before = sum(len(o.data.vertices) for o in meshes)
for o in meshes:
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0003)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(o.data); bm.free()
    bpy.context.view_layer.objects.active = o
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception as e:
        pass
    try:
        o.data.set_sharp_from_angle(angle=math.radians(SMOOTH_DEG))
    except Exception as e:
        say("set_sharp_from_angle failed", o.name, e)
say("weld+smooth: verts", v_before, "->", sum(len(o.data.vertices) for o in meshes))

# material look per object (first material), used both for "see-through" and for Studio
def mat_info(m):
    info = {"name": m.name if m else "none", "color": [0.6, 0.6, 0.6], "alpha": 1.0, "metallic": 0.0, "roughness": 0.5, "emission": 0.0}
    if not m or not m.use_nodes:
        return info
    b = m.node_tree.nodes.get("Principled BSDF")
    if b:
        c = b.inputs["Base Color"].default_value
        info["color"] = [round(c[0], 4), round(c[1], 4), round(c[2], 4)]
        info["alpha"] = round(b.inputs["Alpha"].default_value, 3)
        info["metallic"] = round(b.inputs["Metallic"].default_value, 3)
        info["roughness"] = round(b.inputs["Roughness"].default_value, 3)
        e = b.inputs.get("Emission Strength")
        ec = b.inputs.get("Emission Color") or b.inputs.get("Emission")
        if e and ec:
            v = ec.default_value
            info["emission"] = round(e.default_value * max(v[0], v[1], v[2]), 3)
    # Blender 4.2+ reports every material as dithered/hashed, so blend_method can't tell glass apart:
    # go by the material's alpha and its name instead
    n = m.name.lower()
    if "glas" in n or "window" in n or "mirror" == n:
        info["alpha"] = min(info["alpha"], 0.35) if "mirror" != n else info["alpha"]
    return info

def is_seethrough(o):
    m = o.active_material
    return mat_info(m)["alpha"] < 0.9

# ---- visibility test ----
depsgraph = bpy.context.evaluated_depsgraph_get()
solid = [o for o in meshes if not is_seethrough(o)]
bm_all = bmesh.new()
owner = []
for o in solid:
    me = o.data
    start = len(bm_all.faces)
    bm_all.from_mesh(me)
    owner += [o.name] * (len(bm_all.faces) - start)
bvh = BVHTree.FromBMesh(bm_all)
say("occluder faces", len(bm_all.faces))

# camera points on a sphere around the car (all directions, incl. below), radius 3x size
R = size.length * 1.5
cams = []
n = 160
for i in range(n):
    y = 1 - (i / (n - 1)) * 2
    r = math.sqrt(max(0, 1 - y * y))
    th = math.pi * (3 - math.sqrt(5)) * i
    cams.append(Vector((math.cos(th) * r, math.sin(th) * r, y)) * R + Vector((0, 0, size.z / 2)))

import random
random.seed(1)
removed, kept = [], []
for o in meshes:
    polys = o.data.polygons
    if len(polys) == 0:
        removed.append(o.name); continue
    idx = list(range(len(polys)))
    sample = idx if len(idx) <= 160 else random.sample(idx, 160)
    visible = False
    for fi in sample:
        p = polys[fi]
        c = p.center + p.normal * 0.002
        for cam in cams:
            d = cam - c
            dist = d.length
            hit = bvh.ray_cast(c + d.normalized() * 0.003, d.normalized(), dist)
            if hit[0] is None:   # nothing solid in the way
                visible = True; break
        if visible:
            break
    (kept if visible else removed).append(o.name)
say("hidden objects removed:", len(removed), removed[:60])
for name in removed:
    o = bpy.data.objects.get(name)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
say("kept objects", len(meshes), "tris", sum(tri_count(o) for o in meshes))

# ---- split into pieces under MAX_TRIS (spatial bisection on face centres) ----
def split_obj(o, depth=0):
    if tri_count(o) <= MAX_TRIS:
        return [o]
    me = o.data
    centres = [p.center.copy() for p in me.polygons]
    lo = Vector((min(c.x for c in centres), min(c.y for c in centres), min(c.z for c in centres)))
    hi = Vector((max(c.x for c in centres), max(c.y for c in centres), max(c.z for c in centres)))
    ext = hi - lo
    axis = 0 if ext.x >= ext.y and ext.x >= ext.z else (1 if ext.y >= ext.z else 2)
    vals = sorted(c[axis] for c in centres)
    cut = vals[len(vals) // 2]
    # duplicate, keep one half in each
    o2 = o.copy(); o2.data = o.data.copy(); bpy.context.scene.collection.objects.link(o2)
    for obj, keep_low in ((o, True), (o2, False)):
        bm = bmesh.new(); bm.from_mesh(obj.data)
        kill = [f for f in bm.faces if (f.calc_center_median()[axis] > cut) == keep_low]
        bmesh.ops.delete(bm, geom=kill, context="FACES")
        bm.to_mesh(obj.data); bm.free()
    o2.name = o.name + "_b"
    o.name = o.name + "_a"
    return split_obj(o, depth + 1) + split_obj(o2, depth + 1)

pieces = []
for o in list(meshes):
    pieces += split_obj(o)
pieces = [p for p in pieces if len(p.data.polygons) > 0]
say("pieces", len(pieces), "max tris", max(tri_count(p) for p in pieces))

# ---- export in groups under ~18 MB (estimate 100 bytes per triangle) ----
groups, cur, cur_bytes = [], [], 0
for p in sorted(pieces, key=lambda x: x.name):
    b = tri_count(p) * 100 + 2000
    if cur and cur_bytes + b > 17_000_000:
        groups.append(cur); cur, cur_bytes = [], 0
    cur.append(p); cur_bytes += b
if cur:
    groups.append(cur)
looks = {}
for gi, g in enumerate(groups):
    for p in g:
        p.name = f"BMW_{gi + 1:02d}_{len(looks) + 1:03d}"
        looks[p.name] = mat_info(p.active_material)
    bpy.ops.object.select_all(action="DESELECT")
    for p in g:
        p.select_set(True)
    path = os.path.join(OUT, f"bmw_part{gi + 1:02d}.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True,
                              export_yup=True, export_materials="EXPORT", export_image_format="NONE")
    say("exported", os.path.basename(path), len(g), "pieces", round(os.path.getsize(path) / 1e6, 2), "MB")
with open(os.path.join(OUT, "bmw_looks.json"), "w") as f:
    json.dump({"size_m": [round(size.x, 3), round(size.y, 3), round(size.z, 3)], "length_axis": "X" if size.x > size.y else "Y", "pieces": looks}, f, indent=1)
say("done")
log.close()
