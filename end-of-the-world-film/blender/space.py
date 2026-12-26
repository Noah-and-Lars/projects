"""Shots 2 to 7: the war over Earth, the black hole, the other worlds, the lights going out.

Test stills:  blender -b -P space.py -- --shot 2,3,6,7 --res 960x540 --samples 48 --maps <folder> --out <folder>
Another moment of a shot: --shot 3 --at 4.5      Whole shot: --shot 3 --anim --device OPTIX --res 1920x1080 --size 8192
Earth's radius is 10 units. The camera looks along +Y, right is +X.
"""
import bpy, sys, os, math, argparse, time, tempfile
import numpy as np
from mathutils import Matrix, Vector
sys.dont_write_bytecode = True          # leave no cache files in the repo
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from planets import planet, space_sky, soft_glow, finish, _read, R, rad

LENGTH = {2: 8, 3: 10, 4: 3, 5: 3, 6: 6, 7: 4}
STILL = {2: 6.3, 3: 6.0, 4: 2, 5: 2, 6: 4.5, 7: 1.9}
fr = lambda t: 1 + t * FPS


def key(owner, path, fn, times):
    for t in times:
        setattr(owner, path, fn(t))
        owner.keyframe_insert(path, frame=fr(t))


def steady(owner):
    """Keep keyframed values moving in straight lines."""
    a = owner.animation_data.action
    for c in a.layers[0].strips[0].channelbags[0].fcurves:
        for k in c.keyframe_points:
            k.interpolation = 'LINEAR'


ez = lambda u: (lambda k: k * k * (3 - 2 * k))(min(max(u, 0), 1))


# ---------- black hole ----------
SPAN = 26.0          # half the width of its picture, in units of its mass (its shadow is 5.2 wide each way)


def hole_maps(folder, w, tilt):
    """Follows light rays bent by gravity (Schwarzschild). For every point of the picture: where the ray crosses the
    glowing disc the first, second and third time, and which way it finally leaves."""
    paths = [os.path.join(folder, f'hole_{k}_{w}_{tilt}.exr') for k in 'abc']
    if all(map(os.path.exists, paths)):
        return paths
    nb, dphi = 6000, .004
    b_tab = np.concatenate([np.linspace(.02, 5.0, 800), 5.196 + np.geomspace(1e-4, .3, 1400) * -1, 5.196 + np.geomspace(1e-4, SPAN * 1.5, nb - 2200)])
    b_tab.sort()
    n_phi = int(3 * math.pi / dphi)
    u, v = np.zeros(nb), 1 / b_tab
    U = np.zeros((n_phi, nb), np.float32)
    end = np.full(nb, -1.0)
    for i in range(n_phi):                       # u = 1 / distance; u'' = 3 u^2 - u
        U[i] = u
        live = (u < 1) & (end < 0)
        a = lambda q: 3 * q * q - q
        k1u, k1v = v, a(u)
        k2u, k2v = v + .5 * dphi * k1v, a(u + .5 * dphi * k1u)
        k3u, k3v = v + .5 * dphi * k2v, a(u + .5 * dphi * k2u)
        k4u, k4v = v + dphi * k3v, a(u + dphi * k3u)
        u = np.where(live, u + dphi / 6 * (k1u + 2 * k2u + 2 * k3u + k4u), u)
        v = np.where(live, v + dphi / 6 * (k1v + 2 * k2v + 2 * k3v + k4v), v)
        gone = live & (u < 0)
        end[gone] = i * dphi
        u = np.where(gone, -1, u)
    h = w // 2
    X, Y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, ((np.arange(h) + .5) / h * 2 - 1) * h / w)
    X, Y = X * SPAN, Y * SPAN
    b = np.maximum(np.hypot(X, Y), .021)
    ex, ey = X / b, Y / b                        # which way round the hole this ray goes
    ci, si = math.sin(rad(tilt)), math.cos(rad(tilt))
    first = np.arctan2(ci, -ey * si) % math.pi   # angle from the camera line to the disc
    bi = np.clip(np.searchsorted(b_tab, b), 1, nb - 1)
    bf = np.clip((b - b_tab[bi - 1]) / (b_tab[bi] - b_tab[bi - 1]), 0, 1)
    maps = []
    for k in range(3):
        phi = first + k * math.pi
        j = np.clip((phi / dphi).astype(int), 0, n_phi - 1)
        q = U[j, bi - 1] * (1 - bf) + U[j, bi] * bf
        ok = (q > .02) & (q < .5) & (U[j, bi] > 0) & (U[j, bi - 1] > 0)
        r = np.where(ok, 1 / np.maximum(q, .02), np.where(U[j, bi - 1] >= .4, 0, 90))      # 0 = swallowed, 90 = missed
        px = r * np.sin(phi) * ex
        py = r * (np.cos(phi) * si - np.sin(phi) * ey * ci)          # along the disc, towards the camera
        maps += [px, py]
    e = np.where(end < 0, 0, end)[bi]
    seen = (end[bi] > 0) & (end[bi - 1] > 0)
    out = [np.stack([maps[0], maps[1], seen], -1), np.stack([maps[2], maps[3], seen], -1),
           np.stack([maps[4], maps[5], np.where(seen, math.pi - e, 0)], -1)]
    for p, a in zip(paths, out):
        im = bpy.data.images.new('m', w, h, alpha=False, float_buffer=True)
        im.colorspace_settings.name = 'Non-Color'
        q = np.ones((h, w, 4), np.float32)
        q[..., :3] = a
        im.pixels.foreach_set(q.ravel())
        im.filepath_raw, im.file_format = p, 'OPEN_EXR'
        im.save()
        bpy.data.images.remove(im)
    return paths


def black_hole(sc, a, at, half_width, cam, tilt=9, roll=-9, power=1.0, seconds=10):
    """A flat picture that always faces the camera, but worked out ray by ray, with a disc that turns."""
    os.makedirs(a.maps, exist_ok=True)
    paths = hole_maps(a.maps, a.hole, tilt)
    k = half_width
    ob = mesh_object('Black hole', [(-k, 0, -k / 2), (k, 0, -k / 2), (k, 0, k / 2), (-k, 0, k / 2)], [(0, 1, 2, 3)], smooth=False)
    ob.data.uv_layers.new(name='UV').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    m, n = material('Black hole')
    ob.data.materials.append(m)
    uv = n.add('ShaderNodeTexCoord').outputs['UV']
    now = n.add('ShaderNodeValue', name='Now')
    amount = n.add('ShaderNodeValue', name='Power')
    amount.outputs[0].default_value = power
    key(now.outputs[0], 'default_value', lambda t: t, (0, seconds + 1))
    steady(m.node_tree)
    total, seen = None, None
    for i, p in enumerate(paths):
        im = bpy.data.images.load(p, check_existing=True)
        im.colorspace_settings.name = 'Non-Color'
        t = n.add('ShaderNodeTexImage', {'Vector': uv}, image=im, interpolation='Linear', extension='EXTEND')
        s = n.add('ShaderNodeSeparateColor', {0: t.outputs[0]}).outputs
        seen = s[2] if i == 0 else seen
        x, y = s[0], s[1]
        r = n.vec('LENGTH', n.add('ShaderNodeCombineXYZ', {0: x, 1: y}).outputs[0])
        ang = n.math('ARCTAN2', y, x)
        # inner parts go round faster (real orbits do); slowed down a lot so it feels huge
        turn = n.math('MULTIPLY', now.outputs[0], n.math('MULTIPLY', n.math('POWER', r, -1.5), 5.0))
        q = n.math('SUBTRACT', ang, turn)
        lane = n.add('ShaderNodeCombineXYZ', {0: n.math('MULTIPLY', n.math('COSINE', q), 1.5), 1: n.math('MULTIPLY', n.math('SINE', q), 1.5), 2: n.math('MULTIPLY', r, 1.5)}).outputs[0]
        thread = n.add('ShaderNodeCombineXYZ', {0: n.math('MULTIPLY', n.math('COSINE', q), 3.2), 1: n.math('MULTIPLY', n.math('SINE', q), 3.2), 2: n.math('MULTIPLY', r, 6.5)}).outputs[0]
        streak = n.math('MULTIPLY', n.remap(n.noise(lane, 1.0, 5, .6, .35), .30, .72, .22, 1.25), n.remap(n.noise(thread, 1.0, 4, .6), .28, .72, .55, 1.3))
        fall = n.math('MULTIPLY', n.math('POWER', n.math('DIVIDE', 8.0, n.math('MAXIMUM', r, 1.0)), 2.3), n.math('MULTIPLY', n.remap(r, 5.6, 7.4), n.remap(r, 21, 11)))
        # the side turning towards us looks brighter
        v = n.math('DIVIDE', n.math('DIVIDE', x, n.math('MAXIMUM', r, 1.0)), n.math('SQRT', n.math('MAXIMUM', r, 3.0)))
        beam = n.math('POWER', n.math('SUBTRACT', 1.0, n.math('MULTIPLY', v, .95)), 2.6)
        lum = n.math('MULTIPLY', n.math('MULTIPLY', fall, streak), beam)
        c = n.ramp(n.remap(lum, 0, 1.6, 0, 1, False), [(0, (1, .24, .045)), (.35, (1, .43, .13)), (.75, (1, .66, .34)), (1, (1, .84, .62))])
        c = n.vec('SCALE', c, n.math('MULTIPLY', lum, (2.6, 1.9, 1.5)[i]))
        cover = n.remap(lum, 0, .45, 1, .22)      # the disc in front hides part of what is behind it
        total = c if total is None else n.vec('ADD', total, n.vec('SCALE', c, hide))
        hide = cover if i == 0 else n.math('MULTIPLY', hide, cover)
    halo = n.vec('LENGTH', n.vec('MULTIPLY', n.vec('SUBTRACT', uv, (.5, .5, 0)), (2, 1, 0)))
    haze = n.vec('SCALE', (1, .36, .10), n.math('MULTIPLY', n.math('EXPONENT', n.math('MULTIPLY', halo, -5.5)), .06))
    col = n.vec('SCALE', n.vec('ADD', total, n.vec('SCALE', haze, seen)), n.math('MULTIPLY', amount.outputs[0], n.remap(halo, 1.0, .72)))
    keep = n.math('MULTIPLY', seen, hide)         # what shows through: the stars, but not inside the shadow
    e = n.add('ShaderNodeEmission', {0: col, 1: 1.0})
    tr = n.add('ShaderNodeBsdfTransparent', {0: n.add('ShaderNodeCombineColor', {0: keep, 1: keep, 2: keep}).outputs[0]})
    n.add('ShaderNodeOutputMaterial', {0: n.add('ShaderNodeAddShader', {0: e, 1: tr})})
    ob.location = at
    ob.visible_shadow = ob.visible_diffuse = ob.visible_glossy = False
    con = ob.constraints.new('DAMPED_TRACK')
    con.target, con.track_axis = cam, 'TRACK_NEGATIVE_Y'
    ob.rotation_euler = (0, rad(roll), 0)
    return amount.outputs[0]


# ---------- the war: faint smoke trails and small explosions ----------
# from the camera planner: from lat, lon, to lat, lon, start second, flight seconds (every direction, no attacker)
ARCS = [(52, -100, 55, 40, -3, 6), (60, 60, 45, -95, -2, 7), (52, 65, 48, 2, -3, 4.5), (55, 38, 20, 45, -1, 4), (30, 70, 50, 10, -3.5, 5), (25, 45, -5, 25, -1, 4),
        (28, 30, -25, 25, -2, 5), (10, 8, 42, 15, -2.5, 4), (35, 105, 57, 60, -2, 4.5), (60, 90, 28, 78, 0, 4), (32, 110, 22, 78, -1.5, 3.5), (36, 35, 8, 40, .5, 3.5),
        (52, -2, 45, -80, -2.5, 5), (-10, -55, 8, 5, -2, 5), (54, -3, 30, 15, .5, 4), (-25, 135, 30, 115, -3, 6), (40, 65, 62, 15, 1, 4), (15, -10, 40, -4, .8, 3),
        (65, 100, 50, 25, 1.5, 4.5), (-20, -50, -15, 20, 0, 5), (28, 5, 50, 30, 2, 3.5), (50, 20, 35, 55, 2.5, 3.5), (0, 35, 20, 75, 1.5, 4), (42, 85, 12, 20, 2.2, 5),
        (35, -110, -15, -60, 0, 5), (62, 25, 38, 45, 3, 3.5)]


def spot(la, lo):
    la, lo = rad(la), rad(lo)
    return Vector((math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la)))


def made_up_arcs(data_png, count, seconds, seed, facing, spread=62):
    """Paths between towns of a made-up world, mostly on the side we can see."""
    a = _read(data_png)[..., 1]
    rng = np.random.default_rng(seed)
    h, w = a.shape
    ys, xs = np.nonzero(a > .35)
    la, lo = (ys + .5) / h * 180 - 90, (xs + .5) / w * 360 - 180
    f = np.array(spot(*facing))
    P = np.stack([np.cos(np.radians(la)) * np.cos(np.radians(lo)), np.cos(np.radians(la)) * np.sin(np.radians(lo)), np.sin(np.radians(la))], -1)
    ok = np.nonzero(P @ f > math.cos(rad(spread)))[0]
    out = []
    for _ in range(4000):
        i, j = rng.choice(ok, 2)
        d = math.degrees(math.acos(np.clip(P[i] @ P[j], -1, 1)))
        if 16 < d < 85:
            out.append((la[i], lo[i], la[j], lo[j], rng.uniform(-4, seconds - 1.5), 1.8 + d / 22))
        if len(out) == count:
            break
    return out


def smoke_nodes():
    g = bpy.data.node_groups.new('Space trail', 'GeometryNodeTree')
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    n = Nodes(g)
    gi, go = n.add('NodeGroupInput'), n.add('NodeGroupOutput')
    named = lambda s, ty: n.add('GeometryNodeInputNamedAttribute', {'Name': s}, data_type=ty).outputs[0]
    age = n.math('SUBTRACT', n.math('SUBTRACT', n.add('GeometryNodeInputSceneTime').outputs['Seconds'], 1 / FPS), named('born', 'FLOAT'))
    old = n.math('MAXIMUM', age, 0.0)
    wide = n.math('ADD', .010, n.math('MULTIPLY', n.math('POWER', old, .7), .020))
    mid = named('mid', 'FLOAT_VECTOR')
    wob = n.vec('SUBTRACT', n.add('ShaderNodeTexNoise', {'Vector': mid, 'Scale': 1.6, 'Detail': 4.0}).outputs['Color'], (.5, .5, .5))
    p = n.vec('ADD', n.vec('ADD', mid, n.vec('SCALE', wob, n.math('MULTIPLY', old, .030))), n.vec('SCALE', named('out', 'FLOAT_VECTOR'), wide))
    s = n.add('GeometryNodeSetPosition', {'Geometry': gi.outputs[0], 'Position': p})
    st = n.add('GeometryNodeStoreNamedAttribute', {'Geometry': s, 'Name': 'age', 'Value': old}, data_type='FLOAT', domain='POINT')
    n.set(go.inputs[0], n.add('GeometryNodeDeleteGeometry', {'Geometry': st, 'Selection': n.math('LESS_THAN', age, 0.0)}))
    return g


def war(root, arcs, seconds, seed=1, smoke=1.0):
    """Trails, a tiny warm dot at the front of each, and a small explosion where each one lands."""
    rng = np.random.default_rng(seed)
    kind = root.name
    # smoke: pale in daylight, barely there at night
    m, n = material(kind + ' smoke')
    age = n.add('ShaderNodeAttribute', attribute_name='age').outputs['Fac']
    face = n.math('SUBTRACT', 1.0, n.add('ShaderNodeLayerWeight', {0: .5}).outputs['Facing'])
    co = n.add('ShaderNodeTexCoord').outputs['Object']
    puff = n.remap(n.noise(co, 5, 5, .65), .32, .66, .15, 1.0)
    al = n.math('MULTIPLY', n.math('MULTIPLY', n.math('POWER', face, 1.2), puff), n.math('MULTIPLY', n.math('EXPONENT', n.math('MULTIPLY', age, -.16)), .62 * smoke))
    hot = n.math('MULTIPLY', n.math('EXPONENT', n.math('MULTIPLY', age, -7.0)), .8)
    sh = n.add('ShaderNodeAddShader', {0: n.add('ShaderNodeBsdfDiffuse', {0: (.75, .74, .73)}),
                                       1: n.add('ShaderNodeEmission', {0: n.mix(n.math('MINIMUM', hot, 1.0), (.55, .60, .72), (1, .45, .15)), 1: n.math('ADD', .055, hot)})})
    n.add('ShaderNodeOutputMaterial', {0: n.add('ShaderNodeMixShader', {0: al, 1: n.add('ShaderNodeBsdfTransparent'), 2: sh})})
    # one mesh for all the smoke
    V, F, born, mids, outs, booms = [], [], [], [], [], []
    mdot, nd = material(kind + ' front')
    nd.add('ShaderNodeOutputMaterial', {0: nd.add('ShaderNodeEmission', {0: (1, .55, .22), 1: 9.0})})
    for (la0, lo0, la1, lo1, t0, dur) in arcs:
        A, B = spot(la0, lo0), spot(la1, lo1)
        w = A.angle(B)
        side = A.cross(B).normalized()
        bend = rng.uniform(-.06, .06) * w                            # no two curve quite alike
        top = .022 + .030 * w

        def at(u):
            u = min(max(u, 0), 1)
            p = (A * math.sin((1 - u) * w) + B * math.sin(u * w)) / math.sin(w) + side * bend * math.sin(math.pi * u)
            return p.normalized() * R * (1.004 + top * math.sin(math.pi * u) ** .8)
        steps = max(24, int(w * 95))
        pts = [at(i / steps) for i in range(steps + 1)]
        b0 = len(V)
        for i, p in enumerate(pts):
            ax = (pts[min(i + 1, steps)] - pts[max(i - 1, 0)]).normalized()
            s1 = ax.cross(p).normalized()
            s2 = s1.cross(ax)
            for q in range(8):
                o = s1 * math.cos(q * math.pi / 4) + s2 * math.sin(q * math.pi / 4)
                V.append(p); mids.append(p); outs.append(o); born.append(t0 + dur * i / steps)
        for i in range(steps):
            F += [(b0 + i * 8 + k, b0 + i * 8 + (k + 1) % 8, b0 + i * 8 + 8 + (k + 1) % 8, b0 + i * 8 + 8 + k) for k in range(8)]
        booms.append((B, t0 + dur, rng.uniform(.8, 1.5)))
        if t0 + dur > 0:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=.030)
            d = bpy.context.object
            d.name, d.parent = 'Front', root
            d.data.materials.append(mdot)
            d.visible_shadow = d.visible_diffuse = d.visible_glossy = False
            f0, f1 = max(0, math.floor(fr(t0))), min(fr(seconds) + 1, fr(t0 + dur))
            for f in np.arange(f0, f1 + 4, 4):
                d.location = at(((f - 1) / FPS - t0) / dur)
                d.keyframe_insert('location', frame=float(f))
            steady(d)
            for f, hid in ((f0 - 1, True), (math.ceil(fr(t0)), False), (math.ceil(fr(t0 + dur)), True)):
                d.hide_render = hid
                d.keyframe_insert('hide_render', frame=f)
    tr = mesh_object(kind + ' smoke', V, F, m, parent=root)
    tr.data.attributes.new('born', 'FLOAT', 'POINT').data.foreach_set('value', np.array(born, np.float32))
    for nm, arr in (('mid', mids), ('out', outs)):
        tr.data.attributes.new(nm, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array([tuple(v) for v in arr], np.float32).ravel())
    tr.modifiers.new('Smoke', 'NODES').node_group = smoke_nodes()
    tr.visible_shadow = False

    # explosions: thin curved patches just above the clouds; the picture on them changes with age
    V, F, A_ = [], [], []
    for p, t, big in booms + [(Vector(p).normalized(), t, .8 * b) for p, t, b in
                              [(b[0] + Vector(rng.normal(0, .035, 3)), b[1] + rng.uniform(.2, 1.6), b[2]) for b in booms]]:
        e1 = p.orthogonal().normalized()
        e2 = p.cross(e1)
        b0, N = len(V), 10
        for i in range(N + 1):
            for j in range(N + 1):
                x, y = i / N * 2 - 1, j / N * 2 - 1
                V.append((p + (e1 * x + e2 * y) * .052 * big).normalized() * R * 1.0065)
                A_.append((x, y, t))
        F += [(b0 + i * (N + 1) + j, b0 + (i + 1) * (N + 1) + j, b0 + (i + 1) * (N + 1) + j + 1, b0 + i * (N + 1) + j + 1) for i in range(N) for j in range(N)]
    m, n = material(kind + ' explosions')
    now = n.add('ShaderNodeValue', name='Now')
    key(now.outputs[0], 'default_value', lambda t: t, (0, seconds + 1))
    steady(m.node_tree)
    at_ = n.add('ShaderNodeSeparateXYZ', {0: n.add('ShaderNodeAttribute', attribute_name='boom').outputs['Vector']}).outputs
    co = n.add('ShaderNodeTexCoord').outputs['Object']
    age = n.math('SUBTRACT', now.outputs[0], at_[2])
    on = n.math('GREATER_THAN', age, 0.0)
    age = n.math('MAXIMUM', age, 0.0)
    rag = n.math('MULTIPLY', n.math('SUBTRACT', n.noise(co, 3.2, 5, .65), .5), .55)
    r = n.math('ADD', n.vec('LENGTH', n.add('ShaderNodeCombineXYZ', {0: at_[0], 1: at_[1]}).outputs[0]), rag)
    gauss = lambda x, s: n.math('EXPONENT', n.math('MULTIPLY', n.math('POWER', n.math('DIVIDE', x, s), 2.0), -1.0))
    pop = n.math('MULTIPLY', gauss(r, .13), n.math('MULTIPLY', n.math('EXPONENT', n.math('MULTIPLY', age, -1.5)), 20.0))
    cloud = n.math('MULTIPLY', gauss(r, .42), n.math('MULTIPLY', n.math('EXPONENT', n.math('MULTIPLY', age, -.8)), 1.5))
    rr = n.math('MULTIPLY', n.math('SUBTRACT', 1.0, n.math('EXPONENT', n.math('MULTIPLY', age, -.7))), .85)
    wave = n.math('MULTIPLY', gauss(n.math('SUBTRACT', r, rr), .045), n.math('MULTIPLY', n.math('EXPONENT', n.math('MULTIPLY', age, -1.1)), .9))
    scar = n.math('MULTIPLY', gauss(r, .15), n.math('MULTIPLY', n.remap(n.noise(co, 11, 5, .7), .42, .66), n.math('MULTIPLY', n.math('EXPONENT', n.math('MULTIPLY', age, -.10)), 3.2)))
    edge = n.remap(n.vec('LENGTH', n.add('ShaderNodeCombineXYZ', {0: at_[0], 1: at_[1]}).outputs[0]), 1.0, .72)
    col = n.vec('ADD', n.vec('SCALE', (1, .66, .34), pop), n.vec('ADD', n.vec('SCALE', (1, .34, .08), n.math('ADD', cloud, scar)), n.vec('SCALE', (1, .55, .28), wave)))
    life = n.add('ShaderNodeValue', name='Life')
    life.outputs[0].default_value = 1.0
    e = n.add('ShaderNodeEmission', {0: col, 1: n.math('MULTIPLY', n.math('MULTIPLY', on, edge), life.outputs[0])})
    n.add('ShaderNodeOutputMaterial', {0: n.add('ShaderNodeAddShader', {0: e, 1: n.add('ShaderNodeBsdfTransparent')})})
    ob = mesh_object(kind + ' explosions', V, F, m, parent=root)
    ob.data.attributes.new('boom', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array(A_, np.float32).ravel())
    ob.visible_shadow = ob.visible_diffuse = ob.visible_glossy = False


# ---------- the shots ----------
def stage(fov):
    sc = reset()
    cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.rotation_euler = (math.pi / 2, 0, 0)
    cam.data.sensor_fit, cam.data.angle, cam.data.clip_end = 'HORIZONTAL', rad(fov), 1e5
    return sc, cam


def towards(az, el):
    az, el = rad(az), rad(el)
    return Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))


def face(la, lo, tilt=0):
    """Turns a planet so that this place looks at the camera."""
    return Matrix.Rotation(rad(tilt), 4, 'Y') @ Matrix.Rotation(rad(la), 4, 'X') @ Matrix.Rotation(-math.pi / 2 - rad(lo), 4, 'Z')


def warm_light(sc, direction, power):
    o = bpy.data.objects.new('Ring light', bpy.data.lights.new('Ring light', 'SUN'))
    sc.collection.objects.link(o)
    o.data.energy, o.data.color, o.data.angle = power, (1, .46, .17), rad(35)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector(direction).to_track_quat('Z', 'Y')


def world_data(a, kind):
    return os.path.join(a.maps, f'{kind}_data_{a.size}.png')


def shot2(a):
    """War over Earth: a small sideways drift; the sun starts just off the upper right edge and goes behind it."""
    sc, cam = stage(52)
    S = towards(16.6, 9.0)
    space_sky(sc, S)
    e = planet('earth', S, a.maps, night_fill=1.25)
    e.matrix_world = face(16, 50, -12)
    war(e, ARCS, 8)
    key(cam, 'location', lambda t: (.9 - .30 * t, -3.5 * R, 0), np.arange(0, 8.6, .5))
    return sc, dict(exposure=1.0)


def shot3(a):
    """Black hole reveal: the camera slides left, Earth leaves to the right. No zoom."""
    sc, cam = stage(62)
    S = towards(-3, 2)
    space_sky(sc, S, sun_power=1.2, disk=False)
    sc.world.node_tree.nodes['Glow'].outputs[0].default_value = 0.0
    e = planet('earth', S, a.maps, night_fill=1.1, ring=1.5, blue=.22)
    e.matrix_world = face(18, 42, -12)
    war(e, [(*c[:4], c[4] - 8, c[5]) for c in ARCS], 10)                              # shot 2's war, eight seconds later
    war(e, [(*c[2:4], *c[:2], c[4] + 2.5, c[5]) for c in ARCS[::2]], 10, seed=2)       # and the next wave
    warm_light(sc, S, 1.6)
    black_hole(sc, a, (-2, 60 * R, 8), 60 * R * .60, cam, seconds=10)
    key(cam, 'location', lambda t: (-2.0 * R * ez(t / 10) * 1.0, -1.9 * R, 0), np.arange(0, 10.6, .5))
    return sc, dict(exposure=.55)


def trio(a, seconds):
    """Earth, both other worlds, and the black hole far bigger behind them."""
    sc, cam = stage(62)
    S = towards(-68, 26)
    space_sky(sc, S, sun_power=2.6, disk=False)
    sc.world.node_tree.nodes['Glow'].outputs[0].default_value = 0.0
    # name: (degrees right, up, apparent radius in degrees), place turned to us, tilt
    put = {'earth': ((-19.5, -4.5, 10.0), (18, 62), -14), 'world2': ((20.5, -5.5, 8.6), (6, 20), 14), 'world3': ((4.5, -12.2, 5.0), (-8, 215), -20)}
    for i, (k, ((x, y, r), (la, lo), tilt)) in enumerate(put.items()):
        p = planet(k, S, a.maps, a.size, lights=1.0 if k == 'earth' else 1.8, night_fill=1.2, ring=1.3)
        war(p, ARCS if k == 'earth' else made_up_arcs(world_data(a, k), 26, seconds, 5 + i, (la, lo)), seconds, seed=3 + i)
        p.matrix_world = Matrix.Translation(towards(x, y) * (R / math.sin(rad(r)))) @ Matrix.Rotation(-rad(x), 4, 'Z') @ face(la, lo, tilt)
    warm_light(sc, (0, 1, .1), 1.5)
    amount = black_hole(sc, a, towards(1, 3.2) * 90 * R, 90 * R * .74, cam, seconds=seconds)
    key(cam, 'location', lambda t: (-1.2 + 2.4 * t / seconds, 0, 0), np.arange(0, seconds + .6, .5))
    return sc, amount


def shot6(a):
    return trio(a, 6)[0], dict(exposure=.35)


def shot7(a):
    """The lights go out one world at a time, then the ring, then black."""
    sc, amount = trio(a, 4)
    mats = bpy.data.materials
    for k, t0 in (('world3', .1), ('world2', .7), ('earth', 1.4)):
        for m in (k + ' ground', k + ' explosions'):
            v = mats[m].node_tree.nodes['Life'].outputs[0]
            key(v, 'default_value', lambda t: 1 - ez((t - t0) / 1.0), np.arange(0, 4.1, .125))
        v = mats[k + ' air'].node_tree.nodes['Ring'].outputs[0]
        key(v, 'default_value', lambda t: 1.3 * (1 - ez((t - 2.3) / 1.0)), np.arange(0, 4.1, .125))
        v = mats[k + ' air'].node_tree.nodes['Blue'].outputs[0]
        key(v, 'default_value', lambda t: 1 - .95 * ez(t / 1.2), np.arange(0, 4.1, .125))
    for o in (o for o in sc.objects if o.name.startswith('Front')):
        o.animation_data_clear()
        o.hide_render = True
    key(amount, 'default_value', lambda t: 1 - ez((t - 2.3) / 1.0), np.arange(0, 4.1, .125))
    suns = [o for o in sc.objects if o.type == 'LIGHT']
    for o in suns:                                 # daylight sinks away first, so only the gold is left to watch
        full = o.data.energy
        key(o.data, 'energy', lambda t: full * ((1 - .93 * ez(t / 1.2)) if o.name == 'Sun' else (1 - ez((t - 2.3) / 1.0))), np.arange(0, 4.1, .125))
    key(sc.view_settings, 'exposure', lambda t: .35 - 12 * ez((t - 3.0) / .8) ** 2, np.arange(0, 4.1, .125))
    return sc, {}


SHOTS = {2: shot2, 3: shot3, 6: shot6, 7: shot7}

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--shot', default='2,3,6,7')
    ap.add_argument('--at', type=float, default=None, help='second within the shot')
    ap.add_argument('--anim', action='store_true')
    ap.add_argument('--res', default='960x540')
    ap.add_argument('--samples', type=int, default=48)
    ap.add_argument('--device', default='CPU')
    ap.add_argument('--size', type=int, default=4096, help='width of the made-up maps')
    ap.add_argument('--hole', type=int, default=4096, help='width of the black hole maps')
    ap.add_argument('--maps', default=os.path.join(tempfile.gettempdir(), 'eotw_maps'))
    ap.add_argument('--out', default=os.path.join(tempfile.gettempdir(), 'eotw_space'))
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
    a.maps, a.out = os.path.abspath(a.maps), os.path.abspath(a.out)
    os.makedirs(a.out, exist_ok=True)
    for s in map(int, a.shot.split(',')):
        sc, opt = SHOTS[s](a)
        sc.frame_start, sc.frame_end = 1, LENGTH[s] * FPS
        soft_glow(sc, .30)
        finish(sc, a.res, a.samples, a.device)
        if 'exposure' in opt:
            sc.view_settings.exposure = opt['exposure']
        if a.anim:
            sc.render.filepath = os.path.join(a.out, f'shot{s}', f'shot{s}_####')
            sc.render.use_overwrite = False        # a stopped render carries on where it was
            bpy.ops.render.render(animation=True)
            continue
        t = STILL[s] if a.at is None else a.at
        sc.frame_set(round(fr(t)))
        sc.render.filepath = os.path.join(a.out, f'shot{s}_{t:04.1f}s.png')
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f'STILL shot {s}: {time.time() - t0:.0f} seconds to render')
