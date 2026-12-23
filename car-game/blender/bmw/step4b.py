import math
from mathutils import Matrix
D=bpy.data.objects
bpy.context.view_layer.update()
cb=[o for o in D if o.name.startswith("24698910")][0]
bm=bmesh.new(); bm.from_mesh(cb.data)
for g in islands(bm): print("carbon",len(g),[[round(x,2) for x in v] for v in box(g)])
bm.free()
for side,s in (("L",1),("R",-1)):
    n=cut(cb,lambda bm:{q for g in islands(bm) if (box(g)[0].x+box(g)[1].x)*s>0.4 and box(g)[0].z>.85 and box(g)[1].y<0 for q in g},f"Door{side}_MirrorCap")
    if n: n.parent=None; move(n,"Doors"); attach(n,D["Door_"+side])
bpy.ops.wm.save_as_mainfile(filepath=ROOT+r"\bmw_step4_parts.blend",check_existing=False)
