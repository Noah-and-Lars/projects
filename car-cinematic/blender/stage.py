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
MOON_STRENGTH = 6.0
MOON_COLOR = (0.55, 0.72, 1.0)
SKY_COLOR = (0.010, 0.016, 0.030)
SKY_STRENGTH = 0.35

HAZE_DENSITY = 0.018          # per metre; higher = thicker air, brighter beams, less depth
HAZE_ANISOTROPY = 0.6

HEADLIGHT_POWER = 900.0       # watts per lamp
HEADLIGHT_COLOR = (0.82, 0.90, 1.0)
HEADLIGHT_GLOW = 60.0         # brightness of the lamp glass itself

LAMP_ON = "Circle.002"        # the ceiling lamp that still works (name starts with this)
LAMP_POWER = 140.0
LAMP_COLOR = (1.0, 0.62, 0.30)

NORTH_GLOW_POWER = 500.0      # faint city glow behind the high north windows

PUDDLE_SCALE = 0.42           # size of the random puddles (smaller number = bigger puddles)
PUDDLE_AMOUNT = 0.47          # 0.4 = floor mostly wet, 0.6 = only a few puddles
BIG_PUDDLE = (12.6, 5.4, 2.6, 1.7)   # x, y, half-length, half-width: in front of the car

DUST_COUNT = 9000
DUST_BOX = ((4.0, 0.3, 0.05), (16.0, 9.0, 4.8))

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
    """Dirty panes: they let moonlight through as a soft glow (the holes let whole beams in)."""
    nt = mat.node_tree
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    trans = nt.nodes.new("ShaderNodeBsdfTranslucent")
    tex = bsdf.inputs["Base Color"].links[0].from_socket if bsdf.inputs["Base Color"].is_linked else None
    if tex:
        nt.links.new(tex, trans.inputs["Color"])
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = 0.55
    nt.links.new(bsdf.outputs[0], mix.inputs[1])
    nt.links.new(trans.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])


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
    """A clean, freshly polished car: clear coat on the paint, headlights switched on."""
    for o in car_parts["body"].values():
        for m in o.data.materials:
            b = _principled(m)
            if not b:
                continue
            if "Paint" in m.name:
                b.inputs["Coat Weight"].default_value = 1.0
                b.inputs["Coat Roughness"].default_value = 0.03
            if "LightEmissive" in m.name:
                b.inputs["Emission Strength"].default_value = HEADLIGHT_GLOW


def moonlight():
    el, az = math.radians(MOON_ELEVATION), math.radians(MOON_AZIMUTH)
    travel = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), -math.sin(el)))
    sun = bpy.data.lights.new("Moon", "SUN")
    sun.energy = MOON_STRENGTH
    sun.color = MOON_COLOR
    sun.angle = math.radians(1.2)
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
        light.spot_size = math.radians(70.0)
        light.spot_blend = 0.6
        light.shadow_soft_size = 0.04
        ob = bpy.data.objects.new("Headlight_" + side, light)
        ob.parent = root
        ob.location = (x, -2.13, 0.50)                      # car's own coordinates: nose is -Y
        ob.rotation_euler = (math.radians(-87.0), 0.0, 0.0)  # looks forward, dipped 3 degrees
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
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumeScatter")
    vol.inputs["Density"].default_value = HAZE_DENSITY
    vol.inputs["Anisotropy"].default_value = HAZE_ANISOTROPY
    vol.inputs["Color"].default_value = (0.92, 0.95, 1.0, 1.0)
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    me.materials.append(mat)
    return box


def dust(seed=7):
    """Dust floating in the air: thousands of tiny specks that light up where a beam crosses them."""
    rnd = random.Random(seed)
    (x0, y0, z0), (x1, y1, z1) = DUST_BOX
    verts, faces = [], []
    for _ in range(DUST_COUNT):
        c = Vector((rnd.uniform(x0, x1), rnd.uniform(y0, y1), rnd.uniform(z0, z1)))
        r = min(0.0012 * math.exp(rnd.gauss(0.0, 0.5)), 0.006)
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
    sc.cycles.volume_bounces = 1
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
    sc.view_settings.exposure = 0.0
