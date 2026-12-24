"""Look: closer to the Blender picture."""
import unreal
A=unreal.get_editor_subsystem(unreal.EditorActorSubsystem); mel=unreal.MaterialEditingLibrary
p=[a for a in A.get_all_level_actors() if a.get_actor_label()=='ST_Look'][0]; q=p.settings
def st(k,v): q.set_editor_property('override_'+k,True); q.set_editor_property(k,v)
st('film_slope',.84); st('film_toe',.52); st('film_shoulder',.32); st('bloom_intensity',.25); st('auto_exposure_bias',0.0); st('color_saturation',unreal.Vector4(1.1,1.1,1.1,1))
st('lumen_ray_lighting_mode',unreal.LumenRayLightingModeOverride.HIT_LIGHTING_FOR_REFLECTIONS)
p.set_editor_property('settings',q)
def mi(n,**k):
    i=unreal.load_asset('/Game/BMW/Materials/'+n)
    for a,b in k.items():
        if isinstance(b,tuple): mel.set_material_instance_vector_parameter_value(i,a,unreal.LinearColor(*b,1))
        else: mel.set_material_instance_scalar_parameter_value(i,a,b)
    mel.update_material_instance(i)
mi('M_DaylightYellow',GlowColor=(1,.66,.24),Glow=8.0); mi('M_TailTube',GlowColor=(1,.045,.05),Glow=6.0)
print('tuned')
unreal.EditorAssetLibrary.save_directory('/Game',only_if_is_dirty=True,recursive=True); unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).save_current_level()
