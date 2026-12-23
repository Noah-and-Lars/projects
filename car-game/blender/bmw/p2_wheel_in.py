# tidy: tray lid instead of cup holders, slim column and stalks
for k in range(2): kill(f"Int_CupRim{k}",f"Int_CupHole{k}")
a=math.atan((top(-.33)-top(-.42))/.09); rt=Matrix.Rotation(a,3,"X"); zc=(top(-.42)+top(-.325))/2
rbox("Int_TrayLid",(0,-.375,zc+.003),(.17,.10,.008),"GlossBlack",.003,rt)
for i in range(7): y=-.042+i*.014; rbox(f"Int_TrayRib{i}",Vector((0,-.375,zc+.0072))+rt@Vector((0,y,0)),(.16,.0022,.0012),"Satin" if i==6 else "BlackPlastic",.0005,rt)
if "Interior_Main" in D and len(D["Interior_Main"].data.polygons)>2000:
    n=cut(D["Interior_Main"],lambda bm:{q for g in islands(bm) if box(g)[0].z<1.05 for q in g},"Int_x"); D.remove(n)
SW=D["SteeringWheel"]; Mw=SW.matrix_world.copy()
W=lambda r,u,d=0:Mw@Vector((-r,-u,d))      # driver's view: right, up, towards the driver
ax=(W(0,0,1)-W(0,0,0)); RW=Matrix((W(1,0)-W(0,0),W(0,1)-W(0,0),ax)).transposed()  # columns: right, up, towards driver
RM=.1735; n=240
def rim(q): return W(RM*math.cos(q),RM*math.sin(q)*(1 if math.sin(q)>-.86 else 1),0)
S=[]
for i in range(n+1):
    q=2*math.pi*i/n; e=Vector((math.cos(q),math.sin(q))); thumb=sum(math.exp(-((math.degrees(q)-a+180)%360-180)**2/160) for a in(32,148)); hand=sum(math.exp(-((math.degrees(q)-a+180)%360-180)**2/900) for a in(5,175))
    r=.0158+.0022*thumb+.0010*hand; S.append([W((RM+math.cos(k)*r-(.003*thumb if math.cos(k)<0 else 0))*e.x,(RM+math.cos(k)*r-(.003*thumb if math.cos(k)<0 else 0))*e.y,math.sin(k)*r*1.12) for k in np.linspace(0,2*math.pi,28,endpoint=False)])
leather=lambda i,j:1 if (abs(((360*i/n)+180)%360-180)<38 or abs(360*i/n-180)<38) else 0
loft("SW_Rim",S,["Alcantara","LeatherBlack"],closed=True,mi=leather,parent=SW,sm=80)
for k,(a,w,m) in enumerate([(90,3.0,"RedKey"),(38,.35,"MatteBlack"),(-38,.35,"MatteBlack"),(142,.35,"MatteBlack"),(218,.35,"MatteBlack")]):
    ss_=[]
    for q in np.radians(np.linspace(a-w,a+w,9)):
        base=S[int(round((math.degrees(q)%360)/360*n))]; c=W(RM*math.cos(q),RM*math.sin(q)); i=(math.degrees(q)%360)/360*n; i0=int(i); f=i-i0; ring=[p.lerp(p2,f) for p,p2 in zip(S[i0],S[(i0+1)%(n+1)])]; ss_.append([c+(p-c)*1.025 for p in ring])
    loft(f"SW_Band{k}",ss_,m,closed=True,parent=SW,sm=80)
zig=[]
for m,ph in(("mblue",0),("mdark",1),("red",2)):
    P=[]
    for i in range(ph,360*2//1,3):
        q=math.radians(i/2); d=.0045
        for s in(1,): P.append([W((RM-.0166)*math.cos(q-.006),(RM-.0166)*math.sin(q-.006),-d),W((RM-.0166)*math.cos(q+.006),(RM-.0166)*math.sin(q+.006),d)])
    stitch(f"SW_Stitch{ph}",P,{"mblue":"M_Lightblue","mdark":"M_Darkblue","red":"RedAccent"}[m],ln=.0085,gap=.0008,r=.0006,parent=SW)
# airbag cover
def hubsec(s,d): 
    o=[]
    for q in np.linspace(0,2*math.pi,72,endpoint=False):
        c,si=math.cos(q),math.sin(q); w=.066*(1+.10*si); h=.056 if si>0 else .064; o.append(W(math.copysign(abs(c)**.62,c)*w*s,math.copysign(abs(si)**.62,si)*h*s-.004,d))
    return o
loft("SW_Airbag",[hubsec(1.0,-.022),hubsec(1.0,.004),hubsec(.985,.011),hubsec(.93,.0175),hubsec(.80,.0215),hubsec(.55,.0245),hubsec(.25,.0258),hubsec(.03,.026)],"LeatherBlack",closed=True,caps=True,parent=SW,sm=80)
stitch("SW_AirbagStitch",[[p+ax*.0006 for p in hubsec(.93,.0175)]+[hubsec(.93,.0175)[0]+ax*.0006]],"StitchGrey",parent=SW)
c=W(0,-.002,.0262); disc("SW_BadgeRing",c,ax,.0235,.004,"Satin",.001,SW); picture("SW_Badge",W(0,-.002,.0287),W(1,0)-W(0,0),W(0,1)-W(0,0),.043,.043,"BadgeUV",SW)
# spokes: side pair and the split lower one
def spoke(n,P,m,th=.012,back=-.010):
    P2=[W(x,y,0) for x,y in P]; f=fillet([(x,y,.008) for x,y in P]+[(P[0][0],P[0][1],0)],4); k=len(f); d0=lambda x,y:-.006*min(1,math.hypot(x,y)/.17)
    loft(n,[[W(x,y,back) for x,y in f],[W(x,y,back+th*.8+.004) for x,y in f],[W(x*.985,y*.985,back+th+.004) for x,y in f]],m,closed=True,caps=True,parent=SW)
for s,nm in((1,"R"),(-1,"L")):
    spoke(f"SW_Spoke{nm}",[(s*.055,.030),(s*.110,.028),(s*.163,.020),(s*.163,-.022),(s*.112,-.040),(s*.055,-.045)],"GlossBlack")
    spoke(f"SW_SpokeTrim{nm}",[(s*.058,-.046),(s*.112,-.0405),(s*.163,-.0225),(s*.163,-.0285),(s*.110,-.048),(s*.058,-.054)],"Satin",.014)
    spoke(f"SW_Low{nm}",[(s*.012,-.060),(s*.040,-.060),(s*.047,-.163),(s*.026,-.168)],"Satin",.010)
    for i,(x,y,w,h) in enumerate([(.083,.010,.024,.020),(.083,-.012,.024,.018),(.110,.008,.022,.018),(.110,-.013,.022,.018),(.135,.003,.017,.030)]): rbox(f"SW_Key{nm}{i}",W(s*x,y,.0085),(w,h,.008),"SoftPlastic" if i<4 else "Knurl",.0028,RW,SW)
    rbox(f"SW_M{nm}",W(s*.077,.047,.009),(.030,.016,.012),"RedKey",.004,RW@Matrix.Rotation(s*math.radians(-22),3,"Z"),SW)
    picture(f"SW_MText{nm}",W(s*.077,.047,.0154),RW@Matrix.Rotation(s*math.radians(-22),3,"Z")@X_,RW@Matrix.Rotation(s*math.radians(-22),3,"Z")@Y_,.017,.0057,"MLogo",SW)
    # carbon paddles behind the rim
    f=fillet([(s*.075,.028,0),(s*.118,.085,.012),(s*.150,.070,.014),(s*.150,-.030,.014),(s*.100,-.050,.012),(s*.075,-.020,0),(s*.075,.028,0)],5)
    loft(f"SW_Paddle{nm}",[[W(x,y,-.030) for x,y in f],[W(x,y,-.0255) for x,y in f]],"Carbon",closed=True,caps=True,parent=SW); rbox(f"SW_PaddleText{nm}",W(s*.135,.045,-.0248),(.010,.0022,.001),"Satin",.0004,RW,SW)
    if s>0: rbox("SW_PaddlePlus",W(s*.135,.045,-.0248),(.0022,.010,.001),"Satin",.0004,RW,SW)
    # slim stalks, fixed to the column
    tube(f"Int_Stalk{nm}",[W(s*.03,.012,-.062),W(s*.10,.020,-.060),W(s*.185,.030,-.056)],lambda i:[.007,.0065,.0085][i],"SoftPlastic",seg=20); rbox(f"Int_StalkEnd{nm}",W(s*.188,.0305,-.056),(.018,.020,.017),"SoftPlastic",.005,RW)
picture("SW_LowM",W(0,-.150,.0062),W(1,0)-W(0,0),W(0,1)-W(0,0),.036,.012,"MLogo",SW); rbox("SW_LowPlate",W(0,-.150,.002),(.060,.018,.008),"GlossBlack",.003,RW,SW)
loft("Int_Column",[[W(math.copysign(abs(math.cos(q))**.6,math.cos(q))*w,math.copysign(abs(math.sin(q))**.6,math.sin(q))*h+.002,d) for q in np.linspace(0,2*math.pi,48,endpoint=False)] for w,h,d in((.030,.026,-.022),(.050,.034,-.040),(.056,.040,-.075),(.060,.046,-.16),(.062,.05,-.30))],"SoftPlastic",closed=True,caps=True,sm=70)
