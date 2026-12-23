"""Photo studio for the car pictures (Cycles; the CPU unless --gpu is given).

Sizes are metres. The car sits at the origin on z=0 with its nose towards -Y.
Test:  python studio.py --hdri studio_small_08_2k.hdr --out test.jpg [--samples 32] [--width 1280] [--gpu]
or:    blender -b --factory-startup --python studio.py -- --hdri ... --out ...   (same options after the --)
Sky/reflections: Poly Haven "Studio Small 08" (CC0), downloaded separately, not kept in the repo.
"""
import argparse
import math
import sys
import time

import bpy
from mathutils import Vector

CAR_L, CAR_W, CAR_H, WHEELBASE = 4.794, 1.918, 1.386, 2.857  # stand-in only, about M4 CSL size


def material(name, color, rough=0.5, metal=0.0, coat=0.0, transmission=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.02
    b.inputs["Transmission Weight"].default_value = transmission
    return m


def mesh_object(name, verts, faces, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons))
    me.materials.append(mat)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def area_light(name, loc, target, size, power, color=(1, 1, 1)):
    li = bpy.data.lights.new(name, "AREA")
    li.shape, li.size, li.size_y = "RECTANGLE", *size
    li.energy, li.color = power, color
    ob = bpy.data.objects.new(name, li)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = False
    bpy.context.scene.collection.objects.link(ob)
    return ob


def build_studio(hdri=None):
    """Seamless round floor-and-wall, overhead fill and strip, side, front and rim lights, a faint studio sky."""
    floor = material("StudioFloor", (0.055, 0.057, 0.06), rough=0.2)
    # Profile turned around Z: flat to 9 m, a 3 m curve, then an 8 m wall. Works from every camera side.
    prof = [(0.0, 0.0), (9.0, 0.0)]
    prof += [(9 + 3 * math.sin(a), 3 - 3 * math.cos(a)) for a in [math.pi / 2 * i / 12 for i in range(1, 13)]]
    prof.append((12.0, 8.0))
    n, verts, faces = 96, [(0, 0, 0)], []
    for r, z in prof[1:]:
        verts += [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for k in range(n)]
    faces += [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)]
    for ring in range(len(prof) - 2):
        a, b = 1 + ring * n, 1 + (ring + 1) * n
        faces += [(a + k, b + k, b + (k + 1) % n, a + (k + 1) % n) for k in range(n)]
    mesh_object("StudioFloor", verts, faces, floor)

    # A wide dim fill, plus a long thin strip that draws one crisp line along the paint.
    area_light("OverheadFill", (0, 0, 4.4), (0, 0, 0), (2.6, 6.0), 240)
    area_light("OverheadStrip", (0, 0, 3.6), (0, 0, 0), (0.45, 7.0), 200)
    # From behind and above: lifts the roofline and tail off the dark background.
    area_light("Rim", (3.0, 7.5, 4.6), (0, 0.8, 0.9), (5.0, 1.2), 320, (0.93, 0.96, 1.0))
    area_light("StripLeft", (-5.5, -1.5, 2.4), (0, 0, 0.6), (5.0, 0.9), 200, (1.0, 0.96, 0.9))
    area_light("StripRight", (5.5, 1.0, 2.4), (0, 0, 0.6), (5.0, 0.9), 130, (0.9, 0.95, 1.0))
    area_light("Front", (-1.5, -7.0, 2.6), (0, -1.5, 0.5), (4.5, 1.4), 170)

    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    bpy.context.scene.world = world
    nt = world.node_tree
    bg = nt.nodes["Background"]
    bg.inputs["Strength"].default_value = 0.35
    if hdri:
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(hdri)
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])


def camera(name, loc, target, lens=70, fstop=None):
    cam = bpy.data.cameras.new(name)
    cam.lens = lens
    if fstop:
        cam.dof.use_dof = True
        cam.dof.focus_distance = (Vector(target) - Vector(loc)).length
        cam.dof.aperture_fstop = fstop
    ob = bpy.data.objects.new(name, cam)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def use_gpu():
    """Switch Cycles to an NVIDIA card (OptiX). Stops with an error if there is none."""
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    if not any(d.use for d in prefs.devices):
        raise SystemExit("No OptiX graphics card found")


def render(cam, out, width=1280, height=720, samples=32, gpu=False):
    """Render one JPG and return the seconds it took."""
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.engine = "CYCLES"
    if gpu:
        use_gpu()
    sc.cycles.device = "GPU" if gpu else "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.03
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 8
    sc.cycles.sample_clamp_indirect = 8
    sc.render.resolution_x, sc.render.resolution_y = width, height
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 92
    sc.render.filepath = out
    t = time.time()
    bpy.ops.render.render(write_still=True)
    return time.time() - t


def stand_in():
    """A smooth car-sized lump: only there to judge the light and time a picture."""
    paint = material("StandInPaint", (0.32, 0.33, 0.35), rough=0.35, metal=0.8, coat=1.0)
    glass = material("StandInGlass", (0.01, 0.012, 0.014), rough=0.03)
    tyre = material("StandInTyre", (0.015, 0.015, 0.015), rough=0.75)
    rim = material("StandInRim", (0.5, 0.5, 0.52), rough=0.25, metal=1.0)

    def loft(name, stations, mat):
        # station: y, half width, bottom z, top z -> rounded cross-section
        n, verts, faces = 32, [], []
        for y, w, z0, z1 in stations:
            for k in range(n):
                a = 2 * math.pi * k / n
                c, s = math.cos(a), math.sin(a)
                verts.append((w * math.copysign(abs(c) ** 0.45, c), y,
                              (z0 + z1) / 2 + (z1 - z0) / 2 * math.copysign(abs(s) ** 0.55, s)))
        for i in range(len(stations) - 1):
            a, b = i * n, (i + 1) * n
            faces += [(a + k, a + (k + 1) % n, b + (k + 1) % n, b + k) for k in range(n)]
        faces += [tuple(range(n))[::-1], tuple(range((len(stations) - 1) * n, len(stations) * n))]
        ob = mesh_object(name, verts, faces, mat)
        ob.modifiers.new("Smooth", "SUBSURF").render_levels = 2

    h, w = CAR_L / 2, CAR_W / 2
    loft("StandInBody", [(-h, .70, .25, .60), (-h + .12, .84, .16, .74), (-1.43, w, .14, .87), (-.6, .93, .14, .95),
                         (.6, .93, .14, .97), (1.43, w, .14, .99), (h - .15, .86, .2, 1.0), (h, .76, .35, .95)], paint)
    loft("StandInCabin", [(-.85, .62, .80, .93), (-.1, .66, .80, 1.33), (.45, .66, .80, CAR_H), (1.0, .63, .80, 1.31),
                          (1.85, .58, .80, 1.0)], glass)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for r, d, x, mat in ((.345, .27, .83, tyre), (.25, .03, .97, rim)):
                bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=d, rotation=(0, math.pi / 2, 0),
                                                    location=(sx * x, sy * WHEELBASE / 2, .345))
                ob = bpy.context.object
                ob.data.materials.append(mat)
                ob.modifiers.new("Edge", "BEVEL").width = .02 if mat is tyre else .008


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--hdri")
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=32)
    ap.add_argument("--width", type=int, default=1280)
    ap.add_argument("--gpu", action="store_true")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else None)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_studio(a.hdri)
    stand_in()
    cam = camera("ThreeQuarter", (-4.6, -6.6, 1.35), (0, 0, 0.6), lens=55)
    secs = render(cam, a.out, a.width, a.width * 9 // 16, a.samples, a.gpu)
    print(f"RENDER_SECONDS {secs:.1f}")
