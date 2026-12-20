"""Close-up detail for the missile (shot 4b rides on it): coloured bands, small stencil markings,
wear and soot, and the rocket flame at its tail with a flickering light. All in code, no textures.

The missile mesh sits off its object's origin (it came out of the F-22 file): the body axis is found
from the mesh. +X is forward (the nose), the tail and nozzle are at the -X end."""
import math
import random

import bpy
import bmesh
from mathutils import Vector


def axis_and_tail(mis):
    vs = [v.co for v in mis.data.vertices]
    cy = (min(v.y for v in vs) + max(v.y for v in vs)) / 2
    cz = (min(v.z for v in vs) + max(v.z for v in vs)) / 2
    near = [v for v in vs if math.hypot(v.y - cy, v.z - cz) < 0.1] or vs
    return Vector((0, cy, cz)), min(v.x for v in near), max(v.x for v in vs)


def _band(N, L, xco, a, b):
    """1 between local x = a and b, else 0."""
    g1 = N.new("ShaderNodeMath"); g1.operation = "GREATER_THAN"; g1.inputs[1].default_value = a
    l1 = N.new("ShaderNodeMath"); l1.operation = "LESS_THAN"; l1.inputs[1].default_value = b
    L.new(xco, g1.inputs[0]); L.new(xco, l1.inputs[0])
    m = N.new("ShaderNodeMath"); m.operation = "MULTIPLY"
    L.new(g1.outputs[0], m.inputs[0]); L.new(l1.outputs[0], m.inputs[1])
    return m.outputs[0]


def _mix(N, L, fac, a, b_rgb):
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"
    L.new(fac, mx.inputs["Factor"]); L.new(a, mx.inputs["A"]); mx.inputs["B"].default_value = (*b_rgb, 1)
    return mx.outputs["Result"]


def detail(mis):
    """Bands (yellow: warhead, brown: rocket motor), stencil lines, grime, scratches and tail soot
    on the missile's main material."""
    axis, tail, nose = axis_and_tail(mis)
    mat = next((s.material for s in mis.material_slots if s.material and "Main" in s.material.name), None)
    if not mat:
        print("NOTE missile: no main material, no detail added")
        return
    nt = mat.node_tree; N, L = nt.nodes, nt.links
    b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    base_in = b.inputs["Base Color"]
    base = base_in.links[0].from_socket if base_in.is_linked else None
    if base is None:
        rgb = N.new("ShaderNodeRGB"); rgb.outputs[0].default_value = base_in.default_value; base = rgb.outputs[0]
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs[0])
    x = sep.outputs["X"]
    span = nose - tail
    at = lambda f: tail + f * span
    col = base
    col = _mix(N, L, _band(N, L, x, at(0.60), at(0.635)), col, (0.85, 0.62, 0.05))     # yellow band: warhead
    col = _mix(N, L, _band(N, L, x, at(0.33), at(0.355)), col, (0.32, 0.17, 0.07))     # brown band: rocket motor
    # stencil markings: short rows of dashes (unreadable, like tiny printed lines) on the flank
    for x0, x1, z0, z1 in ((0.40, 0.55, 0.02, 0.035), (0.40, 0.50, -0.005, 0.01), (0.68, 0.78, 0.02, 0.032)):
        bx = _band(N, L, x, at(x0), at(x1))
        bz = _band(N, L, sep.outputs["Z"], axis.z + z0, axis.z + z1)
        side = N.new("ShaderNodeMath"); side.operation = "LESS_THAN"; side.inputs[1].default_value = axis.y
        L.new(sep.outputs["Y"], side.inputs[0])
        dash = N.new("ShaderNodeTexWave"); dash.inputs["Scale"].default_value = 90.0
        dash.bands_direction = "X"; L.new(tc.outputs["Object"], dash.inputs["Vector"])
        dt = N.new("ShaderNodeMath"); dt.operation = "GREATER_THAN"; dt.inputs[1].default_value = 0.45
        L.new(dash.outputs["Fac"], dt.inputs[0])
        m = bx
        for o in (bz, side.outputs[0], dt.outputs[0]):
            mm = N.new("ShaderNodeMath"); mm.operation = "MULTIPLY"
            L.new(m, mm.inputs[0]); L.new(o, mm.inputs[1]); m = mm.outputs[0]
        col = _mix(N, L, m, col, (0.04, 0.04, 0.045))
    # grime: blotchy darkening, and soot that thickens toward the tail
    grime = N.new("ShaderNodeTexNoise"); grime.inputs["Scale"].default_value = 18.0; grime.inputs["Detail"].default_value = 8
    L.new(tc.outputs["Object"], grime.inputs["Vector"])
    gr = N.new("ShaderNodeMapRange"); gr.inputs["From Min"].default_value = 0.45; gr.inputs["From Max"].default_value = 0.75
    gr.inputs["To Max"].default_value = 0.35; L.new(grime.outputs["Fac"], gr.inputs["Value"])
    col = _mix(N, L, gr.outputs[0], col, (0.28, 0.27, 0.25))
    soot = N.new("ShaderNodeMapRange"); soot.inputs["From Min"].default_value = at(0.22); soot.inputs["From Max"].default_value = tail
    soot.inputs["To Max"].default_value = 0.85; L.new(x, soot.inputs["Value"])
    sn = N.new("ShaderNodeMath"); sn.operation = "MULTIPLY"; L.new(soot.outputs[0], sn.inputs[0]); L.new(grime.outputs["Fac"], sn.inputs[1])
    col = _mix(N, L, sn.outputs[0], col, (0.03, 0.028, 0.026))
    L.new(col, base_in)
    # scratches: thin streaks along the body, a little shinier
    sc = N.new("ShaderNodeTexNoise"); sc.inputs["Scale"].default_value = 60.0; sc.inputs["Detail"].default_value = 4
    st = N.new("ShaderNodeMapping"); st.inputs["Scale"].default_value = (0.08, 1.0, 1.0)
    L.new(tc.outputs["Object"], st.inputs["Vector"]); L.new(st.outputs[0], sc.inputs["Vector"])
    sr = N.new("ShaderNodeMapRange"); sr.inputs["From Min"].default_value = 0.62; sr.inputs["From Max"].default_value = 0.7
    sr.inputs["To Min"].default_value = 0.55; sr.inputs["To Max"].default_value = 0.25
    L.new(sc.outputs["Fac"], sr.inputs["Value"])
    if not b.inputs["Roughness"].is_linked:
        L.new(sr.outputs[0], b.inputs["Roughness"])
    print("missile detail: bands, stencils, grime, soot, scratches (tail x %.2f, nose x %.2f)" % (tail, nose))


def flame(mis, f_on, f_off, length=2.6, radius=0.075):
    """A rocket flame cone at the nozzle and an orange light that flickers, on between frames f_on and f_off."""
    axis, tail, _ = axis_and_tail(mis)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=radius, radius2=0.0, depth=length)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(-math.pi / 2, 3, "Y"))
    bmesh.ops.translate(bm, verts=bm.verts, vec=(-length / 2, 0, 0))     # the base at the origin, the tip at -length
    me = bpy.data.meshes.new("MissileFlame"); bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new("MissileFlame", me)
    mis.users_collection[0].objects.link(ob)
    ob.parent = mis
    ob.location = Vector((tail + 0.02, axis.y, axis.z))
    ob.visible_shadow = False
    m = bpy.data.materials.new("MissileFlame"); m.use_nodes = True
    nt = m.node_tree; N, L = nt.nodes, nt.links
    N.remove(N["Principled BSDF"])
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs[0])
    along = N.new("ShaderNodeMapRange")                      # 0 at the nozzle, 1 at the tip
    along.inputs["From Min"].default_value = 0.0; along.inputs["From Max"].default_value = -length
    L.new(sep.outputs["X"], along.inputs["Value"])
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 5.0; nz.inputs["Detail"].default_value = 4
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    ramp = N.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (1.0, 0.92, 0.7, 1)
    e[1].position = 1.0; e[1].color = (0.7, 0.16, 0.02, 1)
    mid = e.new(0.25); mid.color = (1.0, 0.55, 0.12, 1)
    L.new(along.outputs[0], ramp.inputs["Fac"])
    strength = N.new("ShaderNodeMath"); strength.operation = "POWER"; strength.inputs[1].default_value = 1.6
    inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0
    L.new(along.outputs[0], inv.inputs[1]); L.new(inv.outputs[0], strength.inputs[0])
    s2 = N.new("ShaderNodeMath"); s2.operation = "MULTIPLY"; L.new(strength.outputs[0], s2.inputs[0]); L.new(nz.outputs["Fac"], s2.inputs[1])
    s3 = N.new("ShaderNodeMath"); s3.operation = "MULTIPLY"; s3.inputs[1].default_value = 60.0; L.new(s2.outputs[0], s3.inputs[0])
    em = N.new("ShaderNodeEmission"); L.new(ramp.outputs["Color"], em.inputs["Color"]); L.new(s3.outputs[0], em.inputs["Strength"])
    tr = N.new("ShaderNodeBsdfTransparent")
    fade = N.new("ShaderNodeMath"); fade.operation = "POWER"; fade.inputs[1].default_value = 0.7
    L.new(along.outputs[0], fade.inputs[0])
    mix = N.new("ShaderNodeMixShader"); L.new(fade.outputs[0], mix.inputs["Fac"])
    L.new(em.outputs[0], mix.inputs[1]); L.new(tr.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], N["Material Output"].inputs["Surface"])
    me.materials.append(m)
    light = bpy.data.objects.new("MissileFlameLight", bpy.data.lights.new("MissileFlameLight", "POINT"))
    mis.users_collection[0].objects.link(light)
    light.parent = mis
    light.location = Vector((tail - 0.35, axis.y, axis.z))
    light.data.color = (1.0, 0.5, 0.15); light.data.shadow_soft_size = 0.15
    rnd = random.Random(5)
    for f in range(1, bpy.context.scene.frame_end + 1):
        on = f_on <= f < f_off
        ob.hide_render = light.hide_render = not on
        ob.keyframe_insert("hide_render", frame=f); light.keyframe_insert("hide_render", frame=f)
        k = rnd.uniform(0.82, 1.18)
        ob.scale = (k * (0.6 + 0.4 * min(1.0, (f - f_on) / 4.0)) if on else 1.0, 1.0, 1.0)
        ob.keyframe_insert("scale", frame=f)
        light.data.energy = 6.0 * k if on else 0.0
        light.data.keyframe_insert("energy", frame=f)
    print("missile flame: %.1f m cone at x %.2f, frames %d-%d" % (length, tail, f_on, f_off - 1))
