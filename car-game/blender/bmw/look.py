"""Quick window snapshots for checking (viewport drawing, not final pictures)."""
import bpy, os
from mathutils import Vector
def view3d():
    for w in bpy.context.window_manager.windows:
        for a in w.screen.areas:
            if a.type=="VIEW_3D": return w,a,next(r for r in a.regions if r.type=="WINDOW"),a.spaces.active
def snap(name, loc, target, lens=50, shading="SOLID", size=(1100,620), hide=()):
    w,a,r,s=view3d(); sc=bpy.context.scene
    c=bpy.data.objects.get("_look") or bpy.data.objects.new("_look",bpy.data.cameras.new("_look"))
    if c.name not in sc.collection.objects: sc.collection.objects.link(c)
    c.location=loc; c.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat("-Z","Y").to_euler(); c.data.lens=lens; c.data.clip_start=.01
    old=(sc.camera,sc.render.resolution_x,sc.render.resolution_y,sc.render.filepath,sc.render.image_settings.file_format)
    sc.camera=c; sc.render.resolution_x,sc.render.resolution_y=size; sc.render.resolution_percentage=100
    sc.render.image_settings.file_format="JPEG"; sc.render.filepath=os.path.join(os.environ["CARGAME_DIR"],"checks",name+".jpg")
    s.shading.type=shading; s.overlay.show_overlays=False
    with bpy.context.temp_override(window=w,area=a,region=r):
        s.region_3d.view_perspective="CAMERA"
        bpy.context.view_layer.update()
        bpy.ops.render.opengl(write_still=True,view_context=True)
    sc.camera,sc.render.resolution_x,sc.render.resolution_y,sc.render.filepath=old[:4]
