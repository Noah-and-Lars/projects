with bpy.data.libraries.load(ROOT+r"\bmw_m4_csl_piece1.blend") as (a,b): b.objects=[f"{w}_Rim" for w in("FL","FR","RL","RR")]
for src,w in zip(b.objects,("FL","FR","RL","RR")):
    o=D[f"{w}_Rim"]; me=src.data; me.materials.clear(); me.materials.append(MT("Rim")); o.data=me; D.remove(src)
    bm=bmesh.new(); bm.from_mesh(me); R=lambda v:math.hypot(v.co.y,v.co.z)
    bmesh.ops.join_triangles(bm,faces=bm.faces,angle_face_threshold=math.radians(8),angle_shape_threshold=math.radians(60))
    for rnd in range(2):
        A=lambda v:math.atan2(v.co.y,v.co.z)
        es=[e for e in bm.edges if R(e.verts[0])>.2 and abs(R(e.verts[0])-R(e.verts[1]))<.0008 and abs((A(e.verts[0])-A(e.verts[1])+math.pi)%(2*math.pi)-math.pi)>math.radians(1.6)]
        if not es: break
        mid={}
        for e in es: mid[tuple(((e.verts[0].co+e.verts[1].co)/2).to_tuple(5))]=(R(e.verts[0])+R(e.verts[1]))/2
        g=bmesh.ops.subdivide_edges(bm,edges=es,cuts=1,use_grid_fill=True)
        for v in g["geom_inner"]:
            if isinstance(v,bmesh.types.BMVert):
                r=mid.get(tuple(v.co.to_tuple(5)))
                if r: f=r/R(v); v.co.y*=f; v.co.z*=f
    bm.to_mesh(me); bm.free(); smooth(o,30); o["rounded"]=1
    if "WN" not in o.modifiers: m=o.modifiers.new("WN","WEIGHTED_NORMAL"); m.keep_sharp=True; m.weight=60
