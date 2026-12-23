"""New materials for paint, glass, tyres, lights, carbon and trim, chosen by the old material name with exceptions per piece."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix
D=bpy.data.objects
def mat(name,color,rough=.5,metal=0,coat=0,coat_rough=.03,emit=None,strength=0,ior=1.5):
    m=bpy.data.materials.get("M_"+name)
    if m: bpy.data.materials.remove(m)
    m=bpy.data.materials.new("M_"+name); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]; i=b.inputs
    i["Base Color"].default_value=(*color,1); i["Roughness"].default_value=rough; i["Metallic"].default_value=metal
    i["Coat Weight"].default_value=coat; i["Coat Roughness"].default_value=coat_rough; i["IOR"].default_value=ior
    if emit: i["Emission Color"].default_value=(*emit,1); i["Emission Strength"].default_value=strength
    m.diffuse_color=(*color,1); m.metallic=metal; m.roughness=rough
    return m
def glass(name,tint,dark):
    """Thin pane: mostly see-through with a clean surface reflection; lets light into the cabin and lamps."""
    m=mat(name,(0,0,0),0); nt=m.node_tree; N=nt.nodes; N.remove(N["Principled BSDF"]); out=N["Material Output"]
    t=N.new("ShaderNodeBsdfTransparent"); t.inputs[0].default_value=(*[c*dark for c in tint],1)
    g=N.new("ShaderNodeBsdfGlossy"); g.inputs["Roughness"].default_value=.0; g.inputs["Color"].default_value=(1,1,1,1)
    f=N.new("ShaderNodeFresnel"); f.inputs["IOR"].default_value=1.5
    ge=N.new("ShaderNodeNewGeometry"); mx=N.new("ShaderNodeMixShader")
    # same reflection from both sides of the pane
    io=N.new("ShaderNodeMix"); io.inputs[2].default_value=1.5; io.inputs[3].default_value=1/1.5
    nt.links.new(ge.outputs["Backfacing"],io.inputs[0]); nt.links.new(io.outputs[0],f.inputs["IOR"])
    nt.links.new(f.outputs[0],mx.inputs[0]); nt.links.new(t.outputs[0],mx.inputs[1]); nt.links.new(g.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],out.inputs[0])
    m.surface_render_method="BLENDED"; m.diffuse_color=(*tint,.25); return m
# --- 2x2 twill carbon weave, 8 threads of 2 mm across the tile
n=256; th=n//8; y,x=np.mgrid[0:n,0:n]; over=((x//th+y//th)%4)<2
u=np.where(over,(x%th)/th,(y%th)/th); sh=.55+.45*np.sin(np.pi*u)
v=np.where(over,.050,.018)*sh; px=np.ones((n,n,4),np.float32); px[...,0]=v; px[...,1]=v; px[...,2]=v*1.04
im=bpy.data.images.get("carbon_twill") or bpy.data.images.new("carbon_twill",n,n,float_buffer=True); im.pixels.foreach_set(px.ravel()); im.update(); im.pack()
def carbon():
    m=mat("Carbon",(.03,.03,.03),.38,.35,1,.03); nt=m.node_tree; N=nt.nodes; b=N["Principled BSDF"]
    tc=N.new("ShaderNodeTexCoord"); mp=N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(62.5,)*3; mp.inputs["Rotation"].default_value=(0,0,0)
    t=N.new("ShaderNodeTexImage"); t.image=im; t.projection="BOX"; t.projection_blend=.15
    nt.links.new(tc.outputs["Object"],mp.inputs[0]); nt.links.new(mp.outputs[0],t.inputs[0]); nt.links.new(t.outputs[0],b.inputs["Base Color"]); return m
def bumpy(m,scale,dist,strength):
    nt=m.node_tree; N=nt.nodes; tc=N.new("ShaderNodeTexCoord"); no=N.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=scale; no.inputs["Detail"].default_value=3
    bu=N.new("ShaderNodeBump"); bu.inputs["Distance"].default_value=dist; bu.inputs["Strength"].default_value=strength
    nt.links.new(tc.outputs["Object"],no.inputs["Vector"]); nt.links.new(no.outputs[0],bu.inputs["Height"]); nt.links.new(bu.outputs[0],N["Principled BSDF"].inputs["Normal"]); return m
def roundel():
    m=mat("Badge",(.5,.5,.5),.3,0,1,.02); nt=m.node_tree; t=nt.nodes.new("ShaderNodeTexImage"); t.image=bpy.data.images.load(ROOT+r"\textures\roundel.png",check_existing=True); t.image.pack()
    uv=nt.nodes.new("ShaderNodeUVMap"); uv.uv_map="badge"; nt.links.new(uv.outputs[0],t.inputs[0]); nt.links.new(t.outputs[0],nt.nodes["Principled BSDF"].inputs["Base Color"]); return m
M={"paint":mat("Paint",(.20,.215,.23),.34,.9,1,.16),"carbon":carbon(),"gloss":mat("GlossBlack",(.008,.008,.009),.12,0,1),
 "plastic":mat("BlackPlastic",(.012,.012,.013),.42),"matte":mat("MatteBlack",(.008,.008,.008),.8),"red":mat("RedAccent",(.55,.008,.006),.3,0,1),
 "window":glass("Window",(.93,.97,.95),.86),"tint":glass("WindowDark",(.8,.85,.84),.42),"lens":glass("LampCover",(1,1,1),.97),"redlens":glass("TailCover",(1,.55,.5),.8),
 "tyre":bumpy(mat("Tyre",(.016,.016,.017),.72),420,.0004,.5),"rim":mat("Rim",(.045,.046,.05),.28,.9,.6,.06),"cal":mat("Caliper",(.5,.006,.005),.28,0,1),
 "disc":mat("DiscDark",(.09,.09,.095),.5,.8),"steel":mat("Steel",(.42,.42,.44),.3,1),"iron":mat("DarkMetal",(.07,.07,.075),.4,.9),"exh":mat("Exhaust",(.10,.095,.095),.18,1),
 "chrome":mat("Chrome",(.8,.8,.82),.06,1),"mirror":mat("Mirror",(.85,.87,.88),.01,1),"blue":mat("LaserBlue",(.01,.09,.45),.2,.3,1),
 "drl":mat("DaylightYellow",(1,.75,.25),.3,emit=(1,.62,.14),strength=9),"beam":mat("BeamLens",(.75,.8,.85),.05,1,emit=(.85,.93,1),strength=.6),
 "tube":mat("TailTube",(.6,.004,.003),.2,0,1,emit=(1,.012,.008),strength=9),"redin":mat("TailRed",(.32,.004,.003),.25,.3,1),"reflector":mat("Reflector",(.42,.004,.004),.15,.2,1),
 "leather":bumpy(mat("Leather",(.014,.014,.015),.55),350,.0006,.35),"mblue":mat("M_Lightblue",(.03,.25,.62),.3,0,1),"mdark":mat("M_Darkblue",(.01,.03,.16),.3,0,1),
 "badge":roundel(),"plate":mat("Plate",(.02,.02,.021),.35),"silver":mat("Silver",(.6,.6,.62),.25,1)}
OLD={"Car_Paint":"paint","Material_2125672888":"paint","Car_plastic_dark":"plastic","Material_2125684715":"plastic","Material_2125659471":"gloss","black":"plastic","04_-_Default":"plate",
 "Car_chrome":"red","Material.008":"silver","material":"red","Material.004":"red","Material.005":"red","Material.006":"red","Material.007":"red","black2":"mblue","black3":"mdark","logo":"badge",
 "Red_Light":"tube","steel2":"chrome","Glass.001":"window","glasss2222":"lens","mirror":"mirror","red2":"reflector","Material_21256791443":"reflector","Chrome1111":"chrome","lightt":"drl","Car_Paint_.001":"blue"}
EXC={"Circle.020":"carbon","Circle.004":"carbon","24698910":"carbon","Circle.017":"carbon","Circle.013":"carbon","Circle.023":"exh","Circle.011":"lens","Circle.037":"redlens",
 "Circle.035":"redin","Circle.036":"redin","NurbsPath.005":"redin","NurbsPath.001":"redin","Plane.030":"reflector","Plane.018":"beam","Plane.019":"beam","Plane.057":"matte","Circle.061":"tint","Plane.076":"tint",
 "interior":"leather","SteeringWheel_Mesh":"leather","Circle.065":"leather","DoorL_Card":"leather","DoorR_Card":"leather","DoorL_MirrorCap":"carbon","DoorR_MirrorCap":"carbon","Circle.021":"gloss","Circle.005":"gloss","Circle.024":"gloss","Plane.002":"gloss","Circle.034":"plastic",
 "Circle.066":"matte","Circle.055":"paint"}
WHEEL={"Tyre":"tyre","Rim":"rim","CapBadge":"badge","Disc":"disc","DiscFace":"steel","Caliper":"cal","CaliperParts":"iron","Hub":"iron","Pads":"iron"}
for o in [o for o in D if o.type=="MESH"]:
    if "oldmat" not in o: o["oldmat"]=o.active_material.name
    k=None
    if o.name[:3] in("FL_","FR_","RL_","RR_"): k=WHEEL[o.name[3:].split(".")[0]]
    else: k=next((v for p,v in EXC.items() if o.name.startswith(p)),None) or OLD[o["oldmat"]]
    o.data.materials.clear(); o.data.materials.append(M[k])
    o.data.polygons.foreach_set("material_index",[0]*len(o.data.polygons))
# side marker existed only on the left: mirror it
if "SideMarker_R" not in D:
    a=next(o for o in D if o.name.startswith("Plane.030")); a.name="SideMarker_L"
    r=a.copy(); r.data=a.data.copy(); r.name="SideMarker_R"; a.users_collection[0].objects.link(r); r.data.transform(Matrix.Scale(-1,4,(1,0,0))); r.data.flip_normals()
# badges: flat coordinates measured from each disc (upright, reading correctly from outside)
for o in [o for o in D if o.type=="MESH" and o["oldmat"]=="logo"]:
    me=o.data; bm=bmesh.new(); bm.from_mesh(me); uv=bm.loops.layers.uv.get("badge") or bm.loops.layers.uv.new("badge")
    nrm=sum((f.normal*f.calc_area() for f in bm.faces),Vector()).normalized(); c=o.matrix_world@Vector([(min(v.co[i] for v in bm.verts)+max(v.co[i] for v in bm.verts))/2 for i in range(3)])
    outw=Vector((c.x,0,0)) if abs(c.x)>.5 else Vector((0,c.y,0))
    if nrm.length<.5 or nrm.dot(outw)<0: nrm=-nrm; print("check badge side",o.name,[round(x,2) for x in nrm])
    up=(Vector((0,0,1))-nrm*nrm.z).normalized(); right=up.cross(nrm); mw=o.matrix_world
    R=max(max(abs((mw@v.co-c).dot(up)),abs((mw@v.co-c).dot(right))) for v in bm.verts)
    for f in bm.faces:
        for l in f.loops: d=mw@l.vert.co-c; l[uv].uv=(.5+.5*d.dot(right)/R,.5+.5*d.dot(up)/R)
    bm.to_mesh(me); bm.free()
# the empty front number plate hides the grille: hidden, not deleted
for o in D:
    if o.name.startswith("Object_12"): o.hide_render=True; o.hide_set(True)
NEW={"Circle.055":"Body_Shell","Circle.030":"Body_Bonnet","Circle.018":"Body_FrontWings","Circle.019":"Body_FrontBumper","Circle_Car":"Body_RearBumper","Circle.016":"Body_BootLower","Circle.052":"Body_BootSpoiler","Circle.054":"Body_Sills","Circle.020":"Carbon_Roof","Circle.004":"Carbon_BonnetInserts",
 "24698910":"Carbon_Aero","Circle.017":"Carbon_SideSkirts","Circle.013":"Carbon_RearCorners","Circle.023":"Exhausts","Circle.011":"HeadlightCover","Circle.037":"TaillightCover","Plane.007":"Headlight_DRL","Plane.018":"Headlight_BeamA","Plane.019":"Headlight_BeamB","NurbsPath.015":"Taillight_TubesA","NurbsPath.014":"Taillight_TubesB",
 "Circle.059":"Glass_Windscreen","Circle.061":"Glass_Rear","Plane.076":"Glass_RearSide","Circle.001":"Grille_RedFrame","Plane.057":"Underbody","interior.001":"Interior_Main","interior.002":"Interior_Rear","Object_11":"RearPlate","Object_12":"FrontPlate"}
for o in D:
    for p,nm in NEW.items():
        if o.name.startswith(p): o.name=nm; break
for m in [m for m in bpy.data.materials if not m.name.startswith("M_") and not m.users]: bpy.data.materials.remove(m)
bpy.ops.wm.save_as_mainfile(filepath=ROOT+r"\bmw_step5_materials.blend",check_existing=False)
print("materials",len(M))
