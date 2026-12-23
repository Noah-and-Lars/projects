import bpy, bmesh, math
from mathutils import Matrix, Vector
ms=[o for o in bpy.data.objects if o.type=="MESH"]
# world space, nose to -Y, centred between the wheels, standing on z=0
for o in ms:
    mw=o.matrix_world.copy(); o.parent=None; o.matrix_world=Matrix.Identity(4)
    if o.data.users>1: o.data=o.data.copy()
    o.data.transform(mw)
    if mw.determinant()<0: o.data.flip_normals()
for o in [o for o in bpy.data.objects if o.type!="MESH"]: bpy.data.objects.remove(o)
def b(objs):
    P=[o.matrix_world@Vector(c) for o in objs for c in o.bound_box]
    return Vector([min(p[i] for p in P) for i in range(3)]),Vector([max(p[i] for p in P) for i in range(3)])
bpy.context.view_layer.update()
T=[bpy.data.objects[n+"_Car plastic dark_0"] for n in ("Circle.068","Circle.070","Line005","Object442")]
lo,hi=b(T); c=(lo+hi)/2
M=Matrix.Rotation(-math.pi/2,4,"Z")@Matrix.Translation((-c.x,-c.y,-lo.z))
for o in ms: o.data.transform(M); o.data.update()
bpy.context.view_layer.update()
lo,hi=b(ms); print("size W L H",[round(x,3) for x in hi-lo],"lo",[round(x,3) for x in lo],"hi",[round(x,3) for x in hi])
body=[o for o in ms if o.active_material.name.startswith("Car_Paint")]
l2,h2=b(body); print("body width without mirrors",round((h2-l2).x,3))
for t in T:
    l,h=b([t]); m=(l+h)/2; print("tyre",t.name,"centre",[round(x,3) for x in m],"dia",round((h-l).z,3),"width",round((h-l).x,3),"lowest",round(l.z,4))
tot=0
for o in ms:
    me=o.data; bm=bmesh.new(); bm.from_mesh(me)
    v0=len(bm.verts); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=0.00005)
    deg=sum(f.calc_area()<1e-10 for f in bm.faces); nm=sum(len(e.link_faces)>2 for e in bm.edges); bd=sum(e.is_boundary for e in bm.edges)
    bad=sum(1 for e in bm.edges if len(e.link_faces)==2 and not e.is_contiguous)
    sh=set(); isl=0
    for v in bm.verts:
        if v in sh: continue
        isl+=1; st=[v]; sh.add(v)
        while st:
            for e in st.pop().link_edges:
                for q in e.verts:
                    if q not in sh: sh.add(q); st.append(q)
    tot+=len(bm.faces)
    if len(bm.faces)>1500: print(o.name,"faces",len(bm.faces),"verts",v0,">",len(bm.verts),"islands",isl,"open",bd,"nonman",nm,"flipped-pairs",bad,"zero",deg,"customN",me.has_custom_normals)
    bm.free()
print("total",tot)
bpy.ops.wm.save_as_mainfile(filepath=ROOT+r"\bmw_step3_checked.blend",check_existing=False)
