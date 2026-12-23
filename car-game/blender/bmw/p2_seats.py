def sm1(K,t,w=.055):
    a=[k[0] for k in K]; b=[k[1] for k in K]; o=np.linspace(-w,w,15); g=np.exp(-(o/(w*.5))**2); x=t+o; v=np.interp(x,a,b); lo=x<a[0]; hi=x>a[-1]
    v=np.where(lo,b[0]+(x-a[0])*(b[1]-b[0])/(a[1]-a[0]),v); v=np.where(hi,b[-1]+(x-a[-1])*(b[-1]-b[-2])/(a[-1]-a[-2]),v); return float((v*g).sum()/g.sum())
sv=np.unique(np.concatenate([np.linspace(-1,1,45),*[[c+d for d in(-.03,-.018,-.009,0,.009,.018,.03)] for c in(-.52,.52)]]))
WK=[(0,.205),(.15,.232),(.35,.238),(.55,.246),(.66,.218),(.74,.166),(.80,.138),(.90,.132),(.97,.118),(1,.10)]
BK=[(0,.075),(.2,.105),(.4,.090),(.55,.055),(.66,.030),(.74,.016),(.85,.016),(1,.010)]
SP=[(0,.195,.475),(.12,.205,.565),(.3,.238,.70),(.5,.275,.85),(.7,.320,1.005),(.85,.345,1.115),(1,.372,1.235)]
def spine(h): return Vector((0,sm1([(a,b) for a,b,c in SP],h,.09),sm1([(a,c) for a,b,c in SP],h,.09)))
def ring_back(cx,h,shell=False):
    p=spine(h); t=(spine(min(1,h+.04))-spine(max(0,h-.04))).normalized(); N=Vector((0,-t.z,t.y)); w=sm1(WK,h); b=sm1(BK,h); cap=math.sqrt(max(.0,1-((h-.93)/.07)**2)) if h>.93 else 1
    fr=[]
    for s in sv:
        a=abs(s); f=.052+b*ss(a,.50,.88)*(1-.45*ss(a,.90,1.0)); f-=.0075*math.exp(-((a-.52)/.013)**2)
        if a<.5 and h<.68: f+= -.0055*math.exp(-(((h/.085)%1-.5)/.07)**2)*(1-ss(a,.40,.5)) + .006*(1-(a/.5)**2)
        f+=(.018*math.exp(-((h-.86)/.07)**2)-.012*math.exp(-((h-.735)/.03)**2))*(1-a**4)
        fr.append(Vector((cx+w*(.62+.38*cap)*s,0,0))+p+N*(f*(.06+.94*cap)*(1-.75*ss(a,.965,1)**2)))
    bk=[Vector((cx+w*(.62+.38*cap)*s,0,0))+p+N*(-.026*(1-abs(s)**4)*cap-.004*cap) for s in sv[::-3]]
    return fr,bk
def cush(cx,g):
    y=-.345+.535*g; z=.548-.028*g+.020*math.exp(-((g-.12)/.12)**2); w=curve1([(0,.215),(.15,.235),(.6,.238),(1,.215)],g); b=curve1([(0,.030),(.3,.062),(.7,.080),(1,.035)],g); r=math.sqrt(max(0,1-((.07-g)/.07)**2)) if g<.07 else 1
    fr=[]
    for s in sv:
        a=abs(s); f=b*ss(a,.50,.86)*(1-.40*ss(a,.90,1))-.0075*math.exp(-((a-.52)/.013)**2)
        if a<.5: f+=-.0055*math.exp(-(((g/.135)%1-.5)/.055)**2)*(1-ss(a,.40,.5))+.005*(1-(a/.5)**2)
        fr.append(Vector((cx+w*s,y,(z+f*(1))*r+(1-r)*.485-.05*ss(a,.965,1)**2)))
    return fr,[Vector((cx+w*s*.98,y,.455)) for s in sv[::-3]]
nf=len(sv)
for sd,cx in(("L",.405),("R",-.405)):
    mi=lambda i,j:(0 if abs((sv[j]+sv[min(j+1,nf-1)])/2)<.52 else 1) if j<nf-1 else 2
    for nm,fn,cnt in(("Back",ring_back,170),("Cushion",cush,130)):
        R_=[]
        for h in (np.concatenate([np.linspace(0,.93,cnt),.93+.07*np.sin(np.linspace(0,math.pi/2,16)[1:])]) if fn is ring_back else np.linspace(0,1,cnt)): f,b=fn(cx,h); R_.append(f+b)
        loft(f"Seat{sd}_{nm}",R_,["Alcantara","LeatherBlack","Carbon"],closed=True,caps=True,mi=mi,sm=60)
    # openings beside the head rest, like the real carbon bucket
    o=D[f"Seat{sd}_Back"]; cutters=[]
    for s in(-1,1):
        p=spine(.715); q=fillet([(.070,-.045,0),(.128,-.045,.02),(.118,.012,.02),(.098,.040,.014),(.070,.030,.014),(.070,-.045,.01),(.090,-.045,0)],4)[1:-1]
        c=loft(f"_cut{s}",[[Vector((cx+s*x,p.y+z*.2+dy,p.z+z)) for x,z in q] for dy in(-.2,.2)],"GlossBlack",closed=True,caps=True); cutters.append(c)
    for c in cutters:
        m=o.modifiers.new("hole","BOOLEAN"); m.operation="DIFFERENCE"; m.object=c; m.solver="EXACT"; m.material_mode="TRANSFER"
        with bpy.context.temp_override(object=o,active_object=o,selected_objects=[o]): bpy.ops.object.modifier_apply(modifier=m.name)
        D.remove(c)
    # stitching along both seams, front of back rest and cushion
    P=[]
    for e in(-.585,.585,-.46,.46):
        k=int(np.argmin(abs(sv-e)))
        for fn,a,b in((ring_back,.06,.66),(cush,.09,.92)):
            L=[]
            for h in np.linspace(a,b,70):
                f,_=fn(cx,h); nn=(f[k+1]-f[k-1]).cross(Vector((0,0,1)) if fn is ring_back else Vector((0,1,0))); nn=nn.normalized(); nn=-nn if (nn.y>0 if fn is ring_back else nn.z<0) else nn; L.append(f[k]+nn*.0006)
            P.append(L)
    stitch(f"Seat{sd}_Stitch",P)
    # carbon divider at the front of the cushion
    loft(f"Seat{sd}_Divider",[[Vector((cx+.030*r*math.cos(q),y,.545+.050*math.sin(q)*r)) for q in np.linspace(0,2*math.pi,32,endpoint=False)] for y,r in((-.352,.55),(-.346,.85),(-.330,1),(-.27,.98),(-.22,.80),(-.185,.45))],"Carbon",closed=True,caps=True,sm=70)
    f,_=ring_back(cx,.875); t=(spine(.92)-spine(.83)).normalized(); picture(f"Seat{sd}_Badge",spine(.885)+Vector((cx,0,0)),(1,0,0),t,.105,.0263,"SeatBadge",lay=[o],g=(16,4),off=.0008)
    # rails and side plates
    for s in(-1,1):
        rbox(f"Seat{sd}_Rail{s}",(cx+s*.17,-.03,.420),(.035,.50,.030),"DarkMetal",.004); rbox(f"Seat{sd}_Side{s}",(cx+s*.219,.04,.462),(.012,.36,.055),"Carbon",.005)
    s=1 if cx>0 else -1
    rbox(f"Belt{sd}_Buckle",(s*.182,.10,.575),(.024,.036,.075),"SoftPlastic",.006,Matrix.Rotation(math.radians(-12),3,"X")); rbox(f"Belt{sd}_Press",(s*.182,.092,.612),(.018,.022,.006),"RedKey",.002)
# roof liner, rear luggage shelf with cross brace, pedals, sun visors, foot rests
for o in D:
    if o.name.startswith("Circle.066"): setmat(o,MT("Alcantara"))
sh=[Vector((0,y,z)) for y,z in fillet([(.44,.40,0),(.56,.52,.06),(1.02,.585,.10),(1.20,.93,.09),(1.62,1.00,0)],10)]
loft("Int_RearShelf",[[Vector((x,p.y,p.z+.02*max(0,(abs(x)-.55)/.12))) for x in np.linspace(-.69,.69,24)] for p in sh],"Carpet",out=(0,-.3,1),sm=60)
for s in(-1,1): tube(f"Int_Brace{s}",[(s*.60,.93,.63),(-s*.60,1.05,.93)],.016,"RedKey",seg=24)
for i,(x,w,h) in enumerate([(.335,.060,.055),(.455,.045,.105)]):
    rbox(f"Int_Pedal{i}",(x,-.70,.52 if i==0 else .50),(w,.012,h),"Knurl",.004,Matrix.Rotation(math.radians(-32),3,"X"))
    for k in range(3): rbox(f"Int_Pedal{i}_{k}",Vector((x,-.70,.52 if i==0 else .50))+Matrix.Rotation(math.radians(-32),3,"X")@Vector((0,.007,(k-1)*h*.28)),(w*.8,.005,.006),"MatteBlack",.002,Matrix.Rotation(math.radians(-32),3,"X"))
rbox("Int_FootRest",(.60,-.66,.47),(.075,.015,.13),"Knurl",.005,Matrix.Rotation(math.radians(-38),3,"X"))
for s in(-1,1): rbox(f"Int_Visor{s}",(s*.34,-.235,1.248),(.34,.13,.014),"Alcantara",.006,Matrix.Rotation(math.radians(-22),3,"X"))

for s in(-1,1):
    pr=[(.60,.405),(.655,.402),(.672,.392),(.684,.360),(.692,.355),(.86,.350),(.885,.335),(.89,.30)]
    loft(f"Int_Sill{s}",[[Vector((s*x,y,z)) for x,z in pr] for y in(-.80,-.70,0,.60,.70)],["Carpet","GlossBlack"],mi=lambda i,j:0 if j<3 else 1,out=(0,0,1),sm=30)
    loft(f"Int_SillPlate{s}",[[Vector((s*x,y,z)) for x,z in((.705,.3572),(.835,.3535))] for y in(-.42,.36)],"Carbon",out=(0,0,1)); picture(f"Int_SillBadge{s}",(s*.77,-.03,.3562),(0,s,0),(-s,0,.03),.20,.05,"SeatBadge")
