# ---- clear the old blobs, keep mirror (2), stalks (9,28), column (37), floor tub (17)
I=D["Interior_Main"]
if len(I.data.polygons)>6000:
    n=cut(I,lambda bm:{q for k,g in enumerate(islands(bm)) if k not in(2,9,28,37,17) for q in g},"Interior_OldShapes"); D.remove(n)
    t=cut(I,lambda bm:{q for g in islands(bm) if box(g)[1].x-box(g)[0].x>1.2 for q in g},"Int_FloorTub"); setmat(t,MT("Carpet")); t.matrix_world=I.matrix_world
    setmat(I,MT("SoftPlastic")); kill("SteeringWheel_Mesh")
# ---- dashboard body
def prof(x):
    e=(abs(x)/.72)**4; k=-.035*e
    return [(-.90,.915,0),(-.62,.968-.012*e,.06),(-.478+k,.952-.012*e,.020),(-.470+k,.912,.006),(-.487+k,.906,.002),(-.482+k,.822,.002),(-.462+k,.814,.008),(-.452+k,.735,.05),(-.555+k*.5,.565,.09),(-.76,.46,0)]
xs=[-.722+1.444*i/96 for i in range(97)]
S=[[Vector((x,a,b)) for a,b in fillet(prof(x))] for x in xs]
S_dash=S; nb=len(S[0]); zone=lambda i,j:0 if j<25 else (1 if j<43 else 2)
loft("Int_Dash",S,["LeatherBlack","GlossBlack","SoftPlastic"],mi=zone,out=(0,1,.5),sm=50)
def on(x,j): return S[min(range(97),key=lambda i:abs(xs[i]-x))][j]
edge=lambda dx,dz,a,b:[Vector((x,(v:=prof(x))[2][0]-.024+dx,v[2][1]+.0035+dz)) for x in np.linspace(a,b,120)]
# seam that follows the front edge of the top pad (dropped onto the surface)
dv=BVHTree.FromPolygons([v.co for v in D["Int_Dash"].data.vertices],[p.vertices for p in D["Int_Dash"].data.polygons])
def drop(P,d,off=.0005): 
    d=Vector(d).normalized(); r=[]
    for p in P:
        h=dv.ray_cast(Vector(p)-d*.1,d)
        if h[0]: r.append(h[0]-d*off)
    return r
seam=lambda y,a,b:drop([(x,y-.035*(abs(x)/.72)**4,1.0) for x in np.linspace(a,b,160)],(0,0,-1))
stitch("Int_DashStitch",[seam(-.505,-.70,.20),seam(-.513,-.70,.20),seam(-.505,.61,.70),seam(-.513,.61,.70)])
tube("Int_DashSeam",seam(-.509,-.71,.71),.0009,"MatteBlack",seg=6)
# ---- carbon band with a fine metal line
band=lambda z0,z1,a,b,off:[[Vector((x,-.4845+off-.035*(abs(x)/.72)**4,z)) for z in np.linspace(z0,z1,4)] for x in np.linspace(a,b,50)]
loft("Int_TrimCarbonP",band(.834,.902,-.535,-.165,.004),"Carbon",out=(0,1,0)); loft("Int_TrimMetalP",band(.826,.8325,-.535,-.165,.006),"Satin",out=(0,1,0))
loft("Int_TrimCarbonD",band(.834,.902,.535,.60,.004),"Carbon",out=(0,1,0))
picture("Int_TrimBadge",(-.27,-.479,.868),(-1,0,0),(0,0,1),.085,.021,"SeatBadge")
# ---- air vents
def vent(n,c,w,h,yaw=0,slats=4,p=None):
    R=Matrix.Rotation(yaw,3,"Z"); C=Vector(c); L=lambda x,y,z:C+R@Vector((x,y,z))
    t=.0035; P=[L(a,.004,b) for a,b in [(math.copysign(1,math.cos(q))*abs(math.cos(q))**.35*w/2,math.copysign(1,math.sin(q))*abs(math.sin(q))**.35*h/2) for q in np.linspace(0,2*math.pi,80,endpoint=False)]]
    tube(n+"_Frame",P,t,"Satin",closed=True,seg=8); rbox(n+"_Hole",L(0,-.022,0),(w*.97,.045,h*.97),"MatteBlack",.002,R)
    D[n+"_Hole"].data.materials.clear(); setmat(D[n+"_Hole"],MT("MatteBlack"))
    for k in range(slats): rbox(f"{n}_Slat{k}",L(0,.0015,(k+.5)/slats*h-h/2),(w*.93,.014,.0022),"GlossBlack",.0009,R@Matrix.Rotation(math.radians(-14),3,"X"))
    rbox(n+"_Tab",L(0,.0075,0),(.012,.009,h*.34),"Satin",.0015,R)
vent("Int_VentL",(.655,-.497,.868),.098,.064,math.radians(-14)); vent("Int_VentR",(-.655,-.497,.868),.098,.064,math.radians(14)); vent("Int_VentR2",(-.571,-.487,.868),.05,.064,math.radians(6),4)
kill("Int_VentR2_Frame","Int_VentR2_Hole","Int_VentR2_Tab",*[f"Int_VentR2_Slat{k}" for k in range(4)])
# ---- centre stack
sec=lambda x:fillet([(-.55,.945,0),(-.452,.938,.015),(-.440,.905,.012),(-.430,.79,.02),(-.418,.735,.03),(-.47,.70,0)])
sx=[-.158,-.1575,-.155,-.150]+list(np.linspace(-.14,.14,16))+[.150,.155,.1575,.158]; ins=lambda x:max(0,abs(x)-.146)
loft("Int_Stack",[[Vector((x,a-ins(x)*(1.2 if abs(x)<.158 else 5),b)) for a,b in sec(x)] for x in sx],"GlossBlack",out=(0,1,0),sm=60)
vent("Int_VentC1",(.073,-.4385,.900),.132,.050); vent("Int_VentC2",(-.073,-.4385,.900),.132,.050)
tilt=Vector((0,.10,1)).normalized()
def yat(z): return -.440+(.905-z)*.087
picture("Int_ClimatePanel",(0,yat(.848)+.0055,.848),(-1,0,0),(0,-.087,1),.272,.0385,"PanelClimate"); rbox("Int_ClimateBody",(0,yat(.848),.848),(.280,.010,.044),"GlossBlack",.003,Matrix.Rotation(math.radians(5),3,"X"))
picture("Int_AudioPanel",(0,yat(.797)+.0055,.797),(-1,0,0),(0,-.087,1),.272,.0385,"PanelAudio"); rbox("Int_AudioBody",(0,yat(.797),.797),(.280,.010,.044),"GlossBlack",.003,Matrix.Rotation(math.radians(5),3,"X"))
disc("Int_AudioKnob",(0,yat(.797)+.013,.797),(0,1,.087),.0165,.018,"Knurl",.0015); disc("Int_AudioKnobFace",(0,yat(.797)+.0225,.798),(0,1,.087),.0135,.0015,"GlossBlack",.0005)
# ---- instrument cowl and cluster
def sq(cx,cz,w,h,y,n=72,e=.42,dz=0): return [Vector((cx+math.copysign(abs(math.cos(q))**e,math.cos(q))*w,y+dz*math.sin(q),cz+math.copysign(abs(math.sin(q))**e,math.sin(q))*h)) for q in np.linspace(0,2*math.pi,n,endpoint=False)]
cx=.407; R_=[(-.70,.935,.13,.030),(-.62,.955,.158,.052),(-.54,.968,.172,.064),(-.47,.975,.179,.070),(-.440,.978,.181,.0725),(-.433,.978,.1795,.071),(-.432,.978,.1765,.068),(-.436,.978,.1735,.065),(-.476,.979,.166,.0585),(-.480,.979,.160,.053)]
loft("Int_Cowl",[sq(cx,z,w,h,y,dz=.022) for y,z,w,h in R_],["LeatherBlack","MatteBlack"],closed=True,mi=lambda i,j:0 if i<6 else 1,sm=60); face=D["Int_Cowl"]
rbox("Int_ClusterBack",(cx,-.4835,.979),(.325,.004,.11),"GlossBlack",.001,Matrix.Rotation(math.radians(-13),3,"X")); picture("Int_Cluster",(cx,-.4785,.979),(-1,0,0),(0,.23,1),.288,.1092,"ScreenCluster")
stitch("Int_CowlStitch",[[p for p in sq(cx,.976,.1812,.0722,-.452,240,dz=.022) if p.z>.965]],"Stitch")
# ---- centre display, turned a little to the driver
R=Matrix.Rotation(math.radians(7),3,"Z")@Matrix.Rotation(math.radians(9),3,"X"); c=Vector((-.008,-.478,1.005))
rbox("Int_DisplayBody",c,(.278,.013,.112),"GlossBlack",.005,R,seg=4); picture("Int_Display",c+R@Vector((0,.0068,0)),R@Vector((-1,0,0)),R@Vector((0,0,1)),.262,.0982,"ScreenCentre"); rbox("Int_DisplayFoot",(-.008,-.50,.955),(.16,.03,.03),"GlossBlack",.006)
