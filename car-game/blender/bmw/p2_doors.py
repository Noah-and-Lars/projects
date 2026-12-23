pz=[(.365,-.002),(.44,.004),(.53,.012),(.60,.018),(.632,.030),(.650,.058),(.668,.066),(.690,.066),(.704,.060),(.712,.040),(.722,.022),(.745,.017),(.752,.015),(.838,.012),(.846,.014),(.90,.012),(.935,.002),(.955,-.022),(.965,-.045)]
Z=[];[Z.extend(np.linspace(a[0],b[0],5)[:-1]) for a,b in zip(pz,pz[1:])]; Z.append(pz[-1][0])
for sd,s in(("L",1),("R",-1)):
    dr=D["Door_"+sd]; ys=np.linspace(-.655,.625,70)
    def px(y,z):
        arm=ss(y,-.34,-.22)*(1-ss(y,.40,.50)); base=curve1(pz,z); flat=np.interp(z,[.365,.60,.72,.90,.935,.965],[-.002,.018,.019,.012,.002,-.045]); e=max(0,1-min((y+.655),(.625-y))/.03)
        return .7035-(flat+(base-flat)*arm)+.012*e*e
    S=[[Vector((s*px(y,z),y,z)) for z in Z] for y in ys]
    zn=lambda i,j:0 if Z[j]<.60 else 1 if Z[j]<.746 else 2 if Z[j]<.842 else 3
    loft(f"Door{sd}_Panel",S,["SoftPlastic","LeatherBlack","Carbon","Alcantara"],mi=zn,out=(-s,0,0),parent=dr,sm=60); D.remove(D[f"Door{sd}_Card"]) if f"Door{sd}_Card" in D else None
    row=lambda z,a,b,o=.0008:[Vector((s*(px(y,z)-o),y,z)) for y in np.linspace(a,b,120)]
    stitch(f"Door{sd}_Stitch",[row(.856,-.62,.59),row(.7385,-.62,-.36),row(.698,-.19,.38,.0012)],parent=dr); tube(f"Door{sd}_Line1",row(.842,-.63,.60),.0013,"Satin",seg=8,parent=dr); tube(f"Door{sd}_Line2",row(.747,-.63,.60),.0013,"Satin",seg=8,parent=dr)
    # grab handle, opener, switches, speaker, pocket
    tube(f"Door{sd}_Grab",[(s*.640,-.235,.700),(s*.628,-.225,.745),(s*.622,-.18,.785),(s*.622,-.10,.800),(s*.628,-.03,.790),(s*.655,.0,.775),(s*.690,.012,.768)],.0095,"Carbon",seg=16,parent=dr,flat=1.35)
    rbox(f"Door{sd}_OpenerCup",(s*.6875,-.365,.795),(.010,.12,.046),"MatteBlack",.004,None,dr); rbox(f"Door{sd}_Opener",(s*.679,-.36,.797),(.009,.095,.020),"Satin",.004,None,dr)
    for k in range(4 if s>0 else 1): rbox(f"Door{sd}_Switch{k}",(s*(.655 if k%2 else .675),-.150+.034*(k//2),.7015),(.015,.028,.009),"GlossBlack",.003,None,dr)
    c=(s*(px(-.50,.50)-.002),-.50,.50); disc(f"Door{sd}_SpeakerRing",c,(-s,0,0),.076,.008,"Satin",.002,dr); disc(f"Door{sd}_Speaker",(c[0]-s*.0012,c[1],c[2]),(-s,0,0),.072,.0085,"SpeakerMesh",.002,dr); picture(f"Door{sd}_SpeakerM",(c[0]-s*.0056,-.50,.455),(0,s,0),(0,0,1),.030,.010,"MLogo",dr)
    rbox(f"Door{sd}_Pocket",(s*.672,.10,.44),(.035,.62,.085),"SoftPlastic",.012,None,dr)
    # rear edge and underside of the door, so it is not hollow when open
    e=[[Vector((s*x,.633,z)),Vector((s*xo,.633,z))] for x,xo,z in((.700,.862,.37),(.690,.862,.5),(.686,.875,.65),(.690,.872,.80),(.700,.835,.90),(.735,.80,.945))]; loft(f"Door{sd}_Edge",e,"Paint",out=(0,1,0),parent=dr)
    rbox(f"Door{sd}_Latch",(s*.79,.636,.70),(.035,.010,.09),"DarkMetal",.003,None,dr); loft(f"Door{sd}_Under",[[Vector((s*.703,y,.367)),Vector((s*.862,y,.367))] for y in(-.65,.633)],"Paint",out=(0,0,-1),parent=dr)
