"""What is outside the barn door: a rainy, foggy night.

The barn door in the east wall (X = 16.88) is swung open. Outside there is only wet ground,
fog, falling rain, a lamp above the door, one yard lamp and a scatter of far-away lights that
the fog and the lens turn into soft glows. The moon is kept out (an overcast sky), so the only
light out here comes from lamps and from the car.
"""
import math

import bpy
import numpy as np
from mathutils import Vector

DOOR = "TexturesCom_DoorsWoodBarn0017_M_0"
DOOR_OPEN = 100.0             # degrees each half of the barn door is swung outwards
WALL_X = 16.88                # the outside face of the wall with the doors

GROUND_SIZE = (203.0, 300.0)  # metres of ground east of the wall: along X, along Y
GROUND_PUDDLES = 0.52         # 0.4 = mostly under water, 0.6 = only a few puddles
GROUND_COLOR = (0.030, 0.032, 0.036)

COVER_HEIGHT = 500.0          # the "clouds": unseen walls this high that keep the moonlight off the whole yard
HALL_TOP = 6.2                # above the door wall they start here; the hall spans Y = -0.2 .. 10.1
FOG_DENSITY = 0.008           # per metre; higher = thicker fog, lights die away sooner
FOG_TOP = 20.0

RAIN_AREA = ((17.0, -30.0), (31.0, 16.0))    # where it rains: two opposite corners (x, y)
RAIN_TOP = 6.9
RAIN_PER_M3 = 16.0            # streaks in every cubic metre of air
RAIN_SPEED = 8.0              # metres per second
RAIN_LENGTH = 0.13            # how long a drop smears during one frame
RAIN_WIDTH = 0.0020
RAIN_WIND = (0.03, -0.06)     # sideways drift per metre of fall (x, y)
RAIN_SEEN = 0.45              # share of the light a streak catches (the rest passes through)
RAIN_FREE = [((17.9, 9.3), (20.6, 12.5))]    # no rain right in front of a lens (x, y corners): there it is only big blurred bars

DOOR_LAMP = {"at": (17.15, 9.7, 3.3), "color": (1.0, 0.80, 0.55), "power": 60.0, "size": 0.07}
YARD_LAMPS = [{"at": (29.0, -3.0, 4.6), "color": (1.0, 0.56, 0.22), "power": 320.0, "size": 0.16},    # warm, in the south-east
              {"at": (22.5, 16.5, 4.6), "color": (0.72, 0.85, 1.0), "power": 520.0, "size": 0.16}]   # cool, in the north-east
FAR_LIGHTS = 44               # far-away lights: lamps, windows, masts
FAR_LIGHT_POWER = 380.0       # watts of a typical one
FAR_LIGHT_COLORS = [(1.0, 0.55, 0.20), (1.0, 0.55, 0.20), (1.0, 0.62, 0.30), (0.75, 0.86, 1.0),
                    (1.0, 0.93, 0.80), (1.0, 0.10, 0.06), (0.30, 1.0, 0.55)]
FAR_LIGHT_SEED = 11

BEADS_PER_M2 = 1400           # water drops standing on every square metre of the car
BEAD_SIZE = 0.0026            # typical radius in metres


def _link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _quad(name, corners):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(c) for c in corners], [], [(0, 1, 2, 3)])
    return _link(bpy.data.objects.new(name, me))


def open_door():
    """Swings the barn door open. In the file the door is one flat picture in the doorway: it is
    cut down the middle and each half is hung on its own hinge."""
    door = bpy.data.objects.get(DOOR)
    if not door:
        return []
    pts = [door.matrix_world @ v.co for v in door.data.vertices]
    y0, y1 = min(p.y for p in pts), max(p.y for p in pts)
    top = max(p.z for p in pts)
    uv = door.data.uv_layers[0].data
    us = {round(pts[l.vertex_index].y, 3): uv[l.index].uv[0] for l in door.data.loops}
    vs = {round(pts[l.vertex_index].z, 3): uv[l.index].uv[1] for l in door.data.loops}
    u0, u1 = us[round(y0, 3)], us[round(y1, 3)]
    v0, v1 = vs[0.0] if 0.0 in vs else vs[min(vs)], vs[max(vs)]
    mid = (y0 + y1) / 2.0
    leaves = []
    for name, hinge, edge, turn in (("BarnDoor_S", y0, mid, -DOOR_OPEN), ("BarnDoor_N", y1, mid, DOOR_OPEN)):
        corners = [(hinge, 0.0), (edge, 0.0), (edge, top), (hinge, top)]
        ob = _quad(name, [(0.0, y - hinge, z) for y, z in corners])
        layer = ob.data.uv_layers.new(name="UVMap")
        for loop in ob.data.loops:
            y, z = corners[loop.vertex_index]
            layer.data[loop.index].uv = (u0 + (y - y0) / (y1 - y0) * (u1 - u0), v0 + z / top * (v1 - v0))
        ob.data.materials.append(door.data.materials[0])
        ob.location = (WALL_X, hinge, 0.0)
        ob.rotation_euler = (0.0, 0.0, math.radians(turn))
        ob["open"] = math.radians(turn)
        leaves.append(ob)
    door.hide_render = True
    door.hide_viewport = True
    return leaves


def ground():
    """Wet asphalt with puddles, from the wall outwards."""
    x0, x1 = WALL_X + 0.02, WALL_X + GROUND_SIZE[0]
    y = GROUND_SIZE[1] / 2.0
    ob = _quad("Yard", [(x0, -y, 0.004), (x1, -y, 0.004), (x1, y, 0.004), (x0, y, 0.004)])
    mat = bpy.data.materials.new("WetAsphalt")
    mat.use_nodes = True
    nt = mat.node_tree
    N, L = nt.nodes.new, nt.links.new
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    geo = N("ShaderNodeNewGeometry")
    patch = N("ShaderNodeTexNoise")              # light and dark patches of the asphalt
    patch.inputs["Scale"].default_value = 1.7
    patch.inputs["Detail"].default_value = 5.0
    L(geo.outputs["Position"], patch.inputs["Vector"])
    shade = N("ShaderNodeMix"); shade.data_type = "RGBA"
    shade.inputs[6].default_value = tuple(c * 0.55 for c in GROUND_COLOR) + (1.0,)
    shade.inputs[7].default_value = tuple(c * 1.6 for c in GROUND_COLOR) + (1.0,)
    L(patch.outputs[0], shade.inputs[0])
    L(shade.outputs[2], b.inputs["Base Color"])
    pools = N("ShaderNodeTexNoise")              # where the water stands
    pools.inputs["Scale"].default_value = 0.33
    pools.inputs["Detail"].default_value = 4.0
    pools.inputs["Roughness"].default_value = 0.55
    pools.inputs["Distortion"].default_value = 0.5
    L(geo.outputs["Position"], pools.inputs["Vector"])
    wet = N("ShaderNodeMapRange"); wet.interpolation_type = "SMOOTHSTEP"
    wet.inputs["From Min"].default_value = GROUND_PUDDLES
    wet.inputs["From Max"].default_value = GROUND_PUDDLES + 0.05
    wet.inputs["To Min"].default_value = 1.0
    wet.inputs["To Max"].default_value = 0.0
    L(pools.outputs[0], wet.inputs["Value"])
    rough = N("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value = 0.20     # wet asphalt between the puddles
    rough.inputs["To Max"].default_value = 0.012    # standing water
    L(wet.outputs["Result"], rough.inputs["Value"])
    L(rough.outputs["Result"], b.inputs["Roughness"])
    grain = N("ShaderNodeTexNoise")              # the grain of the asphalt, gone under water
    grain.inputs["Scale"].default_value = 260.0
    grain.inputs["Detail"].default_value = 2.0
    L(geo.outputs["Position"], grain.inputs["Vector"])
    dry = N("ShaderNodeMath"); dry.operation = "SUBTRACT"
    dry.inputs[0].default_value = 1.0
    L(wet.outputs["Result"], dry.inputs[1])
    depth = N("ShaderNodeMath"); depth.operation = "MULTIPLY"
    depth.inputs[1].default_value = 0.35
    L(dry.outputs[0], depth.inputs[0])
    bump = N("ShaderNodeBump")
    bump.inputs["Distance"].default_value = 0.004
    L(depth.outputs[0], bump.inputs["Strength"]); L(grain.outputs[0], bump.inputs["Height"])
    L(bump.outputs[0], b.inputs["Normal"])
    b.inputs["Specular IOR Level"].default_value = 0.5
    ob.data.materials.append(mat)
    return ob


def overcast():
    """Keeps the moon off the yard. Its light comes from the west, so every ray that would reach
    the yard crosses the line of the door wall: unseen walls stand on that line, beside the hall
    from the ground up and above the hall from its roof up. The doorway itself stays open, and
    the light for the hall's windows never comes this way."""
    far = GROUND_SIZE[1] / 2.0
    walls = []
    # the light slants north, so the wall has to reach far to the south to shade the far end of the yard
    for name, ya, yb, low in (("CloudsSouth", -far - 3.0 * GROUND_SIZE[0], -0.2, 0.0), ("CloudsOver", -0.2, 10.1, HALL_TOP), ("CloudsNorth", 10.1, far, 0.0)):
        ob = _quad(name, [(WALL_X, ya, low), (WALL_X, yb, low), (WALL_X, yb, COVER_HEIGHT), (WALL_X, ya, COVER_HEIGHT)])
        ob.visible_camera = False
        ob.visible_glossy = False
        ob.visible_diffuse = False
        ob.visible_transmission = False
        ob.visible_volume_scatter = False
        ob.display_type = "WIRE"
        ob.hide_select = True
        walls.append(ob)
    return walls


def fog():
    """Evenly thick fog over the yard."""
    far = GROUND_SIZE[1] / 2.0
    lo, hi = (WALL_X + 0.03, -far, 0.0), (WALL_X + GROUND_SIZE[0], far, FOG_TOP)
    corners = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me = bpy.data.meshes.new("Fog")
    me.from_pydata(corners, [], faces)
    box = _link(bpy.data.objects.new("Fog", me))
    box.display_type = "BOUNDS"
    box.hide_select = True
    mat = bpy.data.materials.new("Fog")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumeScatter")
    vol.inputs["Density"].default_value = FOG_DENSITY
    vol.inputs["Anisotropy"].default_value = 0.6
    vol.inputs["Color"].default_value = (0.90, 0.94, 1.0, 1.0)
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    me.materials.append(mat)
    # a black lid and black walls right around the fog: where the fog is thin the camera sees
    # black night, not the moonlit sky that belongs to the hall's windows
    lid = bpy.data.meshes.new("NightSky")
    grow = lambda c: (c[0] + (0.2 if c[0] > lo[0] else 0.0), c[1] * 1.001, c[2] + (0.05 if c[2] > 0 else 0.0))
    lid.from_pydata([grow(c) for c in corners], [], [(4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (1, 5, 7, 3)])
    night = _link(bpy.data.objects.new("NightSky", lid))
    night.display_type = "WIRE"
    night.hide_select = True
    night.visible_shadow = False
    black = bpy.data.materials.new("NightSky")
    black.use_nodes = True
    b = next(n for n in black.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    b.inputs["Specular IOR Level"].default_value = 0.0
    b.inputs["Roughness"].default_value = 1.0
    lid.materials.append(black)
    box["night"] = night
    return box


def _lamp(name, at, color, power, size):
    light = bpy.data.lights.new(name, "POINT")
    light.energy = power
    light.color = color
    light.shadow_soft_size = size
    ob = _link(bpy.data.objects.new(name, light))
    ob.location = at
    ob["power"] = power
    return ob


def lamps():
    """A lamp above the door, one yard lamp, and far-away lights that only show as glows."""
    out = [_lamp("DoorLamp", DOOR_LAMP["at"], DOOR_LAMP["color"], DOOR_LAMP["power"], DOOR_LAMP["size"])]
    for i, lamp in enumerate(YARD_LAMPS):
        out.append(_lamp("YardLamp_%d" % i, lamp["at"], lamp["color"], lamp["power"], lamp["size"]))
    rng = np.random.default_rng(FAR_LIGHT_SEED)
    for i in range(FAR_LIGHTS):
        bearing = math.radians(rng.uniform(-85.0, 60.0))       # 0 = straight out of the door (east), minus = south
        dist = rng.uniform(32.0, 110.0)
        color = FAR_LIGHT_COLORS[int(rng.integers(len(FAR_LIGHT_COLORS)))]
        at = (WALL_X + math.cos(bearing) * dist, 7.5 + math.sin(bearing) * dist, rng.uniform(3.0, 17.0))
        power = FAR_LIGHT_POWER * (dist / 60.0) ** 2 * rng.uniform(0.5, 1.6)
        out.append(_lamp("FarLight_%02d" % i, at, color, power, rng.uniform(0.15, 0.30)))
    return out


def rain(seed=5):
    """Falling rain as thin streaks, each as long as a drop smears during one frame. The whole
    sheet of streaks falls at constant speed and starts over from the top without a visible
    jump (a second, identical sheet sits right above the first)."""
    (x0, y0), (x1, y1) = RAIN_AREA
    rng = np.random.default_rng(seed)
    n = int((x1 - x0) * (y1 - y0) * RAIN_TOP * RAIN_PER_M3)
    base = rng.uniform((x0, y0, 0.0), (x1, y1, RAIN_TOP), size=(n, 3))
    lands = base[:, :2] + np.array(RAIN_WIND)[None, :] * base[:, 2:3]      # where each streak meets the ground
    for lo, hi in RAIN_FREE:
        base = base[~np.all((lands > np.array(lo)) & (lands < np.array(hi)), axis=1)]
        lands = base[:, :2] + np.array(RAIN_WIND)[None, :] * base[:, 2:3]
    n = len(base)
    step = np.array([-RAIN_WIND[0] * RAIN_TOP, -RAIN_WIND[1] * RAIN_TOP, RAIN_TOP])   # to the sheet above
    centre = np.concatenate([base, base + step])
    n *= 2
    fall = np.array([RAIN_WIND[0], RAIN_WIND[1], -1.0])
    fall /= np.linalg.norm(fall)
    half = (RAIN_LENGTH * np.exp(rng.normal(0.0, 0.25, n)) / 2.0)[:, None] * fall[None, :]
    wide = RAIN_WIDTH * np.exp(rng.normal(0.0, 0.3, n)) / 2.0
    verts = np.empty((n, 8, 3))
    for k, side in enumerate((np.array([1.0, 0.0, 0.0]), np.array([0.0, 1.0, 0.0]))):   # two crossed strips
        w = wide[:, None] * side[None, :]
        verts[:, k * 4 + 0] = centre - half - w
        verts[:, k * 4 + 1] = centre - half + w
        verts[:, k * 4 + 2] = centre + half + w
        verts[:, k * 4 + 3] = centre + half - w
    faces = (np.arange(n * 2) * 4)[:, None] + np.arange(4)[None, :]
    me = bpy.data.meshes.new("Rain")
    me.vertices.add(n * 8)
    me.vertices.foreach_set("co", verts.ravel())
    me.loops.add(n * 8)
    me.loops.foreach_set("vertex_index", faces.ravel().astype(np.int32))
    me.polygons.add(n * 2)
    me.polygons.foreach_set("loop_start", (np.arange(n * 2) * 4).astype(np.int32))
    me.polygons.foreach_set("loop_total", np.full(n * 2, 4, dtype=np.int32))
    me.update(calc_edges=True)
    ob = _link(bpy.data.objects.new("Rain", me))
    ob.hide_select = True
    ob.display_type = "BOUNDS"
    ob.visible_shadow = False
    ob.cycles.use_motion_blur = False        # the streaks already are the blur

    mat = bpy.data.materials.new("Rain")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    out = N("ShaderNodeOutputMaterial")
    clear = N("ShaderNodeBsdfTransparent")
    front, back = N("ShaderNodeBsdfDiffuse"), N("ShaderNodeBsdfTranslucent")
    lit = N("ShaderNodeMixShader")
    L(front.outputs[0], lit.inputs[1]); L(back.outputs[0], lit.inputs[2])
    mix = N("ShaderNodeMixShader")
    mix.inputs[0].default_value = RAIN_SEEN
    L(clear.outputs[0], mix.inputs[1]); L(lit.outputs[0], mix.inputs[2])
    L(mix.outputs[0], out.inputs["Surface"])
    me.materials.append(mat)

    # falls one sheet's height, then starts over: looks endless
    fps = bpy.context.scene.render.fps
    period = RAIN_TOP / RAIN_SPEED * fps
    ob.keyframe_insert("location", frame=0.0)
    ob.location = tuple(-c for c in step)
    ob.keyframe_insert("location", frame=period)
    ob.location = (0.0, 0.0, 0.0)
    for layer in ob.animation_data.action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fc in bag.fcurves:
                    for k in fc.keyframe_points:
                        k.interpolation = "LINEAR"
                    fc.modifiers.new("CYCLES")
                    fc.update()
    return ob


def beads(car_parts, seed=9):
    """Drops of water standing on the car's paint. They hang on the car and travel with it;
    `shown` (0 or 1, can be keyed) switches them on for the shots in the rain."""
    rng = np.random.default_rng(seed)
    root = car_parts["root"]
    paint = car_parts["body"].get("Paint")
    if not paint:
        return None
    me = paint.data
    me.calc_loop_triangles()
    nv, nt = len(me.vertices), len(me.loop_triangles)
    co = np.empty(nv * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    tri = np.empty(nt * 3, dtype=np.int32); me.loop_triangles.foreach_get("vertices", tri); tri = tri.reshape(-1, 3)
    to_car = np.array(root.matrix_world.inverted() @ paint.matrix_world)
    co = co @ to_car[:3, :3].T + to_car[:3, 3]            # in the car's own coordinates (metres)
    a, b, c = co[tri[:, 0]], co[tri[:, 1]], co[tri[:, 2]]
    normal = np.cross(b - a, c - a)
    area = np.linalg.norm(normal, axis=1) / 2.0
    normal /= np.maximum(np.linalg.norm(normal, axis=1), 1e-12)[:, None]
    keep = area > 0
    count = int(area[keep].sum() * BEADS_PER_M2)
    pick = rng.choice(np.flatnonzero(keep), size=count, p=area[keep] / area[keep].sum())
    u, v = rng.uniform(size=count), rng.uniform(size=count)
    flip = u + v > 1.0
    u[flip], v[flip] = 1.0 - u[flip], 1.0 - v[flip]
    p = a[pick] + (b[pick] - a[pick]) * u[:, None] + (c[pick] - a[pick]) * v[:, None]
    nrm = normal[pick]
    # outward: the paint's faces point away from the middle of the car
    inward = np.einsum("ij,ij->i", nrm, p - np.array([0.0, 0.0, 0.45])) < 0
    nrm[inward] *= -1.0
    ok = nrm[:, 2] > -0.25                                 # nothing hangs under the car
    p, nrm = p[ok], nrm[ok]
    count = len(p)
    r = np.minimum(BEAD_SIZE * np.exp(rng.normal(0.0, 0.45, count)), BEAD_SIZE * 3.0)
    side = np.cross(nrm, np.array([0.0, 0.0, 1.0]))
    flat = np.linalg.norm(side, axis=1) < 1e-4
    side[flat] = (1.0, 0.0, 0.0)
    side /= np.linalg.norm(side, axis=1)[:, None]
    down = np.cross(nrm, side)
    ring = [(math.cos(t), math.sin(t)) for t in np.linspace(0.0, 2.0 * math.pi, 6, endpoint=False)]
    verts = np.empty((count, 7, 3))
    for k, (cx, sy) in enumerate(ring):
        verts[:, k] = p + (side * cx + down * sy * 1.15) * r[:, None]
    verts[:, 6] = p + nrm * (r * 0.55)[:, None]            # a flat dome
    faces = np.array([(k, (k + 1) % 6, 6) for k in range(6)])
    faces = (np.arange(count) * 7)[:, None, None] + faces[None, :, :]
    bm = bpy.data.meshes.new("Beads")
    bm.vertices.add(count * 7)
    bm.vertices.foreach_set("co", verts.ravel())
    bm.loops.add(count * 18)
    bm.loops.foreach_set("vertex_index", faces.ravel().astype(np.int32))
    bm.polygons.add(count * 6)
    bm.polygons.foreach_set("loop_start", (np.arange(count * 6) * 3).astype(np.int32))
    bm.polygons.foreach_set("loop_total", np.full(count * 6, 3, dtype=np.int32))
    bm.polygons.foreach_set("use_smooth", np.ones(count * 6, dtype=bool))
    bm.update(calc_edges=True)
    ob = _link(bpy.data.objects.new("Beads", bm))
    ob.parent = root
    ob.hide_select = True
    ob.visible_shadow = False
    mat = bpy.data.materials.new("Water")
    mat.use_nodes = True
    b = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    b.inputs["Roughness"].default_value = 0.02
    b.inputs["IOR"].default_value = 1.33
    b.inputs["Transmission Weight"].default_value = 1.0
    bm.materials.append(mat)
    ob.scale = (0.0, 0.0, 0.0)                              # dry until a shot switches them on
    print("    water drops on the paint: %d" % count, flush=True)
    return ob


def build(car_parts):
    return {"door": open_door(), "ground": ground(), "clouds": overcast(), "fog": fog(),
            "lamps": lamps(), "rain": rain(), "beads": beads(car_parts)}
