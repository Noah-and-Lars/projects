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
RING_HEIGHT = 0.0011          # metres: the rings where rain drops hit the puddles
RIPPLE_SPEED = 2.2
WATER_FILM = 0.10             # roughness of the dusty, oily film that lies on parts of the puddles (clean water: 0.014)
CRACK_SIZE = 0.75             # cracks in the asphalt: plates per metre
LEAF_AREAS = [((33.5, 0.5), (45.5, 11.0), 1.5), ((26.0, 3.2), (37.0, 11.2), 1.3)]     # (x, y) corners, fallen leaves per m2: the front and the rear shot
LEAF_CLEAR = [((38.0, 7.55), 1.05, 2.35), ]     # the parked car: middle, half width (y), half length (x): no leaves under it
NOSE = (0.0, -2.085, 0.476)   # the badge, in the car's own coordinates
ROAD_RAIN_PER_M3 = 12.0
ROAD_RAIN_FRAMES = 19         # frames after which the streaming rain starts over
ROAD_RAIN_CLEAR = [((2.2, -2.9, 0.24), 0.75), ((1.42, 2.75, 0.27), 1.15)]     # the two cameras that ride along (car's coordinates), metres kept free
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
             ((35.6, 6.5), (40.4, 8.6)),     # no rain through a parked car (x, y corners), nor right in front
             ((43.0, 0.6), (47.2, 5.4)), ((24.6, 6.6), (31.6, 8.9))]         # of a lens, where it is only big blurred bars: shot 3, the front and the rear in the rain
# (for the driving shots 4a, 4b and 5 instead: ((26, 3.6), (66, 12.2)), ((66, 7.4), (68.5, 10.2)), ((105.2, 4), (110.2, 6.6)))

DOOR_LAMP = {"at": (17.15, 9.7, 3.3), "color": (1.0, 0.80, 0.55), "power": 60.0, "size": 0.07}
YARD_LAMPS = [{"at": (29.0, -3.0, 4.6), "color": (1.0, 0.56, 0.22), "power": 320.0, "size": 0.16},    # warm, in the south-east
              {"at": (22.5, 16.5, 4.6), "color": (0.72, 0.85, 1.0), "power": 520.0, "size": 0.16}]   # cool, in the north-east
FAR_LIGHTS = 44               # far-away lights: lamps, windows, masts
FAR_LIGHT_POWER = 380.0       # watts of a typical one
FAR_LIGHT_COLORS = [(1.0, 0.55, 0.20), (1.0, 0.55, 0.20), (1.0, 0.62, 0.30), (0.75, 0.86, 1.0),
                    (1.0, 0.93, 0.80), (1.0, 0.10, 0.06), (0.30, 1.0, 0.55)]
FAR_LIGHT_SEED = 11

BEADS_PER_M2 = 1400           # water drops standing on every square metre of the car
EXHAUST = (0.0, 2.15, 0.315)  # the middle of the exhaust's rim, in the car's own coordinates (its tail is at +Y)
EXHAUST_SPEED = 0.34          # metres per second the vapour drifts back
EXHAUST_VAPOUR = 5.0          # how thick it is, per metre
EXHAUST_PUFF = 55.0           # and a puff of steam when it starts
EXHAUST_HITS = [(-0.128, 0.352), (0.095, 0.386), (-0.030, 0.388), (0.126, 0.345), (-0.092, 0.268), (0.060, 0.240), (0.030, 0.389), (-0.085, 0.386)]     # (x, z) on the rim
BEAD_SIZE = 0.0026            # typical radius in metres
# The drops on the moving car: how many per square metre, typical radius, speed over the paint when
# the car does 15 m/s (metres per second), length of their way (metres), how much they sag on the sides
RUN_KINDS = [(900, 0.0020, 0.07, 0.10, 0.25), (330, 0.0028, 0.50, 0.32, 0.40)]
RUN_KNOTS = 9                 # places traced along each drop's way
TREAD_DROPS = 4000            # water peeling off the left rear tyre (shot 5)
SIDE_DROPS = 2600             # water pushed out sideways by each right-hand tyre (shot 4b)
CROWN_AREAS = [((37.0, 2.6), (45.0, 10.0), 40.0), ((27.5, 5.0), (35.8, 10.0), 40.0)]     # (x, y) corners of the road close to the cameras of the front and the rear shot; hits per m2 at any moment
SPLASH_WIND = (0.0, 0.3)      # metres per second the splashes are blown towards the tail (driving: 0.8 to 3.5)
SPLASHES = 420                # rain drops bursting on the car's upper side, at any moment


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


class _Nodes:
    """Short names for building a material: every call adds a node and returns its result."""
    def __init__(self, tree):
        self.tree, self.N, self.L = tree, tree.nodes.new, tree.links.new

    def _put(self, socket, v):
        if v is None:
            return
        if hasattr(v, "is_output"):
            self.L(v, socket)
        else:
            socket.default_value = v

    def math(self, op, a, b=None, c=None):
        m = self.N("ShaderNodeMath"); m.operation = op
        for k, v in enumerate((a, b, c)):
            self._put(m.inputs[k], v)
        return m.outputs[0]

    def ramp(self, v, lo, hi, to_lo=0.0, to_hi=1.0):
        """v going from lo to hi gives to_lo to to_hi, with soft ends."""
        m = self.N("ShaderNodeMapRange"); m.interpolation_type = "SMOOTHSTEP"
        for name, x in (("Value", v), ("From Min", lo), ("From Max", hi), ("To Min", to_lo), ("To Max", to_hi)):
            self._put(m.inputs[name], x)
        return m.outputs["Result"]

    def mix(self, share, a, b):
        return self.math("ADD", a, self.math("MULTIPLY", share, self.math("SUBTRACT", b, a)))

    def place(self, stretch=(1.0, 1.0, 1.0), shift=(0.0, 0.0, 0.0)):
        geo = self.N("ShaderNodeNewGeometry")
        m = self.N("ShaderNodeMapping"); self.L(geo.outputs["Position"], m.inputs["Vector"])
        m.inputs["Scale"].default_value, m.inputs["Location"].default_value = stretch, shift
        return m.outputs[0]

    def noise(self, at, scale, detail=2.0, rough=0.5, twist=0.0):
        n = self.N("ShaderNodeTexNoise")
        self.L(at, n.inputs["Vector"])
        for name, v in (("Scale", scale), ("Detail", detail), ("Roughness", rough), ("Distortion", twist)):
            n.inputs[name].default_value = v
        return n.outputs[0]

    def cells(self, at, scale):
        """Scattered points: (distance to the nearest one in cells, a random number 0..1 of that cell)."""
        v = self.N("ShaderNodeTexVoronoi"); v.voronoi_dimensions = "2D"
        self.L(at, v.inputs["Vector"]); v.inputs["Scale"].default_value = scale
        split = self.N("ShaderNodeSeparateColor"); self.L(v.outputs["Color"], split.inputs[0])
        return v.outputs["Distance"], split.outputs[0]

    def bump(self, height, metres, strength=1.0, normal=None):
        b = self.N("ShaderNodeBump")
        b.inputs["Distance"].default_value = metres
        self._put(b.inputs["Strength"], strength); self.L(height, b.inputs["Height"])
        if normal is not None:
            self.L(normal, b.inputs["Normal"])
        return b.outputs[0]

    def keyed(self, name, at_0, per_second):
        """A number that grows evenly with time."""
        n = self.N("ShaderNodeValue"); n.name = n.label = name
        fps = bpy.context.scene.render.fps
        for f in (0, 1000):
            n.outputs[0].default_value = at_0 + per_second * f / fps
            n.outputs[0].keyframe_insert("default_value", frame=f)
        for layer in self.tree.animation_data.action.layers:
            for part in layer.strips:
                for bag in part.channelbags:
                    for fc in bag.fcurves:
                        for k in fc.keyframe_points:
                            k.interpolation = "LINEAR"
                        fc.update()
        return n.outputs[0]


def _stones(m):
    """The crushed stone in the asphalt: (height 0..1, a random number per stone, how near the
    camera is: 1 close by, 0 from 16 m on, where single stones are too small to draw)."""
    d1, r1 = m.cells(m.place(), 105.0)
    d2, r2 = m.cells(m.place(shift=(3.1, 1.7, 0.0)), 230.0)
    big = m.ramp(d1, 0.62, 0.12)
    small = m.ramp(d2, 0.62, 0.12)
    there = m.ramp(r1, 0.25, 0.45)                           # not every place has a big stone
    height = m.math("MAXIMUM", m.math("MULTIPLY", big, m.mix(there, 0.25, 1.0)), m.math("MULTIPLY", small, 0.55))
    far = m.N("ShaderNodeCameraData").outputs["View Distance"]
    return height, r1, m.ramp(far, 16.0, 3.0)


def ground():
    """Wet asphalt, from the wall outwards: stones you can see close by, puddles that mirror sharply,
    damp darker patches, slightly drier streaks along the road, rain rings in the water and, behind
    the driving car, two tracks where the tyres pushed the water away."""
    x0, x1 = WALL_X + 0.02, WALL_X + GROUND_SIZE[0]
    y = GROUND_SIZE[1] / 2.0
    ob = _quad("Yard", [(x0, -y, 0.004), (x1, -y, 0.004), (x1, y, 0.004), (x0, y, 0.004)])
    mat = bpy.data.materials.new("WetAsphalt")
    mat.use_nodes = True
    nt = mat.node_tree
    m = _Nodes(nt)
    skin = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    height, stone, near = _stones(m)

    # how wet: 1 = standing water, 0 = damp
    pools = m.noise(m.place(), 0.33, 4.0, 0.55, 0.5)
    uneven = m.math("SUBTRACT", m.noise(m.place(shift=(4.0, 9.0, 0.0)), 2.6, 4.0, 0.6), 0.5)      # humps a hand or an arm wide: ragged rims, small islands
    pools = m.math("ADD", pools, m.math("MULTIPLY", uneven, 0.085))
    low = m.math("SUBTRACT", pools, m.math("MULTIPLY", m.math("SUBTRACT", height, 0.5), m.math("MULTIPLY", near, 0.016)))   # stones stick out at the rims
    water = m.ramp(low, GROUND_PUDDLES + 0.045, GROUND_PUDDLES - 0.005)
    deep = m.ramp(low, GROUND_PUDDLES + 0.005, GROUND_PUDDLES - 0.075)                             # 0 at the rim: there the stones show through
    soaked = m.ramp(low, GROUND_PUDDLES + 0.115, GROUND_PUDDLES + 0.035)                           # the dark damp border round every puddle
    bent = m.N("ShaderNodeVectorMath"); bent.operation = "ADD"
    wander = m.N("ShaderNodeTexNoise"); wander.inputs["Scale"].default_value = 1.6; wander.inputs["Detail"].default_value = 4.0
    m.L(m.place(), wander.inputs["Vector"])
    shake = m.N("ShaderNodeVectorMath"); shake.operation = "SCALE"; shake.inputs["Scale"].default_value = 0.55
    m.L(wander.outputs["Color"], shake.inputs[0]); m.L(m.place(), bent.inputs[0]); m.L(shake.outputs[0], bent.inputs[1])
    plates = m.N("ShaderNodeTexVoronoi"); plates.voronoi_dimensions = "2D"; plates.feature = "DISTANCE_TO_EDGE"
    m.L(bent.outputs[0], plates.inputs["Vector"]); plates.inputs["Scale"].default_value = CRACK_SIZE
    crack = m.math("MULTIPLY", m.ramp(plates.outputs[0], 0.011, 0.002), m.ramp(m.noise(m.place(shift=(2.0, 0.0, 0.0)), 0.5, 2.0), 0.44, 0.56))
    streaks = m.ramp(m.noise(m.place((0.10, 1.9, 1.0), (7.0, 3.0, 0.0)), 1.0, 5.0, 0.6), 0.50, 0.68)
    fine = m.noise(m.place((0.5, 1.0, 1.0)), 5.5, 6.0, 0.65)
    drier = m.math("MULTIPLY", streaks, m.ramp(fine, 0.34, 0.62))

    # the tracks of the tyres: from the rear wheels ("TyreX", keyed by the shots) some way back
    split = m.N("ShaderNodeSeparateXYZ"); m.L(m.place(), split.inputs[0])
    tyre = m.N("ShaderNodeValue"); tyre.name = tyre.label = "TyreX"; tyre.outputs[0].default_value = -1000.0
    behind = m.math("SUBTRACT", tyre.outputs[0], split.outputs[0])
    lane = m.math("ABSOLUTE", m.math("SUBTRACT", m.math("ABSOLUTE", m.math("SUBTRACT", split.outputs[1], ROAD_Y)), 0.82))
    rim = m.math("ADD", lane, m.math("MULTIPLY", m.math("SUBTRACT", fine, 0.5), 0.10))
    long_ = m.math("MULTIPLY", m.math("GREATER_THAN", behind, 0.0), m.ramp(behind, 34.0, 6.0))
    track = m.math("MULTIPLY", m.ramp(rim, 0.17, 0.12), long_)
    edge = m.math("MULTIPLY", m.math("MULTIPLY", m.ramp(rim, 0.13, 0.17), m.ramp(rim, 0.26, 0.18)), long_)    # the water pushed aside lies beside it
    water = m.math("MULTIPLY", water, m.math("SUBTRACT", 1.0, m.math("MULTIPLY", track, 0.85)))
    water = m.math("MAXIMUM", water, m.math("MULTIPLY", edge, 0.8))
    drier = m.math("MAXIMUM", drier, m.math("MULTIPLY", track, 0.55))
    damp = m.math("SUBTRACT", 1.0, water)

    # colour: every stone its own grey, darker where it is wet
    patch = m.noise(m.place(), 1.7, 5.0)
    shade = m.math("MULTIPLY", m.mix(patch, 0.55, 1.5), m.mix(near, 1.0, m.mix(stone, 0.45, 1.75)))
    shade = m.math("MULTIPLY", shade, m.mix(m.math("MULTIPLY", near, 0.8), 1.0, m.mix(height, 0.35, 1.25)))
    shade = m.math("MULTIPLY", shade, m.mix(drier, 1.0, 1.9))
    shade = m.math("MULTIPLY", shade, m.mix(deep, 1.0, 0.45))
    shade = m.math("MULTIPLY", shade, m.mix(m.math("MULTIPLY", soaked, damp), 1.0, 0.60))
    shade = m.math("MULTIPLY", shade, m.mix(crack, 1.0, 0.25))
    stain = m.ramp(m.noise(m.place(shift=(6.0, 1.0, 0.0)), 0.9, 5.0, 0.62), 0.42, 0.66)             # old oil and dirt
    shade = m.math("MULTIPLY", shade, m.mix(stain, 1.25, 0.55))
    tint = m.N("ShaderNodeCombineColor")
    for k, c in enumerate(GROUND_COLOR):
        m.L(m.math("MULTIPLY", shade, c), tint.inputs[k])
    m.L(tint.outputs[0], skin.inputs["Base Color"])

    rough = m.mix(drier, m.mix(fine, 0.14, 0.30), 0.46)
    rough = m.math("ADD", rough, m.math("MULTIPLY", m.math("SUBTRACT", 1.0, near), 0.05))     # far away the stones' relief is in the roughness
    blotch = m.noise(m.place(shift=(1.0, 8.0, 0.0)), 3.4, 6.0, 0.68)                               # the wet skin on the stones is thick here, thin there
    rough = m.math("ADD", rough, m.math("MULTIPLY", m.ramp(blotch, 0.44, 0.62), 0.24))
    rough = m.mix(m.math("MULTIPLY", soaked, damp), rough, m.math("MULTIPLY", rough, 0.75))
    old = m.noise(m.place((0.06, 1.0, 1.0), (0.0, 3.0, 0.0)), 2.1, 3.0, 0.5)                       # where wheels have always rolled: long, smooth, uneven bands
    rough = m.math("SUBTRACT", rough, m.math("MULTIPLY", m.ramp(old, 0.54, 0.64), 0.07))
    film = m.ramp(m.noise(m.place((1.0, 0.45, 1.0), (5.0, 5.0, 0.0)), 1.5, 6.0, 0.66, 1.2), 0.47, 0.66)
    surface = m.math("ADD", m.mix(film, 0.014, WATER_FILM), m.math("MULTIPLY", m.math("SUBTRACT", 1.0, deep), 0.05))
    rough = m.math("MAXIMUM", rough, 0.10)
    m.L(m.mix(water, rough, surface), skin.inputs["Roughness"])

    # relief: stones where no water stands; on the water rings, wherever a drop hits
    bare = m.math("MAXIMUM", damp, m.math("MULTIPLY", m.math("SUBTRACT", 1.0, deep), 0.35))         # in the shallow rim the stones still lift the water a little
    relief = m.bump(height, 0.0034, m.math("MULTIPLY", m.math("MULTIPLY", bare, near), m.mix(drier, 0.42, 0.78)))
    relief = m.bump(uneven, 0.030, m.math("MULTIPLY", damp, 0.55), relief)                           # the road itself is not flat
    relief = m.bump(m.math("SUBTRACT", 1.0, crack), 0.004, m.math("MULTIPLY", damp, 0.8), relief)
    time = m.keyed("Rain", 0.0, 1.0)
    rings = None
    for k, (per_metre, seconds) in enumerate(((5.2, 0.62), (6.1, 0.77), (7.3, 0.53))):
        d, chance = m.cells(m.place(shift=(11.3 * k, 5.9 * k, 0.0)), per_metre)
        metres = m.math("DIVIDE", d, per_metre)
        age = m.math("FRACT", m.math("ADD", m.math("DIVIDE", time, seconds), m.math("MULTIPLY", chance, 7.31)))
        off = m.math("SUBTRACT", metres, m.math("MULTIPLY", age, 0.24 * seconds))              # metres from the ring's front
        body = m.math("EXPONENT", m.math("MULTIPLY", m.math("MULTIPLY", off, off), -1.0 / 0.011 ** 2))
        wave = m.math("MULTIPLY", m.math("SINE", m.math("MULTIPLY", off, 2.0 * math.pi / 0.015)), body)
        fade = m.math("POWER", m.math("SUBTRACT", 1.0, age), 1.6)
        ring = m.math("MULTIPLY", wave, fade)
        rings = ring if rings is None else m.math("ADD", rings, ring)
    waves = m.N("ShaderNodeTexNoise"); waves.noise_dimensions = "4D"       # and the water is never quite still
    waves.inputs["Scale"].default_value = RIPPLE_SCALE
    waves.inputs["Detail"].default_value = 2.0
    m.L(m.place(), waves.inputs["Vector"])
    m.L(m.math("MULTIPLY", time, RIPPLE_SPEED), waves.inputs["W"])
    far = m.N("ShaderNodeCameraData").outputs["View Distance"]
    seen = m.math("MULTIPLY", m.ramp(far, 15.0, 4.0), m.mix(water, 0.12, 1.0))
    ringed = m.bump(rings, RING_HEIGHT, seen, relief)
    gust = m.ramp(m.noise(m.place((1.0, 0.6, 1.0), (0.0, 12.0, 0.0)), 0.75, 3.0), 0.36, 0.64)       # the wind ruffles some parts and leaves others
    calm = m.bump(waves.outputs[0], RIPPLE_HEIGHT, m.math("MULTIPLY", m.mix(water, 0.45, 0.60), m.mix(gust, 0.45, 1.5)), ringed)
    little = m.N("ShaderNodeTexNoise"); little.noise_dimensions = "4D"                               # fine wrinkles on top, only where one can see them
    little.inputs["Scale"].default_value = 34.0; little.inputs["Detail"].default_value = 1.5
    m.L(m.place((1.0, 0.55, 1.0)), little.inputs["Vector"]); m.L(m.math("MULTIPLY", time, 3.1), little.inputs["W"])
    calm = m.bump(little.outputs[0], 0.0007, m.math("MULTIPLY", m.math("MULTIPLY", water, gust), m.ramp(far, 13.0, 4.0)), calm)
    m.L(calm, skin.inputs["Normal"])
    skin.inputs["Specular IOR Level"].default_value = 0.5
    ob.data.materials.append(mat)
    return ob


def leaves(seed=71):
    """Fallen leaves and bits of bark on the wet road, stuck to it or floating: they give the water a
    scale and break up its even parts. Denser in drifts, none under the car."""
    rng = np.random.default_rng(seed)
    spots = []
    for (x0, y0), (x1, y1), per_m2 in LEAF_AREAS:
        n = int((x1 - x0) * (y1 - y0) * per_m2 * 2.2)
        at = np.column_stack([rng.uniform(x0, x1, n), rng.uniform(y0, y1, n)])
        drift = sum(np.sin(at @ rng.normal(0, 1.6, 2) + rng.uniform(0, 6.3)) for _ in range(4)) / 4.0      # drifts about 2 m across
        spots.append(at[rng.uniform(0, 1, n) < np.clip(0.45 + 0.9 * drift, 0.04, 1.0)])
    spots = np.concatenate(spots)
    for (cx, cy), half_y, half_x in LEAF_CLEAR:
        spots = spots[~((np.abs(spots[:, 0] - cx) < half_x) & (np.abs(spots[:, 1] - cy) < half_y))]
    outline = np.array([(0.0, -0.62), (0.03, -0.46), (0.20, -0.30), (0.30, -0.05), (0.25, 0.18), (0.12, 0.38), (0.0, 0.54)])     # right half of a leaf, stalk first
    verts, faces, tone = [], [], []
    for x, y in spots:
        size, turn = rng.uniform(0.032, 0.085), rng.uniform(0, 2 * np.pi)
        wide, curl, lean = rng.uniform(0.6, 1.25), rng.uniform(0.02, 0.16), rng.normal(0, 0.05, 2)
        c, s = np.cos(turn), np.sin(turn)
        first = len(verts)
        for k, side in ((0.0, 0), (1.0, 1), (-1.0, 2)):
            for u, v in outline:
                px, py = u * k * wide * size * rng.uniform(0.9, 1.1), v * size
                z = 0.0065 + curl * (px * px + 0.35 * py * py) / size + abs(lean[0] * px + lean[1] * py)
                verts.append((x + c * px - s * py, y + s * px + c * py, z))
        m = len(outline)
        for side in (1, 2):
            for i in range(m - 1):
                a, b, d, e = first + i, first + i + 1, first + side * m + i + 1, first + side * m + i
                faces.append((a, e, d, b) if side == 1 else (a, b, d, e))
                tone.append(None)
        tone[-2 * (m - 1):] = [rng.uniform(0, 1)] * (2 * (m - 1))
    me = bpy.data.meshes.new("Leaves")
    me.from_pydata(verts, [], faces)
    me.attributes.new("tone", "FLOAT", "FACE").data.foreach_set("value", np.array(tone, np.float32))
    me.polygons.foreach_set("use_smooth", np.ones(len(faces), dtype=bool))
    ob = _link(bpy.data.objects.new("Leaves", me))
    mat = bpy.data.materials.new("WetLeaf"); mat.use_nodes = True
    nt = mat.node_tree; m = _Nodes(nt)
    skin = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    t = m.N("ShaderNodeAttribute"); t.attribute_name = "tone"
    ramp = m.N("ShaderNodeValToRGB"); m.L(t.outputs["Fac"], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (0.020, 0.012, 0.007, 1)
    e[1].position, e[1].color = 1.0, (0.115, 0.058, 0.018, 1)
    mid = e.new(0.55); mid.color = (0.055, 0.024, 0.010, 1)
    m.L(ramp.outputs[0], skin.inputs["Base Color"])
    skin.inputs["Roughness"].default_value = 0.32
    skin.inputs["Coat Weight"].default_value = 0.5; skin.inputs["Coat Roughness"].default_value = 0.12
    me.materials.append(mat)
    print("    leaves: %d" % len(spots), flush=True)
    return ob


def tyre_tracks(f, x):
    """The rear wheels are at X = x on frame f: the tracks in the wet road end there."""
    nt = bpy.data.materials["WetAsphalt"].node_tree
    value = nt.nodes["TyreX"].outputs[0]
    value.default_value = x
    value.keyframe_insert("default_value", frame=f)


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
    own = bpy.data.materials["Rain"].copy()                           # its own, so it can be faded out
    own.name = "RoadRain"
    me.materials.append(own)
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
    mix.name = "Seen"; mix.inputs[0].default_value = RAIN_SEEN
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


def fine_drops(car_parts, part, name, centre, reach, per_m2, size, seed, keep_off=0.0, below=None, where=None):
    """Round, smooth drops for close-ups on one part of the car, within `reach` metres of
    `centre` (the car's own coordinates), none closer than `keep_off`. They stand on the surface
    as it is rendered. Hang on the car, size 0 until a shot switches them on. `where`: a test on
    the places (n x 3, the car's own coordinates) that says which are allowed."""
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
    if where is not None:
        ok &= where(p)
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


def exhaust_air(car_parts):
    """What comes out of the running exhaust: thin warm vapour from both pipes that drifts back and
    rises, small puffs of steam where rain drops hit the hot rim, and the shimmer of hot air. Hangs on
    the car, size 0 until a shot switches it on. Also closes the pipes, which the model left open."""
    root = car_parts["root"]
    out = {}

    def box(name, lo, hi):
        corners = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
        me = bpy.data.meshes.new(name)
        me.from_pydata(corners, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
        ob = _link(bpy.data.objects.new(name, me))
        ob.parent, ob.hide_select = root, True
        mat = bpy.data.materials.new(name); mat.use_nodes = True; mat.node_tree.nodes.clear()
        me.materials.append(mat)
        return ob, _Nodes(mat.node_tree)

    ob, m = box("PipeEnd", (-0.13, 1.70, 0.20), (0.13, 1.78, 0.42))
    black = m.N("ShaderNodeBsdfDiffuse"); black.inputs[0].default_value = (0.004, 0.004, 0.004, 1.0)
    m.L(black.outputs[0], m.N("ShaderNodeOutputMaterial").inputs["Surface"])

    ob, m = box("ExhaustAir", (-0.34, 1.86, 0.14), (0.34, 2.72, 0.80))
    ob.display_type, ob.visible_shadow = "BOUNDS", False
    time = m.keyed("Seconds", 0.0, 1.0)
    where = m.N("ShaderNodeTexCoord").outputs["Object"]
    x, y, z = m.N("ShaderNodeSeparateXYZ"), None, None
    m.L(where, x.inputs[0]); x, y, z = x.outputs
    d = m.math("SUBTRACT", y, 2.085)                                        # metres behind the pipes
    square = lambda v: m.math("MULTIPLY", v, v)
    high = m.math("SUBTRACT", z, m.math("ADD", 0.315, m.math("MULTIPLY", square(m.math("MAXIMUM", d, 0.0)), 1.15)))
    wide = square(m.math("ADD", 0.030, m.math("MULTIPLY", m.math("MAXIMUM", d, 0.0), 0.27)))
    jets = None
    for side in (-1.0, 1.0):
        off = m.math("SUBTRACT", x, m.math("MULTIPLY", side, m.math("ADD", 0.052, m.math("MULTIPLY", d, 0.10))))
        jet = m.math("EXPONENT", m.math("DIVIDE", m.math("ADD", square(off), square(high)), m.math("MULTIPLY", wide, -1.0)))
        jets = jet if jets is None else m.math("ADD", jets, jet)
    jets = m.math("MULTIPLY", jets, m.math("MULTIPLY", m.ramp(d, -0.20, -0.10), m.ramp(d, 0.60, 0.10)))
    flow = m.N("ShaderNodeCombineXYZ")
    m.L(m.math("MULTIPLY", time, -EXHAUST_SPEED), flow.inputs[1]); m.L(m.math("MULTIPLY", time, -0.45 * EXHAUST_SPEED), flow.inputs[2])
    moved = m.N("ShaderNodeVectorMath"); m.L(where, moved.inputs[0]); m.L(flow.outputs[0], moved.inputs[1])
    curls = m.N("ShaderNodeTexNoise"); curls.noise_dimensions = "4D"
    curls.inputs["Scale"].default_value, curls.inputs["Detail"].default_value, curls.inputs["Distortion"].default_value = 11.0, 3.5, 0.9
    m.L(moved.outputs[0], curls.inputs["Vector"]); m.L(m.math("MULTIPLY", time, 0.9), curls.inputs["W"])
    wisps = m.ramp(curls.outputs[0], 0.47, 0.72)
    thick = m.math("MULTIPLY", m.math("MULTIPLY", jets, wisps), EXHAUST_VAPOUR)
    for k, (px, pz) in enumerate(EXHAUST_HITS):                                # a drop hits the hot rim: a puff that grows, rises and is gone
        age = m.math("FRACT", m.math("ADD", m.math("DIVIDE", time, 0.83 + 0.11 * (k % 4)), 0.381 * k))
        dx = m.math("SUBTRACT", x, px)
        dy = m.math("SUBTRACT", y, m.math("ADD", 2.185, m.math("MULTIPLY", age, 0.035)))
        dz = m.math("SUBTRACT", z, m.math("ADD", pz, m.math("MULTIPLY", age, 0.085)))
        size = square(m.math("ADD", 0.005, m.math("MULTIPLY", age, 0.026)))
        ball = m.math("EXPONENT", m.math("DIVIDE", m.math("ADD", m.math("ADD", square(dx), square(dy)), square(dz)), m.math("MULTIPLY", size, -1.0)))
        fade = m.math("MULTIPLY", m.math("POWER", m.math("SUBTRACT", 1.0, age), 2.2), m.ramp(age, 0.0, 0.05))
        thick = m.math("ADD", thick, m.math("MULTIPLY", m.math("MULTIPLY", m.math("MULTIPLY", ball, fade), m.mix(wisps, 0.5, 1.4)), EXHAUST_PUFF))
    vapour = m.N("ShaderNodeVolumeScatter")
    vapour.inputs["Color"].default_value = (0.96, 0.94, 0.92, 1.0)
    vapour.inputs["Anisotropy"].default_value = 0.25
    m.L(thick, vapour.inputs["Density"])
    m.L(vapour.outputs[0], m.N("ShaderNodeOutputMaterial").inputs["Volume"])
    ob.scale = (0.0, 0.0, 0.0)
    out["exhaust_air"] = ob

    me = bpy.data.meshes.new("HotAir")                                        # a pane of air that bends the light a little
    me.from_pydata([(-0.22, 2.30, 0.20), (0.22, 2.30, 0.20), (0.22, 2.36, 0.66), (-0.22, 2.36, 0.66)], [], [(0, 1, 2, 3)])
    ob = _link(bpy.data.objects.new("HotAir", me))
    ob.parent, ob.hide_select, ob.visible_shadow = root, True, False
    mat = bpy.data.materials.new("HotAir"); mat.use_nodes = True; mat.node_tree.nodes.clear()
    me.materials.append(mat)
    m = _Nodes(mat.node_tree)
    time = m.keyed("Seconds", 0.0, 1.0)
    where = m.N("ShaderNodeTexCoord").outputs["Object"]
    rise = m.N("ShaderNodeCombineXYZ"); m.L(m.math("MULTIPLY", time, -0.42), rise.inputs[2])
    moved = m.N("ShaderNodeVectorMath"); m.L(where, moved.inputs[0]); m.L(rise.outputs[0], moved.inputs[1])
    shiver = m.N("ShaderNodeTexNoise"); shiver.noise_dimensions = "4D"
    shiver.inputs["Scale"].default_value, shiver.inputs["Detail"].default_value = 26.0, 1.0
    m.L(moved.outputs[0], shiver.inputs["Vector"]); m.L(m.math("MULTIPLY", time, 1.7), shiver.inputs["W"])
    s = m.N("ShaderNodeSeparateXYZ"); m.L(where, s.inputs[0])
    inside = m.math("MULTIPLY", m.ramp(m.math("ABSOLUTE", s.outputs[0]), 0.20, 0.07), m.math("MULTIPLY", m.ramp(s.outputs[2], 0.21, 0.30), m.ramp(s.outputs[2], 0.65, 0.42)))
    bend = m.N("ShaderNodeBsdfRefraction"); bend.inputs["Roughness"].default_value, bend.inputs["IOR"].default_value = 0.0, 1.018
    m.L(m.bump(shiver.outputs[0], 0.012, inside), bend.inputs["Normal"])
    m.L(bend.outputs[0], m.N("ShaderNodeOutputMaterial").inputs["Surface"])
    ob.scale = (0.0, 0.0, 0.0)
    out["hot_air"] = ob
    return out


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
    m = _Nodes(nt)
    height, stone, near = _stones(m)
    worn = m.noise(m.place(), 9.0, 9.0, 0.72)                              # rubbed off in patches ...
    long_ = m.noise(m.place((0.35, 6.0, 1.0)), 2.0, 5.0, 0.6)              # ... and in streaks along the road ...
    left = m.ramp(m.math("ADD", m.math("MULTIPLY", worn, 0.6), m.math("MULTIPLY", long_, 0.4)), 0.39, 0.52)
    tops = m.ramp(m.math("ADD", height, m.math("MULTIPLY", left, 0.75)), 0.62, 0.95)     # ... and between the stones first
    m.L(m.math("MULTIPLY", left, m.mix(near, 0.72, tops)), b.inputs["Alpha"])
    dirt = m.math("MULTIPLY", m.mix(m.noise(m.place(), 3.0, 6.0, 0.7), 0.34, 0.72), m.mix(stone, 0.75, 1.1))
    tint = N("ShaderNodeCombineColor")
    for k, c in enumerate((0.97, 0.99, 1.0)):
        L(m.math("MULTIPLY", dirt, c), tint.inputs[k])
    L(tint.outputs[0], b.inputs["Base Color"])
    L(m.mix(worn, 0.16, 0.42), b.inputs["Roughness"])
    L(m.bump(height, 0.0018, m.math("MULTIPLY", near, 0.5)), b.inputs["Normal"])
    me.materials.append(mat)
    return ob


def _tools(group):
    """Short names for building a geometry node group."""
    N, L = group.nodes.new, group.links.new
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
    return N, L, named, math_, vec


def _thrown(name, car_parts, start, speed, phase, life, size, seen=None, blur=None):
    """Water in the air around the moving car, as thin streaks: each drop leaves its starting place
    (metres, the car's own coordinates) with its own speed (as seen from the car), falls, and starts
    over when its life (seconds) is over. Worked out new for every frame (geometry nodes). Hidden
    (scale 0) until a shot needs it. Without car_parts it belongs to the road (world coordinates)."""
    n, seen, blur = len(start), seen or SPRAY_SEEN, blur or SPRAY_BLUR
    me = bpy.data.meshes.new(name)
    me.vertices.add(n)
    me.vertices.foreach_set("co", np.asarray(start, float).ravel())
    me.attributes.new("speed", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.asarray(speed, float).ravel())
    for what, values in (("phase", phase), ("life", life), ("size", size)):
        me.attributes.new(what, "FLOAT", "POINT").data.foreach_set("value", values)
    ob = _link(bpy.data.objects.new(name, me))
    ob.parent = car_parts["root"] if car_parts else None
    ob.hide_select = True
    ob.visible_shadow = False
    ob.cycles.use_motion_blur = False        # the streaks already are the blur

    unit = bpy.data.meshes.new(name + "Streak")    # two crossed strips, 1 x 1, long side along Z
    unit.from_pydata([(-.5, 0, -.5), (.5, 0, -.5), (.5, 0, .5), (-.5, 0, .5), (0, -.5, -.5), (0, .5, -.5), (0, .5, .5), (0, -.5, .5)],
                     [], [(0, 1, 2, 3), (4, 5, 6, 7)])
    mat = bpy.data.materials["Rain"].copy()
    mat.name = name
    next(x for x in mat.node_tree.nodes if x.type == "MIX_SHADER" and not x.inputs[0].is_linked and x.inputs[1].links[0].from_node.type == "BSDF_TRANSPARENT").inputs[0].default_value = seen
    unit.materials.append(mat)
    streak = bpy.data.objects.new(name + "Streak", unit)    # only the pattern: never in the scene itself

    g = bpy.data.node_groups.new(name, "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L, named, math_, vec = _tools(g)
    gin, gout = N("NodeGroupInput"), N("NodeGroupOutput")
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
    long_ = math_("MULTIPLY", math_("MULTIPLY", vec("LENGTH", fast).outputs["Value"], blur), above)
    scale = N("ShaderNodeCombineXYZ"); L(wide, scale.inputs[0]); L(wide, scale.inputs[1]); L(long_, scale.inputs[2])
    turn = N("FunctionNodeAlignRotationToVector"); turn.axis = "Z"; L(fast, turn.inputs["Vector"])
    info = N("GeometryNodeObjectInfo"); info.inputs["Object"].default_value = streak
    inst = N("GeometryNodeInstanceOnPoints")
    L(place.outputs[0], inst.inputs["Points"]); L(info.outputs["Geometry"], inst.inputs["Instance"])
    L(turn.outputs[0], inst.inputs["Rotation"]); L(scale.outputs[0], inst.inputs["Scale"])
    L(inst.outputs[0], gout.inputs[0])
    ob.modifiers.new(name, "NODES").node_group = g
    ob.scale = (0.0, 0.0, 0.0)
    print("    %s: %d drops" % (name, n), flush=True)
    return ob


def spray(car_parts, seed=13):
    """Water the four tyres throw up behind them."""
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
    return _thrown("Spray", car_parts, start, speed, rng.uniform(0, 1, n), rng.uniform(0.18, 0.55, n),
                   SPRAY_SIZE * np.exp(rng.normal(0, 0.45, n)))


def tread_spray(car_parts, seed=41):
    """Water peeling off the tread of the left rear tyre, for the camera right behind it: it leaves
    the rubber between the road and the height of the axle, in the direction the rubber moves there."""
    rng = np.random.default_rng(seed)
    n, r = TREAD_DROPS, 0.372
    a = np.radians(np.minimum(rng.exponential(22.0, n) + 4.0, 95.0))            # how far round from the ground, backwards
    p = np.stack([rng.uniform(0.70, 0.96, n), 1.436 + r * np.sin(a), 0.372 - r * np.cos(a)], 1)
    fast = rng.uniform(3.0, 10.0, n) * np.where(a > 0.9, 0.6, 1.0)
    v = np.stack([rng.normal(0.35, 0.55, n), fast * np.cos(a) + 0.5, fast * np.sin(a) * 0.8 + rng.normal(0, 0.3, n)], 1)
    return _thrown("TreadSpray", car_parts, p, v, rng.uniform(0, 1, n), rng.uniform(0.10, 0.38, n), 0.0030 * np.exp(rng.normal(0, 0.5, n)))


def side_splash(car_parts, seed=43):
    """Water the right-hand tyres push out to the side, towards a camera at the edge of the road."""
    rng = np.random.default_rng(seed)
    start, speed = [], []
    for y in (-1.26, 1.43):
        n = SIDE_DROPS
        start.append(np.stack([-rng.uniform(0.92, 1.04, n), y + rng.uniform(-0.05, 0.35, n), rng.uniform(0.01, 0.07, n)], 1))
        out = np.abs(rng.normal(0.0, 2.6, n)) + 0.4
        speed.append(np.stack([-out, rng.uniform(2.0, 9.0, n), np.abs(rng.normal(0.0, 1.3, n)) + 0.25 * out], 1))
    start, speed = np.concatenate(start), np.concatenate(speed)
    n = len(start)
    return _thrown("SideSplash", car_parts, start, speed, rng.uniform(0, 1, n), rng.uniform(0.15, 0.55, n), 0.0036 * np.exp(rng.normal(0, 0.5, n)))


def crowns(seed=61):
    """Rain bursting on the road close to the cameras that stand there: every hit throws up a tiny
    crown of drops."""
    rng = np.random.default_rng(seed)
    start, speed, phase, life, size = [], [], [], [], []
    for (x0, y0), (x1, y1), per_m2 in CROWN_AREAS:
        for _ in range(int((x1 - x0) * (y1 - y0) * per_m2)):
            at = (rng.uniform(x0, x1), rng.uniform(y0, y1), 0.012)
            when, long_, big = rng.uniform(), rng.uniform(0.07, 0.15), math.exp(rng.normal(0.0, 0.3))
            k = int(rng.integers(6, 10))
            for a in np.linspace(0, 2 * math.pi, k, endpoint=False) + rng.uniform(0, 6.3):
                out = rng.uniform(0.25, 0.5) * big
                start.append(at); speed.append((math.cos(a) * out, math.sin(a) * out, rng.uniform(0.45, 0.8) * big))
                phase.append(when); life.append(long_); size.append(0.0009 * big)
    return _thrown("Crowns", None, start, speed, np.array(phase), np.array(life), np.array(size), seen=0.6, blur=1.0 / 160.0)


def _skin(car_parts, part):
    """One part of the car as it is rendered. Returns (find, p, normal, area): a function that finds
    the nearest point of it, and all its triangles (middle, outward direction, size)."""
    from mathutils.bvhtree import BVHTree
    root, owner = car_parts["root"], car_parts["body"][part]
    levels = {m: m.levels for m in owner.modifiers if m.type == "SUBSURF"}
    for m in levels:
        m.levels = m.render_levels
    ev = owner.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    me.calc_loop_triangles()
    M = np.array(root.matrix_world.inverted() @ owner.matrix_world)
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", tri); tri = tri.reshape(-1, 3)
    ev.to_mesh_clear()
    for m, level in levels.items():
        m.levels = level
    a, b, c = co[tri[:, 0]], co[tri[:, 1]], co[tri[:, 2]]
    n = np.cross(b - a, c - a)
    size = np.linalg.norm(n, axis=1)
    good = size > 1e-12
    tri, a, b, c, n, size = tri[good], a[good], b[good], c[good], n[good], size[good]
    n /= size[:, None]
    tree = BVHTree.FromPolygons(co.tolist(), tri.tolist(), all_triangles=True)
    return tree.find_nearest, (a, b, c), n, size / 2.0


def running_drops(car_parts, seed=51):
    """The water on the car while it drives: every drop creeps or runs backwards over the bodywork
    with the wind, the big ones fast and drawn out into trickles. Each follows its own path, traced
    over the real surface beforehand. The drops move by the value "Run" in their node group (seconds
    of running at 15 m/s), which the shots key: the faster the car, the faster it counts.
    Returns the drops, and where paths end at the tail (there the wind tears the drops off)."""
    from mathutils import Vector
    rng = np.random.default_rng(seed)
    starts, ways, lives, sizes, longs, ends = [], [], [], [], [], []
    K = RUN_KNOTS
    for part, lowest in (("Paint", 0.16), ("Window", 0.80)):
        if part not in car_parts["body"]:
            continue
        find, (a, b, c), n, area = _skin(car_parts, part)
        for per_m2, size, fast, reach, sag in RUN_KINDS:
            count = int(area.sum() * per_m2)
            pick = rng.choice(len(area), size=count, p=area / area.sum())
            u, v = rng.uniform(size=count), rng.uniform(size=count)
            flip = u + v > 1
            u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
            p = a[pick] + (b[pick] - a[pick]) * u[:, None] + (c[pick] - a[pick]) * v[:, None]
            m = n[pick].copy()
            m[np.einsum("ij,ij->i", m, p - np.array([0.0, 0.2, 0.42])) < 0] *= -1.0      # outwards
            ok = (m[:, 2] > -0.2) & (p[:, 2] > lowest)
            for start, normal in zip(p[ok], m[ok]):
                want = reach * rng.uniform(0.6, 1.5)
                step = want / (K - 1)
                at, up = Vector(start), Vector(normal)
                line = [(at, up)]
                for _ in range(K - 1):
                    way = Vector((0.0, 1.0, 0.0)) + Vector((0.0, 0.0, -sag))
                    way -= up * way.dot(up)
                    if way.length < 0.15:
                        break
                    spot = at + way.normalized() * step
                    near, face, _, gap = find(spot)
                    if near is None or gap > max(0.004, step * 0.45):
                        break
                    if face.dot(up) < 0:
                        face = -face
                    if face.dot(up) < 0.55:
                        break
                    at, up = near, face
                    line.append((at, up))
                if len(line) < 3:
                    continue
                if at.y > 1.95 and len(line) < K:
                    ends.append(tuple(at))
                where = np.linspace(0, len(line) - 1, K)
                i = np.minimum(where.astype(int), len(line) - 2)
                w = (where - i)[:, None]
                q, t = np.array([l[0][:] for l in line]), np.array([l[1][:] for l in line])
                q, t = q[i] * (1 - w) + q[i + 1] * w, t[i] * (1 - w) + t[i + 1] * w
                starts.append(np.concatenate([q, t], 1))
                r = min(size * math.exp(rng.normal(0.0, 0.40)), size * 2.5)
                sizes.append(r)
                lives.append(step * (len(line) - 1) / (fast * (r / size) ** 0.8 * math.exp(rng.normal(0.0, 0.3))))
                longs.append(min(0.75 + 4.0 * fast * rng.uniform(0.5, 1.6), 3.6) if fast > 0.2 else rng.uniform(0.62, 0.95))
    table = np.array(starts)
    count = len(table)
    paths = bpy.data.meshes.new("DropPaths")                 # K places per drop, one after the other
    paths.vertices.add(count * K)
    paths.vertices.foreach_set("co", table[:, :, :3].ravel())
    paths.attributes.new("up", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", table[:, :, 3:].ravel())
    paths_ob = bpy.data.objects.new("DropPaths", paths)      # only looked up: never in the scene itself
    me = bpy.data.meshes.new("RunningDrops")
    me.vertices.add(count)
    me.vertices.foreach_set("co", table[:, 0, :3].ravel())
    for what, values in (("life", lives), ("size", sizes), ("long", longs), ("phase", rng.uniform(0, 1, count))):
        me.attributes.new(what, "FLOAT", "POINT").data.foreach_set("value", np.asarray(values, float))
    ob = _link(bpy.data.objects.new("RunningDrops", me))
    ob.parent = car_parts["root"]
    ob.hide_select = True
    ob.visible_shadow = False

    seg, rings, verts, faces = 14, 5, [], []                 # one drop: a low dome, its tail towards -Y
    for j in range(rings):
        e = j / rings * math.pi / 2.0
        for k in range(seg):
            t = 2.0 * math.pi * k / seg
            x, y = math.cos(t) * math.cos(e) ** 0.8, math.sin(t) * math.cos(e) ** 0.8
            back = max(-y, 0.0)
            verts.append((x * (1.0 - 0.72 * back ** 1.3), y * (1.0 + 1.1 * back), math.sin(e) * 0.5 * (1.0 - 0.45 * back) - (0.04 if j == 0 else 0.0)))
    verts.append((0.0, 0.0, 0.5))
    for j in range(rings - 1):
        faces += [(j * seg + k, j * seg + (k + 1) % seg, (j + 1) * seg + (k + 1) % seg, (j + 1) * seg + k) for k in range(seg)]
    faces += [((rings - 1) * seg + k, (rings - 1) * seg + (k + 1) % seg, rings * seg) for k in range(seg)]
    shape = bpy.data.meshes.new("RunningDrop")
    shape.from_pydata(verts, [], faces)
    shape.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    shape.materials.append(bpy.data.materials.get("WaterClear") or bpy.data.materials["Water"])
    drop = bpy.data.objects.new("RunningDrop", shape)

    g = bpy.data.node_groups.new("RunningDrops", "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L, named, math_, vec = _tools(g)
    gin, gout = N("NodeGroupInput"), N("NodeGroupOutput")
    run = N("ShaderNodeValue"); run.name = run.label = "Run"
    part = math_("FRACT", math_("ADD", math_("DIVIDE", run.outputs[0], named("life", "FLOAT")), named("phase", "FLOAT")))
    along = math_("MULTIPLY", part, K - 1.0)
    low = math_("MINIMUM", math_("FLOOR", along), K - 2.0)
    share = math_("SUBTRACT", along, low)
    first = math_("ADD", math_("MULTIPLY", N("GeometryNodeInputIndex").outputs[0], float(K)), low)
    info = N("GeometryNodeObjectInfo"); info.inputs["Object"].default_value = paths_ob
    place_, up_ = N("GeometryNodeInputPosition").outputs[0], named("up", "FLOAT_VECTOR")
    def look(field, index):
        x = N("GeometryNodeSampleIndex"); x.data_type, x.domain = "FLOAT_VECTOR", "POINT"
        L(info.outputs["Geometry"], x.inputs["Geometry"])
        L(field, next(s for s in x.inputs if s.name == "Value" and s.enabled)); L(index, x.inputs["Index"])
        return next(s for s in x.outputs if s.enabled)
    second = math_("ADD", first, 1.0)
    p0, p1, u0, u1 = look(place_, first), look(place_, second), look(up_, first), look(up_, second)
    way = vec("SUBTRACT", p1, p0).outputs[0]
    spot = vec("ADD", p0, vec("SCALE", way, scale=share).outputs[0]).outputs[0]
    up = vec("ADD", u0, vec("SCALE", vec("SUBTRACT", u1, u0).outputs[0], scale=share).outputs[0]).outputs[0]
    move = N("GeometryNodeSetPosition"); L(gin.outputs[0], move.inputs["Geometry"]); L(spot, move.inputs["Position"])
    turn = N("FunctionNodeAxesToRotation"); turn.primary_axis, turn.secondary_axis = "Z", "Y"
    L(up, turn.inputs[0]); L(way, turn.inputs[1])
    grown = math_("MULTIPLY", math_("MINIMUM", math_("MULTIPLY", part, 7.0), 1.0), math_("MINIMUM", math_("MULTIPLY", math_("SUBTRACT", 1.0, part), 7.0), 1.0))
    wide = math_("MULTIPLY", named("size", "FLOAT"), grown)  # grows at the start of its way, shrinks at the end: no popping
    scale = N("ShaderNodeCombineXYZ")
    L(wide, scale.inputs[0]); L(math_("MULTIPLY", wide, named("long", "FLOAT")), scale.inputs[1]); L(wide, scale.inputs[2])
    shape_ = N("GeometryNodeObjectInfo"); shape_.inputs["Object"].default_value = drop
    inst = N("GeometryNodeInstanceOnPoints")
    # the fields are read on the points where they stand: work them out before the points move
    keep = {}
    flow = gin.outputs[0]
    for what, kind, field in (("spot", "FLOAT_VECTOR", spot), ("turn", "QUATERNION", turn.outputs[0]), ("grow", "FLOAT_VECTOR", scale.outputs[0])):
        st = N("GeometryNodeStoreNamedAttribute"); st.data_type, st.domain = kind, "POINT"
        st.inputs["Name"].default_value = what
        L(flow, st.inputs["Geometry"]); L(field, next(s for s in st.inputs if s.name == "Value" and s.enabled))
        flow, keep[what] = st.outputs[0], named(what, kind)
    L(flow, move.inputs["Geometry"]); L(keep["spot"], move.inputs["Position"])
    L(move.outputs[0], inst.inputs["Points"]); L(shape_.outputs["Geometry"], inst.inputs["Instance"])
    L(keep["turn"], inst.inputs["Rotation"]); L(keep["grow"], inst.inputs["Scale"])
    L(inst.outputs[0], gout.inputs[0])
    ob.modifiers.new("RunningDrops", "NODES").node_group = g
    ob.scale = (0.0, 0.0, 0.0)
    print("    running drops: %d, of which %d leave at the tail" % (count, len(ends)), flush=True)
    return ob, np.array(ends).reshape(-1, 3)


def torn_off(car_parts, ends, seed=57):
    """Drops the wind tears off the edges: the tail, the backs of the mirrors, the front wheel arches."""
    rng = np.random.default_rng(seed)
    body = car_parts["body"]
    root = car_parts["root"]
    spots = [ends[rng.integers(0, len(ends), 260)]] if len(ends) else []
    M = np.array(root.matrix_world.inverted() @ body["Carbon1"].matrix_world)
    co = np.empty(len(body["Carbon1"].data.vertices) * 3); body["Carbon1"].data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    for side in (-1.0, 1.0):
        mirror = co[(co[:, 0] * side > 0.93) & (co[:, 2] > 0.80) & (np.abs(co[:, 1] + 0.5) < 0.5)]
        if len(mirror):
            rim = mirror[mirror[:, 1] > mirror[:, 1].max() - 0.025]
            spots.append(rim[rng.integers(0, len(rim), 90)])
        a = np.radians(rng.uniform(25.0, 100.0, 120))        # round the back of the front wheel arch
        spots.append(np.stack([side * rng.uniform(0.95, 1.0, 120), -1.262 + 0.40 * np.sin(a), 0.354 + 0.40 * np.cos(a)], 1))
    start = np.concatenate(spots)
    n = len(start)
    v = np.stack([rng.normal(0, 0.5, n) + 0.4 * np.sign(start[:, 0]), rng.uniform(3.0, 10.0, n), rng.normal(0.2, 0.6, n)], 1)
    return _thrown("TornOff", car_parts, start, v, rng.uniform(0, 1, n), rng.uniform(0.08, 0.30, n), 0.0022 * np.exp(rng.normal(0, 0.4, n)), blur=1.0 / 120.0)


def splashes(car_parts, seed=59):
    """Fresh rain bursting on the bonnet, the windscreen and the roof: for each hit a few tiny
    drops jump up and are carried off by the wind."""
    rng = np.random.default_rng(seed)
    start, speed, phase, life = [], [], [], []
    for part, share in (("Paint", 0.7), ("Window", 0.3)):
        _, (a, b, c), n, area = _skin(car_parts, part)
        mid = (a + b + c) / 3.0
        n = np.where((np.einsum("ij,ij->i", n, mid - np.array([0.0, 0.2, 0.42])) < 0)[:, None], -n, n)
        weigh = area * np.clip(n[:, 2] - 0.15, 0, 1) * (mid[:, 1] < 1.7) * (mid[:, 2] > 0.55)
        hits = rng.choice(len(area), size=int(SPLASHES * share), p=weigh / weigh.sum())
        for h in hits:
            when, long_ = rng.uniform(), rng.uniform(0.06, 0.15)
            for _ in range(5):
                v = n[h] * rng.uniform(0.5, 1.5) + rng.normal(0, 0.45, 3) + np.array([0.0, rng.uniform(*SPLASH_WIND), 0.0])
                start.append(mid[h]); speed.append(v); phase.append(when); life.append(long_)
    count = len(start)
    return _thrown("Splashes", car_parts, start, speed, np.array(phase), np.array(life), 0.0013 * np.exp(rng.normal(0, 0.35, count)), seen=0.6, blur=1.0 / 150.0)


def build(car_parts, road_speed=15.0):
    out = {"door": open_door(), "ground": ground(), "clouds": overcast(), "fog": fog(),
            "lamps": lamps(), "rain": rain(), "beads": beads(car_parts), "lines": markings(), "spray": spray(car_parts),
            "road_rain": road_rain(car_parts, road_speed),
            "nose_drops": fine_drops(car_parts, "Paint", "NoseDrops", NOSE, NOSE_ROUND, 5200, 0.0019, 21, keep_off=0.031),
            "glass_drops": fine_drops(car_parts, "Window", "GlassDrops", (0.0, -0.75, 0.98), 0.95, 2600, 0.0021, 33, below=0.80),
            "leaves": leaves(), "tread_spray": tread_spray(car_parts), "side_splash": side_splash(car_parts), "splashes": splashes(car_parts), "crowns": crowns()}
    tip = lambda p: (p[:, 1] > 2.115) & ((p[:, 2] < 0.235) | (p[:, 2] > 0.372) | (np.abs(p[:, 0]) > 0.118))      # on the metal's outside, not in the hot pipes
    out["pipe_drops"] = fine_drops(car_parts, "Coloured", "PipeDrops", EXHAUST, 0.24, 5200, 0.0013, 81, where=tip)
    out["diffuser_drops"] = fine_drops(car_parts, "Carbon1", "DiffuserDrops", EXHAUST, 0.42, 4200, 0.0017, 82, where=lambda p: p[:, 1] > 1.9)
    out["tail_drops"] = fine_drops(car_parts, "Paint", "TailDrops", (0.0, 2.15, 0.50), 0.48, 4200, 0.0018, 83, where=lambda p: p[:, 1] > 1.95)
    out.update(exhaust_air(car_parts))
    out["running"], ends = running_drops(car_parts)
    out["torn_off"] = torn_off(car_parts, ends)
    return out
