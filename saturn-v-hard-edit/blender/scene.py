"""Builds the Saturn V launch scene in Blender (run headless).

    blender -b -P blender/scene.py -- --still out/still.png [--res 0.5] [--samples 48]
        [--rocket path/to/other-saturn-v.glb]   use another rocket model instead of NASA's
        [--assets ..\..\downloads]              import every .glb/.gltf/.fbx/.blend in a folder
        [--device GPU]                          render on an NVIDIA card (OptiX, else CUDA)
        [--blend out/scene.blend]               save the built scene to open in Blender

Units are metres. The rocket is scaled to its real height (110.6 m) and stands with its
engine exits at the launch platform deck. Everything is made here in code: pad, tower,
sky, flames and smoke, so the scene can be rebuilt in a fresh copy from the downloaded model.
"""
import bpy, bmesh, math, os, sys, time
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MODEL = os.path.join(ROOT, "assets", "model", "saturn-v.glb")

ROCKET_HEIGHT = 110.6     # m, real height of the Saturn V with escape tower
DECK_Z = 14.0             # top of the launch platform deck
TOWER_X = 26.0            # umbilical tower centre, beside the rocket
SUN_ROT = 25.0            # degrees; sky texture convention: direction to sun = (sin r, cos r)
SUN_ELEV = 1.5


def args():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = {"still": None, "res": 1.0, "samples": 48, "blend": None,
           "rocket": None, "assets": None, "device": "CPU"}
    i = 0
    while i < len(a):
        k = a[i].lstrip("-")
        out[k] = a[i + 1]
        i += 2
    out["res"] = float(out["res"]); out["samples"] = int(out["samples"])
    return out


# ---------------------------------------------------------------- helpers
def node_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    return m, nt, out


def principled(name, color, metal=0.0, rough=0.5, coat=0.0):
    m, nt, out = node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def box(name, size, loc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    return o


def beam(name, p0, p1, w, mat):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    bpy.ops.mesh.primitive_cube_add(size=1, location=(p0 + p1) / 2)
    o = bpy.context.object
    o.name = name
    o.scale = (w, w, d.length)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    o.data.materials.append(mat)
    return o


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o


# ---------------------------------------------------------------- rocket
def import_any(path):
    """Imports one model file and returns the new objects (.glb/.gltf/.fbx/.obj/.blend)."""
    before = set(bpy.data.objects)
    ext = os.path.splitext(path)[1].lower()
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path)
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=path)
    elif ext == ".blend":
        with bpy.data.libraries.load(path, link=False) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            if o is not None and o.name not in bpy.context.scene.collection.all_objects:
                bpy.context.scene.collection.objects.link(o)
    else:
        return []
    return [o for o in bpy.data.objects if o not in before]


def import_assets(folder):
    """Every model in the folder goes into an 'Extra' collection, each in its own sub-collection,
    left where its file put it (positioning is done afterwards, per shot)."""
    folder = os.path.abspath(os.path.expanduser(folder))
    extra = bpy.data.collections.new("Extra"); bpy.context.scene.collection.children.link(extra)
    for f in sorted(os.listdir(folder)):
        p = os.path.join(folder, f)
        new = import_any(p) if os.path.isfile(p) else []
        if not new:
            continue
        col = bpy.data.collections.new(os.path.splitext(f)[0]); extra.children.link(col)
        for o in new:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            col.objects.link(o)
        print(f"ASSET {f}: {len(new)} objects")


def load_rocket(path=None):
    new = import_any(os.path.abspath(path or MODEL))
    meshes = [o for o in new if o.type == "MESH"]
    bpy.context.view_layer.update()
    lo = Vector((1e9, 1e9, 1e9)); hi = -lo
    for o in meshes:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    # Parent everything to one empty, scaled to real height, engines on the deck.
    rocket = bpy.data.objects.new("Rocket", None)
    bpy.context.scene.collection.objects.link(rocket)
    s = ROCKET_HEIGHT / (hi.z - lo.z)
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    for o in [o for o in new if o.type == "EMPTY"]:
        bpy.data.objects.remove(o)
    rocket.location = ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)
    bpy.context.view_layer.update()
    inv = rocket.matrix_world.inverted()
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = rocket
        o.matrix_parent_inverse = inv
        o.matrix_world = mw
    rocket.scale = (s, s, s)
    rocket.location = (0, 0, DECK_Z + 2.0)
    if not path:
        restyle_rocket()  # only NASA's model has the blue band and these material names
    return rocket, s


def restyle_rocket():
    """Real paint: white with black roll pattern, dark metal engine bells, no blue band."""
    import numpy as np
    for img in bpy.data.images:
        if not img.has_data and not img.packed_file:
            continue
        px = np.array(img.pixels[:]).reshape(-1, 4)
        navy = (px[:, 2] > 0.25) & (px[:, 0] < 0.15) & (px[:, 1] < 0.15)
        px[navy, :3] = 0.92
        img.pixels[:] = px.ravel()
        img.pack()
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        b = m.node_tree.nodes.get("Principled BSDF")
        if not b:
            continue
        col = tuple(b.inputs["Base Color"].default_value)[:3]
        b.inputs["Roughness"].default_value = 0.42
        b.inputs["Coat Weight"].default_value = 0.15
        if m.name in ("blinn1SG", "blinn5SG", "blinn10SG", "blinn11SG", "blinn8SG", "blinn9SG"):
            b.inputs["Base Color"].default_value = (0.86, 0.86, 0.84, 1) if m.name in ("blinn1SG", "blinn5SG") else b.inputs["Base Color"].default_value
        if m.name == "blinn2SG" or m.name.startswith("fin_blinn2"):
            b.inputs["Base Color"].default_value = (0.02, 0.02, 0.02, 1)
            b.inputs["Roughness"].default_value = 0.55
        if m.name in ("blinn4SG", "blinn6SG", "initialShadingGr"):  # F-1 engines
            b.inputs["Base Color"].default_value = (0.09, 0.085, 0.08, 1)
            b.inputs["Metallic"].default_value = 1.0
            b.inputs["Roughness"].default_value = 0.38
            b.inputs["Coat Weight"].default_value = 0.0


# ---------------------------------------------------------------- pad
def concrete(name, tint=(0.42, 0.41, 0.39), scale=0.3):
    m, nt, out = node_mat(name)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 10
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*[c * 0.55 for c in tint], 1)
    ramp.color_ramp.elements[1].color = (*tint, 1)
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    nt.links.new(n.outputs["Fac"], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.85
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def rocket_radius_at(z):
    """Distance from the rocket axis to its skin at height z, toward the tower (+x)."""
    dg = bpy.context.evaluated_depsgraph_get()
    hit, loc, *_ = bpy.context.scene.ray_cast(dg, Vector((TOWER_X - 7, 0, z)), Vector((-1, 0, 0)))
    return loc.x if hit and loc.x > 0.5 else 5.5


def build_pad():
    grey = concrete("PadConcrete", (0.16, 0.16, 0.16), 0.25)
    steel = principled("PadSteel", (0.18, 0.18, 0.19), metal=0.6, rough=0.55)
    red = principled("TowerRed", (0.22, 0.025, 0.012), metal=0.3, rough=0.55)
    parts = []
    # Mobile launcher platform: 49 x 41 m, 7.6 m thick, with a 14 m square flame hole.
    t = 7.6; z = DECK_Z - t / 2
    hole = 14.0
    W, D = 49.0, 41.0
    parts.append(box("ML_a", (W, (D - hole) / 2, t), (6, -(hole / 2 + (D - hole) / 4), z), grey))
    parts.append(box("ML_b", (W, (D - hole) / 2, t), (6, (hole / 2 + (D - hole) / 4), z), grey))
    parts.append(box("ML_c", ((W - hole) / 2 - 6 + 24.5 - 7, hole, t), (6 + (hole / 2 + 12), 0, z), grey))
    parts.append(box("ML_d", (W / 2 - 6 - hole / 2 + 1, hole, t), (-(hole / 2 + 5), 0, z), grey))
    # Pedestals the platform rests on.
    for x in (-15, 27):
        for y in (-16, 16):
            parts.append(box("Ped", (4, 4, DECK_Z - t), (x, y, (DECK_Z - t) / 2), grey))
    pad = join(parts, "Platform")
    # Hold-down arms around the base.
    for a in range(4):
        ang = math.pi / 4 + a * math.pi / 2
        box("HoldDown", (3.2, 1.6, 2.4), (math.cos(ang) * 6.2, math.sin(ang) * 6.2, DECK_Z + 1.2), steel, rot=(0, 0, ang))
    # Pad hardstand and flame trench walls below.
    box("Hardstand", (160, 120, 2), (0, 0, -1), concrete("Hardstand", (0.33, 0.32, 0.3), 0.08))
    box("TrenchL", (4, 30, 6), (-9, 0, 3), grey); box("TrenchR", (4, 30, 6), (9, 0, 3), grey)
    # Umbilical tower: 4-post lattice, 120 m tall, with swing arms reaching to the rocket.
    tw = 12.0; H = 122.0; tparts = []
    cx = TOWER_X
    corners = [(cx - tw / 2, -tw / 2), (cx + tw / 2, -tw / 2), (cx + tw / 2, tw / 2), (cx - tw / 2, tw / 2)]
    for (x, y) in corners:
        tparts.append(beam("Post", (x, y, DECK_Z), (x, y, DECK_Z + H), 0.9, red))
    step = 6.0
    z0 = DECK_Z
    while z0 < DECK_Z + H - 0.1:
        for i in range(4):
            (x0, y0), (x1, y1) = corners[i], corners[(i + 1) % 4]
            tparts.append(beam("Ring", (x0, y0, z0 + step), (x1, y1, z0 + step), 0.45, red))
            tparts.append(beam("Brace", (x0, y0, z0), (x1, y1, z0 + step), 0.3, red))
        z0 += step
    tower = join(tparts, "Tower")
    # Hammerhead crane on top.
    box("Crane", (26, 3, 3), (cx - 4, 0, DECK_Z + H + 1.5), red)
    # Swing arms (one group per arm so they can swing away later).
    arms = []
    for i, hz in enumerate((22, 40, 58, 70, 82, 92, 101)):
        z = DECK_Z + hz
        a_parts = []
        reach = cx - tw / 2 - rocket_radius_at(z + 1.2) + 0.3
        for yy in (-1.2, 1.2):
            for zz in (0, 2.4):
                a_parts.append(beam("ArmChord", (cx - tw / 2, yy, z + zz), (cx - tw / 2 - reach, yy, z + zz), 0.28, red))
        k = 0.0
        while k < reach - 0.1:
            x0 = cx - tw / 2 - k; x1 = x0 - 2.4
            a_parts.append(beam("ArmWeb", (x0, -1.2, z), (x1, -1.2, z + 2.4), 0.18, red))
            a_parts.append(beam("ArmWeb", (x0, 1.2, z + 2.4), (x1, 1.2, z), 0.18, red))
            k += 2.4
        a_parts.append(box("ArmDeck", (reach, 2.4, 0.2), (cx - tw / 2 - reach / 2, 0, z), steel))
        arm = join(a_parts, f"Arm{i}")
        # Hinge at the tower face so the arm can swing about Z.
        bpy.context.scene.cursor.location = (cx - tw / 2, 0, z)
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
        arms.append(arm)
    return arms


def build_ground():
    # Scrub land with a shoreline: dark green-brown ground, sea further out.
    m, nt, out = node_mat("Ground")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 0.01; n.inputs["Detail"].default_value = 12
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.035, 0.04, 0.02, 1)
    ramp.color_ramp.elements[1].color = (0.12, 0.11, 0.07, 1)
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"]); nt.links.new(n.outputs["Fac"], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.95
    nt.links.new(b.outputs[0], out.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=6000, location=(0, 0, -0.05))
    g = bpy.context.object; g.name = "Ground"; g.data.materials.append(m)
    sea = principled("Sea", (0.01, 0.02, 0.03), metal=0.0, rough=0.06)
    bpy.ops.mesh.primitive_plane_add(size=30000, location=(0, 18000, -0.4))
    s = bpy.context.object; s.name = "Sea"; s.data.materials.append(sea)


# ---------------------------------------------------------------- fire & smoke
def volume_mat(name, kind):
    """kind 'flame': glowing exhaust; 'smoke': billowing cloud lit by the fire."""
    m, nt, out = node_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.name = "Flow"
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    warp = nt.nodes.new("ShaderNodeTexNoise"); warp.noise_dimensions = "4D"
    warp.inputs["Scale"].default_value = 1.2; warp.inputs["Detail"].default_value = 3
    nt.links.new(mp.outputs[0], warp.inputs["Vector"])
    mixv = nt.nodes.new("ShaderNodeMix"); mixv.data_type = "VECTOR"
    mixv.inputs["Factor"].default_value = 0.35
    nt.links.new(mp.outputs[0], mixv.inputs["A"]); nt.links.new(warp.outputs["Color"], mixv.inputs["B"])
    n = nt.nodes.new("ShaderNodeTexNoise"); n.noise_dimensions = "4D"; n.name = "Billow"
    n.inputs["Scale"].default_value = 2.4; n.inputs["Detail"].default_value = 12; n.inputs["Roughness"].default_value = 0.6
    nt.links.new(mixv.outputs["Result"], n.inputs["Vector"])
    # Radial falloff: 1 at the centre of the object, 0 at its surface (object coords span -1..1).
    grad = nt.nodes.new("ShaderNodeTexGradient"); grad.gradient_type = "SPHERICAL"
    nt.links.new(tc.outputs["Object"], grad.inputs["Vector"])
    # Push the noise to +-0.35 so the cloud edge breaks into cauliflower billows.
    nr = nt.nodes.new("ShaderNodeMapRange")
    nr.inputs["From Min"].default_value = 0.3; nr.inputs["From Max"].default_value = 0.7
    nr.inputs["To Min"].default_value = -0.38; nr.inputs["To Max"].default_value = 0.38
    nr.clamp = False
    nt.links.new(n.outputs["Fac"], nr.inputs["Value"])
    add = nt.nodes.new("ShaderNodeMath"); add.operation = "ADD"
    nt.links.new(grad.outputs["Fac"], add.inputs[0]); nt.links.new(nr.outputs[0], add.inputs[1])
    edge = nt.nodes.new("ShaderNodeMapRange"); edge.name = "Edge"
    edge.inputs["From Min"].default_value = 0.5; edge.inputs["From Max"].default_value = 0.6
    nt.links.new(add.outputs[0], edge.inputs["Value"])
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    if kind == "smoke":
        vol.inputs["Color"].default_value = (0.62, 0.6, 0.58, 1)
        vol.inputs["Anisotropy"].default_value = 0.25
        dens = nt.nodes.new("ShaderNodeMath"); dens.operation = "MULTIPLY"; dens.inputs[1].default_value = 1.5
        dens.name = "Density"
        nt.links.new(edge.outputs[0], dens.inputs[0]); nt.links.new(dens.outputs[0], vol.inputs["Density"])
        # Fire glow inside the lower part of the cloud.
        zsep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], zsep.inputs[0])
        low = nt.nodes.new("ShaderNodeMapRange"); low.inputs["From Min"].default_value = 0.1; low.inputs["From Max"].default_value = -0.9
        nt.links.new(zsep.outputs["Z"], low.inputs["Value"])
        glow = nt.nodes.new("ShaderNodeMath"); glow.operation = "MULTIPLY"; glow.name = "Glow"; glow.inputs[1].default_value = 0.0
        g2 = nt.nodes.new("ShaderNodeMath"); g2.operation = "MULTIPLY"
        nt.links.new(low.outputs[0], g2.inputs[0]); nt.links.new(edge.outputs[0], g2.inputs[1])
        nt.links.new(g2.outputs[0], glow.inputs[0])
        nt.links.new(glow.outputs[0], vol.inputs["Emission Strength"])
        vol.inputs["Emission Color"].default_value = (1.0, 0.35, 0.08, 1)
    else:
        vol.inputs["Density"].default_value = 0.0
        e = nt.nodes.new("ShaderNodeMath"); e.operation = "MULTIPLY"; e.name = "Glow"; e.inputs[1].default_value = 60.0
        pw = nt.nodes.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 1.6
        nt.links.new(edge.outputs[0], pw.inputs[0]); nt.links.new(pw.outputs[0], e.inputs[0])
        nt.links.new(e.outputs[0], vol.inputs["Emission Strength"])
        # Hot core is yellow-white, edges orange.
        bb = nt.nodes.new("ShaderNodeBlackbody")
        t = nt.nodes.new("ShaderNodeMapRange"); t.inputs["To Min"].default_value = 1100; t.inputs["To Max"].default_value = 2300
        nt.links.new(edge.outputs[0], t.inputs["Value"]); nt.links.new(t.outputs[0], bb.inputs[0])
        nt.links.new(bb.outputs[0], vol.inputs["Emission Color"])
        dd = nt.nodes.new("ShaderNodeMath"); dd.operation = "MULTIPLY"; dd.inputs[1].default_value = 0.05
        nt.links.new(edge.outputs[0], dd.inputs[0]); nt.links.new(dd.outputs[0], vol.inputs["Density"])
        vol.inputs["Color"].default_value = (0.2, 0.08, 0.02, 1)
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    return m


def blob(name, mat, loc, size, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name
    o.scale = size
    o.data.materials.append(mat)
    return o


def build_fire(rocket, s):
    """Ignition: five plumes down into the flame hole, fire and smoke rolling out sideways."""
    flame = volume_mat("Flame", "flame")
    objs = []
    # Engine exits: centre + four outboard at ~4.5 m radius (real F-1 layout, rotated 45 deg).
    ex_z = DECK_Z + 2.0
    spots = [(0, 0)] + [(math.cos(a) * 4.6, math.sin(a) * 4.6) for a in (math.pi / 4 + k * math.pi / 2 for k in range(4))]
    for i, (x, y) in enumerate(spots):
        objs.append(blob(f"Plume{i}", flame, (x, y, ex_z - 9), (2.4, 2.4, 10)))
    # Fire bursting out of the trench both ways, under and beside the platform.
    fireball = volume_mat("FireBall", "flame")
    fireball.node_tree.nodes["Glow"].inputs[1].default_value = 10
    for sy in (-1, 1):
        objs.append(blob("TrenchFire", fireball, (0, sy * 30, 4), (11, 22, 7)))
        objs.append(blob("TrenchFire", fireball, (sy * 4, sy * 48, 6), (12, 14, 9)))
    objs.append(blob("HoleFire", fireball, (0, 0, DECK_Z - 4), (8, 8, 7)))
    # Fuel-rich fire licking up around the engines at the moment of ignition.
    collar = volume_mat("Collar", "flame")
    collar.node_tree.nodes["Glow"].inputs[1].default_value = 14
    collar.node_tree.nodes["Billow"].inputs["Scale"].default_value = 3.2
    objs.append(blob("Collar", collar, (0, 0, DECK_Z + 3), (13, 13, 9)))
    smoke = volume_mat("Smoke", "smoke")
    smoke.node_tree.nodes["Glow"].inputs[1].default_value = 0.6
    smoke.node_tree.nodes["Billow"].inputs["Scale"].default_value = 2.2
    clouds = [((6, -62, 16), (30, 26, 24)), ((0, 62, 16), (30, 26, 24)),
              ((22, -38, 14), (20, 18, 18)), ((24, 40, 14), (20, 18, 18)),
              ((16, -92, 26), (30, 30, 30)), ((-10, 92, 26), (32, 30, 30)),
              ((40, -10, 10), (22, 26, 14))]
    for i, (loc, size) in enumerate(clouds):
        o = blob(f"Smoke{i}", smoke, loc, size)
        o.material_slots[0].material = smoke
        objs.append(o)
    # Light the pad, the rocket's base and the cloud undersides from the fire.
    for loc, power in (((0, 0, DECK_Z - 3), 3.0e5), ((0, -34, 3), 1.5e5), ((0, 34, 3), 1.5e5), ((0, -50, 2), 1.0e5)):
        L = bpy.data.lights.new("FireLight", "POINT"); L.energy = power; L.color = (1.0, 0.45, 0.12)
        L.shadow_soft_size = 6
        lo = bpy.data.objects.new("FireLight", L); lo.location = loc
        bpy.context.scene.collection.objects.link(lo)
    return objs


# ---------------------------------------------------------------- world, camera, render
def build_world():
    w = bpy.data.worlds.new("Dusk"); bpy.context.scene.world = w
    w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
    sky = nt.nodes.new("ShaderNodeTexSky"); sky.sky_type = "NISHITA"
    sky.sun_elevation = math.radians(SUN_ELEV)
    sky.sun_rotation = math.radians(SUN_ROT)
    sky.altitude = 10; sky.air_density = 1.1; sky.dust_density = 4.0; sky.ozone_density = 2.0
    sky.sun_intensity = 0.4
    bg = nt.nodes.new("ShaderNodeBackground"); bg.inputs["Strength"].default_value = 0.22
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(sky.outputs[0], bg.inputs[0]); nt.links.new(bg.outputs[0], out.inputs[0])
    sun = bpy.data.lights.new("Sun", "SUN"); sun.energy = 1.2; sun.color = (1.0, 0.55, 0.3); sun.angle = math.radians(1.5)
    so = bpy.data.objects.new("Sun", sun); bpy.context.scene.collection.objects.link(so)
    r, e = math.radians(SUN_ROT), math.radians(SUN_ELEV)
    to_sun = Vector((math.sin(r) * math.cos(e), math.cos(r) * math.cos(e), math.sin(e)))
    so.rotation_euler = (-to_sun).to_track_quat("-Z", "Y").to_euler()


def build_camera():
    cam = bpy.data.cameras.new("Cam"); cam.lens = 48; cam.sensor_fit = "VERTICAL"; cam.sensor_height = 36
    co = bpy.data.objects.new("Cam", cam); bpy.context.scene.collection.objects.link(co)
    bpy.context.scene.camera = co
    co.location = (-115, -165, 4.0)
    target = Vector((0, 0, 60))
    co.rotation_euler = (target - co.location).to_track_quat("-Z", "Y").to_euler()
    return co


def setup_render(res, samples, device="CPU"):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    if device.upper() == "GPU":
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
            try:
                prefs.compute_device_type = kind
                prefs.get_devices()
                if any(d.type == kind for d in prefs.devices):
                    for d in prefs.devices:
                        d.use = d.type == kind
                    sc.cycles.device = "GPU"
                    print("DEVICE", kind)
                    break
            except TypeError:
                pass
        else:
            print("DEVICE none found, rendering on CPU")
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.volume_step_rate = 4.0
    sc.cycles.volume_max_steps = 256
    sc.cycles.max_bounces = 6; sc.cycles.volume_bounces = 1
    sc.cycles.use_adaptive_sampling = True
    sc.render.resolution_x = int(1080 * res); sc.render.resolution_y = int(1920 * res)
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.0
    sc.render.image_settings.file_format = "PNG"
    sc.render.threads_mode = "AUTO"


def build(opts):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rocket, s = load_rocket(opts.get("rocket"))
    arms = build_pad()
    if opts.get("assets"):
        import_assets(opts["assets"])
    build_ground()
    build_fire(rocket, s)
    build_world()
    build_camera()
    setup_render(opts["res"], opts["samples"], opts.get("device", "CPU"))
    return rocket, arms


if __name__ == "__main__":
    o = args()
    build(o)
    if o["blend"]:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(o["blend"]))
    if o["still"]:
        bpy.context.scene.render.filepath = os.path.abspath(o["still"])
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"RENDER_SECONDS {time.time() - t0:.1f}")
