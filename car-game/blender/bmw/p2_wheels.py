import bpy,bmesh,math,numpy as np
from mathutils import Vector,Matrix
# run p2_common.py first
PROF=[(.2705,.1240),(.2735,.1310),(.2765,.1348),(.2790,.1362),(.2815,.1366),(.2835,.1362),(.2850,.1356),(.2880,.1358),(.2930,.1356),(.2980,.1349),(.3030,.1338),(.3080,.1322),(.3130,.1297),(.3170,.1268),(.3205,.1238),(.3222,.1218)]
for w in("FL","FR","RL","RR"):
    s=1 if w[1]=="L" else -1; spin=D["Wheel_"+w]; n=360
    kill(f"{w}_Sidewall",f"{w}_CapBadge2",f"{w}_Valve",f"{w}_CaliperLogo")
    # --- sidewall shell with its own lettering coordinates
    V,F,U=[],[],[]
    for k in range(n+1):
        a=2*math.pi*k/n
        for r,x in PROF: V.append((s*(x+.0004),s*r*math.sin(a),r*math.cos(a))); U.append((2*k/n,(r-.2722)/.05))
    m=len(PROF)
    for k in range(n):
        for j in range(m-1):
            q=(k*m+j,k*m+j+1,(k+1)*m+j+1,(k+1)*m+j); F.append(q[::-1])
    o=mesh(f"{w}_Sidewall",V,F,"Wheels",uv=U); face_out(o,Vector((s,0,0))); place(o,spin)
    o.data.materials.append(tyre_side("front" if w[0]=="F" else "rear"))
    # --- smooth domed centre cap
    V,F,U=[(s*.0868,0,0)],[],[(.5,.5)]; N=96; R=[.012,.021,.0275,.0292,.0298]; X=[.0866,.0861,.0854,.0848,.0835]
    for r,x in zip(R,X):
        for k in range(N): a=2*math.pi*k/N; V.append((s*x,s*r*math.sin(a),r*math.cos(a))); U.append((.5+.5*math.sin(a)*r/.0292,.5+.5*math.cos(a)*r/.0292))
    F=[(0,1+k,1+(k+1)%N) for k in range(N)]+[(1+j*N+k,1+(j+1)*N+k,1+(j+1)*N+(k+1)%N,1+j*N+(k+1)%N) for j in range(len(R)-1) for k in range(N)]
    o=mesh(f"{w}_CapBadge2",V,F,"Wheels",uv=U,uvname="badge"); face_out(o,Vector((s,0,0))); place(o,spin); o.data.materials.append(MT("Badge"))
    D[f"{w}_CapBadge"].hide_render=True; D[f"{w}_CapBadge"].hide_set(True)
    # --- caliper logo: a fine grid laid onto the caliper by ray casting
    cal=D[f"{w}_Caliper"]; hub=D["Hub_"+w]; fr=w[0]=="F"; cy,L,H=((.178,.115,.0383) if fr else(-.178,.084,.028)); G=(48,16); V,U=[],[]
    from mathutils.bvhtree import BVHTree
    bvh=BVHTree.FromPolygons([v.co for v in cal.data.vertices],[p.vertices for p in cal.data.polygons]); miss=0
    for i in range(G[0]+1):
        for j in range(G[1]+1):
            u,v=i/G[0],j/G[1]; z=(u-.5)*L; y=cy+(v-.5)*H*(-1)*s   # reads from bottom to top
            h=bvh.ray_cast(Vector((s*.3,y,z)),Vector((-s,0,0)))
            if h[0] is None: miss+=1; x=.05
            else: x=abs(h[0].x)
            V.append((s*(x+.0004),y,z)); U.append((u,v))
    F=[(i*(G[1]+1)+j,(i+1)*(G[1]+1)+j,(i+1)*(G[1]+1)+j+1,i*(G[1]+1)+j+1) for i in range(G[0]) for j in range(G[1])]
    o=mesh(f"{w}_CaliperLogo",V,F,"Wheels",uv=U); face_out(o,Vector((s,0,0))); place(o,hub); o.data.materials.append(decal("MLogo","m_logo.png"))
    xs=[abs(v[0]) for v in V]; print(w,"logo misses",miss,"depth spread",round(max(xs)-min(xs),4))
    # --- valve
    bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.0042,depth=.03); v=bpy.context.object; v.name=f"{w}_Valve"; v.data.transform(Matrix.Rotation(math.radians(75),4,"Y") if s>0 else Matrix.Rotation(math.radians(-75),4,"Y")); v.data.transform(Matrix.Translation((s*.098,s*.247*math.sin(.30),-.247*math.cos(.30)))); place(v,spin); tocoll(v,"Wheels"); v.data.materials.append(MT("BlackPlastic")); smooth(v)
# rounded edges on hard parts
for n,r in(("Rim",.0011),("Caliper",.0012),("DarkMetal",.0006)): bevel(MT(n),r)
# carbon-ceramic discs
MT_replace("Steel_Disc",ceramic); 
for w in("FL","FR","RL","RR"): setmat(D[f"{w}_DiscFace"],bpy.data.materials["M_Steel_Disc"])
# rubber: less uniform
p=PB("Tyre"); p["Base Color"].default_value=(.018,.018,.0185,1); p["Roughness"].default_value=.68
for w,a in(("RL",17),("RR",-11),("FL",4),("FR",9)): D["Wheel_"+w].rotation_euler=(math.radians(a),0,0)
