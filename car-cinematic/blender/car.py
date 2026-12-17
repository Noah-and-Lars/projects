"""Imports the car model and tidies it up: real size, wheels on the ground, one object per wheel.

Car model: "2023 Koenigsegg CC850" by ddiaz-design (CC BY 4.0). The model itself is never part of
this repository; it is read from the model folder given on the command line.

After import the car points along -Y (Blender's front view shows its nose), +X is the car's left
side, Z is up and the tyres stand on Z = 0.
"""
import os

import math

import bpy
from mathutils import Matrix, Vector

MODEL_DIR = "koenigsegg_cc850"
MODEL_FILE = "scene.gltf"
SCALE = 100.0  # the file is 1/100 of real size

WHEEL_MAT = "Wheel1A"
CALLIPER_MAT = "Calliper"


def short(name):
    """'Interior_Geo_lodA_..._0' -> 'Interior' ; keeps names readable in the outliner."""
    name = name.replace("body:", "")
    return name.split("_Geo_")[0]


def load_gltf(path, grow=1.0):
    """Imports a glTF file and returns its mesh objects, freed from the file's helper hierarchy
    but exactly where the file puts them (times `grow`)."""
    if not os.path.isfile(path):
        raise FileNotFoundError("model not found: " + os.path.basename(os.path.dirname(path)))
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH"]
    empties = [o for o in new if o.type != "MESH"]
    bpy.context.view_layer.update()
    scale = Matrix.Scale(grow, 4)
    world = {o: scale @ o.matrix_world.copy() for o in meshes}
    for o in meshes:
        o.parent = None
    for o in meshes:
        o.matrix_world = world[o]
    for o in empties:
        bpy.data.objects.remove(o)
    return meshes


def import_car(models_dir):
    meshes = load_gltf(os.path.join(models_dir, MODEL_DIR, MODEL_FILE), SCALE)

    root = bpy.data.objects.new("Car", None)
    root.empty_display_size = 0.3
    bpy.context.scene.collection.objects.link(root)

    wheels = join_wheels(meshes)
    body =[o for o in bpy.data.objects if o.type == "MESH" and o.parent is None and o not in wheels.values()]
    for o in body:
        o.name = short(o.name)
    bpy.context.view_layer.update()

    # stand the tyres on the ground
    low = min((o.matrix_world @ Vector(c)).z for o in wheels.values() for c in o.bound_box)
    for o in list(wheels.values()) + body:
        mw = o.matrix_world.copy()
        mw.translation.z -= low
        o.matrix_world = mw
        o.parent = root
    bpy.context.view_layer.update()
    return {"root": root, "body": {o.name: o for o in body}, "wheels": wheels}


def join_wheels(meshes):
    """The file has ~2000 loose wheel pieces. Joins them into one spinning part (tyre, rim, disc)
    and one fixed part (calliper) per wheel. Each joined part keeps the wheel's own axes, so its
    local X is the axle."""
    groups = {}
    for o in meshes:
        mat = o.data.materials[0].name if o.data.materials else ""
        kind = "Wheel" if WHEEL_MAT in mat else "Calliper" if CALLIPER_MAT in mat else None
        if not kind:
            continue
        p = o.matrix_world.translation
        corner = ("F" if p.y < 0 else "R") + ("L" if p.x > 0 else "R")
        groups.setdefault((kind, corner), []).append(o)
    out = {}
    for (kind, corner), objs in sorted(groups.items()):
        # the piece with the most faces is a safe, un-mirrored base to join the others into
        base = max((o for o in objs if o.matrix_world.determinant() > 0),
                   key=lambda o: len(o.data.polygons), default=objs[0])
        with bpy.context.temp_override(active_object=base, selected_editable_objects=objs,
                                       selected_objects=objs):
            bpy.ops.object.join()
        base.name = "%s_%s" % (kind, corner)
        base.data.name = base.name
        out[base.name] = base
    return out


# ---------------------------------------------------------------------------------------------
# Optional (--nobrand): badges, logos and names are taken off the car. Off by default.
#
# Where the brand is painted or pressed into a texture, that patch is painted over in memory.
# The texture files in the model folder are never changed.
#
# Patches are given in pixels of the texture file (x from the left, y from the top) for the
# texture size named next to them:
#   ("fill", x0, y0, x1, y1)   plain patch in the colour found around its edge
#   ("flat", x0, y0, x1, y1)   relief texture: no relief here
#   ("flat_disc", cx, cy, r)   relief texture: no relief inside this circle
#   ("ring", cx, cy, r0, r1)   every circle between r0 and r1 gets its own typical colour,
#                              which removes lettering that runs around a ring (tyre wall)
#   ("clone", x0, y0, x1, y1, sx, sy)  covered with a copy of the same-sized patch whose top
#                              left corner is (sx, sy), with soft edges
# ---------------------------------------------------------------------------------------------
BRAND_PARTS = ("Badge",)          # wordmark, model name and both emblems on the bodywork
BLANK_PARTS = ("ManufacturerPlate",)  # rear plate with the model name: stays, but blank

BRAND_PATCHES = [
    ("InteriorA_Material_baseColor", 1024, [
        ("fill", 5, 665, 630, 815), ("fill", 20, 835, 640, 975),      # model name, twice
        ("fill", 700, 915, 1015, 965),                                 # sound system wordmark
        ("fill", 725, 780, 985, 832)]),                                # edition number
    ("InteriorA_Material_normal", 1024, [
        ("flat", 0, 655, 645, 990), ("flat", 682, 895, 1024, 990), ("flat", 715, 772, 1024, 838),
        ("flat", 646, 90, 750, 230), ("flat", 893, 90, 1014, 250),    # two emblems
        ("flat", 745, 98, 893, 142)]),                                 # small model name
    ("Wheel1A_Material_baseColor", 512, [("ring", 256, 256, 126, 198)]),   # tyre maker lettering
    ("Wheel1A_Material_normal", 512, [("flat", 0, 0, 114, 150)]),          # emblem on the wheel nut
    ("Grille4A_Material_baseColor", 256, [("fill", 24, 200, 128, 246)]),   # wordmark + system name
    ("Grille4A_Material_normal", 256, [("flat", 24, 198, 128, 250), ("flat_disc", 67, 72, 37)]),
    ("Grille5A_Material_baseColor", 256, [("fill", 10, 150, 82, 250)]),    # emblem
    ("Grille5A_Material_normal", 512, [("flat", 8, 280, 176, 508), ("flat", 294, 412, 347, 478)]),
    ("Grille6A_Material_normal", 256, [("flat", 14, 212, 242, 254), ("flat", 4, 104, 140, 202)]),
]

FLAT_NORMAL = (0.5, 0.5, 1.0)


def find_image(key):
    for img in bpy.data.images:
        if key in img.name or key in os.path.basename(img.filepath):
            return img
    return None


def read_pixels(img):
    """Pixels as rows x columns x RGBA with row 0 at the TOP, like the file is seen in a viewer."""
    import numpy as np
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(h, w, 4)[::-1].copy()


def write_pixels(img, px):
    """Stores the pixels in the scene file's memory only (packed); the file on disk is untouched."""
    import numpy as np
    img.pixels.foreach_set(np.ascontiguousarray(px[::-1]).ravel())
    img.update()
    img.pack()


def apply_patches(px, patches, ref):
    import numpy as np
    h, w = px.shape[:2]
    k = w / float(ref)
    yy, xx = np.mgrid[0:h, 0:w]
    for p in patches:
        kind, v = p[0], [c * k for c in p[1:]]
        if kind in ("fill", "flat"):
            x0, y0, x1, y1 = (int(round(c)) for c in v)
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w), min(y1, h)
            if kind == "flat":
                px[y0:y1, x0:x1, :3] = FLAT_NORMAL
            else:
                edge = np.concatenate([px[y0, x0:x1], px[y1 - 1, x0:x1], px[y0:y1, x0], px[y0:y1, x1 - 1]])
                px[y0:y1, x0:x1, :3] = np.median(edge[:, :3], axis=0)
        elif kind == "clone":
            x0, y0, x1, y1, sx, sy = (int(round(c)) for c in v)
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w), min(y1, h)
            ph, pw = y1 - y0, x1 - x0
            soft = max(2, int(24 * k))
            ramp_x = np.clip(np.minimum(np.arange(pw) + (soft if x0 == 0 else 0),
                                        pw - 1 - np.arange(pw) + (soft if x1 == w else 0)) / soft, 0, 1)
            ramp_y = np.clip(np.minimum(np.arange(ph) + (soft if y0 == 0 else 0),
                                        ph - 1 - np.arange(ph) + (soft if y1 == h else 0)) / soft, 0, 1)
            a = (ramp_y[:, None] * ramp_x[None, :])[:, :, None]
            src = px[sy:sy + ph, sx:sx + pw, :3].copy()
            px[y0:y1, x0:x1, :3] = px[y0:y1, x0:x1, :3] * (1 - a) + src * a
        elif kind == "flat_disc":
            cx, cy, r = v
            px[(xx - cx) ** 2 + (yy - cy) ** 2 <= r * r, :3] = FLAT_NORMAL
        elif kind == "ring":
            cx, cy, r0, r1 = v
            rad = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
            for r in np.arange(r0, r1, 1.0):
                band = (rad >= r) & (rad < r + 1.0)
                if band.any():
                    px[band, :3] = np.median(px[band][:, :3], axis=0)
    return px


def debrand(parts):
    """Takes every badge, logo and name off the car. Returns a list of what was done."""
    done = []
    for name in BRAND_PARTS:
        o = parts["body"].pop(name, None)
        if o:
            bpy.data.objects.remove(o)
            done.append("removed part " + name)
    for name in BLANK_PARTS:
        o = parts["body"].get(name)
        if o:
            m = bpy.data.materials.new("PlateBlank")
            m.use_nodes = True
            b = m.node_tree.nodes["Principled BSDF"]
            b.inputs["Base Color"].default_value = (0.012, 0.012, 0.013, 1.0)
            b.inputs["Roughness"].default_value = 0.35
            o.data.materials.clear()
            o.data.materials.append(m)
            done.append("blanked part " + name)
    for key, ref, patches in BRAND_PATCHES:
        img = find_image(key)
        if not img:
            done.append("MISSING texture " + key)
            continue
        write_pixels(img, apply_patches(read_pixels(img), patches, ref))
        done.append("cleaned texture %s (%d patches)" % (key, len(patches)))
    return done


SMOOTH_PARTS = ("Paint", "Coloured")     # body parts whose surface is rebuilt smoother for mirror-like reflections
SMOOTH_LEVELS = 2             # how often each face is split (2 = 16 times as many faces)
SMOOTH_SHARP = 32.0           # degrees: a fold sharper than this stays a crisp edge


def smooth_panels(car_parts):
    """The painted panels are a medium-detail triangle mesh. Under a mirror-like clear coat
    every triangle shows: reflections pinch and wobble where the panel should be smooth. Here
    the panels are welded into closed skins, their triangles joined to four-sided faces where
    that fits, the real folds marked as crisp, and the surface is then subdivided, which gives
    smoothly flowing reflections. Returns {part: faces after joining}."""
    import bmesh
    import numpy as np
    done = {}
    for name in SMOOTH_PARTS:
        ob = car_parts["body"].get(name)
        if not ob:
            continue
        me = ob.data
        # the shading directions that came with the file, per corner: used to find the real folds
        normals = np.empty(len(me.loops) * 3, dtype=np.float32)
        me.corner_normals.foreach_get("vector", normals)
        normals = normals.reshape(-1, 3)
        corner_vert = np.empty(len(me.loops), dtype=np.int32)
        me.loops.foreach_get("vertex_index", corner_vert)
        co = np.empty(len(me.vertices) * 3, dtype=np.float32)
        me.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        spot = {}
        for c, v in enumerate(corner_vert):
            spot.setdefault(tuple(np.round(co[v] * 20000.0).astype(np.int64)), []).append(normals[c])
        limit = math.cos(math.radians(SMOOTH_SHARP))
        folded = set()                                   # places where the shading directions disagree
        for k, ns in spot.items():
            ns = np.array(ns)
            if (ns @ ns.T).min() < limit:
                folded.add(k)

        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00003)
        at = lambda v: tuple(np.round(np.array(v.co) * 20000.0).astype(np.int64))
        crease = bm.edges.layers.float.get("crease_edge") or bm.edges.layers.float.new("crease_edge")
        for e in bm.edges:
            e.smooth = True
        sharp = 0
        for e in bm.edges:
            if len(e.link_faces) == 2 and at(e.verts[0]) in folded and at(e.verts[1]) in folded \
                    and e.calc_face_angle(0.0) > math.radians(SMOOTH_SHARP):
                e.smooth = False
                e[crease] = 1.0
                sharp += 1
        bmesh.ops.join_triangles(bm, faces=bm.faces[:], cmp_sharp=True, cmp_uvs=True,
                                 angle_face_threshold=math.radians(12.0), angle_shape_threshold=math.radians(35.0))
        for f in bm.faces:
            f.smooth = True
        bm.to_mesh(me)
        bm.free()
        if "custom_normal" in me.attributes:
            me.attributes.remove(me.attributes["custom_normal"])
        me.update()
        mod = ob.modifiers.new("Smoother", "SUBSURF")
        mod.levels = 1
        mod.render_levels = SMOOTH_LEVELS
        mod.boundary_smooth = "PRESERVE_CORNERS"
        mod.uv_smooth = "PRESERVE_BOUNDARIES"
        done[name] = (len(me.polygons), sharp)
    return done
