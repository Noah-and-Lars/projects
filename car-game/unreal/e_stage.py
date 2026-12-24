"""L_Studio: the Blender studio again. Blender watts -> candela by /pi, so brightness matches 1:1."""
import os, unreal, json, math
E=unreal.EditorAssetLibrary; A=unreal.get_editor_subsystem(unreal.EditorActorSubsystem); LS=unreal.get_editor_subsystem(unreal.LevelEditorSubsystem); mel=unreal.MaterialEditingLibrary
at=unreal.AssetToolsHelpers.get_asset_tools(); D=json.load(open(os.environ['CARGAME_DIR']+r'\unreal\stage.json'))
if not E.does_asset_exist('/Game/Studio/SM_Studio'):
    o=unreal.FbxImportUI(); o.import_mesh=True; o.import_as_skeletal=False; o.import_materials=False; o.import_textures=False; o.mesh_type_to_import=unreal.FBXImportType.FBXIT_STATIC_MESH
    o.static_mesh_import_data.combine_meshes=True; o.static_mesh_import_data.normal_import_method=unreal.FBXNormalImportMethod.FBXNIM_IMPORT_NORMALS; o.static_mesh_import_data.auto_generate_collision=False
    t=unreal.AssetImportTask(); t.filename=os.environ['CARGAME_DIR']+r'\unreal\fbx\SM_Studio.fbx'; t.destination_path='/Game/Studio'; t.automated=True; t.options=o; at.import_asset_tasks([t])
    i=at.create_asset('MI_StudioFloor','/Game/Studio',unreal.MaterialInstanceConstant,unreal.MaterialInstanceConstantFactoryNew()); mel.set_material_instance_parent(i,unreal.load_asset('/Game/BMW/Materials/MM_Solid'))
    mel.set_material_instance_vector_parameter_value(i,'Color',unreal.LinearColor(.055,.057,.06,1)); mel.set_material_instance_scalar_parameter_value(i,'Roughness',.2); mel.update_material_instance(i)
    unreal.load_asset('/Game/Studio/SM_Studio').set_material(0,i)
if E.does_asset_exist('/Game/Studio/L_Studio'): LS.load_level('/Game/Studio/L_Studio')
else: LS.new_level('/Game/Studio/L_Studio')
for a in A.get_all_level_actors():
    if a.get_actor_label().startswith('ST_') or a.get_actor_label()=='BMW': A.destroy_actor(a)
V=lambda v:unreal.Vector(*v); R=lambda p:unreal.MathLibrary.make_rot_from_xz(V(p['fwd']),V(p['up']))
def put(cls,name,loc=(0,0,0),rot=None): a=A.spawn_actor_from_class(cls,V(loc),rot or unreal.Rotator()); a.set_actor_label(name); return a
f=A.spawn_actor_from_object(unreal.load_asset('/Game/Studio/SM_Studio'),unreal.Vector()); f.set_actor_label('ST_Floor')
car=A.spawn_actor_from_object(unreal.load_asset('/Game/BMW/BP_BMW'),unreal.Vector()); car.set_actor_label('BMW')
for n,l in D['lights'].items():
    a=put(unreal.RectLight,'ST_'+n,l['loc'],R(l)); c=a.rect_light_component; c.set_mobility(unreal.ComponentMobility.MOVABLE)
    c.set_editor_property('intensity_units',unreal.LightUnits.CANDELAS); c.set_intensity(l['watt']/math.pi); c.set_light_color(unreal.LinearColor(*l['color'],1),False)
    c.set_source_width(l['w']); c.set_source_height(l['h']); c.set_barn_door_length(0); c.set_attenuation_radius(3000); c.set_visibility(not l['cabin'])
s=put(unreal.SkyLight,'ST_Ambient'); c=s.light_component; c.set_mobility(unreal.ComponentMobility.MOVABLE); c.set_editor_property('source_type',unreal.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP); c.set_cubemap(unreal.load_asset('/Engine/EngineResources/GrayLightTextureCube')); c.set_intensity(.04)
p=put(unreal.PostProcessVolume,'ST_Look'); p.set_editor_property('unbound',True); q=p.settings
def st(k,v): q.set_editor_property('override_'+k,True); q.set_editor_property(k,v)
st('auto_exposure_method',unreal.AutoExposureMethod.AEM_MANUAL); st('auto_exposure_apply_physical_camera_exposure',False); st('auto_exposure_bias',0.0)
st('bloom_intensity',.2); st('vignette_intensity',0.0); st('motion_blur_amount',0.0); st('lumen_front_layer_translucency_reflections',True); st('lumen_reflection_quality',2.0); st('lumen_final_gather_quality',2.0)
p.set_editor_property('settings',q)
for n,k in D['cams'].items():
    a=put(unreal.CineCameraActor,'ST_Cam_'+n.replace('Cam_',''),k['loc'],R(k)); c=a.get_cine_camera_component(); b=c.filmback; b.sensor_width=36; b.sensor_height=20.25; c.set_editor_property('filmback',b)
    ls=c.lens_settings; ls.min_focal_length=10; ls.max_focal_length=200; ls.min_f_stop=1; ls.max_f_stop=22; c.set_editor_property('lens_settings',ls)
    c.set_editor_property('current_focal_length',k['lens']); c.set_editor_property('current_aperture',k['fstop']); fs=c.focus_settings; fs.manual_focus_distance=k['focus'] or 700; fs.focus_method=unreal.CameraFocusMethod.MANUAL if k['fstop']<22 else unreal.CameraFocusMethod.DISABLE; c.set_editor_property('focus_settings',fs)
LS.save_current_level(); E.save_directory('/Game',only_if_is_dirty=True,recursive=True); print(len(A.get_all_level_actors()),'actors')
