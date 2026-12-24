"""One material per Blender material, with the same numbers, put on the right parts."""
import os, unreal, json
mel=unreal.MaterialEditingLibrary; at=unreal.AssetToolsHelpers.get_asset_tools(); E=unreal.EditorAssetLibrary; DIR='/Game/BMW/Materials'
def T(n): return unreal.load_asset('/Game/BMW/Textures/'+n)
def I(name,parent,tex={},masked=False,**k):
    p=f'{DIR}/{name}'; i=unreal.load_asset(p) if E.does_asset_exist(p) else at.create_asset(name,DIR,unreal.MaterialInstanceConstant,unreal.MaterialInstanceConstantFactoryNew())
    mel.set_material_instance_parent(i,unreal.load_asset(DIR+'/'+parent))
    for a,b in k.items():
        ok=mel.set_material_instance_vector_parameter_value(i,a,unreal.LinearColor(*b,1)) if isinstance(b,tuple) else mel.set_material_instance_scalar_parameter_value(i,a,b)
    for a,b in tex.items(): mel.set_material_instance_texture_parameter_value(i,a,T(b))
    if masked:
        o=i.get_editor_property('base_property_overrides'); o.set_editor_property('override_blend_mode',True); o.set_editor_property('blend_mode',unreal.BlendMode.BLEND_MASKED)
        o.set_editor_property('override_opacity_mask_clip_value',True); o.set_editor_property('opacity_mask_clip_value',.4); i.set_editor_property('base_property_overrides',o)
    mel.update_material_instance(i)
def S(n,c,me,ro,cc=0,cr=.03,**k): I(n,'MM_Solid' if cc else 'MM_Plain',k.pop('tex',{}),Color=c,Metallic=me,Roughness=ro,**(dict(Coat=cc,CoatRoughness=cr) if cc else {}),**k)
G=lambda t,s,k:dict(tex={'Bump':t},Tile=s/32,BumpStrength=k)
S('M_Paint',(.155,.168,.18),.9,.34,1,.12)
S('M_Alcantara',(.024,.024,.026),0,.95,**G('T_Fuzz_N',1500,.36)); S('M_Carpet',(.017,.017,.018),0,1,**G('T_Fuzz_N',700,1.2))
S('M_Leather',(.014,.014,.015),0,.55,**G('T_Fuzz_N',350,.07)); S('M_LeatherBlack',(.017,.017,.0175),0,.46,**G('T_Grain_N',1150,.24)); S('M_SoftPlastic',(.018,.018,.0185),0,.62,**G('T_Grain_N',1500,.18))
S('M_Tyre',(.018,.018,.0185),0,.68,**G('T_Fuzz_N',420,.084)); S('M_TailRed',(.34,.004,.003),.35,.18,1,**G('T_Prism_N',260,.25))
S('M_Belt',(.013,.013,.014),0,.75); S('M_BlackPlastic',(.012,.012,.013),0,.42); S('M_Caliper',(.42,.004,.004),0,.28,1,.06); S('M_Chrome',(.8,.8,.82),1,.06)
S('M_DarkMetal',(.12,.12,.125),.9,.4); S('M_DiscDark',(.09,.09,.095),.8,.5); S('M_Exhaust',(.3,.285,.28),1,.2); S('M_GlossBlack',(.008,.008,.009),0,.12,1); S('M_Knurl',(.42,.42,.43),1,.25)
S('M_LaserBlue',(.01,.1,.55),.3,.2,1); S('M_M_Darkblue',(.01,.03,.16),0,.3,1); S('M_M_Lightblue',(.03,.25,.62),0,.3,1); S('M_MatteBlack',(.008,.008,.008),0,.8); S('M_Mirror',(.85,.87,.88),1,.01)
S('M_Plate',(.02,.02,.021),0,.35); S('M_RedAccent',(.55,.008,.006),0,.3,1); S('M_RedKey',(.5,.01,.008),0,.35,.6,.1); S('M_Reflector',(.42,.004,.004),.2,.15,1); S('M_Rim',(.1,.1,.105),.9,.28,.6,.06)
S('M_Satin',(.3,.3,.31),1,.32); S('M_Silver',(.6,.6,.62),1,.25); S('M_Stitch',(.55,.012,.01),0,.6); S('M_StitchGrey',(.25,.25,.26),0,.6)
S('M_DaylightYellow',(1,.75,.25),0,.3,GlowColor=(1,.66,.24),Glow=8.0); S('M_TailBar',(.6,.004,.003),0,.25,1,GlowColor=(1,.004,.002),Glow=.9); S('M_TailTube',(.6,.004,.003),0,.2,1,GlowColor=(1,.045,.05),Glow=6.0)
def Pic(n,t,ro,cr=.02,cc=1,pc=1,glow=0,masked=False): I(n,'MM_Picture',{'Picture':'T_'+t},masked,Metallic=0,Roughness=ro,Coat=cc,CoatRoughness=cr,PictureColor=pc,Glow=glow)
Pic('M_Badge','roundel',.3); Pic('M_BadgeUV','roundel',.25); Pic('M_MLogo','m_logo',.3,.03,masked=True); Pic('M_SeatBadge','seat_badge',.4,.03,glow=.9,masked=True); Pic('M_PlateText','plate',.3,.1,.6)
Pic('M_PanelAudio','audio',.25,pc=0,glow=.6); Pic('M_PanelClimate','climate',.2,pc=0,glow=.7); Pic('M_ScreenCluster','cluster',.08,pc=0,glow=1.5); Pic('M_ScreenCentre','display',.08,pc=0,glow=1.5); Pic('M_StartButton','start',.3,pc=0,glow=.35)
I('M_Carbon','MM_Carbon'); I('M_Steel_Disc','MM_Disc'); I('M_SpeakerMesh','MM_Speaker'); I('M_BeamLens','MM_Lens')
for s in('front','rear'): I('M_TyreSide_'+s,'MM_TyreSide',{'Letters':'T_tyre_'+s,'LettersN':f'T_tyre_{s}_N'})
for n,t in(('M_Window',(.8,.834,.817)),('M_WindowDark',(.336,.357,.353)),('M_LampCover',(.97,.97,.97)),('M_TailCover',(.8,.44,.4))): I(n,'MM_Glass',Tint=t)
miss=[]
for n,v in json.load(open(os.environ['CARGAME_DIR']+r'\unreal\parts.json')).items():
    m=unreal.load_asset('/Game/BMW/Meshes/'+n)
    for j,s in enumerate(m.static_materials):
        a=DIR+'/'+str(s.material_slot_name)
        if E.does_asset_exist(a): m.set_material(j,unreal.load_asset(a))
        else: miss.append((n,str(s.material_slot_name)))
E.save_directory('/Game',only_if_is_dirty=True,recursive=True); print('missing',miss)
i=unreal.load_asset('/Game/Studio/MI_StudioFloor')
if i:
    mel.set_material_instance_parent(i,unreal.load_asset(DIR+'/MM_Plain')); mel.set_material_instance_vector_parameter_value(i,'Color',unreal.LinearColor(.055,.057,.06,1)); mel.set_material_instance_scalar_parameter_value(i,'Metallic',0); mel.set_material_instance_scalar_parameter_value(i,'Roughness',.2); mel.update_material_instance(i)
for n in('T_tyre_front','T_tyre_front_N','T_tyre_rear','T_tyre_rear_N'):   # small lettering stays sharp
    t=T(n); t.set_editor_property('never_stream',True); E.save_loaded_asset(t)
