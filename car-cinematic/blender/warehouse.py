"""Imports the setting: a wrecked warehouse.

Model: "Abandoned Warehouse - Interior Scene" by aurelien_martel (CC BY 4.0). Like the car it is
read from the model folder and never becomes part of this repository.

The hall is about 29 m long (X), 12 m wide (Y) and 6.5 m high; it is already at real size.
After import its floor is at Z = 0.
"""
import os

import bpy
from mathutils import Vector

import car

MODEL_DIR = "garage"
MODEL_FILE = "scene.gltf"

# wall paintings: one is lettering, the other a well-known stencil picture; neither belongs in the video
REMOVE_MATERIALS = ("graffiti", "pandagun")
FLOOR_MATERIAL = "material"

# the same paintings are also burnt into this wall's texture: covered with clean brick from
# the same wall (pixels of the 2048 texture; see car.BRAND_PATCHES for the notation)
WALL_PATCHES = [("mur-droite_diffuse", 2048, [("clone", 1470, 0, 2048, 920, 890, 0)]),
                # the small white notice on the barn door (it reads as an empty label from afar):
                # covered with the same planks from just beside it
                ("DoorsWoodBarn0017_M_diffuse", 2048, [("clone", 590, 1086, 780, 1220, 590, 1240)])]


def mat_name(o):
    return o.data.materials[0].name if o.data.materials else ""


def import_warehouse(models_dir):
    meshes = car.load_gltf(os.path.join(models_dir, MODEL_DIR, MODEL_FILE))
    removed = []
    for o in list(meshes):
        if any(k in mat_name(o) for k in REMOVE_MATERIALS):
            removed.append(o.name)
            meshes.remove(o)
            bpy.data.objects.remove(o)
    for key, ref, patches in WALL_PATCHES:
        img = car.find_image(key)
        if img:
            car.write_pixels(img, car.apply_patches(car.read_pixels(img), patches, ref))
    floor = next(o for o in meshes if mat_name(o) == FLOOR_MATERIAL)
    bpy.context.view_layer.update()
    level = min((floor.matrix_world @ Vector(c)).z for c in floor.bound_box)
    root = bpy.data.objects.new("Warehouse", None)
    bpy.context.scene.collection.objects.link(root)
    for o in meshes:
        mw = o.matrix_world.copy()
        mw.translation.z -= level
        o.matrix_world = mw
        o.parent = root
    bpy.context.view_layer.update()
    return {"root": root, "parts": meshes, "floor": floor, "removed": removed}
