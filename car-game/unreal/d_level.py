"""L_Drive: 2 km x 2 km of flat asphalt, late sun, cones, barriers, the BMW at the start of the strip."""
import unreal, random
E=unreal.EditorAssetLibrary; A=unreal.get_editor_subsystem(unreal.EditorActorSubsystem); LS=unreal.get_editor_subsystem(unreal.LevelEditorSubsystem); L='/Game/Drive/L_Drive'
if E.does_asset_exist(L): LS.load_level(L)
else: LS.new_level(L)
for a in A.get_all_level_actors(): 
    if a.get_actor_label().startswith('DR_'): A.destroy_actor(a)
def put(cls,n,x=0,y=0,z=0,r=(0,0,0)): a=A.spawn_actor_from_class(cls,unreal.Vector(x,y,z),unreal.Rotator(roll=r[0],pitch=r[1],yaw=r[2])); a.set_actor_label('DR_'+n); return a
def mesh(n,m,mat,x,y,z,s,yaw=0,phys=False):
    a=put(unreal.StaticMeshActor,n,x,y,z,(0,0,yaw)); c=a.static_mesh_component; c.set_static_mesh(unreal.load_asset(m)); c.set_material(0,unreal.load_asset(mat)); a.set_actor_scale3d(unreal.Vector(*s))
    if phys: c.set_mobility(unreal.ComponentMobility.MOVABLE); c.set_collision_profile_name('PhysicsActor'); c.set_simulate_physics(True); c.set_mass_override_in_kg('None',3.5,True)
    return a
CU='/Engine/BasicShapes/Cube'; CO='/Engine/BasicShapes/Cone'
for i in range(8):
    for j in range(8): mesh('Ground_%d%d'%(i,j),CU,'/Game/Drive/M_Asphalt',(i*250-625)*100,(j*250-875)*100,-50,(250,250,1))
mesh('Fields','/Engine/BasicShapes/Plane','/Game/Drive/M_Grass',50000,0,-40,(40000,40000,1))
random.seed(8)
import math
for k in range(46):
    a=k/46*math.tau+random.uniform(-.05,.05); d=random.uniform(3200,5600); w=random.uniform(700,1500); mesh('Hill_%d'%k,'/Engine/BasicShapes/Sphere','/Game/Drive/M_Grass',math.cos(a)*d*100,math.sin(a)*d*100,-6000,(w,w*random.uniform(.5,.9),random.uniform(230,520)),math.degrees(a)+90+random.uniform(-25,25))
sun=put(unreal.DirectionalLight,'Sun',0,0,500,(0,-34,-128)); c=sun.light_component; c.set_mobility(unreal.ComponentMobility.MOVABLE); c.set_intensity(9.0); c.set_light_color(unreal.LinearColor(1,.96,.93,1),False); c.set_editor_property('atmosphere_sun_light',True); c.set_editor_property('light_source_angle',.6)
put(unreal.SkyAtmosphere,'Sky'); s=put(unreal.SkyLight,'SkyLight'); s.light_component.set_mobility(unreal.ComponentMobility.MOVABLE); s.light_component.set_editor_property('real_time_capture',True)
f=put(unreal.ExponentialHeightFog,'Haze',0,0,-100); f.component.set_editor_property('fog_density',.006); put(unreal.VolumetricCloud,'Clouds')
p=put(unreal.PostProcessVolume,'Look'); p.set_editor_property('unbound',True); q=p.settings
def st(k,v): q.set_editor_property('override_'+k,True); q.set_editor_property(k,v)
st('auto_exposure_method',unreal.AutoExposureMethod.AEM_HISTOGRAM); st('auto_exposure_min_brightness',.7); st('auto_exposure_max_brightness',4.0); st('auto_exposure_bias',-.15); st('auto_exposure_speed_up',5.0)
st('local_exposure_shadow_contrast_scale',.75); st('local_exposure_highlight_contrast_scale',.85); st('white_temp',5900.0); st('motion_blur_amount',.35); st('motion_blur_max',3.0); st('bloom_intensity',.35); st('vignette_intensity',.25); p.set_editor_property('settings',q)
def cone(n,x,y): mesh('Cone_'+n,CO,'/Game/Drive/M_Cone',x*100,y*100,26,(.32,.32,.5),0,True)
for k in range(9): cone('slalom%d'%k,120+k*22,-30)
for n,(x,y) in enumerate(((60,70),(180,70))): cone('mid%d'%n,x,y)
for k in range(6): cone('gate%d'%k,300+(k//2)*3,-3.2 if k%2 else 3.2) if False else None
for k in range(16): mesh('Barrier_%d'%k,CU,'/Game/Drive/M_Barrier',(60+k*4.1)*100,-6000,45,(4,.6,.9))
for k in range(6): mesh('Block_%d'%k,CU,'/Game/Drive/M_Barrier',12500,(-45-k*2.6)*100,60,(1.2,2.5,1.2))
car=put(unreal.load_class(None,'/Script/CarGame.BmwCar'),'BMW',0,0,76); ws=unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world().get_world_settings(); ws.set_editor_property('default_game_mode',unreal.load_class(None,'/Script/CarGame.CarGameMode'))
LS.save_current_level(); E.save_directory('/Game/Drive',only_if_is_dirty=True,recursive=True); print(len(A.get_all_level_actors()),'things in the level')
