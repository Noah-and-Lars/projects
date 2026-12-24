"""Drive materials: tyre smoke, skid marks, asphalt with painted lines, cones, barriers. Uses class M from e_masters.py."""
import unreal, zlib, struct, random, os, math
src=open(os.environ['CARGAME_DIR']+r'\scripts\unreal\e_masters.py').read(); exec(src[:src.index("m=M('MM_Solid')")])
unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).load_level('/Game/Studio/L_Studio')   # do not change materials that are on screen
DIR='/Game/Drive'; OUT=os.environ['CARGAME_DIR']+r'\unreal\textures_drive'; os.makedirs(OUT,exist_ok=True)
def puffs(path,S=128):
    """2x2 sheet of soft smoke puffs: cloud noise with a round falloff"""
    random.seed(5); W=2*S; px=bytearray(W*W)
    for q in range(4):
        G=[[random.random() for _ in range(33*33)] for _ in range(4)]
        def n(x,y,g):
            i,j=int(x),int(y); u,v=x-i,y-j; u=u*u*(3-2*u); v=v*v*(3-2*v); a=G[g]; k=j*33+i; return (a[k]*(1-u)+a[k+1]*u)*(1-v)+(a[k+33]*(1-u)+a[k+34]*u)*v
        for y in range(S):
            for x in range(S):
                X,Y=x/S,y/S; f=n(X*3,Y*3,0)*.5+n(X*7,Y*7,1)*.27+n(X*15,Y*15,2)*.15+n(X*31,Y*31,3)*.08
                r=math.hypot(X-.5,Y-.5)*2+(f-.5)*.75; a=max(0,1-r); a=min(1,a*1.5); a=a*a*(3-2*a)*(.45+.9*f); px[((q//2)*S+y)*W+(q%2)*S+x]=int(255*max(0,min(1,a)))
    raw=b''.join(b'\0'+bytes(px[y*W:(y+1)*W]) for y in range(W)); ch=lambda t,d:struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    open(path,'wb').write(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',W,W,8,0,0,0,0))+ch(b'IDAT',zlib.compress(raw,9))+ch(b'IEND',b''))
puffs(OUT+r'\T_Puff.png')
t=unreal.AssetImportTask(); t.filename=OUT+r'\T_Puff.png'; t.destination_path=DIR; t.automated=True; t.replace_existing=True; at.import_asset_tasks([t])
a=unreal.load_asset(DIR+'/T_Puff'); a.set_editor_property('srgb',False); a.set_editor_property('compression_settings',unreal.TextureCompressionSettings.TC_GRAYSCALE); E.save_loaded_asset(a)
_T=T
def T(n): return unreal.load_asset(DIR+'/'+n) if n=='T_Puff' else _T(n)
SM=unreal.MaterialShadingModel; BM=unreal.BlendMode
if not E.does_asset_exist(DIR+'/M_Smoke'):      # the game code holds on to these two: rebuilding them crashes Unreal. Use a new name to change them
    # smoke: instance data 0 = how thick, 1 = which puff
    m=M('M_Smoke',SM.MSM_DEFAULT_LIT,BM.BLEND_TRANSLUCENT,True); m.m.set_editor_property('used_with_instanced_static_meshes',True)
    m.m.set_editor_property('translucency_lighting_mode',unreal.TranslucencyLightingMode.TLM_VOLUMETRIC_NON_DIRECTIONAL)
    d0=m.e('PerInstanceCustomData',data_index=0); d1=m.e('PerInstanceCustomData',data_index=1)
    x=m.tex('Puff','T_Puff',ST.SAMPLERTYPE_LINEAR_GRAYSCALE,m.code('float k=floor(Q+0.5); return (saturate(U)*0.98+0.01+float2(fmod(k,2),floor(k/2)))*0.5;',2,U=m.uv(),Q=d1))
    fade=m.e('DepthFade',fade_distance_default=45.0); m.out(m.code('return float3(.93,.93,.95);'),P.MP_BASE_COLOR)
    m.out(m.code('return saturate(A*D*F);',1,A=(x,'R'),D=d0,F=fade),P.MP_OPACITY); m.done()
if not E.does_asset_exist(DIR+'/M_SkidMark'):   # skid marks: thin dark strips just above the road
    m=M('M_SkidMark',SM.MSM_UNLIT,BM.BLEND_TRANSLUCENT,True); m.m.set_editor_property('used_with_instanced_static_meshes',True)
    d0=m.e('PerInstanceCustomData',data_index=0); m.out(m.code('return float3(.002,.002,.002);'),P.MP_EMISSIVE_COLOR)
    m.out(m.code('float e=smoothstep(0,.16,U.y)*smoothstep(0,.16,1-U.y); float r=0.85+0.15*sin(U.y*40); return saturate(D*e*r);',1,U=m.uv(),D=d0),P.MP_OPACITY); m.done()
# asphalt: three sizes of grain, patches, 10 m seams, and paint for a strip, distance bars and two circles
m=M('M_Asphalt',SM.MSM_DEFAULT_LIT); wp=m.e('WorldPosition')
u=lambda k:m.code('return P.xy*0.01*%s;'%k,2,P=wp)
g1=m.tex('Grain','T_Fuzz',ST.SAMPLERTYPE_MASKS,u('2.1')); g2=m.tex('Patch','T_Fuzz',ST.SAMPLERTYPE_MASKS,u('0.013')); g3=m.tex('Mid','T_Fuzz',ST.SAMPLERTYPE_MASKS,u('0.17')); nn=m.tex('GrainN','T_Fuzz_N',ST.SAMPLERTYPE_NORMAL,u('1.3'))
paint=m.code('''float2 p=P.xy*0.01; float2 w=fwidth(p)+0.01; float a=0;
#define LINE(d,h,ww) saturate((h-abs(d))/ww+0.5)
float strip=step(-20,p.x)*step(p.x,1200);
a=max(a,strip*max(LINE(p.y-6,.08,w.y),LINE(p.y+6,.08,w.y)));
a=max(a,strip*LINE(p.y,.07,w.y)*step(frac(p.x/12),.34));
float k=abs(frac(p.x/100+.5)-.5)*100; a=max(a,strip*step(abs(p.y),6)*LINE(k,.2,w.x)*step(1,p.x+50));
float2 c1=p-float2(60,70), c2=p-float2(180,70); float r1=length(c1), r2=length(c2); float wr=max(w.x,w.y);
a=max(a,max(LINE(r1-10,.1,wr),LINE(r2-10,.1,wr))); a=max(a,max(LINE(r1-32,.1,wr),LINE(r2-32,.1,wr)));
return a;''',1,P=wp)
base=m.code('''float2 p=P.xy*0.01; float2 s=abs(frac(p/float2(25,8)+.5)-.5)*float2(25,8); float seam=saturate(1-min(s.x,s.y)/(0.025+length(fwidth(p))*.5));
float3 c=lerp(float3(.030,.032,.036),float3(.050,.052,.056),saturate(A.r*.22+B.r*.85-.1))*(.72+.56*G.r); c*=1-.45*seam;
return lerp(c,float3(.62,.62,.59)*(.72+.3*A.r)*(.8+.35*G.r),W*saturate(.55+.8*A.r));''',P=wp,A=(g3,'RGB'),B=(g2,'RGB'),G=(g1,'RGB'),W=paint)
m.out(base,P.MP_BASE_COLOR); m.out(m.code('return lerp(.92-.16*G.r-.08*A.r,.6,W);',1,G=(g1,'RGB'),A=(g3,'RGB'),W=paint),P.MP_ROUGHNESS)
m.out(m.code('float f=saturate(1-length(fwidth(P.xy))*0.35); return normalize(float3(N.xy*0.45*f,1));',N=(nn,'RGB'),P=wp),P.MP_NORMAL); m.done()
m=M('M_Grass',SM.MSM_DEFAULT_LIT); wp=m.e('WorldPosition'); a=m.tex('A','T_Fuzz',ST.SAMPLERTYPE_MASKS,m.code('return P.xy*0.01*.004;',2,P=wp)); b=m.tex('B','T_Fuzz',ST.SAMPLERTYPE_MASKS,m.code('return P.xy*0.01*.09;',2,P=wp)); m.out(m.code('return lerp(float3(.045,.06,.018),float3(.10,.095,.04),saturate(A.r*1.3-.2))*(.6+.8*B.r);',A=(a,'RGB'),B=(b,'RGB')),P.MP_BASE_COLOR); m.out(m.num('Roughness',1),P.MP_ROUGHNESS); m.done()
m=M('M_Cone',SM.MSM_DEFAULT_LIT); lp=m.uv(); m.out(m.code('float z=1-U.y; float s=step(.34,z)*step(z,.62); return lerp(float3(.85,.13,.02),float3(.8,.8,.78),s);',U=lp),P.MP_BASE_COLOR); m.out(m.num('Roughness',.5),P.MP_ROUGHNESS); m.done()
m=M('M_Barrier',SM.MSM_DEFAULT_LIT); wp=m.e('WorldPosition'); g=m.tex('Grain','T_Fuzz',ST.SAMPLERTYPE_MASKS,m.code('return (P.xz+P.yy)*0.01*.6;',2,P=wp)); m.out(m.code('float s=step(frac((P.x+P.y+P.z)*0.01/1.6),.5)*step(55,P.z); return lerp(float3(.36,.35,.33)*(.7+.6*G.r),float3(.5,.03,.02),s*0.85);',P=wp,G=(g,'RGB')),P.MP_BASE_COLOR); m.out(m.num('Roughness',.8),P.MP_ROUGHNESS); m.done()
E.save_directory(DIR,only_if_is_dirty=False,recursive=True); print('drive materials saved')
