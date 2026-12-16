"""The title "INTERCEPT" in shot 1: a text object locked to the shot camera.

Style: plain white capitals, wide letter spacing, no box or glow, small and calm (the opening is the
quiet part). Fully on screen by 0.5 s (frame 15), gone before the cut to shot 2 (frame 61).
Position: centred, its middle 30 % down from the top; it spans 22-78 % of the width, so it stays clear
of the right 12 % and the bottom 18 % of the frame (the platform's buttons and caption).
The shot camera's lens is keyed every frame, so the title's size and place are keyed every frame from the
lens: it stays the same size on screen whatever the camera does."""
import bpy

TEXT = "INTERCEPT"
F_IN = (4, 15)          # fade in: frames 4-15 (fully on by 0.5 s)
F_OUT = (50, 58)        # fade out, before shot 2 starts at frame 61
WIDTH = 0.56            # of the frame width
CENTRE_Y = 0.30         # from the top
DIST = 1.0              # metres in front of the lens (the shot camera's clip start is 0.05 m)
TRACKING = 1.5          # letter spacing
BRIGHT = 1.6            # emission strength: near white after AgX, tune at the stills
RIGHT_SAFE, BOTTOM_SAFE = 0.12, 0.18


def _material():
    m = bpy.data.materials.new("Title")
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.remove(N["Principled BSDF"])
    em = N.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (1.0, 0.98, 0.95, 1)
    em.inputs["Strength"].default_value = BRIGHT
    tr = N.new("ShaderNodeBsdfTransparent")
    mix = N.new("ShaderNodeMixShader")
    mix.name = "Fade"
    L.new(tr.outputs[0], mix.inputs[1]); L.new(em.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], N["Material Output"].inputs["Surface"])
    return m, mix.inputs["Fac"]


def _alpha(f):
    if f < F_IN[0] or f > F_OUT[1]:
        return 0.0
    if f < F_IN[1]:
        return (f - F_IN[0]) / (F_IN[1] - F_IN[0])
    if f > F_OUT[0]:
        return 1.0 - (f - F_OUT[0]) / (F_OUT[1] - F_OUT[0])
    return 1.0


def build(camera_name="ShotCam"):
    sc = bpy.context.scene
    cam = bpy.data.objects.get(camera_name)
    if cam is None:
        print("NOTE: no shot camera, title skipped")
        return None
    cu = bpy.data.curves.new("Title", "FONT")
    cu.body = TEXT
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.space_character = TRACKING
    cu.size = 1.0
    ob = bpy.data.objects.new("Title", cu)
    sc.collection.objects.link(ob)
    m, fade = _material()
    cu.materials.append(m)
    for v in ("visible_shadow", "visible_diffuse", "visible_glossy", "visible_transmission",
              "visible_volume_scatter"):
        if hasattr(ob, v):
            setattr(ob, v, False)
    bpy.context.view_layer.update()
    base_w = ob.dimensions.x                      # width at size 1
    ob.parent = cam                               # camera space: -Z forward, +Y up
    aspect = sc.render.resolution_x / sc.render.resolution_y
    for f in range(1, F_OUT[1] + 2):
        sc.frame_set(f)
        half_h = DIST * (cam.data.sensor_height / 2) / cam.data.lens   # vertical sensor fit
        half_w = half_h * aspect
        s = WIDTH * 2 * half_w / base_w
        ob.location = (0.0, half_h * (1 - 2 * CENTRE_Y), -DIST)
        ob.scale = (s, s, s)
        ob.keyframe_insert("location", frame=f)
        ob.keyframe_insert("scale", frame=f)
        fade.default_value = _alpha(f)
        fade.keyframe_insert("default_value", frame=f)
    ob.hide_render = True
    ob.keyframe_insert("hide_render", frame=F_OUT[1] + 2)
    ob.hide_render = False
    ob.keyframe_insert("hide_render", frame=1)
    sc.frame_set(F_IN[1])
    # check against the safe areas (fractions of the frame, from the left / from the top)
    half_h = DIST * (cam.data.sensor_height / 2) / cam.data.lens
    frac_h = ob.dimensions.y / (2 * half_h)
    right, top, bottom = 0.5 + WIDTH / 2, CENTRE_Y - frac_h / 2, CENTRE_Y + frac_h / 2
    ok = right <= 1 - RIGHT_SAFE and bottom <= 1 - BOTTOM_SAFE
    print("Title: %.0f-%.0f %% across, %.0f-%.0f %% down, safe areas %s" % (
        100 * (0.5 - WIDTH / 2), 100 * right, 100 * top, 100 * bottom, "clear" if ok else "HIT"))
    return ob
