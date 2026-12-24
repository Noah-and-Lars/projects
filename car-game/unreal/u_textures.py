"""Turn the calculated Blender patterns into seamless pictures for Unreal. 1 tile = CELLS pattern cells."""
import bpy, numpy as np, os
ROOT=os.environ['CARGAME_DIR']; OUT=ROOT+r'\unreal\textures'; CELLS=32; S=1024
def save(a,name):
    """a: rows from the bottom up, values as they must be stored in the file"""
    h,w=a.shape[:2]; a=a if a.ndim==3 else np.repeat(a[...,None],3,2)
    if a.shape[2]==3: a=np.concatenate([a,np.ones((h,w,1))],2)
    im=bpy.data.images.new('t_'+name,w,h,alpha=True,is_data=True); im.alpha_mode='CHANNEL_PACKED'
    im.pixels.foreach_set(np.clip(a,0,1).astype(np.float32).ravel()); im.filepath_raw=OUT+'\\'+name+'.png'; im.file_format='PNG'; im.save(); bpy.data.images.remove(im)
    print(name,w,h)
def normal(gx,gy):
    """slopes per unit -> normal picture, green pointing down as Unreal wants it"""
    n=np.stack([-gx,gy,np.ones_like(gx)],2); n/=np.linalg.norm(n,axis=2,keepdims=True); return n*.5+.5
def slope(h,px): return (np.roll(h,-1,1)-np.roll(h,1,1))/(2*px),(np.roll(h,-1,0)-np.roll(h,1,0))/(2*px)
rng=np.random.default_rng(4)
def voronoi(rand):
    y,x=np.mgrid[0:S,0:S]; x=(x+.5)/S*CELLS; y=(y+.5)/S*CELLS; cx=np.floor(x).astype(int); cy=np.floor(y).astype(int)
    P=.5+(rng.random((CELLS,CELLS,2))-.5)*rand; V=rng.random((CELLS,CELLS)); best=np.full((S,S),9.); val=np.zeros((S,S))
    for j in(-1,0,1):
        for i in(-1,0,1):
            a,b=(cy+j)%CELLS,(cx+i)%CELLS; d=np.hypot(cx+i+P[a,b,0]-x,cy+j+P[a,b,1]-y); m=d<best; best[m]=d[m]; val[m]=V[a,b][m]
    return best,val
px=CELLS/S
d,v=voronoi(1.); 
k=np.exp(-(np.minimum(np.arange(S),S-np.arange(S))/5.)**2); k/=k.sum(); K=np.fft.fft(k)
blur=lambda a:np.real(np.fft.ifft2(np.fft.fft2(a)*K[None]*K[:,None]))
save(normal(*slope(blur(d),px)),'T_Grain_N'); save(v,'T_Cells')
d0,_=voronoi(0.); save(normal(*slope(d0,px)),'T_Prism_N'); save(np.clip((d0-.26)/.08,0,1),'T_Holes')
f=np.fft.fftfreq(S,1/S); r=np.hypot(f[None],f[:,None])/CELLS; h=np.zeros((S,S))
for o in range(4):
    c=2.**o*.7; h+=np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((S,S)))*np.exp(-((r-c)/(c*.35))**2)*(r>0)))*0+0
    n=np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((S,S)))*np.exp(-((r-c)/(c*.35))**2))); h+=n/n.std()*.12/2**o
save(normal(*slope(h,px)),'T_Fuzz_N'); save(np.clip(.5+h*1.4,0,1),'T_Fuzz')
# rings on the brake disc: one line, 900 rings per metre
w=np.fft.fftfreq(2048,1/2048); g=np.real(np.fft.ifft(np.fft.fft(rng.standard_normal(2048))*np.exp(-((np.abs(w)-90)/60)**2))); g=g/g.std()
save(np.repeat(np.clip(.5+g*.18,0,1)[None],8,0),'T_Rings')
# picture textures: sides a power of two so Unreal can blur them with distance
def px_of(im):
    a=np.empty(im.size[0]*im.size[1]*4,dtype=np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1],im.size[0],4)
def resized(name,w,h):
    im=bpy.data.images[name].copy(); im.scale(w,h); a=px_of(im); bpy.data.images.remove(im); return a
for n,w,h in(('audio',2048,256),('climate',2048,256),('cluster',2048,1024),('display',2048,1024),('m_logo',1024,512),('plate',2048,512),('roundel',1024,1024),('seat_badge',1024,256),('start',512,512)): save(resized(n+'.png',w,h),'T_'+n)
a=px_of(bpy.data.images['carbon_twill']); print('carbon range',a[...,:3].min(),a[...,:3].max(),bpy.data.images['carbon_twill'].colorspace_settings.name)
a=np.repeat(np.repeat(a,4,0),4,1) if a.shape[0]==256 else a; a=a.copy(); a[...,:3]*=16; save(a,'T_Carbon')
for n in('front','rear'):
    im=bpy.data.images[f'tyre_{n}.png']; h=resized(f'tyre_{n}.png',8192,512)[...,0]; print(n,im.colorspace_settings.name,h.min(),h.max())
    o=[o for o in bpy.data.objects if o.name==('FL' if n=='front' else 'RL')+'_Sidewall'][0]; me=o.data; uv=np.array([l.uv[:] for l in me.uv_layers['uv'].data]); co=np.array([v.co[:] for v in me.vertices])
    rad=np.hypot(co[:,1],co[:,2])*o.matrix_world.to_scale()[0]; print('  uv',uv.min(0),uv.max(0),'radius',rad.min(),rad.max())
    U=uv[:,0].max()-uv[:,0].min(); mu=2*np.pi*rad.mean()/max(U,1e-6)/8192; mv=(rad.max()-rad.min())/512
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*mu)*.0011; gy=np.gradient(h,axis=0)/mv*.0011
    print('  slope max',np.abs(gx).max(),np.abs(gy).max()); save(normal(np.clip(gx,-2,2),np.clip(gy,-2,2)),f'T_tyre_{n}_N'); save(h,f'T_tyre_{n}')
