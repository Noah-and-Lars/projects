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
RIPPLE_SCALE = 9.0            # ripples on the wet ground, per metre
RIPPLE_HEIGHT = 0.0022        # metres
RIPPLE_SPEED = 2.2
NOSE = (0.0, -2.085, 0.476)   # the badge, in the car's own coordinates
ROAD_RAIN_PER_M3 = 12.0
ROAD_RAIN_FRAMES = 19         # frames after which the streaming rain starts over
ROAD_RAIN_CLEAR = [((2.2, -2.9, 0.24), 0.75), ((-2.05, -7.5, 0.82), 0.9)]     # the two road cameras (car's coordinates), metres kept free
DROP_BODY = 0.55              # how much of a fine drop bends the light (the rest is plain clear)
NOSE_ROUND = 0.42             # metres around it with fine, round drops instead of the simple ones
LINES_FROM = 33.0             # the road markings start this far east (out of sight in shot 3)
LINE_WIDTH = 0.13
LINE_DASH = (2.6, 4.4)        # metres painted, metres gap
LINE_LEFT, LINE_RIGHT = 1.72, 2.1     # metres from the middle of the car
SPRAY_DROPS = 5000            # per rear tyre
SPRAY_SIZE = 0.0035
SPRAY_SEEN = 0.5
SPRAY_BLUR = 1.0 / 90.0       # seconds each drop smears
FOG_TOP = 20.0

# where it rains: two opposite corners (x, y) and the streaks per cubic metre of air there
RAIN_AREAS = [((17.0, -30.0), (31.0, 16.0), 16.0),     # the yard in front of the door
              ((31.0, 0.5), (150.0, 14.5), 9.0)]       # along the way the car drives (see ROAD_Y)
ROAD_Y = 7.55                 # the car leaves through the barn door and drives straight on along this line
ROAD_CLEAR = 15.0             # no far light closer to that line than this: nothing may float over the road
RAIN_TOP = 6.9
RAIN_SPEED = 8.0              # metres per second
RAIN_LENGTH = 0.13            # how long a drop smears during one frame
RAIN_WIDTH = 0.0020
RAIN_WIND = (0.03, -0.06)     # sideways drift per metre of fall (x, y)
RAIN_SEEN = 0.45              # share of the light a streak catches (the rest passes through)
RAIN_FREE = [((17.6, 9.3), (20.6, 13.1)), ((24.3, 7.0), (25.6, 8.2)), ((21.1, 6.55), (23.9, 8.55)),
             ((26.0, 3.6), (66.0, 12.2)),    # no rain right in front of a lens that stands still (x, y corners):
             ((66.5, 6.2), (72.0, 8.0))]      # there it is only big blurred bars. Shot 3, shot 5.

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
    rough.inputs["To Min"].default_value = 0.27     # wet asphalt between the puddles
    rough.inputs["To Max"].default_value = 0.035    # standing water
    L(wet.outputs["Result"], rough.inputs["Value"])
    L(rough.outputs["Result"], b.inputs["Roughness"])
    grain = N("ShaderNodeTexNoise")              # the grain of the asphalt, gone under water
    grain.inputs["Scale"].default_value = 120.0
    grain.inputs["Detail"].default_value = 2.0
    L(geo.outputs["Position"], grain.inputs["Vector"])
    dry = N("ShaderNodeMath"); dry.operation = "SUBTRACT"
    dry.inputs[0].default_value = 1.0
    L(wet.outputs["Result"], dry.inputs[1])
    depth = N("ShaderNodeMath"); depth.operation = "MULTIPLY"
    depth.inputs[1].default_value = 0.06
    L(dry.outputs[0], depth.inputs[0])
    bump = N("ShaderNodeBump")
    bump.inputs["Distance"].default_value = 0.004
    L(depth.outputs[0], bump.inputs["Strength"]); L(grain.outputs[0], bump.inputs["Height"])
    # rain keeps the water moving: small ripples, so lamps mirror as broken streaks and not as clean discs
    ripple = N("ShaderNodeTexNoise"); ripple.noise_dimensions = "4D"
    ripple.inputs["Scale"].default_value = RIPPLE_SCALE
    ripple.inputs["Detail"].default_value = 2.0
    L(geo.outputs["Position"], ripple.inputs["Vector"])
    w = ripple.inputs["W"]
    fps = bpy.context.scene.render.fps
    for f, v in ((0, 0.0), (1000, 1000.0 / fps * RIPPLE_SPEED)):
        w.default_value = v
        w.keyframe_insert("default_value", frame=f)
    for layer in nt.animation_data.action.layers:
        for part in layer.strips:
            for bag in part.channelbags:
                for fc in bag.fcurves:
                    for k in fc.keyframe_points:
                        k.interpolation = "LINEAR"
                    fc.update()
    waves = N("ShaderNodeBump")
    waves.inputs["Distance"].default_value = RIPPLE_HEIGHT
    waves.inputs["Strength"].default_value = 1.0
    L(ripple.outputs[0], waves.inputs["Height"]); L(bump.outputs[0], waves.inputs["Normal"])
    L(waves.outputs[0], b.inputs["Normal"])
    b.inputs["Specular IOR Level"].default_value = 0.5
    ob.data.materials.append(mat)
    return ob


def overcast():
    """Keeps the moon off the yard. Its light comes from the west, so every ray that would reach
    the yard crosses the line of the door wall: black walls stand on that line, beside the hall
    from the ground up and above the hall from its roof up. The doorway itself stays open, and
    the light for the hall's windows never comes this way. Seen from the yard they are the
    black night behind the hall."""
    black = bpy.data.materials.new("Clouds")
    black.use_nodes = True
    b = next(n for n in black.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    b.inputs["Specular IOR Level"].default_value = 0.0
    b.inputs["Roughness"].default_value = 1.0
    far = GROUND_SIZE[1] / 2.0
    walls = []
    # the light slants north, so the wall has to reach far to the south to shade the far end of the yard
    for name, ya, yb, low in (("CloudsSouth", -far - 3.0 * GROUND_SIZE[0], -0.2, 0.0), ("CloudsOver", -0.2, 10.1, HALL_TOP), ("CloudsNorth", 10.1, far, 0.0)):
        ob = _quad(name, [(WALL_X, ya, low), (WALL_X, yb, low), (WALL_X, yb, COVER_HEIGHT), (WALL_X, ya, COVER_HEIGHT)])
        ob.data.materials.append(black)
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
    box["density"] = FOG_DENSITY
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
        at = [WALL_X + math.cos(bearing) * dist, 7.5 + math.sin(bearing) * dist, rng.uniform(3.0, 17.0)]
        if abs(at[1] - ROAD_Y) < ROAD_CLEAR:                   # pushed aside, off the road
            at[1] = ROAD_Y + math.copysign(ROAD_CLEAR + abs(at[1] - ROAD_Y), at[1] - ROAD_Y)
        power = FAR_LIGHT_POWER * (dist / 60.0) ** 2 * rng.uniform(0.5, 1.6)
        out.append(_lamp("FarLight_%02d" % i, at, color, power, rng.uniform(0.15, 0.30)))
    return out


def _streak_mesh(name, centre, half, wide, sides):
    """Thin streaks: each two crossed strips around its middle. half: half its length, as a
    vector; wide: half its width; sides: the two directions the strips are wide in."""
    n = len(centre)
    verts = np.empty((n, 8, 3))
    for k, side in enumerate(sides):
        w = wide[:, None] * np.asarray(side, float)[None, :]
        verts[:, k * 4 + 0] = centre - half - w
        verts[:, k * 4 + 1] = centre - half + w
        verts[:, k * 4 + 2] = centre + half + w
        verts[:, k * 4 + 3] = centre + half - w
    faces = (np.arange(n * 2) * 4)[:, None] + np.arange(4)[None, :]
    me = bpy.data.meshes.new(name)
    me.vertices.add(n * 8)
    me.vertices.foreach_set("co", verts.ravel())
    me.loops.add(n * 8)
    me.loops.foreach_set("vertex_index", faces.ravel().astype(np.int32))
    me.polygons.add(n * 2)
    me.polygons.foreach_set("loop_start", (np.arange(n * 2) * 4).astype(np.int32))
    me.polygons.foreach_set("loop_total", np.full(n * 2, 4, dtype=np.int32))
    me.update(calc_edges=True)
    return me


def road_rain(car_parts, speed, seed=17):
    """Rain as a camera that rides with the car sees it: long streaks streaming backwards and
    down. It travels with the car (`speed` metres per second). The standing rain of the yard would
    smear into speckled patches this close to a moving camera. Hidden (size 0) until it is needed."""
    rng = np.random.default_rng(seed)
    seconds = ROAD_RAIN_FRAMES / float(bpy.context.scene.render.fps)
    step = np.array([0.0, speed, -RAIN_SPEED]) * seconds               # one round, in the car's coordinates
    lo, hi = np.array([-4.6, -22.0, 0.0]), np.array([4.6, 9.0, -step[2]])
    n = int(np.prod(hi - lo) * ROAD_RAIN_PER_M3)
    base = rng.uniform(lo, hi, size=(n, 3))
    way = step / np.linalg.norm(step)
    for at, clear in ROAD_RAIN_CLEAR:                                  # no streak's path goes past right in front of a lens
        gap = np.array(at) - base
        base = base[np.linalg.norm(gap - (gap @ way)[:, None] * way, axis=1) > clear]
    centre = np.concatenate([base, base - step])
    n = len(centre)
    half = (0.17 * np.exp(rng.normal(0.0, 0.25, n)) / 2.0)[:, None] * way[None, :]
    me = _streak_mesh("RoadRain", centre, half, 0.0017 * np.exp(rng.normal(0.0, 0.3, n)) / 2.0,
                      ((1.0, 0.0, 0.0), np.cross(way, (1.0, 0.0, 0.0))))
    me.materials.append(bpy.data.materials["Rain"])
    holder = _link(bpy.data.objects.new("RoadRainHolder", None))      # this one is switched on and off ...
    holder.parent = car_parts["root"]
    holder.scale = (0.0, 0.0, 0.0)
    ob = _link(bpy.data.objects.new("RoadRain", me))                   # ... this one streams
    ob.parent = holder
    ob.hide_select = True
    ob.display_type = "BOUNDS"
    ob.visible_shadow = False
    early = 0.2                                                        # starts over between two pictures, while the shutter is shut
    ob.keyframe_insert("location", frame=-early)
    ob.location = tuple(step)
    ob.keyframe_insert("location", frame=ROAD_RAIN_FRAMES - early)
    ob.location = (0.0, 0.0, 0.0)
    for layer in ob.animation_data.action.layers:
        for part in layer.strips:
            for bag in part.channelbags:
                for fc in bag.fcurves:
                    for k in fc.keyframe_points:
                        k.interpolation = "LINEAR"
                    fc.modifiers.new("CYCLES")
                    fc.update()
    print("    road rain: %d streaks" % n, flush=True)
    return holder


def rain(seed=5):
    """Falling rain as thin streaks, each as long as a drop smears during one frame. The whole
    sheet of streaks falls at constant speed and starts over from the top without a visible
    jump (a second, identical sheet sits right above the first)."""
    rng = np.random.default_rng(seed)
    base = []
    for (x0, y0), (x1, y1), per_m3 in RAIN_AREAS:
        n = int((x1 - x0) * (y1 - y0) * RAIN_TOP * per_m3)
        base.append(rng.uniform((x0, y0, 0.0), (x1, y1, RAIN_TOP), size=(n, 3)))
    base = np.concatenate(base)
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
    me = _streak_mesh("Rain", centre, half, wide, ((1.0, 0.0, 0.0), (0.0, 1.0, 0.0)))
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


def fine_drops(car_parts, part, name, centre, reach, per_m2, size, seed, keep_off=0.0, below=None):
    """Round, smooth drops for close-ups on one part of the car, within `reach` metres of
    `centre` (the car's own coordinates), none closer than `keep_off`. They stand on the surface
    as it is rendered. Hang on the car, size 0 until a shot switches them on."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    rng = np.random.default_rng(seed)
    root, owner = car_parts["root"], car_parts["body"].get(part)
    if not owner:
        return None
    levels = {m: m.levels for m in owner.modifiers if m.type == "SUBSURF"}
    for m in levels:
        m.levels = m.render_levels
    dg = bpy.context.evaluated_depsgraph_get()
    ev = owner.evaluated_get(dg)
    me = ev.to_mesh()
    me.calc_loop_triangles()
    to_car = root.matrix_world.inverted() @ owner.matrix_world
    M = np.array(to_car)
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", tri); tri = tri.reshape(-1, 3)
    near = np.linalg.norm(co[tri].mean(1) - np.array(centre), axis=1) < reach * 1.15
    tri = tri[near]
    a, b, c = co[tri[:, 0]], co[tri[:, 1]], co[tri[:, 2]]
    nrm = np.cross(b - a, c - a)
    area = np.linalg.norm(nrm, axis=1) / 2.0
    count = int(area.sum() * per_m2)
    pick = rng.choice(len(tri), size=count, p=area / area.sum())
    u, v = rng.uniform(size=count), rng.uniform(size=count)
    flip = u + v > 1
    u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    p = a[pick] + (b[pick] - a[pick]) * u[:, None] + (c[pick] - a[pick]) * v[:, None]
    n = nrm[pick] / np.maximum(np.linalg.norm(nrm[pick], axis=1), 1e-12)[:, None]
    n[np.einsum("ij,ij->i", n, p - np.array([0.0, 0.2, 0.40])) < 0] *= -1.0        # outwards
    r = np.minimum(size * np.exp(rng.normal(0.0, 0.55, count)), size * 3.2)
    away = np.linalg.norm(p - np.array(centre), axis=1)
    ok = (away < reach) & (away > keep_off + r)
    if below is not None:
        ok &= p[:, 2] > below
    order = np.flatnonzero(ok)[np.argsort(-r[ok])]                  # big ones first, none overlapping
    kept = []
    cell = {}
    g = size * 6.4
    for i in order:
        k = tuple((p[i] // g).astype(int))
        close = [j for dx in (-1, 0, 1) for dy in (-1, 0, 1) for dz in (-1, 0, 1) for j in cell.get((k[0] + dx, k[1] + dy, k[2] + dz), ())]
        if all(np.linalg.norm(p[i] - p[j]) > (r[i] + r[j]) * 1.05 for j in close):
            cell.setdefault(k, []).append(i)
            kept.append(i)
    p, n, r = p[kept], n[kept], r[kept]
    ev.to_mesh_clear()
    for m, level in levels.items():
        m.levels = level

    count, seg, rings = len(p), 20, 6
    side = np.cross(n, np.array([0.0, 0.0, 1.0])); side[np.linalg.norm(side, axis=1) < 1e-4] = (1.0, 0.0, 0.0)
    side /= np.linalg.norm(side, axis=1)[:, None]
    down = np.cross(n, side); down[down[:, 2] > 0] *= -1.0
    turn = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    uneven = 1.0 + sum(rng.normal(0, 0.05, (count, 1)) * np.cos(k * turn[None] + rng.uniform(0, 6.3, (count, 1))) for k in (2, 3))
    tall = rng.uniform(0.42, 0.60, count)
    verts = np.empty((count, rings * seg + 1, 3))
    for j in range(rings):
        s = j / rings * np.pi / 2.0                                  # 0 = the foot, pi/2 = the top
        out, up = np.cos(s) ** 0.8, np.sin(s)
        x = np.cos(turn)[None] * uneven * out
        y = np.sin(turn)[None] * uneven * out * 1.10 + 0.06 * up     # gravity pulls it down a little
        verts[:, j * seg:(j + 1) * seg] = (p[:, None] + (side[:, None] * x[..., None] + down[:, None] * y[..., None]) * r[:, None, None]
                                           + n[:, None] * (up * tall * r)[:, None, None] - n[:, None] * (0.03 * r if j == 0 else 0.0 * r)[:, None, None])
    verts[:, -1] = p + n * (tall * r)[:, None] + down * (0.06 * r)[:, None]
    one = []
    for j in range(rings - 1):
        for k in range(seg):
            q = (k + 1) % seg
            one += [(j * seg + k, j * seg + q, (j + 1) * seg + q), (j * seg + k, (j + 1) * seg + q, (j + 1) * seg + k)]
    one += [((rings - 1) * seg + k, (rings - 1) * seg + (k + 1) % seg, rings * seg) for k in range(seg)]
    faces = (np.arange(count) * (rings * seg + 1))[:, None, None] + np.array(one)[None]
    flipped = np.einsum("ij,ij->i", np.cross(side, down), n) < 0
    faces[flipped] = faces[flipped][:, :, ::-1]
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(count * (rings * seg + 1)); mesh.vertices.foreach_set("co", verts.ravel())
    nf = faces.shape[0] * faces.shape[1]
    mesh.loops.add(nf * 3); mesh.loops.foreach_set("vertex_index", faces.ravel().astype(np.int32))
    mesh.polygons.add(nf)
    mesh.polygons.foreach_set("loop_start", (np.arange(nf) * 3).astype(np.int32))
    mesh.polygons.foreach_set("loop_total", np.full(nf, 3, np.int32))
    mesh.polygons.foreach_set("use_smooth", np.ones(nf, bool))
    mesh.update(calc_edges=True)
    ob = _link(bpy.data.objects.new(name, mesh))
    ob.parent = root
    ob.hide_select = True
    ob.visible_shadow = False
    water = bpy.data.materials.get("WaterClear")
    if not water:                                                    # part of what lies behind shows straight through: else they look like oil
        water = bpy.data.materials["Water"].copy()
        water.name = "WaterClear"
        nt = water.node_tree
        out = next(x for x in nt.nodes if x.type == "OUTPUT_MATERIAL")
        skin = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED")
        clear, mix = nt.nodes.new("ShaderNodeBsdfTransparent"), nt.nodes.new("ShaderNodeMixShader")
        clear.inputs[0].default_value = (0.86, 0.88, 0.90, 1.0)
        mix.inputs[0].default_value = DROP_BODY
        nt.links.new(clear.outputs[0], mix.inputs[1])
        nt.links.new(skin.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
    mesh.materials.append(water)
    ob.scale = (0.0, 0.0, 0.0)
    print("    fine drops %s: %d" % (name, count), flush=True)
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
    ok &= np.linalg.norm(p - np.array(NOSE), axis=1) > NOSE_ROUND     # there the fine, round drops stand (fine_drops)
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


def markings():
    """Worn white paint on the road: dashes on the car's left, a solid edge line on its right.
    Flying past, they are what shows how fast the car goes."""
    verts, faces = [], []
    def strip(x0, x1, y):
        k = len(verts)
        for x, s in ((x0, -1), (x1, -1), (x1, 1), (x0, 1)):
            verts.append((x, y + s * LINE_WIDTH / 2.0, 0.0065))
        faces.append((k, k + 1, k + 2, k + 3))
    x = LINES_FROM
    while x < WALL_X + GROUND_SIZE[0] - 4.0:
        strip(x, x + LINE_DASH[0], ROAD_Y + LINE_LEFT)
        x += sum(LINE_DASH)
    strip(LINES_FROM, WALL_X + GROUND_SIZE[0] - 1.0, ROAD_Y - LINE_RIGHT)
    me = bpy.data.meshes.new("RoadLines")
    me.from_pydata(verts, [], faces)
    ob = _link(bpy.data.objects.new("RoadLines", me))
    mat = bpy.data.materials.new("RoadPaint")
    mat.use_nodes = True
    nt = mat.node_tree
    N, L = nt.nodes.new, nt.links.new
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (0.62, 0.62, 0.58, 1.0)
    b.inputs["Roughness"].default_value = 0.28
    geo = N("ShaderNodeNewGeometry")
    worn = N("ShaderNodeTexNoise")
    worn.inputs["Scale"].default_value = 14.0
    worn.inputs["Detail"].default_value = 8.0
    worn.inputs["Roughness"].default_value = 0.75
    L(geo.outputs["Position"], worn.inputs["Vector"])
    left = N("ShaderNodeMapRange")
    left.inputs["From Min"].default_value, left.inputs["From Max"].default_value = 0.40, 0.52
    L(worn.outputs[0], left.inputs["Value"])
    L(left.outputs["Result"], b.inputs["Alpha"])
    me.materials.append(mat)
    return ob


def spray(car_parts, seed=13):
    """Water the four tyres throw up behind them, as thin streaks. It belongs to the car and is
    worked out new for every frame (geometry nodes): each drop leaves the tyre, flies back,
    falls, and starts over. Hidden (scale 0) until a shot needs it."""
    rng = np.random.default_rng(seed)
    start, speed = [], []
    for y, share in ((-1.26, 0.45), (1.43, 1.0)):
        for side in (-1.0, 1.0):
            n = int(SPRAY_DROPS * share)
            p = np.stack([side * rng.uniform(0.70, 1.02, n), y + rng.uniform(0.22, 0.40, n), rng.uniform(0.01, 0.16, n)], 1)
            v = np.stack([side * rng.normal(0.35, 0.7, n), rng.uniform(4.0, 13.0, n), np.abs(rng.normal(0.0, 1.5, n)) + 0.1], 1)
            start.append(p); speed.append(v)
    start, speed = np.concatenate(start), np.concatenate(speed)
    n = len(start)
    me = bpy.data.meshes.new("Spray")
    me.vertices.add(n)
    me.vertices.foreach_set("co", start.ravel())
    me.attributes.new("speed", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", speed.ravel())
    me.attributes.new("phase", "FLOAT", "POINT").data.foreach_set("value", rng.uniform(0, 1, n))
    me.attributes.new("life", "FLOAT", "POINT").data.foreach_set("value", rng.uniform(0.18, 0.55, n))
    me.attributes.new("size", "FLOAT", "POINT").data.foreach_set("value", SPRAY_SIZE * np.exp(rng.normal(0, 0.45, n)))
    ob = _link(bpy.data.objects.new("Spray", me))
    ob.parent = car_parts["root"]
    ob.hide_select = True
    ob.visible_shadow = False
    ob.cycles.use_motion_blur = False        # the streaks already are the blur

    unit = bpy.data.meshes.new("SprayStreak")    # two crossed strips, 1 x 1, long side along Z
    unit.from_pydata([(-.5, 0, -.5), (.5, 0, -.5), (.5, 0, .5), (-.5, 0, .5), (0, -.5, -.5), (0, .5, -.5), (0, .5, .5), (0, -.5, .5)],
                     [], [(0, 1, 2, 3), (4, 5, 6, 7)])
    mat = bpy.data.materials["Rain"].copy()
    mat.name = "Spray"
    next(x for x in mat.node_tree.nodes if x.type == "MIX_SHADER" and not x.inputs[0].is_linked and x.inputs[1].links[0].from_node.type == "BSDF_TRANSPARENT").inputs[0].default_value = SPRAY_SEEN
    unit.materials.append(mat)
    streak = bpy.data.objects.new("SprayStreak", unit)    # only the pattern: never in the scene itself

    g = bpy.data.node_groups.new("Spray", "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L = g.nodes.new, g.links.new
    gin, gout = N("NodeGroupInput"), N("NodeGroupOutput")
    def named(name, kind):
        a = N("GeometryNodeInputNamedAttribute"); a.data_type = kind
        a.inputs["Name"].default_value = name
        return next(s for s in a.outputs if s.enabled and s.name == "Attribute")
    def math_(op, a, b=None):
        m = N("ShaderNodeMath"); m.operation = op
        for k, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): m.inputs[k].default_value = v
            else: L(v, m.inputs[k])
        return m.outputs[0]
    def vec(op, a, b=None, scale=None):
        m = N("ShaderNodeVectorMath"); m.operation = op
        L(a, m.inputs[0])
        if b is not None: L(b, m.inputs[1])
        if scale is not None:
            if isinstance(scale, (int, float)): m.inputs["Scale"].default_value = scale
            else: L(scale, m.inputs["Scale"])
        return m
    def down(z):
        c = N("ShaderNodeCombineXYZ"); L(z, c.inputs[2]); return c.outputs[0]
    now = N("GeometryNodeInputSceneTime").outputs["Seconds"]
    life, size, v0 = named("life", "FLOAT"), named("size", "FLOAT"), named("speed", "FLOAT_VECTOR")
    part = math_("FRACT", math_("ADD", math_("DIVIDE", now, life), named("phase", "FLOAT")))
    t = math_("MULTIPLY", part, life)
    moved = vec("ADD", vec("SCALE", v0, scale=t).outputs[0], down(math_("MULTIPLY", math_("MULTIPLY", t, t), -4.9))).outputs[0]
    fast = vec("ADD", v0, down(math_("MULTIPLY", t, -9.8))).outputs[0]
    place = N("GeometryNodeSetPosition")
    L(gin.outputs[0], place.inputs["Geometry"]); L(moved, place.inputs["Offset"])
    sep = N("ShaderNodeSeparateXYZ"); L(N("GeometryNodeInputPosition").outputs[0], sep.inputs[0])
    above = math_("GREATER_THAN", sep.outputs[2], 0.01)          # gone once it is back on the ground
    wide = math_("MULTIPLY", math_("MULTIPLY", size, above), math_("SUBTRACT", 1.15, part))
    long_ = math_("MULTIPLY", math_("MULTIPLY", vec("LENGTH", fast).outputs["Value"], SPRAY_BLUR), above)
    scale = N("ShaderNodeCombineXYZ"); L(wide, scale.inputs[0]); L(wide, scale.inputs[1]); L(long_, scale.inputs[2])
    turn = N("FunctionNodeAlignRotationToVector"); turn.axis = "Z"; L(fast, turn.inputs["Vector"])
    info = N("GeometryNodeObjectInfo"); info.inputs["Object"].default_value = streak
    inst = N("GeometryNodeInstanceOnPoints")
    L(place.outputs[0], inst.inputs["Points"]); L(info.outputs["Geometry"], inst.inputs["Instance"])
    L(turn.outputs[0], inst.inputs["Rotation"]); L(scale.outputs[0], inst.inputs["Scale"])
    L(inst.outputs[0], gout.inputs[0])
    ob.modifiers.new("Spray", "NODES").node_group = g
    ob.scale = (0.0, 0.0, 0.0)
    print("    tyre spray: %d drops" % n)
    return ob


def build(car_parts, road_speed=15.0):
    return {"door": open_door(), "ground": ground(), "clouds": overcast(), "fog": fog(),
            "lamps": lamps(), "rain": rain(), "beads": beads(car_parts), "lines": markings(), "spray": spray(car_parts),
            "road_rain": road_rain(car_parts, road_speed),
            "nose_drops": fine_drops(car_parts, "Paint", "NoseDrops", NOSE, NOSE_ROUND, 5200, 0.0019, 21, keep_off=0.031),
            "glass_drops": fine_drops(car_parts, "Window", "GlassDrops", (0.0, -0.75, 0.98), 0.95, 2600, 0.0021, 33, below=0.80)}
