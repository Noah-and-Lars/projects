"""pose(doors=0..1, steer=deg, roll=deg, hand=deg): move the car in the level. cabin(on): inside lights."""
import unreal
def parts():
    A=unreal.get_editor_subsystem(unreal.EditorActorSubsystem); b=[a for a in A.get_all_level_actors() if a.get_actor_label()=='BMW'][0]
    return b,{c.get_name().replace('_GEN_VARIABLE',''):c for c in b.get_components_by_class(unreal.SceneComponent)}
def pose(doors=0,steer=0,roll=0,hand=0):
    b,C=parts(); Y=lambda y:unreal.Rotator(roll=0,pitch=0,yaw=y)
    C['Door_L'].set_relative_rotation(Y(62*doors),False,False); C['Door_R'].set_relative_rotation(Y(-62*doors),False,False)
    for k in('FL','FR'): C['Hub_'+k].set_relative_rotation(Y(steer),False,False)
    for k in('FL','FR','RL','RR'): C['Wheel_'+k].set_relative_rotation(unreal.Rotator(roll=0,pitch=-roll,yaw=0),False,False)
    s=C['SteeringWheel']
    if not hasattr(unreal,'_sw0'): unreal._sw0=s.get_editor_property('relative_rotation').copy()
    s.set_relative_rotation(unreal.MathLibrary.compose_rotators(Y(hand),unreal._sw0),False,False); return C
def cabin(on):
    for a in unreal.get_editor_subsystem(unreal.EditorActorSubsystem).get_all_level_actors():
        if a.get_actor_label() in('ST_CabinTop','ST_CabinDoor'): a.rect_light_component.set_visibility(on)
