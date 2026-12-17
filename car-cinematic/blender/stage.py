"""Sets the stage: parks the clean car in the wrecked warehouse and lights it for a night shot.

Layout (metres, floor at Z = 0): the hall runs along X from the back wall (X = -12) to the wall
with the doors (X = 17). The big broken windows are in the south wall (Y = 0), a strip of high
windows runs along the north wall (Y = 12). The car stands in the middle of the hall with its
nose towards the doors, so it can later drive out through them.

Light: cold moonlight falls through the broken south windows and shows as beams in the haze,
one old ceiling lamp still glows warm, and the car's own headlights cut through the haze.
"""
import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Vector

CAR_SPOT = (9.4, 4.4, 0.0)
CAR_HEADING = 90.0            # degrees: the nose points along +X, towards the doors

MOON_ELEVATION = 37.0         # degrees above the horizon
MOON_AZIMUTH = 20.0           # its light travels north, turned this far towards the doors
MOON_STRENGTH = 75.0
MOON_COLOR = (0.55, 0.72, 1.0)
SKY_COLOR = (0.010, 0.016, 0.030)
SKY_STRENGTH = 0.35
SKY_SEEN = (0.085, 0.13, 0.22)   # the night sky as the camera sees it through the broken panes (gives no light)

HAZE_DENSITY = 0.014          # per metre; higher = thicker air, brighter beams, less depth
HAZE_ANISOTROPY = 0.75
HAZE_NEAR_CAR = 0.15          # share of the haze left right around the car, so it stays crisp
HAZE_CLEAR_ZONE = (2.7, 2.0, 1.5)   # half-sizes of that clearer bubble: along, across, up
HAZE_CLEAR_AHEAD = 0.9        # the bubble sits this far in front of the car's middle, so the nose stays clear

HEADLIGHT_POWER = 2200.0      # watts per lamp
HEADLIGHT_COLOR = (0.82, 0.90, 1.0)
HEADLIGHT_CONE = 16.0         # degrees: narrow, so each lamp throws a clear beam
HEADLIGHT_DIP = 10.0          # degrees below level: the beam meets the floor a few metres ahead
HEADLIGHT_TURN = 7.0          # degrees towards the car's left (the camera side), away from the nose as the camera sees it
HEADLIGHT_GLOW = 45.0         # brightness of the lamp glass itself
TAILLIGHT_GLOW = 6.0
TAILLIGHT_COLOR = (1.0, 0.018, 0.006)   # deep red: the model's own lamp picture is so pale that it burns out to white

LAMP_ON = "Circle.002"        # the ceiling lamp that still works (name starts with this)
LAMP_POWER = 140.0
LAMP_COLOR = (1.0, 0.62, 0.30)

NORTH_GLOW_POWER = 2200.0     # faint city glow behind the high north windows

PAINT_COLOR = (0.50, 0.52, 0.56)    # cool silver

PUDDLE_SCALE = 0.42           # size of the random puddles (smaller number = bigger puddles)
PUDDLE_AMOUNT = 0.47          # 0.4 = floor mostly wet, 0.6 = only a few puddles
BIG_PUDDLE = (12.6, 5.4, 2.6, 1.7)   # x, y, half-length, half-width: in front of the car

DUST_IN_BEAMS = 3600          # specks floating inside the light beams
DUST_ELSEWHERE = 250          # a few in the dark, so the air is not empty there
DUST_SIZE = 0.0017            # typical radius of a speck in metres
DUST_WIND = (0.020, 0.030, -0.020)    # floating dust (shot 6), metres per second: the draught through the hall,
DUST_EDDY = 0.022             # each of six slow eddies,
DUST_OWN = 0.018              # every speck's own way,
DUST_SWAY = 0.007             # and how many metres it sways
DUST_BOX = ((4.0, 0.3, 0.05), (16.0, 9.0, 4.8))
DUST_FREE = [((4.8, 1.6, 0.2), (9.6, 3.2, 1.3))]   # no specks here: right in front of the lens of shot 2 they are big blurred blobs

GLASS_CLEAR = 0.04            # share of light that goes straight through what is left of the dirty glass
GLASS_GLOW = 0.006            # share of the rest that the glass scatters as a faint glow
GLASS_TINT = (0.09, 0.10, 0.11)     # the glass itself: dark and grimy
GLASS_HOLE_COUNT = 40         # broken-out pieces in the south windows (the holes make the beams)
GLASS_HOLE_SIZE = 0.40        # typical radius of a hole in metres
GLASS_SEED = 4                # another number = the holes in other places
WINDOW_WALL = ((-2.6, 1.5), (16.7, 5.2), 0.05)   # south windows: (x, z) of two opposite corners, and their y

DRIPS = [(12.1, 5.0), (13.6, 6.1), (11.2, 6.0), (14.1, 4.6), (12.9, 5.75), (9.2, 3.1), (5.0, 5.0), (4.4, 4.2)]     # x, y: where the leaking roof drips on the hall floor
DRIP_EVERY = 1.9              # seconds between two drops at one place
PUDDLE_FILM = 0.085           # roughness of the dust lying on parts of the hall's puddles (clean water: 0.015)
PUDDLE_CLEAR = 0.85           # share of the rocks and cardboard in the big puddle that is moved to its edge

EXPOSURE = 0.5                # overall brightness of the picture, in stops

CAMERA_STILL = {"location": (15.7, 7.3, 0.50), "aim": (9.9, 4.5, 1.30), "lens": 35.0, "fstop": 2.8,
                "focus": (11.4, 4.6, 0.6)}


def _principled(mat):
    if not mat or not mat.node_tree:
        return None
    return next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)


def park_car(car_parts, warehouse):
    root = car_parts["root"]
    root.location = CAR_SPOT
    root.rotation_euler = (0.0, 0.0, math.radians(CAR_HEADING))
    bpy.context.view_layer.update()
    # furniture that would stand in or right next to the car is put away
    hidden = []
    for o in warehouse["parts"]:
        if o.data.materials and o.data.materials[0].name == "chaise":
            c = sum((o.matrix_world @ Vector(b) for b in o.bound_box), Vector()) / 8.0
            if (c.xy - Vector(CAR_SPOT).xy).length < 4.5:
                o.hide_render = True
                o.hide_viewport = True
                hidden.append(o.name)
    return hidden


def fix_warehouse_materials(warehouse):
    """The file's materials come in as mirrors and the floor glows by itself: make them plain,
    dull surfaces that only show what the lights in this scene put on them."""
    _HOLES.clear()
    seen = set()
    for o in warehouse["parts"]:
        for m in o.data.materials:
            if not m or m.name in seen:
                continue
            seen.add(m.name)
            b = _principled(m)
            if not b:
                continue
            b.inputs["IOR"].default_value = 1.5
            b.inputs["Emission Strength"].default_value = 0.0
            if m.name.startswith("fenetre"):
                frosted_glass(m, b)
            if m.name == "material":
                wet_floor(m, b)



_HOLES = {}


def window_holes():
    """Decides where the glass is broken out: jagged, straight-edged holes scattered over the
    south windows. Kept as a picture (white = hole) that the glass material reads, and as
    numbers, so the dust can be put exactly where the light comes through."""
    (x0, z0), (x1, z1), wall_y = WINDOW_WALL
    ppm = 160.0                                   # pixels per metre
    w, h = int((x1 - x0) * ppm), int((z1 - z0) * ppm)
    mask = np.zeros((h, w), dtype=np.float32)     # row 0 = bottom (z0)
    rng = np.random.default_rng(GLASS_SEED)
    for _ in range(GLASS_HOLE_COUNT):
        cx, cz = rng.uniform(0.3, x1 - x0 - 0.3) * ppm, rng.uniform(0.25, z1 - z0 - 0.25) * ppm
        size = min(GLASS_HOLE_SIZE * math.exp(rng.normal(0.0, 0.45)), GLASS_HOLE_SIZE * 2.4) * ppm
        n = int(rng.integers(7, 12))
        ang = np.sort(rng.uniform(0.0, 2.0 * math.pi, n))
        rad = size * rng.uniform(0.35, 1.0, n)
        px, pz = cx + np.cos(ang) * rad, cz + np.sin(ang) * rad
        c0, c1 = max(int(px.min()), 0), min(int(px.max()) + 2, w)
        r0, r1 = max(int(pz.min()), 0), min(int(pz.max()) + 2, h)
        if c1 <= c0 or r1 <= r0:
            continue
        yy, xx = np.mgrid[r0:r1, c0:c1]
        inside = np.zeros(xx.shape, dtype=bool)
        for i in range(n):                         # a fan of triangles: centre, corner i, corner i+1
            ax, az, bx, bz = px[i], pz[i], px[(i + 1) % n], pz[(i + 1) % n]
            d = (az - cz) * (bx - cx) - (ax - cx) * (bz - cz)
            if abs(d) < 1e-9:
                continue
            u = ((xx - cx) * (bz - cz) - (bx - cx) * (yy - cz)) / -d
            v = ((ax - cx) * (yy - cz) - (xx - cx) * (az - cz)) / -d
            inside |= (u >= 0) & (v >= 0) & (u + v <= 1)
        mask[r0:r1, c0:c1][inside] = 1.0
    img = bpy.data.images.new("WindowHoles", w, h, alpha=False, is_data=True)
    rgba = np.repeat(mask[:, :, None], 4, axis=2)
    rgba[:, :, 3] = 1.0
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    _HOLES.update(mask=mask, ppm=ppm, x0=x0, z0=z0, y=wall_y, image=img, size=(x1 - x0, z1 - z0))
    return img


def frosted_glass(mat, bsdf):
    """Old factory glass: dark and grimy, with pieces broken out. Through the holes the
    moonlight comes in untouched and shows as separate beams; the glass that is left only lets a
    little light through. The window bars stay, even where a hole crosses them."""
    nt = mat.node_tree
    N, L = nt.nodes.new, nt.links.new
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    if not bsdf.inputs["Base Color"].is_linked:
        return
    tex = bsdf.inputs["Base Color"].links[0].from_socket
    if not _HOLES:
        window_holes()

    grime = N("ShaderNodeMix"); grime.data_type = "RGBA"; grime.blend_type = "MULTIPLY"
    grime.inputs[0].default_value = 1.0
    grime.inputs[7].default_value = GLASS_TINT + (1.0,)
    L(tex, grime.inputs[6])
    L(grime.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.32
    glow = N("ShaderNodeBsdfTranslucent")
    L(tex, glow.inputs["Color"])
    glass = N("ShaderNodeMixShader")
    glass.inputs[0].default_value = GLASS_GLOW
    L(bsdf.outputs[0], glass.inputs[1]); L(glow.outputs[0], glass.inputs[2])

    # where is this point of the pane in the picture of the holes?
    geo = N("ShaderNodeNewGeometry")
    sub = N("ShaderNodeVectorMath"); sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = (_HOLES["x0"], 0.0, _HOLES["z0"])
    L(geo.outputs["Position"], sub.inputs[0])
    xyz = N("ShaderNodeSeparateXYZ")
    L(sub.outputs[0], xyz.inputs[0])
    uv = N("ShaderNodeCombineXYZ")
    for axis, slot, length in (("X", "X", _HOLES["size"][0]), ("Z", "Y", _HOLES["size"][1])):
        div = N("ShaderNodeMath"); div.operation = "DIVIDE"
        div.inputs[1].default_value = length
        L(xyz.outputs[axis], div.inputs[0]); L(div.outputs[0], uv.inputs[slot])
    holes = N("ShaderNodeTexImage")
    holes.image = _HOLES["image"]
    holes.extension = "CLIP"
    L(uv.outputs[0], holes.inputs["Vector"])
    edge = N("ShaderNodeMapRange")                 # a crisp edge from the slightly soft picture
    edge.inputs["From Min"].default_value = 0.45
    edge.inputs["From Max"].default_value = 0.55
    L(holes.outputs["Color"], edge.inputs["Value"])
    grey = N("ShaderNodeRGBToBW")
    L(tex, grey.inputs[0])
    not_bar = N("ShaderNodeMath"); not_bar.operation = "GREATER_THAN"
    not_bar.inputs[1].default_value = 0.035
    L(grey.outputs[0], not_bar.inputs[0])
    hole = N("ShaderNodeMath"); hole.operation = "MULTIPLY"
    L(edge.outputs["Result"], hole.inputs[0]); L(not_bar.outputs[0], hole.inputs[1])

    through = N("ShaderNodeMapRange")
    through.inputs["To Min"].default_value = GLASS_CLEAR
    through.inputs["To Max"].default_value = 1.0
    L(hole.outputs[0], through.inputs["Value"])
    colour = N("ShaderNodeMix"); colour.data_type = "RGBA"
    colour.inputs[7].default_value = (1.0, 1.0, 1.0, 1.0)
    L(hole.outputs[0], colour.inputs[0]); L(tex, colour.inputs[6])
    clear = N("ShaderNodeBsdfTransparent")
    L(colour.outputs[2], clear.inputs["Color"])
    final = N("ShaderNodeMixShader")
    L(through.outputs["Result"], final.inputs[0]); L(glass.outputs[0], final.inputs[1]); L(clear.outputs[0], final.inputs[2])
    L(final.outputs[0], out.inputs["Surface"])


def wet_floor(mat, bsdf):
    """Puddles: random ones all over the hall plus one big one in front of the car. Where the
    floor is under water it is darker and smooth, with a dust film on parts of it, faint ripples and
    rings where the roof drips; round every puddle the concrete is dark and damp, elsewhere drier.
    The rings run with the node "HallTime" (seconds, keyed by shots.shot1 so that the loop fits)."""
    nt = mat.node_tree
    N, L = nt.nodes.new, nt.links.new
    geo = N("ShaderNodeNewGeometry")

    noise = N("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = PUDDLE_SCALE
    noise.inputs["Detail"].default_value = 4.0
    noise.inputs["Roughness"].default_value = 0.55
    noise.inputs["Distortion"].default_value = 0.6
    L(geo.outputs["Position"], noise.inputs["Vector"])
    ramp = N("ShaderNodeMapRange")
    ramp.interpolation_type = "SMOOTHSTEP"
    ramp.inputs["From Min"].default_value = PUDDLE_AMOUNT
    ramp.inputs["From Max"].default_value = PUDDLE_AMOUNT + 0.035

    def math(op, a, b=None, c=None):
        m = N("ShaderNodeMath"); m.operation = op
        for k, v in enumerate((a, b, c)):
            if hasattr(v, "is_output"):
                L(v, m.inputs[k])
            elif v is not None:
                m.inputs[k].default_value = v
        return m.outputs[0]

    def soft_step(v, lo, hi, to_lo=0.0, to_hi=1.0):
        m = N("ShaderNodeMapRange"); m.interpolation_type = "SMOOTHSTEP"
        L(v, m.inputs["Value"])
        for name, x_ in (("From Min", lo), ("From Max", hi), ("To Min", to_lo), ("To Max", to_hi)):
            m.inputs[name].default_value = x_
        return m.outputs["Result"]

    def clouds(scale, detail=4.0, rough_=0.6, stretch=(1.0, 1.0, 1.0), shift=(0.0, 0.0, 0.0), w=None):
        t = N("ShaderNodeTexNoise"); p = N("ShaderNodeMapping")
        p.inputs["Scale"].default_value, p.inputs["Location"].default_value = stretch, shift
        L(geo.outputs["Position"], p.inputs["Vector"])
        if w is not None:
            t.noise_dimensions = "4D"; L(w, t.inputs["W"])
        L(p.outputs[0], t.inputs["Vector"])
        t.inputs["Scale"].default_value, t.inputs["Detail"].default_value, t.inputs["Roughness"].default_value = scale, detail, rough_
        return t.outputs[0]

    grit = math("SUBTRACT", clouds(4.5, 5.0, 0.65), 0.5)                 # humps in the concrete: ragged rims, small dry islands
    L(math("MULTIPLY_ADD", grit, 0.10, noise.outputs[0]), ramp.inputs["Value"])

    # the big puddle: an oval with a wobbly edge
    x, y, rx, ry = BIG_PUDDLE
    sub = N("ShaderNodeVectorMath"); sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = (x, y, 0.0)
    L(geo.outputs["Position"], sub.inputs[0])
    mul = N("ShaderNodeVectorMath"); mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = (1.0 / rx, 1.0 / ry, 0.0)
    L(sub.outputs[0], mul.inputs[0])
    length = N("ShaderNodeVectorMath"); length.operation = "LENGTH"
    L(mul.outputs[0], length.inputs[0])
    wob = N("ShaderNodeTexNoise")
    wob.inputs["Scale"].default_value = 1.3
    wob.inputs["Detail"].default_value = 3.0
    L(geo.outputs["Position"], wob.inputs["Vector"])
    add = N("ShaderNodeMath"); add.operation = "MULTIPLY_ADD"
    add.inputs[1].default_value = 0.7
    L(wob.outputs[0], add.inputs[0]); L(length.outputs["Value"], add.inputs[2])
    oval = N("ShaderNodeMapRange")
    oval.interpolation_type = "SMOOTHSTEP"
    oval.inputs["From Min"].default_value = 1.30
    oval.inputs["From Max"].default_value = 1.38
    oval.inputs["To Min"].default_value = 1.0
    oval.inputs["To Max"].default_value = 0.0
    reach = math("MULTIPLY_ADD", grit, 0.55, add.outputs[0])
    L(reach, oval.inputs["Value"])

    wet = N("ShaderNodeMath"); wet.operation = "MAXIMUM"
    L(ramp.outputs["Result"], wet.inputs[0]); L(oval.outputs["Result"], wet.inputs[1])

    rough = N("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value = 0.55     # damp concrete
    rough.inputs["To Max"].default_value = 0.015    # standing water
    L(wet.outputs[0], rough.inputs["Value"])
    # the damp border: from the water's edge some way out; and how deep the water is (0 at its edge)
    soaked = math("MAXIMUM", soft_step(noise.outputs[0], PUDDLE_AMOUNT - 0.005, PUDDLE_AMOUNT + 0.085, 1.0, 0.0),
                  soft_step(add.outputs[0], 1.32, 1.62, 1.0, 0.0))
    deep = math("MAXIMUM", soft_step(noise.outputs[0], PUDDLE_AMOUNT - 0.07, PUDDLE_AMOUNT + 0.01, 1.0, 0.0),
                soft_step(reach, 1.02, 1.34, 1.0, 0.0))
    dust = soft_step(clouds(1.7, 6.0, 0.68, (1.0, 0.5, 1.0), (3.0, 7.0, 0.0)), 0.46, 0.66)
    film = math("ADD", math("MULTIPLY", dust, PUDDLE_FILM), math("MULTIPLY", math("SUBTRACT", 1.0, deep), 0.07))
    dry = math("MULTIPLY", rough.outputs["Result"], math("SUBTRACT", 1.0, math("MULTIPLY", soaked, 0.42)))
    L(math("MULTIPLY_ADD", wet.outputs[0], film, dry), bsdf.inputs["Roughness"])

    # ripples: the water trembles a little, and the roof drips into it
    time = N("ShaderNodeValue"); time.name = time.label = "HallTime"
    tremble = clouds(7.0, 2.0, 0.5, w=math("MULTIPLY", time.outputs[0], 0.55))
    rings = None
    for k, (px, py) in enumerate(DRIPS):
        from_ = N("ShaderNodeVectorMath"); from_.operation = "DISTANCE"
        flat = N("ShaderNodeVectorMath"); flat.operation = "MULTIPLY"; flat.inputs[1].default_value = (1.0, 1.0, 0.0)
        L(geo.outputs["Position"], flat.inputs[0]); L(flat.outputs[0], from_.inputs[0]); from_.inputs[1].default_value = (px, py, 0.0)
        age = math("FLOORED_MODULO", math("ADD", time.outputs[0], 0.37 * k + 0.21 * (k % 3)), DRIP_EVERY)
        off = math("SUBTRACT", from_.outputs["Value"], math("MULTIPLY", age, 0.26))              # metres from the ring's front
        body = math("EXPONENT", math("MULTIPLY", math("MULTIPLY", off, off), -1.0 / 0.045 ** 2))
        fade = math("POWER", math("MAXIMUM", math("SUBTRACT", 1.0, math("DIVIDE", age, DRIP_EVERY)), 0.0), 1.8)
        ring = math("MULTIPLY", math("MULTIPLY", math("SINE", math("MULTIPLY", off, 2 * np.pi / 0.036)), body), fade)
        rings = ring if rings is None else math("ADD", rings, ring)

    def bump(height, metres, strength, normal=None):
        b = N("ShaderNodeBump"); b.inputs["Distance"].default_value = metres
        L(height, b.inputs["Height"]); L(strength, b.inputs["Strength"])
        if normal is not None:
            L(normal, b.inputs["Normal"])
        return b.outputs[0]

    under = bsdf.inputs["Normal"].links[0].from_socket if bsdf.inputs["Normal"].is_linked else None
    relief = bump(grit, 0.02, math("MULTIPLY", math("SUBTRACT", 1.0, wet.outputs[0]), 0.35), under)
    relief = bump(rings, 0.0011, wet.outputs[0], relief)
    L(bump(tremble, 0.0016, math("MULTIPLY", wet.outputs[0], 0.30), relief), bsdf.inputs["Normal"])

    if bsdf.inputs["Base Color"].is_linked:
        tex = bsdf.inputs["Base Color"].links[0].from_socket
        dark = N("ShaderNodeMix"); dark.data_type = "RGBA"; dark.blend_type = "MULTIPLY"
        dark.inputs[7].default_value = (0.30, 0.31, 0.33, 1.0)   # colour B
        L(math("MAXIMUM", math("MULTIPLY_ADD", deep, 0.35, math("MULTIPLY", wet.outputs[0], 0.62)), math("MULTIPLY", soaked, 0.60)), dark.inputs[0])
        L(tex, dark.inputs[6])                       # factor (deep water darkest; at the rim the concrete shows through), colour A
        L(dark.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Specular IOR Level"].default_value = 0.5


def shine_car(car_parts):
    """A clean, freshly polished car: metallic paint under a mirror-smooth clear coat, so the
    windows and lamps of the hall show in the bodywork; all lamps switched on."""
    done = set()
    for o in car_parts["body"].values():
        for m in o.data.materials:
            b = _principled(m)
            if not b or m.name in done:
                continue
            done.add(m.name)
            if "Paint" in m.name:
                b.inputs["Base Color"].default_value = PAINT_COLOR + (1.0,)
                b.inputs["Metallic"].default_value = 0.9
                b.inputs["Roughness"].default_value = 0.24
                b.inputs["Coat Weight"].default_value = 1.0
                b.inputs["Coat Roughness"].default_value = 0.012
                b.inputs["Coat IOR"].default_value = 1.6
            if "LightEmissive" in m.name:
                lamps_on(m, b, car_parts["root"])


def lamps_on(mat, bsdf, root):
    """The model's glowing lamp parts are a see-through layer that only adds light. As imported
    that layer is invisible, so it is rebuilt here: clear, plus the lamp picture as light.
    Everything at the front shines white and bright, the rear lamps shine red and are dimmer."""
    nt = mat.node_tree
    N, L = nt.nodes.new, nt.links.new
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    if not bsdf.inputs["Emission Color"].is_linked:
        return
    tex = bsdf.inputs["Emission Color"].links[0].from_socket
    where = N("ShaderNodeTexCoord")
    where.object = root                        # the car's own coordinates: the nose is at -Y
    split = N("ShaderNodeSeparateXYZ")
    L(where.outputs["Object"], split.inputs[0])
    front = N("ShaderNodeMath"); front.operation = "LESS_THAN"
    front.inputs[1].default_value = 0.0
    L(split.outputs["Y"], front.inputs[0])
    grey = N("ShaderNodeRGBToBW")
    L(tex, grey.inputs[0])
    white = N("ShaderNodeMix"); white.data_type = "RGBA"; white.blend_type = "MULTIPLY"
    white.inputs[0].default_value = 1.0
    white.inputs[7].default_value = HEADLIGHT_COLOR + (1.0,)
    L(grey.outputs[0], white.inputs[6])
    red = N("ShaderNodeMix"); red.data_type = "RGBA"; red.blend_type = "MULTIPLY"
    red.inputs[0].default_value = 1.0
    red.inputs[7].default_value = TAILLIGHT_COLOR + (1.0,)
    L(grey.outputs[0], red.inputs[6])
    colour = N("ShaderNodeMix"); colour.data_type = "RGBA"
    L(front.outputs[0], colour.inputs[0]); L(red.outputs[2], colour.inputs[6]); L(white.outputs[2], colour.inputs[7])
    power = N("ShaderNodeMapRange")
    power.name = "LampPower"                    # the animation switches the lamps with this node
    power.inputs["To Min"].default_value = TAILLIGHT_GLOW
    power.inputs["To Max"].default_value = HEADLIGHT_GLOW * 2.0     # x2: the grey picture is darker than the coloured one
    L(front.outputs[0], power.inputs["Value"])
    emit = N("ShaderNodeEmission")
    L(colour.outputs[2], emit.inputs["Color"]); L(power.outputs["Result"], emit.inputs["Strength"])
    clear = N("ShaderNodeBsdfTransparent")
    add = N("ShaderNodeAddShader")
    L(clear.outputs[0], add.inputs[0]); L(emit.outputs[0], add.inputs[1])
    L(add.outputs[0], out.inputs["Surface"])


def moonlight():
    el, az = math.radians(MOON_ELEVATION), math.radians(MOON_AZIMUTH)
    travel = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), -math.sin(el)))
    sun = bpy.data.lights.new("Moon", "SUN")
    sun.energy = MOON_STRENGTH
    sun.color = MOON_COLOR
    sun.angle = math.radians(0.6)       # a small disc in the sky: sharp-edged beams
    ob = bpy.data.objects.new("Moon", sun)
    ob.location = (8.0, -8.0, 9.0)
    ob.rotation_euler = (-travel).to_track_quat("Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)

    world = bpy.context.scene.world or bpy.data.worlds.new("Night")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Strength"].default_value = SKY_STRENGTH
    # the camera sees a brighter, moonlit sky than the one that lights the hall
    nt = world.node_tree
    path = nt.nodes.new("ShaderNodeLightPath")
    sky = nt.nodes.new("ShaderNodeMix"); sky.data_type = "RGBA"
    sky.inputs[6].default_value = SKY_COLOR + (1.0,)
    sky.inputs[7].default_value = tuple(c / SKY_STRENGTH for c in SKY_SEEN) + (1.0,)
    nt.links.new(path.outputs["Is Camera Ray"], sky.inputs[0])
    nt.links.new(sky.outputs[2], bg.inputs["Color"])
    return ob


def north_glow():
    """A long, faint strip of city glow outside the high north windows. It is what the car's
    paint mirrors on the side that faces the camera."""
    light = bpy.data.lights.new("NorthGlow", "AREA")
    light.shape = "RECTANGLE"
    light.size = 22.0
    light.size_y = 1.2
    light.energy = NORTH_GLOW_POWER
    light.color = (0.60, 0.75, 1.0)
    ob = bpy.data.objects.new("NorthGlow", light)
    ob.location = (0.0, 12.6, 5.3)
    ob.rotation_euler = (math.radians(-75.0), 0.0, 0.0)   # faces into the hall, slightly down
    bpy.context.scene.collection.objects.link(ob)
    return ob


def ceiling_lamp(warehouse):
    """Switches on the one lamp that still works."""
    shade = next((o for o in warehouse["parts"] if o.name.startswith(LAMP_ON)
                  and o.data.materials and o.data.materials[0].name == "lampe-interieure"), None)
    if not shade:
        return None
    c = sum((shade.matrix_world @ Vector(b) for b in shade.bound_box), Vector()) / 8.0
    low = min((shade.matrix_world @ Vector(b)).z for b in shade.bound_box)
    light = bpy.data.lights.new("CeilingLamp", "POINT")
    light.energy = LAMP_POWER
    light.color = LAMP_COLOR
    light.shadow_soft_size = 0.06
    ob = bpy.data.objects.new("CeilingLamp", light)
    ob.location = (c.x, c.y, low - 0.05)
    bpy.context.scene.collection.objects.link(ob)
    glow = shade.data.materials[0].copy()
    glow.name = "lampe-allumee"
    b = _principled(glow)
    b.inputs["Emission Color"].default_value = LAMP_COLOR + (1.0,)
    b.inputs["Emission Strength"].default_value = 25.0
    shade.data = shade.data.copy()
    shade.data.materials[0] = glow
    return ob


def headlights(car_parts):
    """Two spot lights just in front of the headlight glass. They belong to the car and move with it."""
    root = car_parts["root"]
    lamps = []
    for side, x in (("L", 0.68), ("R", -0.68)):
        light = bpy.data.lights.new("Headlight_" + side, "SPOT")
        light.energy = HEADLIGHT_POWER
        light.color = HEADLIGHT_COLOR
        light.spot_size = math.radians(HEADLIGHT_CONE)
        light.spot_blend = 0.2
        light.shadow_soft_size = 0.04
        ob = bpy.data.objects.new("Headlight_" + side, light)
        ob.parent = root
        ob.location = (x, -2.13, 0.50)                      # car's own coordinates: nose is -Y
        # looks forward, dipped towards the floor and turned a little to the car's left
        ob.rotation_euler = (math.radians(HEADLIGHT_DIP - 90.0), 0.0, math.radians(HEADLIGHT_TURN))
        bpy.context.scene.collection.objects.link(ob)
        lamps.append(ob)
    return lamps


def _haze_material(name, density):
    """Evenly thick mist."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumeScatter")
    vol.inputs["Density"].default_value = density
    vol.inputs["Anisotropy"].default_value = HAZE_ANISOTROPY
    vol.inputs["Color"].default_value = (0.92, 0.95, 1.0, 1.0)
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    return mat, vol


def _hall_box():
    lo, hi = Vector((-12.1, 0.12, 0.0)), Vector((16.6, 11.8, 6.9))
    corners = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return corners, faces


def haze():
    """Thin mist that fills the hall, so light shows as beams. It thins smoothly in a bubble
    around the car. Returns the list of haze objects.
    (Tried and dropped: building the bubble from evenly thick nested pieces. It rendered several
    times slower, nearly filled an 8 GB card and showed the pieces' edges in the beams.)"""
    corners, faces = _hall_box()
    me = bpy.data.meshes.new("Haze")
    me.from_pydata(corners, [], faces)
    box = bpy.data.objects.new("Haze", me)
    bpy.context.scene.collection.objects.link(box)
    box.display_type = "BOUNDS"
    box.hide_select = True
    mat, vol = _haze_material("Haze", HAZE_DENSITY)
    nt = mat.node_tree
    N, L = nt.nodes.new, nt.links.new
    # thinner in a soft bubble around the car, full strength everywhere else
    geo = N("ShaderNodeNewGeometry")
    sub = N("ShaderNodeVectorMath"); sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = (CAR_SPOT[0], CAR_SPOT[1], 0.6)
    L(geo.outputs["Position"], sub.inputs[0])
    heading = math.radians(CAR_HEADING)
    turn = N("ShaderNodeVectorRotate"); turn.rotation_type = "Z_AXIS"
    turn.inputs["Angle"].default_value = -heading
    L(sub.outputs[0], turn.inputs["Vector"])
    across, along, up = HAZE_CLEAR_ZONE[1], HAZE_CLEAR_ZONE[0], HAZE_CLEAR_ZONE[2]
    ahead = N("ShaderNodeVectorMath"); ahead.operation = "ADD"
    ahead.inputs[1].default_value = (0.0, HAZE_CLEAR_AHEAD, 0.0)       # the nose is at -Y
    L(turn.outputs[0], ahead.inputs[0])
    mul = N("ShaderNodeVectorMath"); mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = (1.0 / across, 1.0 / along, 1.0 / up)   # the car's own axes: X across, Y along
    L(ahead.outputs[0], mul.inputs[0])
    dist = N("ShaderNodeVectorMath"); dist.operation = "LENGTH"
    L(mul.outputs[0], dist.inputs[0])
    fade = N("ShaderNodeMapRange"); fade.interpolation_type = "SMOOTHSTEP"
    fade.inputs["From Min"].default_value = 0.8
    fade.inputs["From Max"].default_value = 1.7
    fade.inputs["To Min"].default_value = HAZE_DENSITY * HAZE_NEAR_CAR
    fade.inputs["To Max"].default_value = HAZE_DENSITY
    L(dist.outputs["Value"], fade.inputs["Value"])
    L(fade.outputs["Result"], vol.inputs["Density"])
    me.materials.append(mat)
    return [box]


def in_a_beam(points):
    """True for every point that moonlight reaches through a hole in the south windows."""
    el, az = math.radians(MOON_ELEVATION), math.radians(MOON_AZIMUTH)
    travel = np.array([math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), -math.sin(el)])
    t = (points[:, 1] - _HOLES["y"]) / travel[1]            # back along the light to the window wall
    hit = points - travel[None, :] * t[:, None]
    col = ((hit[:, 0] - _HOLES["x0"]) * _HOLES["ppm"]).astype(int)
    row = ((hit[:, 2] - _HOLES["z0"]) * _HOLES["ppm"]).astype(int)
    h, w = _HOLES["mask"].shape
    ok = (col >= 0) & (col < w) & (row >= 0) & (row < h)
    lit = np.zeros(len(points), dtype=bool)
    lit[ok] = _HOLES["mask"][row[ok], col[ok]] > 0.5
    return lit


def _own_ways(ob, points, rng):
    """Lets every speck float its own way: slow eddies that carry neighbours along together, a little
    way of its own, and a gentle sway. The node "Seconds" says how far along it is; at 0 every
    speck is at its place (a shot that wants floating dust keys it, see shots.shot6)."""
    n = len(points)
    go = np.tile(np.array(DUST_WIND, dtype=np.float64), (n, 1))
    for _ in range(6):                                       # eddies: waves across the hall, each 1 to 3 m long
        way = rng.normal(0, 1, 3); way /= np.linalg.norm(way)
        push = np.cross(way, rng.normal(0, 1, 3)); push /= np.linalg.norm(push)
        go += np.sin(points @ way * 2 * np.pi / rng.uniform(1.0, 3.0) + rng.uniform(0, 2 * np.pi))[:, None] * push * DUST_EDDY
    go += rng.normal(0.0, DUST_OWN, (n, 3))
    sway = rng.normal(0.0, DUST_SWAY, (n, 3))
    phase = rng.uniform(0, 2 * np.pi, n)
    for name, kind, field, data in (("go", "FLOAT_VECTOR", "vector", go), ("sway", "FLOAT_VECTOR", "vector", sway), ("phase", "FLOAT", "value", phase)):
        ob.data.attributes.new(name, kind, "POINT").data.foreach_set(field, np.repeat(data, 6, axis=0).astype(np.float32).ravel())

    g = bpy.data.node_groups.new("DustWays", "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L = g.nodes.new, g.links.new

    def stored(name, kind):
        a = N("GeometryNodeInputNamedAttribute"); a.data_type = kind
        a.inputs["Name"].default_value = name
        return a.outputs[0]

    def math(op, a, b=None):
        m = N("ShaderNodeMath"); m.operation = op
        for k, v in enumerate((a, b)):
            if hasattr(v, "is_output"):
                L(v, m.inputs[k])
            elif v is not None:
                m.inputs[k].default_value = v
        return m.outputs[0]

    def times(vector, factor):
        m = N("ShaderNodeVectorMath"); m.operation = "SCALE"
        L(vector, m.inputs[0]); L(factor, m.inputs["Scale"])
        return m.outputs[0]

    sec = N("ShaderNodeValue"); sec.name = "Seconds"; sec.outputs[0].default_value = 0.0
    turn = stored("phase", "FLOAT")
    swing = math("SUBTRACT", math("SINE", math("ADD", math("MULTIPLY", sec.outputs[0], 2.4), turn)), math("SINE", turn))
    add = N("ShaderNodeVectorMath"); add.operation = "ADD"
    L(times(stored("go", "FLOAT_VECTOR"), sec.outputs[0]), add.inputs[0]); L(times(stored("sway", "FLOAT_VECTOR"), swing), add.inputs[1])
    gin, gout, move = N("NodeGroupInput"), N("NodeGroupOutput"), N("GeometryNodeSetPosition")
    L(gin.outputs[0], move.inputs["Geometry"]); L(add.outputs[0], move.inputs["Offset"]); L(move.outputs[0], gout.inputs[0])
    ob.modifiers.new("DustWays", "NODES").node_group = g


def dust(car_parts, seed=7):
    """Dust floating in the air: fine specks, nearly all of them inside the light beams, where
    they catch the light. Only a few are left in the dark."""
    rng = np.random.default_rng(seed)
    lo, hi = np.array(DUST_BOX[0]), np.array(DUST_BOX[1])
    cand = rng.uniform(lo, hi, size=(400000, 3))
    # nothing inside the car
    to_car = np.array(car_parts["root"].matrix_world.inverted())
    local = cand @ to_car[:3, :3].T + to_car[:3, 3]
    cand = cand[~((np.abs(local[:, 0]) < 1.15) & (np.abs(local[:, 1]) < 2.3) & (local[:, 2] < 1.2))]
    lit = in_a_beam(cand)
    points = np.concatenate([cand[lit][:DUST_IN_BEAMS], cand[~lit][:DUST_ELSEWHERE]])
    n = len(points)
    radius = np.minimum(DUST_SIZE * np.exp(rng.normal(0.0, 0.5, n)), DUST_SIZE * 4.0)
    for lo_, hi_ in DUST_FREE:
        keep = ~np.all((points > np.array(lo_)) & (points < np.array(hi_)), axis=1)
        points, radius = points[keep], radius[keep]
    n = len(points)
    corners = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], dtype=np.float64)
    tris = np.array([(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)])
    verts = (points[:, None, :] + corners[None, :, :] * radius[:, None, None]).reshape(-1, 3)
    faces = (tris[None, :, :] + (np.arange(n) * 6)[:, None, None]).reshape(-1, 3)
    me = bpy.data.meshes.new("Dust")
    me.from_pydata(verts.tolist(), [], faces.tolist())
    ob = bpy.data.objects.new("Dust", me)
    ob.hide_select = True
    bpy.context.scene.collection.objects.link(ob)
    mat = bpy.data.materials.new("Dust")
    mat.use_nodes = True
    b = _principled(mat)
    b.inputs["Base Color"].default_value = (0.9, 0.88, 0.84, 1.0)
    b.inputs["Roughness"].default_value = 0.9
    me.materials.append(mat)
    _own_ways(ob, points, rng)
    print("    dust: %d specks in the beams, %d elsewhere" % (min(int(lit.sum()), DUST_IN_BEAMS), n - min(int(lit.sum()), DUST_IN_BEAMS)), flush=True)
    return ob


def clear_puddle(warehouse, seed=3):
    """Moves most of the rocks and cardboard that lie in the big puddle out to its edge, so the
    water mirrors the car without clutter. Returns how many pieces were moved."""
    rnd = random.Random(seed)
    cx, cy, rx, ry = BIG_PUDDLE
    moved = 0
    for o in warehouse["parts"]:
        name = o.data.materials[0].name if o.data.materials else ""
        if not ("gravas" in name or "Cardboard" in name):
            continue
        mw = o.matrix_world
        to_local = mw.to_3x3().inverted()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        # the file stores every face with its own corners: join them, so a rock is one piece again
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
        bm.verts.index_update()
        bm.verts.ensure_lookup_table()
        seen = set()
        for start in bm.verts:
            if start.index in seen:
                continue
            p = mw @ start.co
            if ((p.x - cx) / rx) ** 2 + ((p.y - cy) / ry) ** 2 > 1.6:
                continue
            piece, todo = [], [start]                 # every vertex of the piece this one belongs to
            seen.add(start.index)
            while todo:
                v = todo.pop()
                piece.append(v)
                for e in v.link_edges:
                    w = e.other_vert(v)
                    if w.index not in seen:
                        seen.add(w.index)
                        todo.append(w)
            centre = sum((mw @ v.co for v in piece), Vector()) / len(piece)
            ex, ey = (centre.x - cx) / rx, (centre.y - cy) / ry
            d = math.hypot(ex, ey)
            if d > 1.0 or rnd.random() > PUDDLE_CLEAR:
                continue
            ang = math.atan2(ey, ex) if d > 1e-6 else rnd.uniform(0.0, 2.0 * math.pi)
            out_d = rnd.uniform(1.12, 1.55)
            shift = Vector((cx + math.cos(ang) * out_d * rx - centre.x, cy + math.sin(ang) * out_d * ry - centre.y, 0.0))
            local = to_local @ shift
            for v in piece:
                v.co += local
            moved += 1
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()
    return moved


def camera_still():
    c = CAMERA_STILL
    cam = bpy.data.cameras.new("Camera")
    cam.lens = c["lens"]
    cam.clip_start = 0.05
    cam.clip_end = 200.0
    ob = bpy.data.objects.new("Camera", cam)
    ob.location = c["location"]
    ob.rotation_euler = (Vector(c["location"]) - Vector(c["aim"])).to_track_quat("Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob
    cam.dof.use_dof = True
    cam.dof.focus_distance = (Vector(c["location"]) - Vector(c["focus"])).length
    cam.dof.aperture_fstop = c["fstop"]
    return ob


def render_settings(device="GPU"):
    """Cycles on the graphics card (OptiX), like the rocket project."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    if device.upper() == "GPU":
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
            try:
                prefs.compute_device_type = kind
            except TypeError:
                continue
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                sc.cycles.device = "GPU"
                print("    render device:", kind, flush=True)
                break
    sc.cycles.samples = 256
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    for key, value in (("denoising_use_gpu", True), ("volume_step_rate", 1.0), ("volume_max_steps", 256)):
        if hasattr(sc.cycles, key):
            setattr(sc.cycles, key, value)
    sc.cycles.max_bounces = 8
    sc.cycles.volume_bounces = 0        # light is scattered once by the haze: crisp beams, no milky veil
    sc.cycles.transparent_max_bounces = 12
    sc.cycles.sample_clamp_indirect = 8.0
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        pass
    sc.view_settings.exposure = EXPOSURE
