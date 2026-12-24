"""Import pictures and car pieces into /Game/BMW."""
import unreal, json, os
R=os.environ['CARGAME_DIR']+r'\unreal'; at=unreal.AssetToolsHelpers.get_asset_tools(); E=unreal.EditorAssetLibrary
def task(f,dest,opt=None):
    t=unreal.AssetImportTask(); t.filename=f; t.destination_path=dest; t.automated=True; t.replace_existing=True; t.save=False
    if opt: t.options=opt
    return t
tx=[task(R+'\\textures\\'+f,'/Game/BMW/Textures') for f in sorted(os.listdir(R+r'\textures')) if f.endswith('.png')]
at.import_asset_tasks(tx)
COL={'T_audio','T_climate','T_cluster','T_display','T_m_logo','T_plate','T_roundel','T_seat_badge','T_start'}
for t in tx:
    n=os.path.basename(t.filename)[:-4]; a=unreal.load_asset('/Game/BMW/Textures/'+n)
    C=unreal.TextureCompressionSettings
    a.set_editor_property('srgb',n in COL)
    a.set_editor_property('compression_settings',C.TC_NORMALMAP if n.endswith('_N') else (C.TC_BC7 if n in COL or n=='T_Carbon' else C.TC_MASKS))
    if n in('T_m_logo','T_seat_badge','T_roundel'):
        a.set_editor_property('address_x',unreal.TextureAddress.TA_CLAMP); a.set_editor_property('address_y',unreal.TextureAddress.TA_CLAMP)
    if n in COL: a.set_editor_property('lod_group',unreal.TextureGroup.TEXTUREGROUP_UI if n in('T_cluster','T_display') else unreal.TextureGroup.TEXTUREGROUP_WORLD); a.set_editor_property('mip_gen_settings',unreal.TextureMipGenSettings.TMGS_SHARPEN2)
    print(n,a.blueprint_get_size_x(),a.blueprint_get_size_y())
info=json.load(open(R+r'\parts.json')); ms=[]
for n in info:
    o=unreal.FbxImportUI(); o.import_mesh=True; o.import_as_skeletal=False; o.import_materials=False; o.import_textures=False; o.import_animations=False
    o.mesh_type_to_import=unreal.FBXImportType.FBXIT_STATIC_MESH; d=o.static_mesh_import_data
    d.combine_meshes=True; d.generate_lightmap_u_vs=False; d.auto_generate_collision=False; d.build_nanite=not n.endswith('_Glass')
    d.normal_import_method=unreal.FBXNormalImportMethod.FBXNIM_IMPORT_NORMALS; d.remove_degenerates=False
    ms.append(task(R+'\\fbx\\'+n+'.fbx','/Game/BMW/Meshes',o))
at.import_asset_tasks(ms)
SM=unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
for n,v in info.items():
    m=unreal.load_asset('/Game/BMW/Meshes/'+n)
    b=m.get_bounding_box(); L=lambda p:[round(p.x,1),round(p.y,1),round(p.z,1)]
    print(n,'verts',SM.get_number_verts(m,0),'uv',SM.get_num_uv_channels(m,0),L(b.min),L(b.max),'want x',[round(100*v['min'][0],1),round(100*v['max'][0],1)],'y',[round(-100*v['max'][1],1),round(-100*v['min'][1],1)],'z',[round(100*v['min'][2],1),round(100*v['max'][2],1)],[str(s.material_slot_name) for s in m.static_materials][:4])
