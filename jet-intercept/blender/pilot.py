"""A seated fighter pilot, shoulders up: helmet, dark visor down, oxygen mask, no face anywhere.
Built from simple shapes (no model file). The head turns on `<name>_PilotHead` (rotation z)."""
import bpy, bmesh
from mathutils import Vector, Matrix


def _mat(name, rgb, rough, metal=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


def _obj(name, bm, mat, col, smooth=True, subdiv=2):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(mat)
    col.objects.link(o)
    if subdiv:
        o.modifiers.new("sub", "SUBSURF").levels = subdiv
        o.modifiers["sub"].render_levels = subdiv
    return o


def _sphere(r, scale=(1, 1, 1), seg=24, rings=12):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    return bm


def build(name, col, head_world):
    """Pilot whose helmet centre is at head_world (metres), facing +X."""
    helmet_m = _mat("PilotHelmet", (0.03, 0.034, 0.034), 0.3)     # near-black gloss shell (grey read as a toy, round 3)
    helmet_m.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 1.0
    visor_m = _mat("PilotVisor", (0.32, 0.22, 0.1), 0.03, metal=1.0)   # bronze mirror visor: reflects the sky, hides the face
    suit_m = _mat("PilotSuit", (0.028, 0.032, 0.026), 0.85)      # dark olive flight suit
    vest_m = _mat("PilotVest", (0.05, 0.055, 0.04), 0.75)         # harness and life-vest collar, a shade lighter
    hose_m = _mat("PilotHose", (0.1, 0.105, 0.095), 0.55)         # a shade lighter than the suit so the hose reads
    mask_m = _mat("PilotMask", (0.045, 0.05, 0.045), 0.45)
    seat_m = _mat("PilotSeat", (0.03, 0.03, 0.03), 0.7)

    def box(size, mat, loc, parent, sub=1, bevel=0.0):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
        o = _obj(name + "_Part", bm, mat, col, subdiv=sub)
        if bevel:
            o.modifiers.new("bev", "BEVEL").width = bevel
            o.modifiers.move(1, 0)
        return part(o, loc, parent)

    root = bpy.data.objects.new(name + "_Pilot", None)
    col.objects.link(root)
    root.location = head_world
    head = bpy.data.objects.new(name + "_PilotHead", None)
    col.objects.link(head)
    head.parent = root
    head.location = (0, 0, -0.13)                     # the neck: the head turns about here

    def part(o, loc, parent):
        o.parent = parent
        o.location = Vector(loc) - (Vector((0, 0, -0.13)) if parent == head else Vector())
        return o

    # helmet shell: longer front to back and taller than wide, its lower back cut flat (not a ball)
    bm = _sphere(0.145, (1.18, 0.9, 1.06), 32, 16)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.1 and v.co.x < 0.02], context="VERTS")
    part(_obj(name + "_Helmet", bm, helmet_m, col), (0, 0, 0), head)
    # visor guard: a raised ridge over the crown, and the visor housing across the brow
    box((0.24, 0.05, 0.03), helmet_m, (0.0, 0, 0.148), head, bevel=0.008)
    box((0.05, 0.24, 0.035), helmet_m, (0.13, 0, 0.075), head, bevel=0.008)
    # ear cups: flat bulges on both sides
    for s in (-1, 1):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.055, radius2=0.05, depth=0.03)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(1.5708, 3, "X"))
        part(_obj(name + "_Ear", bm, helmet_m, col, subdiv=1), (-0.01, s * 0.128, -0.03), head)
    # visor: the front band of a slightly bigger shell, from the brow down to the mask
    bm = _sphere(0.152, (1.2, 0.93, 1.06), 32, 16)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not (v.co.x > -0.01 and -0.07 < v.co.z < 0.072)],
                     context="VERTS")
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.006)
    part(_obj(name + "_Visor", bm, visor_m, col, subdiv=1), (0.004, 0, 0), head)
    # oxygen mask: a moulded cup over nose and mouth, a valve at the front, straps to the helmet
    bm = _sphere(0.075, (0.75, 0.8, 0.85), 20, 10)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x < -0.02], context="VERTS")
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.012)
    part(_obj(name + "_Mask", bm, mask_m, col, subdiv=1), (0.135, 0, -0.1), head)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.026, radius2=0.022, depth=0.035)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(1.75, 3, "Y"))
    part(_obj(name + "_Valve", bm, mask_m, col, subdiv=1), (0.2, 0, -0.115), head)
    for s in (-1, 1):
        box((0.11, 0.012, 0.022), mask_m, (0.08, s * 0.1, -0.075), head, sub=0)
    cu = bpy.data.curves.new(name + "_Hose", "CURVE")
    cu.dimensions = "3D"; cu.bevel_depth = 0.019; cu.bevel_resolution = 3
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(3)
    for bp, co in zip(sp.bezier_points, [(0.2, 0, -0.245), (0.17, -0.07, -0.29), (0.13, -0.16, -0.35),
                                         (0.08, -0.22, -0.45)]):
        bp.co = co; bp.handle_left_type = bp.handle_right_type = "AUTO"
    hose = bpy.data.objects.new(name + "_Hose", cu); hose.data.materials.append(hose_m)
    col.objects.link(hose); hose.parent = root
    # neck, shoulders and chest in the flight suit: squared-off, with a life-vest collar and harness
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.065, radius2=0.06, depth=0.14)
    part(_obj(name + "_Neck", bm, suit_m, col, subdiv=1), (0, 0, -0.17), root)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.15, radius2=0.105, depth=0.09)
    part(_obj(name + "_Collar", bm, vest_m, col, subdiv=1), (-0.01, 0, -0.195), root)   # up to the helmet rim: no thin neck showing
    box((0.28, 0.52, 0.32), suit_m, (-0.03, 0, -0.37), root, bevel=0.06)
    for s in (-1, 1):
        box((0.29, 0.05, 0.06), vest_m, (-0.03, s * 0.13, -0.225), root, bevel=0.01)       # harness over the shoulder
        box((0.03, 0.05, 0.28), vest_m, (0.115, s * 0.13, -0.37), root, sub=0)               # and down the chest
    box((0.10, 0.34, 0.62), seat_m, (-0.25, 0, -0.18), root)
    return root, head
