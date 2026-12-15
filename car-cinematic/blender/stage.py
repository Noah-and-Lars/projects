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

import bpy
from mathutils import Vector

CAR_SPOT = (9.4, 4.4, 0.0)
CAR_HEADING = 90.0            # degrees: the nose points along +X, towards the doors

MOON_ELEVATION = 37.0         # degrees above the horizon
MOON_AZIMUTH = 20.0           # its light travels north, turned this far towards the doors
MOON_STRENGTH = 60.0
MOON_COLOR = (0.55, 0.72, 1.0)
SKY_COLOR = (0.010, 0.016, 0.030)
SKY_STRENGTH = 0.35

HAZE_DENSITY = 0.014          # per metre; higher = thicker air, brighter beams, less depth
HAZE_ANISOTROPY = 0.75
HAZE_NEAR_CAR = 0.40          # share of the haze left right around the car, so it stays crisp
HAZE_CLEAR_ZONE = (2.2, 2.0, 1.5)   # half-sizes of that clearer bubble: along, across, up

HEADLIGHT_POWER = 7000.0      # watts per lamp
HEADLIGHT_COLOR = (0.82, 0.90, 1.0)
HEADLIGHT_CONE = 16.0         # degrees: narrow, so each lamp throws a clear beam
HEADLIGHT_GLOW = 45.0         # brightness of the lamp glass itself
TAILLIGHT_GLOW = 6.0

LAMP_ON = "Circle.002"        # the ceiling lamp that still works (name starts with this)
LAMP_POWER = 140.0
LAMP_COLOR = (1.0, 0.62, 0.30)

NORTH_GLOW_POWER = 2200.0     # faint city glow behind the high north windows

PAINT_COLOR = (0.50, 0.52, 0.56)    # cool silver

PUDDLE_SCALE = 0.42           # size of the random puddles (smaller number = bigger puddles)
PUDDLE_AMOUNT = 0.47          # 0.4 = floor mostly wet, 0.6 = only a few puddles
BIG_PUDDLE = (12.6, 5.4, 2.6, 1.7)   # x, y, half-length, half-width: in front of the car

DUST_COUNT = 32000
DUST_SIZE = 0.0021            # typical radius of a speck in metres (far larger than real dust, to show up)
DUST_BOX = ((4.0, 0.3, 0.05), (16.0, 9.0, 4.8))

GLASS_CLEAR = 0.07            # share of light that goes straight through the dirty panes
GLASS_HOLES = 0.60            # 0.5 = half of the glass is broken out, 0.7 = only a few holes (the holes make the beams)
GLASS_HOLE_SIZE = 1.1         # smaller number = bigger holes
GLASS_GLOW = 0.10             # share of the rest that the panes scatter as a soft glow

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


def frosted_glass(mat, bsdf):
    """Dirty, broken panes: where glass is missing the moonlight comes through untouched and
    shows as separate beams in the haze; what is left of the glass only glows faintly."""
    nt = mat.node_tree
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    tex = bsdf.inputs["Base Color"].links[0].from_socket if bsdf.inputs["Base Color"].is_linked else None
    glow = nt.nodes.new("ShaderNodeBsdfTranslucent")
    clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    if tex:
        nt.links.new(tex, glow.inputs["Color"])
        nt.links.new(tex, clear.inputs["Color"])
    mix1 = nt.nodes.new("ShaderNodeMixShader")
    mix1.inputs[0].default_value = GLASS_GLOW
    nt.links.new(bsdf.outputs[0], mix1.inputs[1])
    nt.links.new(glow.outputs[0], mix1.inputs[2])
    # broken-out pieces: irregular holes where the light comes through untouched
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = GLASS_HOLE_SIZE
    noise.inputs["Detail"].default_value = 2.5
    noise.inputs["Distortion"].default_value = 1.2
    nt.links.new(geo.outputs["Position"], noise.inputs["Vector"])
    holes = nt.nodes.new("ShaderNodeMapRange")
    holes.inputs["From Min"].default_value = GLASS_HOLES
    holes.inputs["From Max"].default_value = GLASS_HOLES + 0.004
    holes.inputs["To Min"].default_value = GLASS_CLEAR
    holes.inputs["To Max"].default_value = 1.0
    nt.links.new(noise.outputs[0], holes.inputs["Value"])
    hole_colour = nt.nodes.new("ShaderNodeMix"); hole_colour.data_type = "RGBA"
    hole_colour.inputs[7].default_value = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(holes.outputs["Result"], hole_colour.inputs[0])
    if tex:
        nt.links.new(tex, hole_colour.inputs[6])
    nt.links.new(hole_colour.outputs[2], clear.inputs["Color"])
    mix2 = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(holes.outputs["Result"], mix2.inputs[0])
    nt.links.new(mix1.outputs[0], mix2.inputs[1])
    nt.links.new(clear.outputs[0], mix2.inputs[2])
    nt.links.new(mix2.outputs[0], out.inputs["Surface"])


def wet_floor(mat, bsdf):
    """Puddles: random ones all over the hall plus one big one in front of the car. Where the
    floor is under water it is darker and mirror-smooth, elsewhere it is damp concrete."""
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
    L(noise.outputs[0], ramp.inputs["Value"])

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
    L(add.outputs[0], oval.inputs["Value"])

    wet = N("ShaderNodeMath"); wet.operation = "MAXIMUM"
    L(ramp.outputs["Result"], wet.inputs[0]); L(oval.outputs["Result"], wet.inputs[1])

    rough = N("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value = 0.55     # damp concrete
    rough.inputs["To Max"].default_value = 0.015    # standing water
    L(wet.outputs[0], rough.inputs["Value"])
    L(rough.outputs["Result"], bsdf.inputs["Roughness"])

    if bsdf.inputs["Base Color"].is_linked:
        tex = bsdf.inputs["Base Color"].links[0].from_socket
        dark = N("ShaderNodeMix"); dark.data_type = "RGBA"; dark.blend_type = "MULTIPLY"
        dark.inputs[7].default_value = (0.30, 0.31, 0.33, 1.0)   # colour B
        L(wet.outputs[0], dark.inputs[0]); L(tex, dark.inputs[6])  # factor, colour A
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
    Everything at the front shines white and bright, the rear lamps keep their red and are dimmer."""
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
    colour = N("ShaderNodeMix"); colour.data_type = "RGBA"
    L(front.outputs[0], colour.inputs[0]); L(tex, colour.inputs[6]); L(white.outputs[2], colour.inputs[7])
    power = N("ShaderNodeMapRange")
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
    bg.inputs["Color"].default_value = SKY_COLOR + (1.0,)
    bg.inputs["Strength"].default_value = SKY_STRENGTH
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
        ob.rotation_euler = (math.radians(-86.0), 0.0, 0.0)  # looks forward, dipped 4 degrees
        bpy.context.scene.collection.objects.link(ob)
        lamps.append(ob)
    return lamps


def haze():
    """Thin mist that fills the hall, so light shows as beams."""
    lo, hi = Vector((-12.1, 0.12, 0.0)), Vector((16.6, 11.8, 6.9))
    corners = [(x, y, z) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me = bpy.data.meshes.new("Haze")
    me.from_pydata(corners, [], faces)
    box = bpy.data.objects.new("Haze", me)
    bpy.context.scene.collection.objects.link(box)
    box.display_type = "BOUNDS"
    box.hide_select = True
    mat = bpy.data.materials.new("Haze")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    out = N("ShaderNodeOutputMaterial")
    vol = N("ShaderNodeVolumeScatter")
    vol.inputs["Anisotropy"].default_value = HAZE_ANISOTROPY
    vol.inputs["Color"].default_value = (0.92, 0.95, 1.0, 1.0)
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
    mul = N("ShaderNodeVectorMath"); mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = (1.0 / across, 1.0 / along, 1.0 / up)   # the car's own axes: X across, Y along
    L(turn.outputs[0], mul.inputs[0])
    dist = N("ShaderNodeVectorMath"); dist.operation = "LENGTH"
    L(mul.outputs[0], dist.inputs[0])
    fade = N("ShaderNodeMapRange"); fade.interpolation_type = "SMOOTHSTEP"
    fade.inputs["From Min"].default_value = 0.8
    fade.inputs["From Max"].default_value = 1.7
    fade.inputs["To Min"].default_value = HAZE_DENSITY * HAZE_NEAR_CAR
    fade.inputs["To Max"].default_value = HAZE_DENSITY
    L(dist.outputs["Value"], fade.inputs["Value"])
    L(fade.outputs["Result"], vol.inputs["Density"])
    L(vol.outputs[0], out.inputs["Volume"])
    me.materials.append(mat)
    return box


def dust(seed=7):
    """Dust floating in the air: thousands of tiny specks that light up where a beam crosses them."""
    rnd = random.Random(seed)
    (x0, y0, z0), (x1, y1, z1) = DUST_BOX
    verts, faces = [], []
    for _ in range(DUST_COUNT):
        c = Vector((rnd.uniform(x0, x1), rnd.uniform(y0, y1), rnd.uniform(z0, z1)))
        r = min(DUST_SIZE * math.exp(rnd.gauss(0.0, 0.5)), DUST_SIZE * 4.0)
        i = len(verts)
        verts += [c + Vector(v) * r for v in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]
        faces += [(i + a, i + b, i + c2) for a, b, c2 in
                  ((0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5))]
    me = bpy.data.meshes.new("Dust")
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new("Dust", me)
    ob.hide_select = True
    bpy.context.scene.collection.objects.link(ob)
    mat = bpy.data.materials.new("Dust")
    mat.use_nodes = True
    b = _principled(mat)
    b.inputs["Base Color"].default_value = (0.9, 0.88, 0.84, 1.0)
    b.inputs["Roughness"].default_value = 0.9
    me.materials.append(mat)
    return ob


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
