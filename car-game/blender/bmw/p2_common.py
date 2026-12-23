D=bpy.data.objects
def MT(n): return bpy.data.materials["M_"+n]
def PB(n): return MT(n).node_tree.nodes["Principled BSDF"].inputs
def kill(*ns):
    for n in ns:
        if n in D: D.remove(D[n])
def tocoll(o,c):
    C=bpy.data.collections.get(c) or bpy.data.collections.new(c)
    if c not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(C)
    for k in list(o.users_collection): k.objects.unlink(o)
    C.objects.link(o)
def mesh(n,V,F,c,uv=None,uvname="uv"):
    me=bpy.data.meshes.new(n); me.from_pydata(V,[],F); me.polygons.foreach_set("use_smooth",[True]*len(me.polygons))
    if uv:
        l=me.uv_layers.new(name=uvname)
        for lp in me.loops: l.data[lp.index].uv=uv[lp.vertex_index]
    me.update(); o=D.new(n,me); bpy.context.scene.collection.objects.link(o); tocoll(o,c); return o
def face_out(o,d):
    me=o.data
    if sum((p.normal*p.area for p in me.polygons),Vector()).dot(d)<0: me.flip_normals()
def place(o,parent): o.parent=parent; o.matrix_parent_inverse.identity(); o.matrix_basis.identity()
def smooth(o,ang=35):
    o.data.polygons.foreach_set("use_smooth",[True]*len(o.data.polygons)); o.data.set_sharp_from_angle(angle=math.radians(ang))
def setmat(o,m): o.data.materials.clear(); o.data.materials.append(m)
def newmat(n,color=(.5,.5,.5),rough=.5,metal=0,coat=0,coat_rough=.03,emit=None,strength=0):
    m=bpy.data.materials.get("M_"+n) or bpy.data.materials.new("M_"+n); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    b=nt.nodes.new("ShaderNodeBsdfPrincipled"); b.name="Principled BSDF"; o=nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(b.outputs[0],o.inputs[0]); i=b.inputs
    i["Base Color"].default_value=(*color,1); i["Roughness"].default_value=rough; i["Metallic"].default_value=metal; i["Coat Weight"].default_value=coat; i["Coat Roughness"].default_value=coat_rough
    if emit: i["Emission Color"].default_value=(*emit,1); i["Emission Strength"].default_value=strength
    m.diffuse_color=(*color,1); return m
def img(f,data=False):
    i=bpy.data.images.load(ROOT+"\\textures\\"+f,check_existing=True); i.reload()
    if data: i.colorspace_settings.name="Non-Color"
    i.pack(); return i
def texnode(m,f,uv="uv",data=False):
    nt=m.node_tree; t=nt.nodes.new("ShaderNodeTexImage"); t.image=img(f,data); u=nt.nodes.new("ShaderNodeUVMap"); u.uv_map=uv; nt.links.new(u.outputs[0],t.inputs[0]); return t
def tyre_side(k):
    m=newmat("TyreSide_"+k,(.018,.018,.0185),.6); nt=m.node_tree; N=nt.nodes; L=nt.links; b=N["Principled BSDF"]
    t=texnode(m,f"tyre_{k}.png",data=True); bu=N.new("ShaderNodeBump"); bu.inputs["Distance"].default_value=.0011; bu.inputs["Strength"].default_value=1; L.new(t.outputs[0],bu.inputs["Height"])
    tc=N.new("ShaderNodeTexCoord"); no=N.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=900; b2=N.new("ShaderNodeBump"); b2.inputs["Distance"].default_value=.00012; b2.inputs["Strength"].default_value=.5
    L.new(tc.outputs["Object"],no.inputs["Vector"]); L.new(no.outputs[0],b2.inputs["Height"]); L.new(bu.outputs[0],b2.inputs["Normal"]); L.new(b2.outputs[0],b.inputs["Normal"])
    r=N.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value=.42; r.inputs["From Max"].default_value=.9; r.inputs["To Min"].default_value=.66; r.inputs["To Max"].default_value=.42; L.new(t.outputs[0],r.inputs[0]); L.new(r.outputs[0],b.inputs["Roughness"])
    c=N.new("ShaderNodeMix"); c.data_type="RGBA"; c.inputs[6].default_value=(.017,.017,.0175,1); c.inputs[7].default_value=(.034,.034,.035,1); r2=N.new("ShaderNodeMapRange"); r2.inputs["From Min"].default_value=.45; r2.inputs["From Max"].default_value=.85; L.new(t.outputs[0],r2.inputs[0]); L.new(r2.outputs[0],c.inputs[0]); L.new(c.outputs[2],b.inputs["Base Color"]); return m
def decal(n,f,rough=.3,uv="uv"):
    m=newmat(n,(1,1,1),rough,0,1); t=texnode(m,f,uv); b=m.node_tree.nodes["Principled BSDF"]; m.node_tree.links.new(t.outputs[0],b.inputs["Base Color"]); m.node_tree.links.new(t.outputs[1],b.inputs["Alpha"]); m.surface_render_method="BLENDED"; return m
def bevel(m,r):
    nt=m.node_tree; b=nt.nodes.get("EdgeRound") or nt.nodes.new("ShaderNodeBevel"); b.name="EdgeRound"; b.samples=6; b.inputs[0].default_value=r; nt.links.new(b.outputs[0],nt.nodes["Principled BSDF"].inputs["Normal"])
def MT_replace(n,f): return f(n)
def ceramic(n):
    """Carbon-ceramic: dark grey with mottled fibre chips and faint rings from the pads."""
    m=newmat(n,(.12,.12,.12),.34,.55); nt=m.node_tree; N=nt.nodes; L=nt.links; b=N["Principled BSDF"]; tc=N.new("ShaderNodeTexCoord")
    v=N.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value=170; L.new(tc.outputs["Object"],v.inputs["Vector"]); sp=N.new("ShaderNodeSeparateColor"); L.new(v.outputs["Color"],sp.inputs[0])
    r=N.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value=.10; r.inputs["To Max"].default_value=.27; L.new(sp.outputs[0],r.inputs[0])
    xyz=N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"],xyz.inputs[0]); cm=N.new("ShaderNodeCombineXYZ"); L.new(xyz.outputs[1],cm.inputs[0]); L.new(xyz.outputs[2],cm.inputs[1])
    ln=N.new("ShaderNodeVectorMath"); ln.operation="LENGTH"; L.new(cm.outputs[0],ln.inputs[0]); no=N.new("ShaderNodeTexNoise"); no.noise_dimensions="1D"; no.inputs["Scale"].default_value=900; L.new(ln.outputs["Value"],no.inputs["W"])
    r2=N.new("ShaderNodeMapRange"); r2.inputs["From Min"].default_value=.3; r2.inputs["From Max"].default_value=.7; r2.inputs["To Min"].default_value=.7; r2.inputs["To Max"].default_value=1.15; L.new(no.outputs[0],r2.inputs[0])
    mu=N.new("ShaderNodeMath"); mu.operation="MULTIPLY"; L.new(r.outputs[0],mu.inputs[0]); L.new(r2.outputs[0],mu.inputs[1]); cc=N.new("ShaderNodeCombineColor"); [L.new(mu.outputs[0],cc.inputs[i]) for i in range(3)]; L.new(cc.outputs[0],b.inputs["Base Color"])
    r3=N.new("ShaderNodeMapRange"); r3.inputs["To Min"].default_value=.24; r3.inputs["To Max"].default_value=.42; L.new(no.outputs[0],r3.inputs[0]); L.new(r3.outputs[0],b.inputs["Roughness"]); return m
