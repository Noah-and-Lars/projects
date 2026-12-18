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
    helmet_m = _mat("PilotHelmet", (0.2, 0.21, 0.2), 0.38)        # dark grey: the light grey read as a toy ball
    visor_m = _mat("PilotVisor", (0.008, 0.009, 0.012), 0.02)      # near-black glass with a clear coat: shows the sky
    visor_m.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 1.0
    suit_m = _mat("PilotSuit", (0.055, 0.06, 0.048), 0.85)       # dark olive flight suit
    hose_m = _mat("PilotHose", (0.2, 0.21, 0.19), 0.6)            # lighter than the suit so the hose reads
    mask_m = _mat("PilotMask", (0.04, 0.04, 0.04), 0.55)
    seat_m = _mat("PilotSeat", (0.03, 0.03, 0.03), 0.7)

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

    part(_obj(name + "_Helmet", _sphere(0.145, (1.12, 0.96, 1.0)), helmet_m, col), (0, 0, 0), head)
    # visor: the front band of a slightly bigger shell
    bm = _sphere(0.152, (1.12, 0.98, 1.0), 32, 16)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not (v.co.x > -0.03 and -0.085 < v.co.z < 0.07)],
                     context="VERTS")
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.006)
    part(_obj(name + "_Visor", bm, visor_m, col, subdiv=1), (0.004, 0, 0), head)
    # oxygen mask and its hose
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.055, radius2=0.03, depth=0.08)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(1.75, 3, "Y"))
    part(_obj(name + "_Mask", bm, mask_m, col), (0.15, 0, -0.095), head)
    cu = bpy.data.curves.new(name + "_Hose", "CURVE")
    cu.dimensions = "3D"; cu.bevel_depth = 0.02; cu.bevel_resolution = 3
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(2)
    for bp, co in zip(sp.bezier_points, [(0.19, 0, -0.11), (0.17, -0.05, -0.25), (0.10, -0.13, -0.36)]):
        bp.co = co; bp.handle_left_type = bp.handle_right_type = "AUTO"
    hose = bpy.data.objects.new(name + "_Hose", cu); hose.data.materials.append(hose_m)
    col.objects.link(hose); hose.parent = root
    # neck, shoulders and chest in the flight suit, with the seat's headrest behind
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.065, radius2=0.06, depth=0.14)
    part(_obj(name + "_Neck", bm, suit_m, col, subdiv=1), (0, 0, -0.17), root)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((0.26, 0.48, 0.34)), verts=bm.verts)
    part(_obj(name + "_Torso", bm, suit_m, col), (-0.03, 0, -0.42), root)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((0.10, 0.34, 0.62)), verts=bm.verts)
    part(_obj(name + "_Seat", bm, seat_m, col, subdiv=1), (-0.25, 0, -0.18), root)
    return root, head
