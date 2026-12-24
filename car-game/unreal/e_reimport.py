"""Bring changed pieces in again. Needs NAMES."""
import os, unreal, json
R=os.environ['CARGAME_DIR']+r'\unreal'; at=unreal.AssetToolsHelpers.get_asset_tools(); info=json.load(open(R+r'\parts.json'))
for n in NAMES:
    m=unreal.load_asset('/Game/BMW/Meshes/'+n); old={str(s.material_slot_name):s.material_interface for s in m.static_materials}
    o=unreal.FbxImportUI(); o.import_mesh=True; o.import_as_skeletal=False; o.import_materials=False; o.import_textures=False; o.mesh_type_to_import=unreal.FBXImportType.FBXIT_STATIC_MESH; d=o.static_mesh_import_data
    d.combine_meshes=True; d.generate_lightmap_u_vs=False; d.auto_generate_collision=False; d.build_nanite=not n.endswith('_Glass'); d.normal_import_method=unreal.FBXNormalImportMethod.FBXNIM_IMPORT_NORMALS; d.remove_degenerates=False
    t=unreal.AssetImportTask(); t.filename=R+'\\fbx\\'+n+'.fbx'; t.destination_path='/Game/BMW/Meshes'; t.automated=True; t.replace_existing=True; t.options=o; at.import_asset_tasks([t])
    m=unreal.load_asset('/Game/BMW/Meshes/'+n)
    b=m.get_bounding_box(); v=info[n]; assert abs(b.max.x-100*v['max'][0])<.1 and abs(b.max.y+100*v['min'][1])<.1,('not updated',n,b.max)
    for j,s in enumerate(m.static_materials): m.set_material(j,unreal.load_asset('/Game/BMW/Materials/'+str(s.material_slot_name)))
    print(n,m.get_num_triangles(0),[s.material_interface.get_name() for s in m.static_materials][:5],m.get_bounding_box().max.y)
