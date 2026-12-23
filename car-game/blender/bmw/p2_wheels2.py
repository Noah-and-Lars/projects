# true circles on the rim: split long edges that follow the circle and push the new points out
for w in("FL","FR","RL","RR"):
    o=D[f"{w}_Rim"]
    if o.get("rounded"): continue
    bm=bmesh.new(); bm.from_mesh(o.data); R=lambda v:math.hypot(v.co.y,v.co.z); tot=0
    for rnd in range(2):
        es=[e for e in bm.edges if R(e.verts[0])>.2 and abs(R(e.verts[0])-R(e.verts[1]))<.0006 and abs(e.verts[0].co.x-e.verts[1].co.x)<.004 and e.calc_length()>.009]
        old=set(bm.verts); 
        if not es: break
        tgt={}
        for e in es:
            r=(R(e.verts[0])+R(e.verts[1]))/2; q,v=bmesh.utils.edge_split(e,e.verts[0],.5); f=r/R(v); v.co.y*=f; v.co.z*=f; tot+=1
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]); bm.to_mesh(o.data); bm.free(); smooth(o,30); o["rounded"]=1; print(w,"added",tot)
m=ceramic("Steel_Disc"); N=m.node_tree.nodes
next(n for n in N if n.type=="TEX_VORONOI").inputs["Scale"].default_value=330
r=[n for n in N if n.type=="MAP_RANGE" and abs(n.inputs["To Max"].default_value-.27)<.001][0]; r.inputs["To Min"].default_value=.13; r.inputs["To Max"].default_value=.21
PB("Caliper")["Coat Roughness"].default_value=.06; PB("Caliper")["Base Color"].default_value=(.42,.004,.004,1)
