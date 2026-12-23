"""Close-up views for piece 2. shot(name) renders one; the doors can be opened for the cabin views."""
import bpy, math, studio, time
from mathutils import Matrix, Vector
D=bpy.data.objects
V={ # name: location, target, lens, fstop, door open
 "wheel_front":((2.75,-2.35,.55),(.84,-1.42,.34),60,8,0),
 "wheel_rear":((2.7,2.2,.6),(.84,1.42,.34),60,8,0),
 "brake":((1.75,-1.30,.42),(.84,-1.33,.36),75,5.6,0),
 "tyre":((1.75,-2.35,.42),(.86,-1.60,.33),70,8,0),
 "headlight":((1.35,-3.35,.80),(.60,-2.0,.65),85,8,0),
 "taillight":((1.75,3.35,1.0),(.62,2.05,.83),75,8,0),
 "rear":((1.9,4.2,.75),(.25,2.2,.55),60,8,0),
 "cabin_driver":((1.75,.75,1.32),(.25,-.35,.85),32,11,1),
 "dash":((.05,.42,1.18),(.12,-.55,.86),22,16,0),
 "seats":((1.9,-.75,1.25),(.15,.35,.75),32,11,1),
}
def doors(k):
    for n,a in(("Door_L",62),("Door_R",-62)): D[n].matrix_world=Matrix.Translation(D[n].matrix_world.translation)@Matrix.Rotation(math.radians(-a*k),4,"Z")
    bpy.context.view_layer.update()
def cabin(on):
    """Soft lights inside the car, only for cabin pictures."""
    if "CabinTop" not in D:
        studio.area_light("CabinTop",(0,.1,1.20),(0,.1,0),(.7,.9),7,(1,.96,.9)); studio.area_light("CabinDoor",(1.9,.0,1.5),(.2,-.1,.7),(1.4,.8),45,(.95,.97,1))
    for n in("CabinTop","CabinDoor"): D[n].hide_render=not on
def shot(n,folder="checks",pre="",w=1100,h=620,s=48,gpu=True):
    loc,t,l,f,o=V[n]; cn="Close_"+n
    if cn in D: D.remove(D[cn])
    c=studio.camera(cn,loc,t,l,f); c.data.clip_start=.01
    doors(o); cabin(n in CAB)
    r=studio.render(c,ROOT+rf"\{folder}\{pre}{n}.jpg",w,h,s,gpu); doors(0); cabin(False)
    print(n,round(r,1),"s"); return r
CAB={"cabin_driver","dash","seats"}
KEY={ # soft box per close-up: offset from the target, size, watts
 "wheel_front":((1.6,-1.3,1.9),(1.6,1.0),34),"wheel_rear":((1.6,1.3,1.9),(1.6,1.0),34),"brake":((1.3,-.9,1.4),(1.0,.8),15),"tyre":((1.3,-1.3,1.3),(1.0,.5),16)}
_shot=shot
def shot(n,*a,**k):
    if n in KEY:
        off,sz,p=KEY[n]; t=Vector(V[n][1]); L=studio.area_light("CloseKey",t+Vector(off),t,sz,p)
    r=_shot(n,*a,**k)
    if n in KEY: D.remove(L)
    return r
