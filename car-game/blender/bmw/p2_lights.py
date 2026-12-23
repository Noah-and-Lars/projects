def lens(n):
    """Projector lens: dark clear glass with fine ribs, brighter towards the middle, clean reflections on top."""
    m=newmat(n,(.015,.02,.028),.04,.0,1,.0); nt=m.node_tree; N=nt.nodes; L=nt.links; b=N["Principled BSDF"]; b.inputs["IOR"].default_value=1.7
    tc=N.new("ShaderNodeTexCoord"); w=N.new("ShaderNodeTexWave"); w.bands_direction="X"; w.inputs["Scale"].default_value=95; L.new(tc.outputs["Object"],w.inputs["Vector"])
    bu=N.new("ShaderNodeBump"); bu.inputs["Distance"].default_value=.0006; bu.inputs["Strength"].default_value=.6; L.new(w.outputs[1],bu.inputs["Height"]); L.new(bu.outputs[0],b.inputs["Normal"])
    lw=N.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value=.35; r=N.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value=.0; r.inputs["From Max"].default_value=.55; r.inputs["To Min"].default_value=.75; r.inputs["To Max"].default_value=.02
    L.new(lw.outputs["Facing"],r.inputs[0]); mu=N.new("ShaderNodeMath"); mu.operation="MULTIPLY_ADD"; mu.inputs[1].default_value=.7; mu.inputs[2].default_value=.35; L.new(w.outputs[1],mu.inputs[0]); m2=N.new("ShaderNodeMath"); m2.operation="MULTIPLY"; L.new(r.outputs[0],m2.inputs[0]); L.new(mu.outputs[0],m2.inputs[1])
    b.inputs["Emission Color"].default_value=(.62,.8,1,1); L.new(m2.outputs[0],b.inputs["Emission Strength"]); return m
lens("BeamLens")
p=PB("DaylightYellow"); p["Emission Color"].default_value=(1,.50,.055,1); p["Emission Strength"].default_value=4.2
p=PB("TailTube"); p["Emission Color"].default_value=(1,.004,.002,1); p["Emission Strength"].default_value=2.6
PB("LaserBlue")["Base Color"].default_value=(.01,.10,.55,1)
# rear lamp insides: small prisms like a real reflector
m=newmat("TailRed",(.34,.004,.003),.18,.35,1); nt=m.node_tree; N=nt.nodes; L=nt.links; tc=N.new("ShaderNodeTexCoord"); v=N.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value=260; v.inputs["Randomness"].default_value=0; v.distance="CHEBYCHEV"
bu=N.new("ShaderNodeBump"); bu.inputs["Distance"].default_value=.0012; bu.inputs["Strength"].default_value=.8; L.new(tc.outputs["Object"],v.inputs["Vector"]); L.new(v.outputs[0],bu.inputs["Height"]); L.new(bu.outputs[0],N["Principled BSDF"].inputs["Normal"])
p=PB("Exhaust"); p["Base Color"].default_value=(.30,.285,.28,1); p["Roughness"].default_value=.2
# rear show plate
kill("RearPlate_Text"); q=[o for o in D if o.type=="MESH" and o.get("oldmat")=="04_-_Default" and o.location.length<1 and not o.hide_render]
pl=[o for o in q if sum(v.co.y for v in o.data.vertices)>0][0]; P=np.array([v.co for v in pl.data.vertices]); lo,hi=P.min(0),P.max(0); print(pl.name,lo.round(3),hi.round(3))
nr=sum((f.normal*f.area for f in pl.data.polygons),Vector()).normalized(); nr=nr if nr.y>0 else -nr; up=(Vector((0,0,1))-nr*nr.z).normalized(); c=Vector((lo+hi)/2)
from mathutils.bvhtree import BVHTree
bv=BVHTree.FromPolygons([v.co for v in pl.data.vertices],[f.vertices for f in pl.data.polygons]); W=(hi[0]-lo[0])*.985; H=(hi[2]-lo[2])/up.z*.95; V,U=[],[]; A=40;B=8
for i in range(A+1):
    for j in range(B+1):
        s=c+Vector((-(i/A-.5)*W,0,0))+up*((j/B-.5)*H); h=bv.ray_cast(s+nr*.1,-nr); V.append((h[0] if h[0] else s)+nr*.0006); U.append((i/A,j/B))
F=[(i*(B+1)+j,(i+1)*(B+1)+j,(i+1)*(B+1)+j+1,i*(B+1)+j+1) for i in range(A) for j in range(B)]
o=mesh("RearPlate_Text",V,F,"Body",uv=U); face_out(o,nr); place(o,D["BMW_M4_CSL"]); m=newmat("PlateText",(1,1,1),.3,0,.6,.1); t=texnode(m,"plate.png"); m.node_tree.links.new(t.outputs[0],m.node_tree.nodes["Principled BSDF"].inputs["Base Color"]); setmat(o,m)
views.V["headlight"]=((1.25,-3.25,.80),(.60,-2.02,.655),95,11,0); views.V["taillight"]=((1.7,3.35,1.0),(.62,2.08,.835),82,11,0); views.V["rear"]=((1.75,4.25,.72),(.12,2.2,.60),58,11,0)
views.V["_lens"]=((1.0,-2.75,.75),(.60,-2.06,.655),105,16,0)
views.KEY["rear"]=((1.2,1.8,-.35),(1.4,.4),18)
