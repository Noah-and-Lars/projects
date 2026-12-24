"""Group the car into 16 movable pieces, add pattern UVs, write one FBX per piece plus parts.json."""
import bpy, math, json, os, numpy as np, collections
from mathutils import Matrix, Vector
ROOT=os.environ['CARGAME_DIR']; OUT=ROOT+r'\unreal\fbx'
D=bpy.data.objects
GLASS={'M_Window','M_WindowDark','M_LampCover','M_TailCover'}
INT=('Int_','Seat','Belt','Interior_','Circle.065','Circle.066')
RZ=Matrix.Rotation(math.radians(90),4,'Z')           # nose from -Y to +X
def region(o):
    p=o.parent.name if o.parent else None
    if p=='BMW_M4_CSL': return 'Interior' if o.name.startswith(INT) else 'Body'
    return p
def frame(g):
    if g in('Body','Interior'): return Matrix()
    w=D[g].matrix_world
    return w.copy() if g=='SteeringWheel' else Matrix.Translation(w.translation)
def picture_uv(m):
    if not m or not m.node_tree: return None
    for n in m.node_tree.nodes:
        if n.type=='UVMAP': return n.uv_map
    return None
old=bpy.data.collections.get('UE')
if old:
    for o in list(old.objects): bpy.data.objects.remove(o)
else:
    old=bpy.data.collections.new('UE'); bpy.context.scene.collection.children.link(old)
col=old
dg=bpy.context.evaluated_depsgraph_get()
bpy.context.view_layer.layer_collection.children['UE'].hide_viewport=False   # hidden pieces would export empty
groups=collections.defaultdict(list); src=0
for o in list(D):
    if o.type!='MESH' or o.hide_render or o.name=='StudioFloor' or o.name.startswith('SM_'): continue
    g=region(o)
    if g is None: print('skip',o.name); continue
    e=o.evaluated_get(dg); me=bpy.data.meshes.new_from_object(e,preserve_all_data_layers=True,depsgraph=dg)
    if not len(me.polygons): continue
    me.calc_loop_triangles(); src+=len(me.loop_triangles)
    T=RZ@frame(g).inverted()@o.matrix_world if g!='SteeringWheel' else frame(g).inverted()@o.matrix_world
    nl=len(me.loops)
    N=np.empty(nl*3,dtype=np.float32); me.corner_normals.foreach_get('vector',N); N=N.reshape(-1,3)
    R=np.array(T.to_3x3().inverted().transposed()); N=N@R.T; N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
    me.transform(T); me.update()
    # box pattern UV in metres (one repeat per metre, the material scales it)
    co=np.empty(len(me.vertices)*3,dtype=np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
    vi=np.empty(nl,dtype=np.int32); me.loops.foreach_get('vertex_index',vi)
    np_=len(me.polygons); pn=np.empty(np_*3,dtype=np.float32); me.polygons.foreach_get('normal',pn); pn=np.abs(pn.reshape(-1,3))
    tot=np.empty(np_,dtype=np.int32); me.polygons.foreach_get('loop_total',tot)
    ax=np.repeat(pn.argmax(1),tot); p=co[vi]
    box=np.where((ax==0)[:,None],p[:,[1,2]],np.where((ax==1)[:,None],p[:,[0,2]],p[:,[0,1]]))
    main=box.copy()
    mi=np.empty(np_,dtype=np.int32); me.polygons.foreach_get('material_index',mi); mi=np.repeat(mi,tot)
    for i,m in enumerate(me.materials):
        u=picture_uv(m)
        if u and u in me.uv_layers:
            a=np.empty(nl*2,dtype=np.float32); me.uv_layers[u].data.foreach_get('uv',a); a=a.reshape(-1,2); s=mi==i; main[s]=a[s]
        elif u: print('!! missing uv',o.name,u)
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    for nme,a in(('main',main),('box',box)):
        l=me.uv_layers.new(name=nme); l.data.foreach_set('uv',a.astype(np.float32).ravel())
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    me.normals_split_custom_set(N.tolist())
    n=bpy.data.objects.new('tmp_'+o.name,me); col.objects.link(n); groups[g].append(n)
def join(objs,name):
    with bpy.context.temp_override(active_object=objs[0],object=objs[0],selected_objects=objs,selected_editable_objects=objs):
        if len(objs)>1: bpy.ops.object.join()
    objs[0].name=name; objs[0].data.name=name; return objs[0]
def only(o,keep):
    """Remove faces whose material is not in the wanted set, then the empty slots."""
    import bmesh
    me=o.data; names=[m.name for m in me.materials]; bm=bmesh.new(); bm.from_mesh(me)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if (names[f.material_index] in GLASS)!=keep],context='FACES'); bm.to_mesh(me); bm.free()
info={}; made=[]
for g,objs in groups.items():
    o=join(objs,'SM_'+g); mats={m.name for m in o.data.materials if m}
    if mats&GLASS:
        k=o.copy(); k.data=o.data.copy(); k.name=k.data.name='SM_'+g+'_Glass'; col.objects.link(k)
        only(k,True); only(o,False); made+=[(g,k)]
    made.append((g,o))
tot=0
for g,o in made:
    me=o.data; mi=np.empty(len(me.polygons),dtype=np.int32); me.polygons.foreach_get('material_index',mi)
    used=sorted(set(mi.tolist())); ms=[me.materials[i] for i in used]; me.materials.clear()
    for m in ms: me.materials.append(m)
    me.polygons.foreach_set('material_index',np.searchsorted(used,mi).astype(np.int32)); me.update(); me.calc_loop_triangles(); t=len(me.loop_triangles); tot+=t
    b=np.array([v.co[:] for v in me.vertices]); F=RZ@frame(g) if g!='SteeringWheel' else RZ@frame(g)
    info[o.name]=dict(group=g,tris=t,materials=[m.name for m in me.materials],min=b.min(0).round(4).tolist(),max=b.max(0).round(4).tolist(),
      pivot=[round(x,6) for x in (RZ@frame(g)).translation],
      basis=[[round(x,6) for x in r] for r in (RZ@frame(g)).to_3x3()] if g=='SteeringWheel' else None)
    print(o.name,t,len(me.materials),info[o.name]['pivot'],info[o.name]['min'],info[o.name]['max'])
print('triangles in',src,'out',tot)
import addon_utils; addon_utils.enable('io_scene_fbx')
for o in bpy.context.view_layer.objects: o.select_set(False)
for _,o in made:
    o.select_set(True)
    bpy.ops.export_scene.fbx(filepath=OUT+'\\'+o.name+'.fbx',use_selection=True,object_types={'MESH'},use_mesh_modifiers=False,mesh_smooth_type='OFF',use_tspace=False,add_leaf_bones=False,bake_anim=False,path_mode='STRIP')
    o.select_set(False); assert os.path.getsize(OUT+'\\'+o.name+'.fbx')>30000,('empty export',o.name)
col.hide_render=True; bpy.context.view_layer.layer_collection.children['UE'].hide_viewport=True
bpy.ops.wm.save_mainfile(); print('saved',bpy.data.filepath)
json.dump(info,open(ROOT+r'\unreal\parts.json','w'),indent=1)
