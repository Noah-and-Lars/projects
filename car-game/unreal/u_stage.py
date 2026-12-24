"""Studio floor, lights and cameras -> unreal/fbx/SM_Studio.fbx and unreal/stage.json. Run in Blender after blender/bmw/views.py and p2_int_fix.py (needs views.V)."""
import bpy, json, math, os, views
from mathutils import Matrix, Vector
R=os.environ['CARGAME_DIR']+r'\unreal'; RZ=Matrix.Rotation(math.radians(90),4,'Z'); r={'lights':{},'cams':{}}
def pose(m):
    w=RZ@m; f=w.to_3x3()@Vector((0,0,-1)); u=w.to_3x3()@Vector((0,1,0)); c=lambda v,k:[v.x*k,-v.y*k,v.z*k]
    return dict(loc=c(w.translation,100),fwd=c(f.normalized(),1),up=c(u.normalized(),1))
for o in bpy.data.objects:
    if o.type=='LIGHT': l=o.data; r['lights'][o.name]=dict(pose(o.matrix_world),watt=l.energy,color=list(l.color),w=l.size*100,h=l.size_y*100,cabin=o.hide_render)
    if o.type=='CAMERA': d=o.data.dof; r['cams'][o.name]=dict(pose(o.matrix_world),lens=o.data.lens,fstop=d.aperture_fstop if d.use_dof else 22,focus=(d.focus_object.matrix_world.translation-o.matrix_world.translation).length*100 if d.focus_object else d.focus_distance*100)
for n,(loc,t,l,f,op) in views.V.items():
    d=Vector(t)-Vector(loc); r['cams'][n]=dict(pose(Matrix.Translation(loc)@d.to_track_quat('-Z','Y').to_matrix().to_4x4()),lens=l,fstop=f,focus=d.length*100,open=op)
json.dump(r,open(R+r'\stage.json','w'),indent=1)
o=bpy.data.objects['StudioFloor']; me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(RZ@o.matrix_world); n=bpy.data.objects.new('SM_Studio',me); bpy.context.scene.collection.objects.link(n)
for x in bpy.context.view_layer.objects: x.select_set(False)
n.select_set(True); bpy.ops.export_scene.fbx(filepath=R+r'\fbx\SM_Studio.fbx',use_selection=True,object_types={'MESH'},mesh_smooth_type='OFF',bake_anim=False); bpy.data.objects.remove(n)
