m=newmat("SpeakerMesh",(.02,.02,.021),.4,.6); nt=m.node_tree; N=nt.nodes; v=N.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value=330; v.inputs["Randomness"].default_value=0; tc=N.new("ShaderNodeTexCoord"); r=N.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[0].color=(.001,.001,.001,1); r.color_ramp.elements[1].position=.40; r.color_ramp.elements[1].color=(.05,.05,.052,1)
nt.links.new(tc.outputs["Object"],v.inputs["Vector"]); nt.links.new(v.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],N["Principled BSDF"].inputs["Base Color"])
m=newmat("BadgeUV",(1,1,1),.25,0,1,.02); t=texnode(m,"roundel.png"); m.node_tree.links.new(t.outputs[0],m.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
# late light tweaks
next(n for n in MT("BeamLens").node_tree.nodes if n.type=="TEX_WAVE").inputs["Scale"].default_value=150
m=newmat("TailBar",(.6,.004,.003),.25,0,1,emit=(1,.004,.002),strength=.9)
for o in D:
    if o.type=="MESH" and o.name.startswith("Circle.039"): setmat(o,m)
