"""Reflections use a simpler stand-in of each piece: keep enough triangles in it. Needs PIECES."""
import unreal
S=unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
for n,k in PIECES:
    m=unreal.load_asset('/Game/BMW/Meshes/'+n); s=S.get_nanite_settings(m); s.set_editor_property('fallback_target',unreal.NaniteFallbackTarget.PERCENT_TRIANGLES); s.set_editor_property('fallback_percent_triangles',k)
    S.set_nanite_settings(m,s,True); print(n,m.get_num_triangles(0) if hasattr(m,'get_num_triangles') else '',S.get_number_verts(m,0))
    unreal.EditorAssetLibrary.save_loaded_asset(m)
