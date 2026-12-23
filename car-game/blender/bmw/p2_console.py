top=lambda y:curve1([(-.47,.735),(-.36,.690),(-.24,.655),(-.10,.648),(.03,.646),(.055,.668),(.40,.672)],y)
hw=lambda y:curve1([(-.47,.150),(-.33,.122),(-.1,.112),(.40,.108)],y)
ys=np.linspace(-.47,.40,88)
S=[[Vector((x,y,z)) for x,z in fillet([(-hw(y)-.008,.38,0),(-hw(y),top(y)-.012,.02),(-hw(y)+.018,top(y),.012),(hw(y)-.018,top(y),.012),(hw(y),top(y)-.012,.02),(hw(y)+.008,.38,0)])] for y in ys]
loft("Int_Console",S,["LeatherBlack"],out=(0,0,1),sm=60); kill("Int_ConsoleEnd"); o=mesh("Int_ConsoleEnd",[tuple(p+Vector((0,.001,0))) for p in S[-1]],[tuple(range(len(S[-1])))],"Interior"); face_out(o,Y_); fin(o,"SoftPlastic",None,None); rbox("Int_ConsoleVent",(0,.402,.60),(.13,.008,.05),"GlossBlack",.003)
def strip(n,a,b,inset,m,off=.0012):
    loft(n,[[Vector((x,y,top(y)+off-(.0012 if abs(t)>.99 else 0))) for t in(-1,-.985,-.5,0,.5,.985,1) for x in [t*(hw(y)-.018-inset)]] for y in np.linspace(a,b,60)],m,out=(0,0,1),sm=60)
strip("Int_ConsoleCarbon",-.455,.025,.002,"Carbon",.0022)
for s in(-1,1): tube(f"Int_ConsoleTrim{s}",[(s*(hw(y)-.0185),y,top(y)+.0012) for y in np.linspace(-.455,.025,60)],.0016,"Satin",seg=8)
# cup holders
for k,x in enumerate((.045,-.045)):
    y=-.375; z=top(y); nrm=(0,-(top(y+.01)-top(y-.01))/.02,1); disc(f"Int_CupRim{k}",(x,y,z+.002),nrm,.0385,.004,"Satin",.001); disc(f"Int_CupHole{k}",(x,y,z+.0036),nrm,.0355,.0022,"MatteBlack",.0004)
# gear selector
gx=.012; gy=-.235; gz=top(gy)
rbox("Int_ShiftPlate",(gx,gy+.005,gz+.003),(.062,.105,.006),"GlossBlack",.003,Matrix.Rotation(math.radians(-6),3,"X"))
sh=[(gx,gy-.008,gz,.013,.013),(gx,gy-.008,gz+.022,.012,.014),(gx,gy-.010,gz+.040,.017,.022),(gx,gy-.012,gz+.062,.0205,.029),(gx,gy-.010,gz+.082,.0205,.031),(gx,gy-.008,gz+.094,.016,.026),(gx,gy-.007,gz+.0985,.008,.014)]
loft("Int_Shifter",[[Vector((a+w*math.cos(q),b+l*math.sin(q),c)) for q in np.linspace(0,2*math.pi,40,endpoint=False)] for a,b,c,w,l in sh],"LeatherBlack",closed=True,caps=True,sm=60)
stitch("Int_ShifterStitch",[[Vector((gx+(w:=.0208)*0,gy-.012+t*.031,gz+.0835+.0135*math.sqrt(max(0,1-t*t)))) for t in np.linspace(-.8,.8,30)]])
picture("Int_ShifterM",(gx,gy-.007,gz+.0988),(-1,0,0),(0,-1,0),.013,.0045,"MLogo",off=.0004)
# start button, iDrive knob, key pads
nz=(0,.02,1); disc("Int_StartRing",(.072,-.265,top(-.265)+.004),(0,.1,1),.0185,.006,"Satin",.001); disc("Int_StartBtn",(.072,-.265,top(-.265)+.006),(0,.1,1),.016,.006,"RedKey",.001); picture("Int_StartFace",(.072,-.265,top(-.265)+.0092),(-1,0,0),(0,-1,.1),.0265,.0265,"StartButton",off=.0004)
kx=.010; ky=-.075; kz=top(ky); disc("Int_iDriveBase",(kx,ky,kz+.003),nz,.032,.004,"GlossBlack",.001); disc("Int_iDriveKnob",(kx,ky,kz+.013),nz,.0245,.020,"Knurl",.002,seg=96); disc("Int_iDriveTop",(kx,ky,kz+.0235),nz,.0215,.002,"GlossBlack",.0006)
for i,(dx,dy) in enumerate([(-.045,-.028),(-.045,0),(-.045,.028),(.045,-.028),(.045,0),(.045,.028)]): rbox(f"Int_Key{i}",(kx+dx,ky+dy,top(ky+dy)+.0045),(.022,.022,.006),"GlossBlack",.002)
for i,(dx,t) in enumerate([(-.06,"RedKey"),(-.034,"GlossBlack"),(-.06,"GlossBlack")]): rbox(f"Int_MKey{i}",(dx-.004,-.262+(.028 if i==2 else 0),top(-.25)+.0055),(.022,.022,.007),t,.002)
# arm rest
S=[]
for y in np.linspace(.045,.405,50):
    e=min(1,((y-.045)/.03),((.405-y)/.03)); e=math.sqrt(max(0,1-(1-e)**2)); S.append([Vector((.103*u,y,.668+(.034*e)*((1-abs(u)**6)))) for u in np.linspace(-1,1,31)])
loft("Int_ArmRest",S,"LeatherBlack",out=(0,0,1),sm=60); stitch("Int_ArmStitch",[[Vector((s*.079,y,.668+.034*(1-(.079/.103)**6)+.0004)) for y in np.linspace(.085,.365,60)] for s in(-1,1)])
tube("Int_ArmSplit",[(0,y,.7022) for y in np.linspace(.08,.37,20)],.0008,"MatteBlack",seg=6)
