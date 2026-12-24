"""Base materials. Pattern coordinates are in metres, so 'Tile' = repeats per metre."""
import unreal
mel=unreal.MaterialEditingLibrary; at=unreal.AssetToolsHelpers.get_asset_tools(); E=unreal.EditorAssetLibrary
P=unreal.MaterialProperty; ST=unreal.MaterialSamplerType; DIR='/Game/BMW/Materials'
def T(n): return unreal.load_asset('/Game/BMW/Textures/'+n)
NAMES={P.MP_BASE_COLOR:'BaseColor',P.MP_METALLIC:'Metallic',P.MP_ROUGHNESS:'Roughness',P.MP_EMISSIVE_COLOR:'EmissiveColor',P.MP_NORMAL:'Normal',P.MP_OPACITY_MASK:'OpacityMask'}
class M:
    def __init__(s,name,shading=unreal.MaterialShadingModel.MSM_CLEAR_COAT,blend=None,two=False):
        p=DIR+'/'+name
        if E.does_asset_exist(p): s.m=unreal.load_asset(p); mel.delete_all_material_expressions(s.m)
        else: s.m=at.create_asset(name,DIR,unreal.Material,unreal.MaterialFactoryNew())
        s.m.set_editor_property('shading_model',shading); s.m.set_editor_property('two_sided',two)
        if blend: s.m.set_editor_property('blend_mode',blend)
        else: s.m.set_editor_property('used_with_nanite',True)
        s.y=0; s.mk=None; coat=shading==unreal.MaterialShadingModel.MSM_CLEAR_COAT; s.m.set_editor_property('use_material_attributes',coat)
        if coat: s.mk=s.e('MakeMaterialAttributes'); assert mel.connect_material_property(s.mk,'',P.MP_MATERIAL_ATTRIBUTES)
    def e(s,c,**k):
        x=mel.create_material_expression(s.m,getattr(unreal,'MaterialExpression'+c),-900,s.y); s.y+=140
        for a,b in k.items(): x.set_editor_property(a,b)
        return x
    def num(s,n,v): return s.e('ScalarParameter',parameter_name=n,default_value=v)
    def col(s,n,v): return s.e('VectorParameter',parameter_name=n,default_value=unreal.LinearColor(*v,1))
    def uv(s,i=0): return s.e('TextureCoordinate',coordinate_index=i)
    def tex(s,n,t,st,uv=None):
        x=s.e('TextureSampleParameter2D',parameter_name=n,texture=T(t),sampler_type=st)
        if uv: mel.connect_material_expressions(uv,'',x,'UVs')
        return x
    def op(s,c,a,b):
        x=s.e(c); mel.connect_material_expressions(a,'',x,'A'); mel.connect_material_expressions(b,'',x,'B'); return x
    def code(s,src,n=3,**inp):
        x=s.e('Custom',code=src,output_type=getattr(unreal.CustomMaterialOutputType,'CMOT_FLOAT%d'%n)); L=[]
        for k in inp: c=unreal.CustomInput(); c.set_editor_property('input_name',k); L.append(c)
        x.set_editor_property('inputs',L)
        for k,v in inp.items():
            v=v if isinstance(v,tuple) else (v,''); assert mel.connect_material_expressions(v[0],v[1],x,k),(k,)
        return x
    def out(s,x,p,pin=''):
        if s.mk:
            k=NAMES.get(p,p); assert mel.connect_material_expressions(x,pin,s.mk,k),(k,mel.get_material_expression_input_names(s.mk)); return
        assert mel.connect_material_property(x,pin,p),p
    def surf(s,c=(.1,.1,.1),me=0,ro=.5,cc=0,cr=.03,color=True):
        if color: s.out(s.col('Color',c),P.MP_BASE_COLOR)
        s.out(s.num('Metallic',me),P.MP_METALLIC); s.out(s.num('Roughness',ro),P.MP_ROUGHNESS)
        if s.mk: s.out(s.num('Coat',cc),'ClearCoat'); s.out(s.num('CoatRoughness',cr),'ClearCoatRoughness')
    def glow(s): s.out(s.op('Multiply',s.col('GlowColor',(1,1,1)),s.num('Glow',0)),P.MP_EMISSIVE_COLOR)
    def bump(s,t,tile,k,uv=0):
        x=s.tex('Bump',t,ST.SAMPLERTYPE_NORMAL,s.op('Multiply',s.uv(uv),s.num('Tile',tile)))
        s.out(s.code('return normalize(float3(N.xy*K,max(N.z,0.05)));',N=(x,'RGB'),K=s.num('BumpStrength',k)),P.MP_NORMAL)
    def done(s): mel.recompile_material(s.m); print(s.m.get_name(),'ok')
m=M('MM_Solid'); m.surf(); m.glow(); m.bump('T_Fuzz_N',20,0); m.done()
m=M('MM_Plain',unreal.MaterialShadingModel.MSM_DEFAULT_LIT); m.surf(); m.glow(); m.bump('T_Fuzz_N',20,0); m.done()
m=M('MM_Picture'); m.surf(color=False); x=m.tex('Picture','T_roundel',ST.SAMPLERTYPE_COLOR)
m.out(m.code('return C*K;',C=(x,'RGB'),K=m.num('PictureColor',1)),P.MP_BASE_COLOR); m.out(m.code('return C*K;',C=(x,'RGB'),K=m.num('Glow',0)),P.MP_EMISSIVE_COLOR)
m.out(x,P.MP_OPACITY_MASK,'A'); m.done()
m=M('MM_Carbon'); m.surf(color=False,me=.35,ro=.38,cc=1); x=m.tex('Weave','T_Carbon',ST.SAMPLERTYPE_LINEAR_COLOR,m.op('Multiply',m.uv(),m.num('Tile',62.5)))
m.out(m.code('return C*K;',C=(x,'RGB'),K=m.num('WeaveBrightness',1/16)),P.MP_BASE_COLOR); m.done()
m=M('MM_Disc',unreal.MaterialShadingModel.MSM_DEFAULT_LIT); u=m.uv(1)
c=m.tex('Cells','T_Cells',ST.SAMPLERTYPE_MASKS,m.op('Multiply',u,m.num('Tile',330/32)))
r=m.tex('Rings','T_Rings',ST.SAMPLERTYPE_MASKS,m.code('return float2(length(float2(U.x,1-U.y))*0.44,0.5);',2,U=u))
m.out(m.code('return (0.13+0.08*C.r)*lerp(0.7,1.15,saturate((R.r-0.3)/0.4));',C=(c,'RGB'),R=(r,'RGB')),P.MP_BASE_COLOR)
m.out(m.code('return lerp(0.24,0.42,R.r);',1,R=(r,'RGB')),P.MP_ROUGHNESS); m.out(m.num('Metallic',.55),P.MP_METALLIC); m.done()
m=M('MM_TyreSide',unreal.MaterialShadingModel.MSM_DEFAULT_LIT)
h=m.tex('Letters','T_tyre_front',ST.SAMPLERTYPE_MASKS); n=m.tex('LettersN','T_tyre_front_N',ST.SAMPLERTYPE_NORMAL)
m.out(m.code('return lerp(float3(.017,.017,.0175),float3(.034,.034,.035),saturate((H.r-.45)/.4));',H=(h,'RGB')),P.MP_BASE_COLOR)
m.out(m.code('return lerp(.66,.42,saturate((H.r-.42)/.48));',1,H=(h,'RGB')),P.MP_ROUGHNESS); m.out(n,P.MP_NORMAL,'RGB'); m.done()
m=M('MM_Speaker',unreal.MaterialShadingModel.MSM_DEFAULT_LIT); h=m.tex('Holes','T_Holes',ST.SAMPLERTYPE_MASKS,m.op('Multiply',m.uv(1),m.num('Tile',330/32)))
m.out(m.code('return lerp(0.002,0.06,H.r);',H=(h,'RGB')),P.MP_BASE_COLOR); m.out(m.num('Metallic',.6),P.MP_METALLIC); m.out(m.num('Roughness',.4),P.MP_ROUGHNESS); m.done()
m=M('MM_Lens'); m.surf((.015,.02,.028),0,.04,1,0); f=m.e('Fresnel',exponent=1.0,base_reflect_fraction=0.0)
m.out(m.code('float w=0.5+0.5*sin(U.x*3000); return float3(.62,.8,1)*G*lerp(.75,.02,saturate(F/.55))*(w*.7+.35);',U=m.uv(1),F=f,G=m.num('Glow',1)),P.MP_EMISSIVE_COLOR); m.done()
m=M('MM_Glass',unreal.MaterialShadingModel.MSM_THIN_TRANSLUCENT,unreal.BlendMode.BLEND_TRANSLUCENT,True)
m.m.set_editor_property('translucency_lighting_mode',unreal.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
m.out(m.col('Color',(0,0,0)),P.MP_BASE_COLOR); m.out(m.num('Roughness',.02),P.MP_ROUGHNESS); m.out(m.num('Specular',.5),P.MP_SPECULAR); m.out(m.num('Opacity',0),P.MP_OPACITY)
t=m.e('ThinTranslucentMaterialOutput'); print('glass link',mel.connect_material_expressions(m.col('Tint',(.8,.834,.817)),'',t,'TransmittanceColor')); m.done()
