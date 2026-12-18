"""Fire, smoke, debris, flashes and the one cloud volume.

Fire and smoke are soft camera-facing puffs (one mesh, rebuilt for every frame and motion-blur
step by a frame handler), worked out directly from the story time, so any frame renders alone and
nothing is baked. Each puff is born at an emitter, left in still air, grows and fades; fire puffs
glow orange for their first moments and then turn to smoke."""
import bpy, math
import numpy as np
from mathutils import Vector, Matrix
import timeline as T
import animate as A

RNG = np.random.default_rng(7)
EMIT_HOT = 18.0       # emission at which fire is yellow-white (below: orange, then deep red)
GLOW_SCALE = 0.3      # the emitters' glow values blew out to pale pink-white under AgX; this keeps fire orange
IGN_PEAK = 5e3      # missile ignition light; 1.2e6 (round 3), 1.5e5 and 1.5e4 a few metres under the wing blew shot 4 out to white


class Emitter:
    def __init__(self, t0, t1, rate, pos_fn, kind, life, size, vel_fn=None, spread=0.0, fire_len=0.3,
                 drag=1.2, lift=0.0, alpha=0.9, glow=40.0, streak=0.0):
        self.kind, self.life, self.size, self.fire_len, self.streak = kind, life, size, fire_len, streak
        self.drag, self.lift, self.alpha, self.glow = drag, lift, alpha, glow * GLOW_SCALE
        n = max(1, int((t1 - t0) * rate))
        self.tb = t0 + (np.arange(n) + RNG.random(n) * 0.6) / rate
        self.p0 = np.array([tuple(pos_fn(float(t))) for t in self.tb], np.float32)
        v = np.array([tuple(vel_fn(float(t))) if vel_fn else (0, 0, 0) for t in self.tb], np.float32)
        d = RNG.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)
        self.v0 = v + d * spread * (0.4 + 0.6 * RNG.random((n, 1)))
        self.jit = RNG.normal(size=(n, 3)).astype(np.float32)
        self.rnd = RNG.random(n).astype(np.float32)

    def state(self, t):
        a = t - self.tb
        m = (a >= 0) & (a < self.life)
        a = a[m]
        k = (1 - np.exp(-a / self.drag))[:, None]
        p = self.p0[m] + self.v0[m] * self.drag * k + self.jit[m] * (0.6 * np.sqrt(a))[:, None]
        p[:, 2] += self.lift * a * a * 0.5
        s0, s1 = self.size
        size = s0 + (s1 - s0) * (1 - np.exp(-a / (0.35 * self.life)))
        fade = 1 - np.clip((a - 0.6 * self.life) / (0.4 * self.life), 0, 1)
        fade *= np.clip(a / 0.04, 0, 1)
        if self.kind == "fire":
            f = np.clip(a / self.fire_len, 0, 1)
            emit = self.glow * (1 - f) ** 1.5
            col = np.repeat([[0.02, 0.018, 0.016]], len(a), 0)
        else:
            emit = np.zeros(len(a))
            c = (0.80, 0.80, 0.82) if self.kind == "white" else (0.025, 0.023, 0.022)
            col = np.repeat([c], len(a), 0)
        vel = self.v0[m] * np.exp(-a / self.drag)[:, None]
        st = np.full(len(a), self.streak, np.float32)
        return p, size * (0.75 + 0.5 * self.rnd[m]), col, emit, fade * self.alpha, self.rnd[m], vel, st


def _material():
    m = bpy.data.materials.new("Puff")
    m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N["Principled BSDF"]
    def attr(name):
        a = N.new("ShaderNodeAttribute"); a.attribute_name = name; return a
    col, emit, alpha, rnd = attr("col"), attr("emit"), attr("alpha"), attr("rnd")
    uv = N.new("ShaderNodeUVMap")
    sub = N.new("ShaderNodeVectorMath"); sub.operation = "SUBTRACT"; sub.inputs[1].default_value = (0.5, 0.5, 0)
    L.new(uv.outputs[0], sub.inputs[0])
    ln = N.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; L.new(sub.outputs[0], ln.inputs[0])
    fall = N.new("ShaderNodeMapRange"); fall.interpolation_type = "SMOOTHSTEP"
    fall.inputs["From Min"].default_value, fall.inputs["From Max"].default_value = 0.5, 0.12
    L.new(ln.outputs["Value"], fall.inputs["Value"])
    sc = N.new("ShaderNodeVectorMath"); sc.operation = "SCALE"; sc.inputs["Scale"].default_value = 2.4
    L.new(sub.outputs[0], sc.inputs[0])
    nz = N.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"
    nz.inputs["Scale"].default_value = 2.2; nz.inputs["Detail"].default_value = 6
    L.new(sc.outputs[0], nz.inputs["Vector"])
    w = N.new("ShaderNodeMath"); w.operation = "MULTIPLY"; w.inputs[1].default_value = 37.0
    L.new(rnd.outputs["Fac"], w.inputs[0]); L.new(w.outputs[0], nz.inputs["W"])
    shape = N.new("ShaderNodeMapRange"); shape.inputs["From Min"].default_value = 0.38
    shape.inputs["From Max"].default_value = 0.68
    L.new(nz.outputs["Fac"], shape.inputs["Value"])
    m1 = N.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; L.new(fall.outputs[0], m1.inputs[0]); L.new(shape.outputs[0], m1.inputs[1])
    m2 = N.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; L.new(m1.outputs[0], m2.inputs[0]); L.new(alpha.outputs["Fac"], m2.inputs[1])
    L.new(col.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 1.0
    L.new(m2.outputs[0], b.inputs["Alpha"])
    em = N.new("ShaderNodeMath"); em.operation = "MULTIPLY"; L.new(emit.outputs["Fac"], em.inputs[0]); L.new(m1.outputs[0], em.inputs[1])
    L.new(em.outputs[0], b.inputs["Emission Strength"])
    # fire colour from how hot this spot is: yellow-white core, orange, deep red at the edges
    hot = N.new("ShaderNodeMath"); hot.operation = "DIVIDE"; hot.use_clamp = True
    L.new(em.outputs[0], hot.inputs[0]); hot.inputs[1].default_value = EMIT_HOT
    ramp = N.new("ShaderNodeValToRGB"); cr = ramp.color_ramp
    cr.elements[0].position, cr.elements[0].color = 0.0, (0.55, 0.035, 0.0, 1)
    cr.elements[1].position, cr.elements[1].color = 1.0, (1.0, 0.92, 0.72, 1)
    for pos, c in ((0.3, (1.0, 0.2, 0.02, 1)), (0.65, (1.0, 0.55, 0.15, 1))):
        e = cr.elements.new(pos); e.color = c
    L.new(hot.outputs[0], ramp.inputs["Fac"]); L.new(ramp.outputs["Color"], b.inputs["Emission Color"])
    return m


class Puffs:
    def __init__(self, emitters, cam_pos):
        self.emitters, self.cam_pos = emitters, cam_pos
        self.me = bpy.data.meshes.new("Puffs")
        self.ob = bpy.data.objects.new("Puffs", self.me)
        bpy.context.scene.collection.objects.link(self.ob)
        self.ob.data.materials.append(_material())

    def update(self, frame):
        t = T.world_t(frame)
        parts = [e.state(t) for e in self.emitters]
        P = np.concatenate([p[0] for p in parts]) if parts else np.zeros((0, 3))
        n = len(P)
        me = self.me
        me.clear_geometry()
        if n == 0:
            return n
        S = np.concatenate([p[1] for p in parts]); C = np.concatenate([p[2] for p in parts])
        E = np.concatenate([p[3] for p in parts]); Al = np.concatenate([p[4] for p in parts])
        R = np.concatenate([p[5] for p in parts])
        cam = np.array(tuple(self.cam_pos(frame)), np.float32)
        d = cam - P; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
        up = np.array([0, 0, 1], np.float32)
        rt = np.cross(d, up); rt /= np.maximum(np.linalg.norm(rt, axis=1, keepdims=True), 1e-6)
        u2 = np.cross(rt, d)
        ang = R * 6.283
        ca, sa = np.cos(ang)[:, None], np.sin(ang)[:, None]
        ax, ay = (rt * ca + u2 * sa) * S[:, None], (-rt * sa + u2 * ca) * S[:, None]
        # sparks: thin streaks along their own motion (as seen from the camera)
        Vl = np.concatenate([p[6] for p in parts]); St = np.concatenate([p[7] for p in parts])
        sk = St > 0
        if sk.any():
            v = Vl[sk]; dd = d[sk]
            along = v - (v * dd).sum(1, keepdims=True) * dd
            ln = np.linalg.norm(along, axis=1, keepdims=True)
            un = along / np.maximum(ln, 1e-6)
            ax[sk] = un * (ln * St[sk][:, None] + S[sk][:, None])
            ay[sk] = np.cross(dd, un) * S[sk][:, None] * 0.35
        V = np.stack([P - ax - ay, P + ax - ay, P + ax + ay, P - ax + ay], 1).reshape(-1, 3)
        me.vertices.add(4 * n); me.vertices.foreach_set("co", V.ravel())
        me.loops.add(4 * n); me.loops.foreach_set("vertex_index", np.arange(4 * n, dtype=np.int32))
        me.polygons.add(n); me.polygons.foreach_set("loop_start", np.arange(0, 4 * n, 4, dtype=np.int32))
        for nm in ("emit", "alpha", "rnd", "col"):
            if nm in me.attributes:
                me.attributes.remove(me.attributes[nm])
        uv = me.uv_layers.get("UVMap") or me.uv_layers.new(name="UVMap")
        uv.data.foreach_set("uv", np.tile(np.array([0, 0, 1, 0, 1, 1, 0, 1], np.float32), n))
        for name, val, kind in (("emit", E, "FLOAT"), ("alpha", Al, "FLOAT"), ("rnd", R, "FLOAT")):
            a = me.attributes.new(name, kind, "FACE"); a.data.foreach_set("value", val.astype(np.float32))
        c = me.attributes.new("col", "FLOAT_COLOR", "FACE")
        c.data.foreach_set("color", np.hstack([C, np.ones((n, 1))]).astype(np.float32).ravel())
        me.update()
        return n


def _cam_pos_fn(ctx):
    """Shot camera position at a (sub)frame, worked out the same way as its keys."""
    def pos(frame):
        f0 = int(math.floor(frame))
        shot = T.shot_at(f0)
        return T.camera(frame, ctx, shot=shot)[0].translation
    return pos


def _chunk(name, size, mat):
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=size)
    for v in bm.verts:
        v.co *= 0.6 + 0.8 * float(RNG.random())
    bmesh.ops.scale(bm, vec=(1.0, 0.5 + float(RNG.random()), 0.3 + 0.5 * float(RNG.random())), verts=bm.verts)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); me.materials.append(mat)
    bpy.context.scene.collection.objects.link(o)
    return o


def _light(name, colour, size):
    l = bpy.data.lights.new(name, "POINT"); l.color = colour; l.shadow_soft_size = size
    o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o)
    return o


def build(ctx):
    sc = bpy.context.scene
    mid = ctx["mid"]
    eng_rest = ctx["eng_rest"]
    noz_rest = A.ENGINE_NOZZLE - mid
    def nozzle(t):        # torn engine's exhaust, world
        return T.c17(t) @ (A.engine_rel(t, mid) @ noz_rest)
    def c17_vel(t):
        return (T.c17(t + 0.01).translation - T.c17(t).translation) / 0.01
    mis_noz = lambda t: ctx["missile_at"](t) @ ctx["nozzle_local"]
    hit = ctx["target"]
    em = [
        # missile: flame and white trail
        Emitter(T.T_IGNITE, T.T_HIT, 120, mis_noz, "fire", 0.22, (0.5, 1.6), fire_len=0.12, glow=60, drag=0.3),
        Emitter(T.T_IGNITE + 0.03, T.T_HIT, 110, mis_noz, "white", 6.0, (0.9, 7.0), drag=1.0, alpha=0.55),
        # the hit: fireball, then the engine burning and smoking to the end
        Emitter(T.T_HIT, T.T_HIT + 0.12, 500, lambda t: hit, "fire", 3.2, (3.0, 20.0),
                vel_fn=lambda t: c17_vel(T.T_HIT) * 0.35, spread=85, fire_len=0.55, glow=90, drag=0.6),
        # its white-hot core, black smoke rolling out around it, and burning sparks as streaks
        Emitter(T.T_HIT, T.T_HIT + 0.05, 400, lambda t: hit, "fire", 0.6, (2.0, 10.0),
                vel_fn=lambda t: c17_vel(T.T_HIT) * 0.3, spread=30, fire_len=0.5, glow=180, drag=0.5),
        Emitter(T.T_HIT, T.T_HIT + 0.4, 250, lambda t: hit, "black", 6.0, (7.0, 26.0),
                vel_fn=lambda t: c17_vel(T.T_HIT) * 0.3, spread=95, drag=0.7, lift=0.3, alpha=0.75),
        Emitter(T.T_HIT, T.T_HIT + 0.06, 600, lambda t: hit, "fire", 1.2, (0.25, 0.4),
                vel_fn=lambda t: c17_vel(T.T_HIT) * 0.5, spread=140, fire_len=1.0, glow=150, drag=1.5, streak=0.025),
        Emitter(T.T_HIT + 0.02, T.FRAMES / T.FPS, 90, nozzle, "fire", 1.0, (1.8, 8.0), fire_len=0.4, glow=45, drag=0.4),
        Emitter(T.T_HIT + 0.08, T.FRAMES / T.FPS, 70, nozzle, "black", 8.0, (3.0, 28.0), drag=1.5, lift=0.6),
    ]
    # debris: chunks thrown back and out, burning for a moment
    mat = bpy.data.materials.new("Debris"); mat.use_nodes = True
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.09, 0.09, 0.1, 1)
    mat.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.6
    chunks = []
    v_hit = c17_vel(T.T_HIT)
    for i in range(10):
        d = Vector((-RNG.random() * 0.8, -0.4 - RNG.random(), RNG.normal() * 0.6)).normalized()
        v0 = v_hit * (0.75 + 0.15 * RNG.random()) + d * (25 + 45 * RNG.random())
        spin = Vector(RNG.normal(size=3) * 9)
        ob = _chunk("Debris%02d" % i, 0.25 + 0.6 * RNG.random(), mat)
        tau = 1.0 + RNG.random()
        def path(t, v0=v0, tau=tau):
            a = max(0.0, t - T.T_HIT)
            return hit + v0 * tau * (1 - math.exp(-a / tau)) + Vector((0, 0, -4.9 * a * a))
        chunks.append((ob, path, spin))
        if i < 6:
            em.append(Emitter(T.T_HIT + 0.05, T.T_HIT + 1.4, 30, path, "fire", 0.5, (0.5, 3.0), fire_len=0.3, glow=35))
            em.append(Emitter(T.T_HIT + 0.1, T.T_HIT + 1.6, 22, path, "black", 2.5, (0.8, 6.0)))
    f_hit = A.frame_of(T.T_HIT)
    flash = _light("FlashHit", (1.0, 0.55, 0.25), 6.0)
    glow = _light("EngineFire", (1.0, 0.45, 0.15), 3.0)
    ign = _light("FlashIgnite", (1.0, 0.7, 0.45), 0.3)
    f_ign = A.frame_of(T.T_IGNITE)
    f_end = A.frame_of(T.T_HOLD) + T.HOLD + 1   # first frame after the hold: the flash fades from here
    for f in range(1, T.FRAMES + 1):
        t = T.world_t(f)
        for ob, path, spin in chunks:
            ob.location = path(t); ob.rotation_euler = tuple(spin * max(0.0, t - T.T_HIT))
            ob.hide_render = f < f_hit
            for p in ("location", "rotation_euler", "hide_render"):
                ob.keyframe_insert(p, frame=f)
        flash.location = hit
        flash.data.energy = 0 if f < f_hit else 1.2e7 * (1.0 if f < f_end else math.exp(-(f - f_end) / 5))
        flash.keyframe_insert("location", frame=f); flash.data.keyframe_insert("energy", frame=f)
        glow.location = nozzle(t) + Vector((-6, 0, 0))
        glow.data.energy = 0 if f < f_hit else 4e5 * (0.8 + 0.2 * math.sin(f * 2.3) * math.sin(f * 0.7))
        glow.keyframe_insert("location", frame=f); glow.data.keyframe_insert("energy", frame=f)
        ign.location = mis_noz(t)
        ign.data.energy = 0 if f < f_ign else (IGN_PEAK if f < f_ign + 2 else IGN_PEAK * 0.25 * math.exp(-(f - f_ign - 2) / 6) + IGN_PEAK * 0.05)
        if f >= f_hit:
            ign.data.energy = 0
        ign.keyframe_insert("location", frame=f); ign.data.keyframe_insert("energy", frame=f)
    for o in [c[0] for c in chunks] + [flash, glow, ign]:
        A._linear(o)

    puffs = Puffs(em, _cam_pos_fn(ctx))
    def handler(scene, depsgraph=None):
        puffs.update(scene.frame_current + scene.frame_subframe)
    bpy.app.handlers.frame_change_pre.clear()
    bpy.app.handlers.frame_change_pre.append(handler)
    cloud3()
    print("FX %d emitters, %d debris, puffs at the hit frame: %d" % (len(em), len(chunks), puffs.update(f_hit + 10)))
    return puffs


def cloud3():
    """The one cloud volume: a soft cumulus the chase camera and the lead fighter fly through in shot 3."""
    c = T.viper1(5.1).translation + Vector((0, -6, 3))
    bpy.ops.mesh.primitive_cube_add(size=1, location=c)
    ob = bpy.context.active_object; ob.name = "Cloud3"; ob.scale = (110, 80, 50)
    m = bpy.data.materials.new("Cloud3"); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    N.remove(N["Principled BSDF"])
    vol = N.new("ShaderNodeVolumePrincipled"); vol.inputs["Color"].default_value = (0.95, 0.96, 1.0, 1)
    tc = N.new("ShaderNodeTexCoord")
    g = N.new("ShaderNodeTexGradient"); g.gradient_type = "QUADRATIC_SPHERE"
    L.new(tc.outputs["Object"], g.inputs["Vector"])
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.5; nz.inputs["Detail"].default_value = 8
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    mul = N.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    L.new(g.outputs["Fac"], mul.inputs[0]); L.new(nz.outputs["Fac"], mul.inputs[1])
    mr = N.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.18; mr.inputs["From Max"].default_value = 0.5
    mr.inputs["To Max"].default_value = 0.06
    L.new(mul.outputs[0], mr.inputs["Value"]); L.new(mr.outputs[0], vol.inputs["Density"])
    L.new(vol.outputs[0], N["Material Output"].inputs["Volume"])
    ob.data.materials.append(m)
    return ob
