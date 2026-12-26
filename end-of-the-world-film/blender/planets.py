"""The three planets: real Earth (NASA maps) and two made-up Earth-like worlds.

Close stills:  blender -b -P planets.py -- --still earth,world2,world3 --res 960x540 --out <folder>
Other shots can do:  from planets import planet, space_sky   (Earth's radius is 10 units)
The maps are downloaded or made once and kept in --maps (a folder outside the repo); --size sets how wide they are.
"""
import bpy, sys, os, math, argparse, time, tempfile, urllib.request
import numpy as np
from mathutils import Matrix, Vector
sys.dont_write_bytecode = True          # leave no cache files in the repo
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

R = 10.0
rad = math.radians
_B = 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/'
_W = ('https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&SRS=EPSG:4326'
      '&BBOX=-180,-90,180,90&WIDTH=5400&HEIGHT=2700&STYLES=&FORMAT=image/jpeg&LAYERS=')
NASA = {'day': _B + 'bmng-topography-bathymetry/december/world.topo.bathy.200412.3x5400x2700.jpg',
        'elev': _B + 'topography/gebco_08_rev_elev_5400x2700.jpg',
        'night': _W + 'VIIRS_Black_Marble&TIME=2016-01-01',
        'cloud_a': _W + 'VIIRS_NOAA20_CorrectedReflectance_TrueColor&TIME=2024-03-25',
        'cloud_b': _W + 'VIIRS_SNPP_CorrectedReflectance_TrueColor&TIME=2024-03-25'}


# ---------- maps ----------
def _read(path):
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = 'Non-Color'
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(im.size[1], im.size[0], 4)[..., :3].copy()      # row 0 is the south pole
    bpy.data.images.remove(im)
    return a


def _write(path, rgb):
    h, w = rgb.shape[:2]
    im = bpy.data.images.new('map', w, h, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    a = np.ones((h, w, 4), np.float32)
    a[..., :3] = np.clip(rgb, 0, 1)
    im.pixels.foreach_set(a.ravel())
    im.filepath_raw, im.file_format = path, 'PNG'
    im.save()
    bpy.data.images.remove(im)


def earth_maps(folder):
    """Two pictures: colour, and (height, city lights, clouds)."""
    out = [os.path.join(folder, f'earth_{k}.png') for k in ('color', 'data')]
    if all(map(os.path.exists, out)):
        return out
    raw = {}
    for k, url in NASA.items():
        p = os.path.join(folder, f'nasa_{k}.jpg')
        if not os.path.exists(p):
            print('downloading NASA map:', k)
            with urllib.request.urlopen(url, timeout=180) as r, open(p + '.part', 'wb') as f:
                f.write(r.read())
            os.replace(p + '.part', p)
        raw[k] = _read(p)
    n = raw['night']
    lights = np.clip((n[..., 0] - .62 * n[..., 2] - .055) / .42, 0, 1) ** 1.25
    both = np.minimum(raw['cloud_a'], raw['cloud_b'])              # two satellites: sun glare in one is clear in the other
    white = both.min(-1) - .75 * raw['day'].min(-1) * (both.min(-1) < .8)
    cloud = smooth(.16, .88, white)
    lat = np.linspace(-90, 90, cloud.shape[0])[:, None]
    cloud *= 1 - .75 * smooth(58, 72, np.abs(lat))                 # there the white is mostly snow and ice
    _write(out[0], raw['day'])
    _write(out[1], np.stack([raw['elev'][..., 0], lights, cloud], -1))
    return out


_PERM = np.random.default_rng(5).permutation(256).astype(np.int32)
_GRAD = np.array([(a, b, c) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1) if abs(a) + abs(b) + abs(c) == 2], np.float32)


def perlin(p):
    i = np.floor(p).astype(np.int32)
    f = (p - i).astype(np.float32)
    u = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                h = _PERM[(_PERM[(_PERM[(i[..., 0] + a) & 255] + i[..., 1] + b) & 255] + i[..., 2] + c) & 255] % 12
                g = _GRAD[h]
                d = g[..., 0] * (f[..., 0] - a) + g[..., 1] * (f[..., 1] - b) + g[..., 2] * (f[..., 2] - c)
                w = (u[..., 0] if a else 1 - u[..., 0]) * (u[..., 1] if b else 1 - u[..., 1]) * (u[..., 2] if c else 1 - u[..., 2])
                out = out + w * d
    return out


def fbm(p, f, octaves, gain=.5, ridge=False):
    s, amp = 0, 1.0
    for k in range(octaves):
        v = perlin(p * f + 17.3 * k)
        s = s + amp * ((1 - 2.4 * np.abs(v)) if ridge else v)
        f, amp = f * 2.03, amp * gain
    return s


def made_maps(folder, name, seed, sea, look, size):
    """A made-up world: continents, mountains, climate, ice, cities on coasts and rivers of cloud."""
    out = [os.path.join(folder, f'{name}_{k}_{size}.png') for k in ('color', 'data')]
    if all(map(os.path.exists, out)):
        return out
    w, h = size, size // 2
    lo, la = np.meshgrid((np.arange(w) + .5) / w * 2 * math.pi - math.pi, (np.arange(h) + .5) / h * math.pi - math.pi / 2)
    P = np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], -1).astype(np.float32)
    Q = P + seed
    warp = np.stack([fbm(Q + 5 * k, 1.6, 5) for k in range(3)], -1)
    W = Q + .42 * warp
    base = fbm(W, 1.15, 10, .54)
    belts = smooth(.45, .95, fbm(W + 9, 1.7, 3, .5, True) / 1.75 + .12)       # where the mountain ranges run
    ridges = fbm(Q + .12 * warp + 3, 7, 7, .55, True) / 2.1
    e = base - sea
    land = smooth(-.004, .004, e)
    height = np.clip(e * .55, 0, .3) + land * smooth(0, .12, e) * belts * np.clip(ridges, 0, 1) * .75
    deg = np.degrees(np.abs(la)) + 9 * fbm(Q + 2, 3, 4)
    wet = fbm(W + 21, 2.2, 6) * 1.3 + .5 - .55 * np.exp(-((deg - 25) / 9) ** 2) + .35 * np.exp(-(deg / 11) ** 2)
    c = lambda *v: np.array(v, np.float32)
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
    col = mix(c(*look['dry']), c(*look['green']), smooth(.25, .62, wet))
    col = mix(col, c(*look['deep_green']), smooth(.6, .95, wet))
    col = mix(col, c(.36, .35, .30), smooth(38, 60, deg) * .7)
    col = mix(col, c(*look['rock']), smooth(.16, .42, height))
    col = col * (.82 + .5 * fbm(Q + 31, 14, 6)[..., None]) * (.86 + .28 * np.clip(ridges, 0, 1))[..., None]
    snow = np.maximum(smooth(60, 69, deg + 40 * height), smooth(.42, .6, height + deg / 260))
    col = mix(col, c(.88, .90, .93), snow)
    shelf = np.exp(np.minimum(e, 0) / .035)
    water = mix(c(.018, .055, .13), c(*look['shallow']), shelf ** 2 * .8)
    ice = smooth(72, 77, deg + 14 * fbm(Q + 8, 9, 5))
    water = mix(water, c(.80, .85, .90), ice)
    col = mix(water, col, land)
    # cities: small separate patches, mostly near coasts, with faint towns around the big ones
    coast = np.exp(-np.clip(e, 0, 1) / .05)
    live = land * (1 - snow) * smooth(.25, .5, wet) * (1 - smooth(.15, .3, height)) * (1 - smooth(48, 60, deg))
    where = smooth(-.12, .5, fbm(Q + 41, 6, 5) + .34 * coast) * smooth(-.25, .35, fbm(Q + 47, 22, 4))
    rng = np.random.default_rng(int(seed * 7))
    chance = np.cos(la) * live * where ** 1.3
    lights = np.zeros((h, w), np.float32)
    s = w / 4096
    for count, r0, power in ((30000, .7, .34), (5200, 1.1, .62), (520, 2.1, 1.0)):
        idx = rng.choice(h * w, count, p=(chance / chance.sum()).ravel())
        ys, xs = np.unravel_index(idx, (h, w))
        for y, x, k in zip(ys, xs, rng.random(count) ** 2.2):
            r = max(.6, r0 * s * (.6 + 1.3 * k))
            n = int(r * 3) + 1
            sx = 1 / max(math.cos(la[y, 0]), .2)
            yy, xx = np.arange(max(0, y - n), min(h, y + n + 1)), np.arange(x - int(n * sx), x + int(n * sx) + 1)
            d = ((yy - y)[:, None] ** 2 + ((xx - x) / sx)[None] ** 2) / (r * r)
            np.maximum.at(lights, (yy[:, None], xx[None] % w), power * (.35 + .65 * k) * np.exp(-d))
    lights = np.clip(lights * land * (.45 + 1.7 * np.clip(fbm(Q, 90, 3) + .3, 0, 1)), 0, 1)
    # clouds: noise pulled along by swirling wind, plus a few big storms
    C = P.copy()
    for k in range(look['storms']):
        a, b = rng.random() * 2 * math.pi, rad(rng.uniform(28, 55)) * rng.choice((-1, 1))
        ax = np.array([math.cos(b) * math.cos(a), math.cos(b) * math.sin(a), math.sin(b)], np.float32)
        near = np.arccos(np.clip(C @ ax, -1, 1))
        tw = -np.sign(b) * 3.6 * np.exp(-(near / rng.uniform(.10, .22)) ** 1.3)
        cs, sn = np.cos(tw)[..., None], np.sin(tw)[..., None]
        C = C * cs + np.cross(np.broadcast_to(ax, C.shape), C) * sn + ax * (C @ ax)[..., None] * (1 - cs)
    C = C * c(1, 1, 1.7) + seed * 2
    flow = np.stack([fbm(C + 7 * k, 2.3, 5) for k in range(3)], -1)
    big = fbm(C + .55 * flow, 2.6, 9, .56)
    fine = fbm(C + .30 * flow + 4, 11, 6, .6)
    belt = .16 * np.exp(-(np.degrees(la) / 9) ** 2) + .20 * np.exp(-((np.abs(np.degrees(la)) - 50) / 15) ** 2) - .12 * np.exp(-((np.abs(np.degrees(la)) - 24) / 9) ** 2)
    cloud = smooth(.02, .62, big + .42 * fine + belt + look['cloud']) ** 1.2
    _write(out[0], np.clip(col, 0, 1) ** (1 / 2.2))
    _write(out[1], np.stack([height * 1.1, lights, cloud], -1))
    return out


WORLDS = {
    'world2': dict(seed=11.7, sea=.02, look=dict(dry=(.40, .25, .13), green=(.13, .16, .055), deep_green=(.045, .085, .035),
                   rock=(.24, .19, .15), shallow=(.03, .22, .27), storms=7, cloud=.02)),
    'world3': dict(seed=23.4, sea=.09, look=dict(dry=(.34, .27, .17), green=(.10, .17, .085), deep_green=(.03, .08, .05),
                   rock=(.20, .19, .18), shallow=(.05, .24, .23), storms=10, cloud=.0))}


# ---------- a planet ----------
def ball(name, r, mat, parent, seg=256):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r)
    ob = bpy.context.object
    ob.name = name
    ob.data.shade_smooth()
    ob.data.materials.append(mat)
    ob.parent = parent
    return ob


def planet(kind, sun_dir, maps, size=4096, lights=1.0, night_fill=1.0, ring=0.0, blue=1.0):
    """Builds one planet at the origin; move or turn the returned empty. sun_dir points towards the sun.
    blue: strength of the normal blue air. ring: how strongly the black hole behind it colours the edge of its air.
    Its city lights die in patches as the value of the node 'Life' in its ground material goes from 1 to 0."""
    os.makedirs(maps, exist_ok=True)
    color, data = earth_maps(maps) if kind == 'earth' else made_maps(maps, kind, size=size, **WORLDS[kind])
    root = bpy.data.objects.new(kind, None)
    bpy.context.scene.collection.objects.link(root)
    S = tuple(Vector(sun_dir).normalized())

    def pic(n, path, srgb):
        co = n.add('ShaderNodeTexCoord').outputs['Object']
        im = bpy.data.images.load(path, check_existing=True)
        im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
        flip = n.vec('MULTIPLY', co, (1, -1, 1))                   # the map is wrapped round the outside, not seen from inside
        t = n.add('ShaderNodeTexEnvironment', {'Vector': flip}, image=im, interpolation='Cubic')
        return t.outputs[0], co

    # ground, sea, city lights
    m, n = material(kind + ' ground')
    col, co = pic(n, color, True)
    dat, _ = pic(n, data, False)
    d = n.add('ShaderNodeSeparateColor', {0: dat})
    hgt, lit, cld = d.outputs
    rgb = n.add('ShaderNodeSeparateColor', {0: col})
    sea = n.math('MULTIPLY', n.remap(n.math('SUBTRACT', rgb.outputs[2], n.math('MULTIPLY', rgb.outputs[0], 1.35)), .004, .03),
                 n.math('SUBTRACT', 1.0, n.remap(rgb.outputs[0], .25, .45)))
    up = n.vec('NORMALIZE', n.add('ShaderNodeNewGeometry').outputs['Normal'])
    day = n.vec('DOT_PRODUCT', up, S)
    fine = n.noise(co, 9, 8, .62)
    h2 = n.math('ADD', hgt, n.math('MULTIPLY', n.math('SUBTRACT', 1.0, sea), n.math('MULTIPLY', fine, .05)))
    bump = n.add('ShaderNodeBump', {'Strength': 1.0, 'Distance': .16, 'Height': h2})
    grey = n.vec('SCALE', col, 1.12)
    b = n.add('ShaderNodeBsdfPrincipled', {'Base Color': n.mix(sea, grey, n.vec('MULTIPLY', col, (.55, .75, 1.0))),
              'Roughness': n.mix(sea, (.9,) * 3, (.32,) * 3), 'Specular IOR Level': n.mix(sea, (.08,) * 3, (.5,) * 3), 'Normal': bump})
    dark = n.remap(day, .06, -.10)
    grain = n.remap(n.noise(co, 60, 3, .6), .35, .6, .45, 1.25)      # breaks big cities into streets and suburbs
    gold = n.math('MULTIPLY', n.math('MULTIPLY', n.math('POWER', lit, 1.9), grain), n.math('MULTIPLY', dark, 3.6 * lights))
    life = n.add('ShaderNodeValue', name='Life')
    life.outputs[0].default_value = 1.0
    patch = n.remap(n.noise(co, .55, 3, .6), .3, .7, 0, 1, False)
    gold = n.math('MULTIPLY', gold, n.remap(n.math('SUBTRACT', n.math('MULTIPLY', life.outputs[0], 1.1), patch), 0, .05))
    glow = n.add('ShaderNodeEmission', {0: n.mix(lit, (1, .40, .09), (1, .66, .30)), 1: gold})
    moon = n.add('ShaderNodeEmission', {0: n.vec('MULTIPLY', n.mix(sea, col, (.012, .035, .085)), (.55, .75, 1.0)), 1: .050 * night_fill})
    n.add('ShaderNodeOutputMaterial', {0: n.add('ShaderNodeAddShader', {0: n.add('ShaderNodeAddShader', {0: b, 1: glow}), 1: moon})})
    ball(kind + ' ground', R, m, root)

    # clouds: their own layer just above, so they throw shadows on the ground
    m, n = material(kind + ' clouds')
    dat, co = pic(n, data, False)
    c = n.add('ShaderNodeSeparateColor', {0: dat}).outputs[2]
    fine = n.noise(co, 14, 8, .66, .5)
    c2 = n.math('MULTIPLY', c, n.remap(n.math('ADD', c, n.math('MULTIPLY', n.math('SUBTRACT', fine, .5), 1.1)), .02, .55, .25, 1.05))
    bump = n.add('ShaderNodeBump', {'Strength': .16, 'Distance': .05, 'Height': c2})
    b = n.add('ShaderNodeBsdfDiffuse', {0: (.88, .89, .91), 'Normal': bump})
    b = n.add('ShaderNodeAddShader', {0: b, 1: n.add('ShaderNodeEmission', {0: (.42, .55, .85), 1: .0075 * night_fill})})
    a = n.math('MULTIPLY', n.math('POWER', n.math('MINIMUM', c2, 1.0), 1.0 if kind == 'earth' else 1.7), .93)
    n.add('ShaderNodeOutputMaterial', {0: n.add('ShaderNodeMixShader', {0: a, 1: n.add('ShaderNodeBsdfTransparent'), 2: b})})
    ball(kind + ' clouds', R * 1.0035, m, root)

    # air: worked out from how low each line of sight passes over the ground
    m, n = material(kind + ' air')
    g = n.add('ShaderNodeNewGeometry')
    cen = n.add('ShaderNodeVectorTransform', {0: (0, 0, 0)}, vector_type='POINT', convert_from='OBJECT', convert_to='WORLD').outputs[0]
    P = n.vec('SUBTRACT', g.outputs['Position'], cen)
    D = n.vec('SCALE', g.outputs['Incoming'], -1.0)
    near = n.vec('SUBTRACT', P, n.vec('SCALE', D, n.vec('DOT_PRODUCT', P, D)))
    bb = n.math('DIVIDE', n.vec('LENGTH', near), R)                   # 1 = grazes the ground
    miss = n.math('GREATER_THAN', bb, 1.0)
    high = n.math('MAXIMUM', n.math('SUBTRACT', bb, 1.0), 0.0)
    mu = n.math('SQRT', n.math('MAXIMUM', n.math('SUBTRACT', 1.0, n.math('MULTIPLY', bb, bb)), 0.0))
    out_ = n.math('ADD', n.math('MULTIPLY', n.math('EXPONENT', n.math('DIVIDE', high, -.0042)), .78), n.math('MULTIPLY', n.math('EXPONENT', n.math('DIVIDE', high, -.012)), .22))
    in_ = n.math('ADD', n.math('MULTIPLY', n.math('EXPONENT', n.math('DIVIDE', mu, -.11)), .93), .07)
    thick = n.math('ADD', n.math('MULTIPLY', miss, out_), n.math('MULTIPLY', n.math('SUBTRACT', 1.0, miss), in_))
    hit = n.vec('SUBTRACT', near, n.vec('SCALE', D, n.math('MULTIPLY', mu, R)))
    sd = n.vec('DOT_PRODUCT', n.vec('NORMALIZE', hit), S)
    sunlit = n.math('POWER', n.remap(sd, -.17, .38), 1.3)
    tint = n.ramp(n.remap(sd, -.17, .33, 0, 1, False), [(0, (.10, .13, .30)), (.22, (.55, .30, .20)), (.42, (.42, .50, .72)), (1, (.17, .42, 1.0))])
    fwd = n.math('ADD', 1.0, n.math('MULTIPLY', n.math('POWER', n.math('MAXIMUM', n.vec('DOT_PRODUCT', D, S), 0.0), 12), 7.0))
    e = n.math('MULTIPLY', n.math('MULTIPLY', thick, n.math('ADD', n.math('MULTIPLY', sunlit, 1.15), n.math('ADD', .016, n.math('MULTIPLY', miss, .05 * night_fill)))), fwd)
    front = n.math('SUBTRACT', 1.0, g.outputs['Backfacing'])
    rim = n.add('ShaderNodeValue', name='Ring')
    rim.outputs[0].default_value = ring
    sky = n.add('ShaderNodeValue', name='Blue')
    sky.outputs[0].default_value = blue
    warm = n.vec('SCALE', (1.0, .42, .14), n.math('MULTIPLY', n.math('MULTIPLY', thick, n.math('POWER', n.math('SUBTRACT', 1.0, n.math('MINIMUM', mu, 1.0)), 3)), rim.outputs[0]))
    air = n.add('ShaderNodeEmission', {0: n.vec('ADD', n.vec('SCALE', tint, n.math('MULTIPLY', e, sky.outputs[0])), warm), 1: front})
    n.add('ShaderNodeOutputMaterial', {0: n.add('ShaderNodeAddShader', {0: n.add('ShaderNodeBsdfTransparent'), 1: air})})
    o = ball(kind + ' air', R * 1.06, m, root)
    o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
    return root


def space_sky(sc, sun_dir, sun_power=4.2, disk=True):
    """Near-black space, faint stars, and a sun with only a soft glow (no sharp cross)."""
    w = bpy.data.worlds.new('Space')
    sc.world = w
    w.use_nodes = True
    n = Nodes(w.node_tree)
    v = n.vec('NORMALIZE', n.add('ShaderNodeTexCoord').outputs['Generated'])
    S = Vector(sun_dir).normalized()
    vo = n.add('ShaderNodeTexVoronoi', {'Vector': v, 'Scale': 130})
    r = n.add('ShaderNodeSeparateColor', {0: vo.outputs['Color']})
    star = n.math('MULTIPLY', n.remap(vo.outputs['Distance'], .075, .02), n.math('MULTIPLY', n.math('POWER', r.outputs[0], 14), 1.4))
    col = n.vec('SCALE', n.mix(r.outputs[1], (1, .82, .66), (.72, .84, 1)), star)
    ang = n.math('MULTIPLY', n.math('ARCCOSINE', n.math('MINIMUM', n.vec('DOT_PRODUCT', v, tuple(S)), 1.0)), 57.2958)
    g = n.math('ADD', n.math('MULTIPLY', n.math('EXPONENT', n.math('DIVIDE', ang, -.9)), 2.2), n.math('MULTIPLY', n.math('EXPONENT', n.math('DIVIDE', ang, -5)), .10))
    if disk:
        g = n.math('ADD', g, n.math('MULTIPLY', n.remap(ang, .60, .42), 60.0))
    k = n.add('ShaderNodeValue', name='Glow')
    k.outputs[0].default_value = 1.0
    g = n.math('MULTIPLY', g, k.outputs[0])
    cam_only = n.add('ShaderNodeLightPath').outputs['Is Camera Ray']
    col = n.mix(1.0, col, n.vec('SCALE', (1, .86, .68), g), 'ADD')
    n.add('ShaderNodeOutputWorld', {0: n.add('ShaderNodeBackground', {0: col, 1: cam_only})})
    s = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
    sc.collection.objects.link(s)
    s.data.energy, s.data.color, s.data.angle = sun_power, (1, .95, .88), rad(.6)
    s.rotation_mode = 'QUATERNION'
    s.rotation_quaternion = S.to_track_quat('Z', 'Y')
    return s


def soft_glow(sc, strength=.35):
    g = bpy.data.node_groups.new('Finish', 'CompositorNodeTree')
    g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    n = Nodes(g)
    b = n.add('CompositorNodeGlare', {'Image': n.add('CompositorNodeRLayers').outputs['Image']})
    for k, v in (('Type', 'Bloom'), ('Threshold', 1.1), ('Strength', strength), ('Size', .5)):
        b.inputs[k].default_value = v
    n.set(n.add('NodeGroupOutput').inputs[0], b.outputs[0])
    sc.compositing_node_group = g


def finish(sc, res, samples, device):
    r = sc.render
    r.resolution_x, r.resolution_y = map(int, res.split('x'))
    r.resolution_percentage = 100
    r.image_settings.file_format = 'PNG'
    c = sc.cycles
    use_device(sc, device)
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold = samples, True, .01
    c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = 4, 1, 1, 16
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'


# ---------- the close stills ----------
# facing: the place (latitude, longitude) turned towards the camera. sun: how far right and up of straight-behind-the-planet
VIEWS = {'earth': dict(facing=(16, 50), sun=(17.4, 9.5), dist=3.1, shift=(-.03, 0), fill=1.0, exposure=1.1, tilt=-12),
         'world2': dict(facing=(12, 60), sun=(104, 24), dist=3.1, shift=(0, 0), fill=1.0, exposure=.1, tilt=14),
         'world3': dict(facing=(-8, 200), sun=(-98, 28), dist=3.1, shift=(0, 0), fill=1.0, exposure=.15, tilt=-20)}


def still(kind, a):
    sc = reset()
    v = VIEWS[kind]
    az, el = map(rad, v['sun'])
    S = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))     # the camera looks along +Y
    space_sky(sc, S)
    root = planet(kind, S, a.maps, a.size, night_fill=v['fill'])
    la, lo = map(rad, v['facing'])
    turn = Matrix.Rotation(-math.pi / 2 - lo, 4, 'Z')
    root.matrix_world = Matrix.Rotation(rad(v['tilt']), 4, 'Y') @ Matrix.Rotation(la, 4, 'X') @ turn
    cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = (0, -R * v['dist'], 0)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    cam.data.angle, cam.data.clip_end = rad(66), 1e4
    cam.data.shift_x, cam.data.shift_y = v['shift']
    soft_glow(sc)
    finish(sc, a.res, a.samples, a.device)
    sc.view_settings.exposure = v['exposure']
    sc.render.filepath = os.path.join(a.out, f'{kind}.png')
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'STILL {kind}: {time.time() - t0:.0f} seconds to render')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--still', default='earth,world2,world3')
    ap.add_argument('--res', default='960x540')
    ap.add_argument('--samples', type=int, default=48)
    ap.add_argument('--device', default='CPU')
    ap.add_argument('--size', type=int, default=4096, help='width of the made-up maps; 8192 for the final')
    ap.add_argument('--maps', default=os.path.join(tempfile.gettempdir(), 'eotw_maps'))
    ap.add_argument('--out', default=os.path.join(tempfile.gettempdir(), 'eotw_planets'))
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
    a.maps, a.out = os.path.abspath(a.maps), os.path.abspath(a.out)
    os.makedirs(a.out, exist_ok=True)
    for k in a.still.split(','):
        still(k, a)
