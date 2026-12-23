import studio, importlib; importlib.reload(studio)
if "StudioFloor" not in bpy.data.objects:
    studio.build_studio(None)
    studio.camera("Cam_Front",(3.9,-6.4,1.05),(.12,-.35,.62),lens=62)
    studio.camera("Cam_Side",(10.5,.05,1.0),(0,.05,.66),lens=72)
    studio.camera("Cam_Close",(2.15,-4.1,.82),(.62,-1.95,.56),lens=70,fstop=5.6)
w,a,r,s=__import__("look").view3d()
