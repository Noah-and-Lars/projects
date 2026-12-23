"""Small building tools: lofts, rounded boxes, tubes, stitches, laid-on pictures. Car space, metres."""
from mathutils.bvhtree import BVHTree
ROOTO=D["BMW_M4_CSL"]; X_=Vector((1,0,0)); Y_=Vector((0,1,0)); Z_=Vector((0,0,1))
def fin(o,m=None,parent=None,sm=40):
    p=parent or ROOTO
    if m: 
        o.data.materials.clear()
        for k in (m if isinstance(m,(list,tuple)) else [m]): o.data.materials.append(MT(k))
    if sm: smooth(o,sm)
    if p is not ROOTO: o.data.transform(p.matrix_world.inverted())
    place(o,p); return o
def loft(n,secs,m,closed=False,caps=False,mi=None,parent=None,out=None,sm=40,flip=False):
    A=len(secs); B=len(secs[0]); V=[tuple(p) for s in secs for p in s]; F=[]; I=[]
    for i in range(A-1):
        for j in range(B if closed else B-1):
            q=(i*B+j,i*B+(j+1)%B,(i+1)*B+(j+1)%B,(i+1)*B+j); F.append(q[::-1] if flip else q); I.append(mi(i,j) if mi else 0)
    if caps:
        F+= [tuple(range(B)) if not flip else tuple(range(B))[::-1], tuple(range((A-1)*B,A*B))[::-1] if not flip else tuple(range((A-1)*B,A*B))]; I+=[0,0]
    kill(n); o=mesh(n,V,F,"Interior"); o.data.materials.clear()
    bm=bmesh.new(); bm.from_mesh(o.data)
    if closed or caps: bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.to_mesh(o.data); bm.free()
    if out is not None: face_out(o,Vector(out))
    fin(o,m,parent,sm)
    if mi: o.data.polygons.foreach_set("material_index",I)
    return o
def rbox(n,c,s,m,r=.003,rot=None,parent=None,seg=3):
    kill(n); bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector((v.co.x*s[0],v.co.y*s[1],v.co.z*s[2]))
    r=min(r,min(s)*.49); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=r,segments=seg,profile=.5,affect="EDGES")
    M=Matrix.Translation(c)@(rot.to_4x4() if rot else Matrix.Identity(4)); bm.transform(M); me=bpy.data.meshes.new(n); bm.to_mesh(me); bm.free()
    o=D.new(n,me); bpy.context.scene.collection.objects.link(o); tocoll(o,"Interior"); return fin(o,m,parent)
def disc(n,c,ax,r,d,m,bev=.001,parent=None,seg=48,r2=None):
    kill(n); bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r2 or r,depth=d)
    if bev: bmesh.ops.bevel(bm,geom=[e for e in bm.edges if any(len(f.verts)>4 for f in e.link_faces)],offset=bev,segments=3,profile=.5,affect="EDGES")
    bm.transform(Matrix.Translation(c)@Vector(ax).to_track_quat("Z","Y").to_matrix().to_4x4()); me=bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); o=D.new(n,me); bpy.context.scene.collection.objects.link(o); tocoll(o,"Interior"); return fin(o,m,parent)
def frames(P,closed):
    P=[Vector(p) for p in P]; n=len(P); T=[((P[(i+1)%n] if closed or i<n-1 else P[i])-(P[i-1] if closed or i>0 else P[i])).normalized() for i in range(n)]
    N=T[0].orthogonal().normalized(); out=[]
    for i in range(n): N=(N-T[i]*N.dot(T[i])).normalized(); out.append((P[i],T[i],N,T[i].cross(N)))
    return out
def tube(n,P,r,m,closed=False,seg=12,parent=None,flat=1):
    rr=r if callable(r) else (lambda i:r); S=[[p+(N*math.cos(2*math.pi*k/seg)+B*math.sin(2*math.pi*k/seg)*flat)*rr(i) for k in range(seg)] for i,(p,T,N,B) in enumerate(frames(P,closed))]
    if closed: S.append(S[0])
    return loft(n,S,m,closed=True,caps=not closed,parent=parent)
def resample(P,step):
    P=[Vector(p) for p in P]; L=[0]
    for a,b in zip(P,P[1:]): L.append(L[-1]+(b-a).length)
    k=max(2,int(L[-1]/step)); out=[]; j=0
    for i in range(k+1):
        t=L[-1]*i/k
        while j<len(L)-2 and L[j+1]<t: j+=1
        out.append(P[j].lerp(P[j+1],(t-L[j])/max(1e-9,L[j+1]-L[j])))
    return out
def stitch(n,paths,m="Stitch",ln=.0052,gap=.0032,r=.00055,parent=None):
    V,F=[],[]
    for P in paths:
        Q=resample(P,ln+gap)
        for a,b in zip(Q,Q[1:]):
            d=(b-a); t=d.normalized(); e=a+t*ln; N=t.orthogonal().normalized(); B=t.cross(N); b0=len(V)
            for q,s in((a,.35),(a+t*.0008,1),(e-t*.0008,1),(e,.35)):
                for k in range(6): V.append(q+(N*math.cos(k*math.pi/3)+B*math.sin(k*math.pi/3))*r*s)
            for i in range(3):
                for k in range(6): F.append((b0+i*6+k,b0+i*6+(k+1)%6,b0+(i+1)*6+(k+1)%6,b0+(i+1)*6+k))
    kill(n); o=mesh(n,[tuple(v) for v in V],F,"Interior"); return fin(o,m,parent,None)
def picture(n,c,right,up,w,h,m,parent=None,lay=None,off=.0005,g=(1,1)):
    """Flat picture; lay=[objects] drops it onto their surface."""
    right=Vector(right).normalized(); up=Vector(up).normalized(); nr=right.cross(up); bv=None
    if lay:
        vv,ff=[],[]
        for o in lay: b=len(vv); vv+=[o.matrix_world@v.co for v in o.data.vertices]; ff+=[[b+i for i in p.vertices] for p in o.data.polygons]
        bv=BVHTree.FromPolygons(vv,ff)
    V,U=[],[]
    for i in range(g[0]+1):
        for j in range(g[1]+1):
            p=Vector(c)+right*((i/g[0]-.5)*w)+up*((j/g[1]-.5)*h)
            if bv: q=bv.ray_cast(p+nr*.15,-nr); p=q[0] if q[0] else p
            V.append(p+nr*off); U.append((i/g[0],j/g[1]))
    F=[(i*(g[1]+1)+j,(i+1)*(g[1]+1)+j,(i+1)*(g[1]+1)+j+1,i*(g[1]+1)+j+1) for i in range(g[0]) for j in range(g[1])]
    kill(n); o=mesh(n,[tuple(v) for v in V],F,"Interior",uv=U); face_out(o,nr); return fin(o,m,parent,None)
def fillet(P,seg=6):
    """2D path of (a,b,radius) with rounded corners -> list of (a,b); always the same count."""
    out=[P[0][:2]]
    for i in range(1,len(P)-1):
        a,b,c=[Vector(q[:2]) for q in P[i-1:i+2]]; r=P[i][2]; d1=(a-b); d2=(c-b); k=min(r,d1.length*.49,d2.length*.49); p=b+d1.normalized()*k; q=b+d2.normalized()*k
        for t in range(seg+1): t/=seg; out.append(tuple(p*(1-t)**2+b*2*t*(1-t)+q*t*t))
    return out+[P[-1][:2]]
def ss(x,a=0,b=1): x=min(1,max(0,(x-a)/(b-a))); return x*x*(3-2*x)
def curve1(K,t):
    """Smooth value through (t,v) keys."""
    if t<=K[0][0]: return K[0][1]
    for (a,u),(b,v) in zip(K,K[1:]):
        if t<=b: return u+(v-u)*ss(t,a,b)
    return K[-1][1]
def screen(n,f,st,rough=.08):
    m=newmat(n,(0,0,0),rough,0,1,.02); t=texnode(m,f); b=m.node_tree.nodes["Principled BSDF"]; m.node_tree.links.new(t.outputs[0],b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value=st; return m
def grain(n,color,rough,scale,dist,strength,sheen=0,edge=True,coat=0):
    m=newmat(n,color,rough,0,coat,.3); nt=m.node_tree; N=nt.nodes; L=nt.links; b=N["Principled BSDF"]; tc=N.new("ShaderNodeTexCoord")
    if edge: v=N.new("ShaderNodeTexVoronoi"); v.feature="SMOOTH_F1"; v.inputs["Smoothness"].default_value=.4
    else: v=N.new("ShaderNodeTexNoise"); v.inputs["Detail"].default_value=4
    v.inputs["Scale"].default_value=scale; bu=N.new("ShaderNodeBump"); bu.inputs["Distance"].default_value=dist; bu.inputs["Strength"].default_value=strength; bu.invert=edge
    L.new(tc.outputs["Object"],v.inputs["Vector"]); L.new(v.outputs[0],bu.inputs["Height"]); L.new(bu.outputs[0],b.inputs["Normal"])
    b.inputs["Sheen Weight"].default_value=sheen; b.inputs["Sheen Roughness"].default_value=.45; b.inputs["Sheen Tint"].default_value=(1,1,1,1); return m
grain("LeatherBlack",(.017,.017,.0175),.46,620,.0005,.55); grain("Alcantara",(.024,.024,.026),.95,1500,.0004,.6,.35,False); grain("Carpet",(.017,.017,.018),1,700,.004,1,.25,False); grain("SoftPlastic",(.018,.018,.0185),.62,900,.00025,.5)
newmat("Stitch",(.55,.012,.010),.6); newmat("StitchGrey",(.25,.25,.26),.6); newmat("Satin",(.30,.30,.31),.32,1); newmat("Knurl",(.42,.42,.43),.25,1); newmat("RedKey",(.5,.01,.008),.35,0,.6,.1); newmat("Belt",(.013,.013,.014),.75)
screen("ScreenCluster","cluster.png",1.5); screen("ScreenCentre","display.png",1.5); screen("PanelClimate","climate.png",.7,.2); screen("PanelAudio","audio.png",.6,.25); screen("StartButton","start.png",.35,.3)
m=decal("SeatBadge","seat_badge.png",.4); m.node_tree.links.new([n for n in m.node_tree.nodes if n.type=="TEX_IMAGE"][0].outputs[0],m.node_tree.nodes["Principled BSDF"].inputs["Emission Color"]); PB("SeatBadge")["Emission Strength"].default_value=.9
