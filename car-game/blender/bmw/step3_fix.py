import bpy, bmesh, math
D=bpy.data.objects
def join(a,others):
    bm=bmesh.new(); bm.from_mesh(D[a].data)
    for n in others: bm.from_mesh(D[n].data)
    bm.to_mesh(D[a].data); bm.free()
    for n in others: D.remove(D[n])
join("Circle.055_Car Paint_0",["Circle.055_Car Paint_0.001"])
join("Circle.019_Car Paint_0",["Circle.019_Car Paint_0.001"])
# front right wheel is the left one turned round, so its caliper is at the front; rebuild it as a true mirror
for o in [o for o in D if o.name.startswith("Object442")]: D.remove(o)
for o in [o for o in D if o.name.startswith("Line005")]:
    n=o.copy(); n.data=o.data.copy(); n.name=o.name.replace("Line005","FRmirror"); bpy.context.scene.collection.objects.link(n)
    logo="logo" in o.name
    for v in n.data.vertices: v.co.x=-v.co.x
    n.data.flip_normals()
for o in D:
    if o.type!="MESH": continue
    me=o.data; bm=bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=0.00008)
    bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-6)
    for f in bm.faces: f.smooth=True
    bm.to_mesh(me); bm.free()
    if "custom_normal" in me.attributes: me.attributes.remove(me.attributes["custom_normal"])
    me.set_sharp_from_angle(angle=math.radians(35)); me.update()
bpy.ops.wm.save_as_mainfile(filepath=ROOT+r"\bmw_step3_checked.blend",check_existing=False)
# islands of the pieces that may hold doors or the steering wheel
def islands(me):
    bm=bmesh.new(); bm.from_mesh(me); sh=set(); out=[]
    for v in bm.verts:
        if v in sh: continue
        st=[v]; sh.add(v); isl=[v]
        while st:
            for e in st.pop().link_edges:
                for q in e.verts:
                    if q not in sh: sh.add(q); st.append(q); isl.append(q)
        out.append((len(isl),[round(min(p.co[i] for p in isl),2) for i in range(3)],[round(max(p.co[i] for p in isl),2) for i in range(3)]))
    bm.free(); return out
for n in ["interior.001_Material #2125684715_0","interior.002_Material #2125684715_0","Circle.053_Car Paint_0","Circle.065_Material #2125684715_0","Circle.066_Material #2125684715_0","Circle.067_Material #2125684715_0","Plane.065_Glass.001_0","Plane.066_Material #2125684715_0","Plane.061_Material #2125684715_0","Circle.057_Material #2125684715_0","Circle.051_Material #2125659471_0","rchk.001_Material #2125672888_0","Plane.043_Material #2125659471_0","Plane.057_Material #2125684715_0","Circle.054_Car Paint_0","Circle.055_Car Paint_0"]:
    print(n); [print("  ",i,*x) for i,x in enumerate(islands(D[n].data))]
