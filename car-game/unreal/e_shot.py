"""look(name): put the window's camera there. snap(name,file): picture of the live view."""
import unreal
_c=unreal.load_class(None,'/Script/UnrealEd.EditorPerformanceSettings'); p=unreal.get_default_object(_c); p.set_editor_property('bThrottleCPUWhenNotForeground',False)   # memory only
def cam(n):
    A=unreal.get_editor_subsystem(unreal.EditorActorSubsystem); return [a for a in A.get_all_level_actors() if a.get_actor_label()=='ST_Cam_'+n][0]
def look(n):
    LS=unreal.get_editor_subsystem(unreal.LevelEditorSubsystem); LS.pilot_level_actor(cam(n)); LS.editor_set_game_view(True); unreal.get_editor_subsystem(unreal.EditorActorSubsystem).select_nothing()
def snap(n,f,w=1280,h=720):
    look(n); return unreal.AutomationLibrary.take_high_res_screenshot(w,h,f,camera=cam(n),delay=1.5,force_game_view=True)
print('ready')
