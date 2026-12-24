"""Average live frame time over 6 s in the open window; answer goes to unreal/speed.txt."""
import os, unreal, time
_s={'t':[],'a':time.time()}
def _f(dt):
    if time.time()-_s['a']>2: _s['t'].append(dt)
    if time.time()-_s['a']>8:
        unreal.unregister_slate_post_tick_callback(_s['h']); t=sorted(_s['t']); n=len(t)
        open(os.environ['CARGAME_DIR']+r'\unreal\speed.txt','w').write('%s pictures/s average, %.1f in the slowest 5%%, n=%d'%(round(n/sum(t),1),1/t[int(n*.95)],n))
LS=unreal.get_editor_subsystem(unreal.LevelEditorSubsystem); W=unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
print('viewport',unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_level_viewport_size() if hasattr(unreal.UnrealEditorSubsystem,'get_level_viewport_size') else '?')
unreal.SystemLibrary.execute_console_command(W,'t.MaxFPS 0'); unreal.SystemLibrary.execute_console_command(W,'r.VSync 0'); _s['h']=unreal.register_slate_post_tick_callback(_f)
