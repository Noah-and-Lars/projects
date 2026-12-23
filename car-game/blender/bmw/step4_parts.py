"""Separate wheels, steering wheel and doors; each gets an empty at its turning point. Left = +X (nose is -Y)."""
import bpy, bmesh, math
from mathutils import Vector, Matrix
import numpy as np
D=bpy.data.objects; SC=bpy.context.scene
def coll(n):
    c=bpy.data.collections.get(n) or bpy.data.collections.new(n)
    if n not in SC.collection.children: SC.collection.children.link(c)
    return c
def move(o,c):
    for k in list(o.users_collection): k.objects.unlink(o)
    coll(c).objects.link(o)
def islands(bm):
    seen={}; k=0; out=[]
    for f in bm.faces:
        if f in seen: continue
        st=[f]; seen[f]=k; g=[f]
        while st:
            for v in st.pop().verts:
                for q in v.link_faces:
                    if q not in seen: seen[q]=k; st.append(q); g.append(q)
        out.append(g); k+=1
    return out
def box(fs):
    P=[v.co for f in fs for v in f.verts]
    return Vector([min(p[i] for p in P) for i in range(3)]),Vector([max(p[i] for p in P) for i in range(3)])
def cut(o,pick,name):
    """Move the faces chosen by pick(bm)->set into a new object."""
    bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    idx={f.index for f in pick(bm)}; bm.free()
    if not idx: print("nothing for",name); return None
    n=o.copy(); n.data=o.data.copy(); n.name=name; SC.collection.objects.link(n)
    for ob,keep in ((n,True),(o,False)):
        bm=bmesh.new(); bm.from_mesh(ob.data)
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if (f.index in idx)!=keep],context="FACES"); bm.to_mesh(ob.data); bm.free()
    if not len(o.data.polygons): D.remove(o)
    return n
def empty(name,loc,parent=None,size=.12,col="Pivots",rot=None):
    e=D.new(name,None); e.empty_display_size=size; e.empty_display_type="ARROWS"; coll(col).objects.link(e)
    e.matrix_world=Matrix.Translation(loc)@(rot.to_4x4() if rot else Matrix.Identity(4))
    if parent: attach(e,parent)
    return e
def attach(o,p):
    bpy.context.view_layer.update(); mw=o.matrix_world.copy(); o.parent=p; o.matrix_parent_inverse=p.matrix_world.inverted(); o.matrix_world=mw
root=empty("BMW_M4_CSL",(0,0,0),size=.5)
get=lambda s:next(o for o in D if o.name.startswith(s))
# ---- wheels
WH={"RL":"Circle.068","RR":"Circle.070","FL":"Line005","FR":"FRmirror"}
KIND={"Car_plastic_dark":"Tyre","Material_2125659471":"Rim","logo":"CapBadge","Material_111":"Disc","black222":"Disc","material_34":"DiscFace","Iron_Clean_Distorted":"DiscFace",
      "Material_1112":"Caliper","Material_2125659012":"CaliperParts","Material_2125696015":"CaliperParts","black.001":"Hub","black.002":"Pads","Material_2125696013":"Pads","Material_2125696012":"Pads"}
for w,src in WH.items():
    obs=[o for o in D if o.name.startswith(src+"_")]
    ty=next(o for o in obs if o.active_material.name=="Car_plastic_dark")
    bm=bmesh.new(); bm.from_mesh(ty.data); lo,hi=box(bm.faces); bm.free(); c=(lo+hi)/2
    hub=empty("Hub_"+w,c,root); spin=empty("Wheel_"+w,c,hub,.2)
    for o in obs:
        k=KIND[o.active_material.name]; o.name=f"{w}_{k}"; o.data.transform(Matrix.Translation(-c)); o.location=c; move(o,"Wheels")
        attach(o,hub if k in("Caliper","CaliperParts","Hub","Pads") else spin)
    print(w,"pivot",[round(x,3) for x in c],sorted(o.name for o in obs))
# ---- steering wheel
it=get("interior.001")
def sw(bm):
    out=set()
    for g in islands(bm):
        lo,hi=box(g); m=(lo+hi)/2; s=hi-lo
        if .38<m.x<.44 and m.y<-.2 and m.z>.88 and .24<s.x<.32 and s.y<.13: out|=set(g)
    return out
st=cut(it,sw,"SteeringWheel_Mesh")
P=np.array([v.co for v in st.data.vertices]); bm=bmesh.new(); bm.from_mesh(st.data)
gs=sorted(islands(bm),key=len); R=np.array([v.co for v in {v for f in gs[-1] for v in f.verts}]); bm.free()
c=(R.min(0)+R.max(0))/2; U,S,V=np.linalg.svd(R-R.mean(0),full_matrices=False); ax=Vector(V[2])
if ax.y<0: ax=-ax
# keep it exactly in the car's lengthwise plane
ax.x=0; ax.normalize(); print("steering axis tilt",round(math.degrees(math.asin(ax.z)),1),"pieces",len(gs),"spread",S)
X=Vector((1,0,0)); Z=ax; Y=Z.cross(X)
rot=Matrix((X,Y,Z)).transposed()
sp=empty("SteeringWheel",c,root,.2,rot=rot); move(st,"Interior"); attach(st,sp)
# ---- doors
belt=lambda y:.975-.02*(y+.7)/1.35*-1
for side,s in (("L",1),("R",-1)):
    piv=empty("Door_"+side,(s*.83,-.715,.62),root,.25)
    L=[]
    def take(src,name,cond):
        o=[q for q in D if q.type=="MESH" and q.name.startswith(src)]
        n=cut(o[0],cond,f"Door{side}_{name}") if o else None
        if n: L.append(n)
    on=lambda bm,f=lambda lo,hi:True:{q for g in islands(bm) if (box(g)[0].x+box(g)[1].x)*s>0 and f(*box(g)) for q in g}
    take("Circle.053","Paint",on)
    take("Circle.051","BeltTrim",lambda bm:on(bm,lambda lo,hi:hi.z<1.0))
    low=lambda bm:{f for f in on(bm,lambda lo,hi:hi.y<.72) if f.calc_center_median().z<belt(f.calc_center_median().y)+.012}
    take("Circle.051","FrameSill",low)
    take("Circle.067","InnerSill",low)
    take("Plane.065","Glass",on)
    take("rchk.001","Handle",on)
    for src,n in (("Plane.033","MirrorShell"),("Plane.039","MirrorInner"),("Plane.042","MirrorStrip"),("Plane.044","MirrorGlass"),("Plane.043","MirrorFoot")): take(src,n,on)
    card=[q for q in D if q.name.startswith("Circle.065")][0]
    bm=bmesh.new(); bm.from_mesh(card.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,.64,0),plane_no=(0,1,0)); bm.to_mesh(card.data); bm.free()
    take("Circle.065","Card",lambda bm:{f for f in bm.faces if f.calc_center_median().x*s>0 and f.calc_center_median().y<.64})
    for o in L: move(o,"Doors"); attach(o,piv)
    print("door",side,[(o.name,len(o.data.polygons)) for o in L])
for o in [o for o in D if o.type=="MESH" and not o.parent and o.name in SC.objects]: attach(o,root)
D_look=D.get("_look")
bpy.ops.wm.save_as_mainfile(filepath=ROOT+r"\bmw_step4_parts.blend",check_existing=False)
