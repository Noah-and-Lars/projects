D=bpy.data.objects
for n,p in {"OverheadStrip":85,"OverheadFill":170,"StripLeft":95,"StripRight":95,"Front":130,"Rim":260}.items(): D[n].data.energy=p
D["StripRight"].data.color=(1,.97,.93)
if "WheelLight" not in D:
    # low and wide on the camera side, only to lift the wheels and lower body
    studio.area_light("WheelLight",(6.5,-3.2,.55),(.8,-.2,.35),(5.5,.5),70)
D["WheelLight"].data.energy=70
def P(n): return bpy.data.materials["M_"+n].node_tree.nodes["Principled BSDF"].inputs
P("Rim")["Base Color"].default_value=(.10,.10,.105,1)
P("Paint")["Base Color"].default_value=(.155,.168,.18,1)
P("Paint")["Coat Roughness"].default_value=.12
P("DarkMetal")["Base Color"].default_value=(.12,.12,.125,1)
from mathutils import Vector as _V
L=D["WheelLight"]; L.location=(6.5,0,.6); L.rotation_euler=(_V((.8,0,.35))-L.location).to_track_quat("-Z","Y").to_euler(); L.data.size=8; L.data.energy=60
D["StripRight"].data.size=6; D["StripRight"].data.size_y=2.2; D["StripRight"].data.energy=110
L=D["Rim"]; L.location=(-1.9,7.5,4.6); L.rotation_euler=(_V((0,.8,.9))-L.location).to_track_quat("-Z","Y").to_euler()
