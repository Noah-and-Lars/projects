"""BP_BMW: all pieces hung on their turning points."""
import os, unreal, json
E=unreal.EditorAssetLibrary; at=unreal.AssetToolsHelpers.get_asset_tools(); info=json.load(open(os.environ['CARGAME_DIR']+r'\unreal\parts.json'))
p='/Game/BMW/BP_BMW'
if E.does_asset_exist(p): print('exists already'); raise SystemExit
f=unreal.BlueprintFactory(); f.set_editor_property('parent_class',unreal.Actor); bp=at.create_asset('BP_BMW','/Game/BMW',unreal.Blueprint,f)
S=unreal.get_engine_subsystem(unreal.SubobjectDataSubsystem); L=unreal.SubobjectDataBlueprintFunctionLibrary
hs=S.k2_gather_subobject_data_for_blueprint(bp); actor=hs[0]
def obj(h): return L.get_object(S.k2_find_subobject_data_from_handle(h))
def add(parent,cls,name):
    h,why=S.add_new_subobject(unreal.AddNewSubobjectParams(parent_handle=parent,new_class=cls,blueprint_context=bp)); assert L.is_handle_valid(h),why
    S.rename_subobject(h,unreal.Text(name)); return h
root=add(actor,unreal.SceneComponent,'Car'); H={}
def rot(b):
    if not b: return unreal.Rotator()
    c=lambda j:unreal.Vector(b[0][j],-b[1][j],b[2][j])
    return unreal.MathLibrary.make_rot_from_xz(c(0),c(2))     # flipping Y twice leaves the X and Z axes like this
order=sorted(info,key=lambda n:(n.endswith('_Glass'),not n.startswith('SM_Hub'),n))
for n in order:
    v=info[n]; g=v['group']; name=n[3:]; par=root; loc=unreal.Vector(v['pivot'][0]*100,-v['pivot'][1]*100,v['pivot'][2]*100)
    if n.endswith('_Glass'): par=H[g]; loc=unreal.Vector()
    if g.startswith('Wheel_'): par=H['Hub_'+g[-2:]]; loc=unreal.Vector()
    h=add(par,unreal.StaticMeshComponent,name); H[name]=h; c=obj(h)
    c.set_static_mesh(unreal.load_asset('/Game/BMW/Meshes/'+n)); c.set_editor_property('relative_location',loc); c.set_editor_property('relative_rotation',rot(v['basis'])); c.set_mobility(unreal.ComponentMobility.MOVABLE)
    if n.endswith('_Glass'): c.set_editor_property('cast_shadow',False)
unreal.BlueprintEditorLibrary.compile_blueprint(bp); E.save_directory('/Game/BMW',only_if_is_dirty=True,recursive=True); print('parts',list(H))
