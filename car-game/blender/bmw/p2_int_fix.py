# finer leather
for k,sc_,st in(("LeatherBlack",1150,.42),("SoftPlastic",1500,.4)):
    N=MT(k).node_tree.nodes; next(n for n in N if n.type=="TEX_VORONOI").inputs["Scale"].default_value=sc_; next(n for n in N if n.type=="BUMP").inputs["Strength"].default_value=st
# round wheel badge
def roundpic(n,c,right,up,r,m,parent):
    right=Vector(right).normalized(); up=Vector(up).normalized(); nr=right.cross(up); K=96; V=[tuple(Vector(c))]+[tuple(Vector(c)+right*math.sin(2*math.pi*k/K)*r+up*math.cos(2*math.pi*k/K)*r) for k in range(K)]; U=[(.5,.5)]+[(.5+.5*math.sin(2*math.pi*k/K),.5+.5*math.cos(2*math.pi*k/K)) for k in range(K)]
    kill(n); o=mesh(n,V,[(0,1+k,1+(k+1)%K) for k in range(K)],"Interior",uv=U); face_out(o,nr); return fin(o,m,parent,None)
roundpic("SW_Badge",W(0,-.002,.0286),W(1,0)-W(0,0),W(0,1)-W(0,0),.0222,"BadgeUV",SW)
roundpic("Int_StartFace",(.072,-.265,top(-.265)+.0096),(-1,0,0),(0,-1,.1),.0145,"StartButton",ROOTO)
for s,nm in((1,"R"),(-1,"L")):
    r=RW@Matrix.Rotation(s*math.radians(-20),3,"Z"); rbox(f"SW_M{nm}",W(s*.079,.0375,.0085),(.023,.0115,.009),"RedKey",.003,r,SW); picture(f"SW_MText{nm}",W(s*.079,.0375,.0133),r@X_,r@Y_,.0135,.0045,"MLogo",SW)
# mirror glass
P=[Vector((math.copysign(abs(math.cos(q))**.45,math.cos(q))*.118,-.2565,1.1935+math.copysign(abs(math.sin(q))**.45,math.sin(q))*.0265)) for q in np.linspace(0,2*math.pi,72,endpoint=False)]
kill("Int_MirrorGlass"); o=mesh("Int_MirrorGlass",[tuple(p) for p in P],[tuple(range(72))],"Interior"); face_out(o,Y_); [setattr(v,"co",Matrix.Translation((0,-.2565,1.1935))@Matrix.Rotation(math.radians(-7),4,"X")@Matrix.Rotation(math.radians(5),4,"Z").inverted()@Matrix.Translation((0,.2565+.004,-1.1935))@v.co) for v in o.data.vertices]; fin(o,"Mirror",None,None)
# visors under the roof, not in front of it
for s in(-1,1): rbox(f"Int_Visor{s}",(s*.33,-.135,1.262),(.33,.13,.012),"Alcantara",.005,Matrix.Rotation(math.radians(-14),3,"X"))
# dash ends closed, glove box, lower knee panel lines
for k,i in(("L",96),("R",0)): kill(f"Int_DashEnd{k}"); o=mesh(f"Int_DashEnd{k}",[tuple(p) for p in S_dash[i]],[tuple(range(len(S_dash[i])))],"Interior"); face_out(o,Vector((1 if k=="L" else -1,0,0))); fin(o,"SoftPlastic",None,None)
dv=BVHTree.FromPolygons([v.co for v in D["Int_Dash"].data.vertices],[p.vertices for p in D["Int_Dash"].data.polygons])
def fw(P): return [h[0]+Vector((0,.0006,0)) for x,z in P if (h:=dv.ray_cast(Vector((x,.0,z)),Vector((0,-1,0))))[0]]
g=fillet([(-.20,.80,0),(-.60,.80,.02),(-.585,.63,.03),(-.21,.63,.03),(-.20,.80,0)],8); G=fw([tuple(p) for p in resample([Vector((a,b,0)) for a,b in g],.01)and[(q.x,q.y) for q in resample([Vector((a,b,0)) for a,b in g],.01)]])
tube("Int_GloveLine",G,.0013,"MatteBlack",seg=6); h=dv.ray_cast(Vector((-.40,0,.775)),Vector((0,-1,0)))[0]; rbox("Int_GloveLatch",h+Vector((0,.003,0)),(.07,.010,.018),"Satin",.004)
# seats: lower divider, tidy base
for sd,cx in(("L",.405),("R",-.405)):
    for s in(-1,1): kill(f"Seat{sd}_Side{s}")
    rbox(f"Seat{sd}_Base",(cx,-.02,.440),(.36,.46,.035),"SoftPlastic",.010)
    loft(f"Seat{sd}_Divider",[[Vector((cx+.036*r*math.cos(q),y,.552+.030*math.sin(q)*r)) for q in np.linspace(0,2*math.pi,32,endpoint=False)] for y,r in((-.353,.45),(-.348,.80),(-.332,1),(-.28,1),(-.22,.86),(-.17,.62),(-.14,.30))],"Carbon",closed=True,caps=True,sm=70)
    s=1 if cx>0 else -1   # belt parked along the pillar
    loft(f"Belt{sd}",[[Vector((s*(x-.012*(z>1)),.604+a,z)) for a in(-.024,-.022,0,.022,.024)] for x,z in((.712,1.085),(.7085,1.07),(.697,1.00),(.683,.90),(.676,.75),(.680,.60),(.695,.46))],"Belt",out=(-s,0,0)); D[f"Belt{sd}"].modifiers.new("t","SOLIDIFY").thickness=.0018
    rbox(f"Belt{sd}_Tongue",(s*.676,.604,.80),(.010,.058,.030),"Satin",.003)
    rbox(f"Belt{sd}_Guide",(s*.700,.604,1.088),(.020,.045,.065),"SoftPlastic",.007)
    # rear side trim behind the door
    zz=[.40,.47,.60,.72,.74,.86,.95,.985]; xx=[.715,.700,.690,.685,.688,.694,.715,.745]
    loft(f"Int_RearSide{sd}",[[Vector((s*(x-.10*ss(y,1.0,1.6)+(.03*(1-min(1,(y-.625)/.02)))),y,z)) for x,z in zip(xx,zz)] for y in list(np.linspace(.625,.645,4))+list(np.linspace(.67,1.62,24))],["SoftPlastic","LeatherBlack","Alcantara"],mi=lambda i,j:0 if j<2 else 1 if j<4 else 2,out=(-s,0,0),sm=60)
    stitch(f"Int_RearSideStitch{sd}",[[Vector((s*(.6872-.10*ss(y,1.0,1.6)),y,.752)) for y in np.linspace(.68,1.3,50)]])
D["CabinTop"].data.energy=22; D["CabinDoor"].data.energy=70
views.V["seats"]=((-.36,-.36,1.13),(.40,.28,.84),21,16,0); views.V["cabin_driver"]=((1.55,.66,1.27),(.26,-.30,.82),29,11,1)
