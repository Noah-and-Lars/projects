"""Shared helpers for every shot: render setup, node shortcuts, cloud noise. Needs only Blender (5.0 or newer)."""
import bpy, sys, os, math
import numpy as np

FPS = 24


def vdb():
    """The OpenVDB module that ships inside Blender."""
    try:
        import openvdb
    except ImportError:  # when Blender runs as a Python module its own packages are not on the path
        v = sys.version_info
        sys.path.append(os.path.join(bpy.utils.resource_path('LOCAL'), 'python', 'lib',
                                     f'python{v.major}.{v.minor}', 'site-packages'))
        import openvdb
    return openvdb


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.render.engine = 'CYCLES'
    sc.unit_settings.system = 'METRIC'
    return sc


def use_device(sc, kind):
    """kind: CPU, or OPTIX / CUDA for the graphics card."""
    if kind == 'CPU':
        sc.cycles.device = 'CPU'
        return
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = kind
    prefs.get_devices()
    found = [d for d in prefs.devices if d.type == kind]
    if not found:
        raise SystemExit(f'No {kind} graphics card found')
    for d in prefs.devices:
        d.use = d.type == kind
    sc.cycles.device = 'GPU'


class Nodes:
    """Small shortcuts so node trees stay readable."""

    def __init__(self, tree):
        self.t = tree
        tree.nodes.clear()

    def add(self, kind, _in=None, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (_in or {}).items():
            self.set(n.inputs[k], v)
        return n

    def set(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        elif isinstance(v, bpy.types.Node):
            self.t.links.new(v.outputs[0], sock)
        else:
            if sock.type == 'RGBA' and len(v) == 3:
                v = (*v, 1)
            sock.default_value = v

    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        n = self.add('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            self.set(n.inputs[i], v)
        return n.outputs[0]

    def vec(self, op, a, b=(0, 0, 0)):
        n = self.add('ShaderNodeVectorMath', operation=op)
        self.set(n.inputs[0], a)
        if op == 'SCALE':
            self.set(n.inputs['Scale'], b)
        else:
            self.set(n.inputs[1], b)
        return n.outputs['Value'] if op in ('LENGTH', 'DOT_PRODUCT', 'DISTANCE') else n.outputs[0]

    def remap(self, v, a, b, c=0.0, d=1.0, smooth=True):
        n = self.add('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR')
        for k, x in zip(('Value', 'From Min', 'From Max', 'To Min', 'To Max'), (v, a, b, c, d)):
            self.set(n.inputs[k], x)
        return n.outputs[0]

    def mix(self, f, a, b, blend='MIX'):
        n = self.add('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        self.set(n.inputs[0], f)
        self.set(n.inputs[6], a)
        self.set(n.inputs[7], b)
        return n.outputs[2]

    def noise(self, vec, scale, detail=4, rough=.55, dist=0.0):
        n = self.add('ShaderNodeTexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail,
                                            'Roughness': rough, 'Distortion': dist})
        return n.outputs[0]

    def ramp(self, f, stops):
        n = self.add('ShaderNodeValToRGB', {0: f})
        n.color_ramp.interpolation = 'B_SPLINE'
        e = n.color_ramp.elements
        while len(e) < len(stops):
            e.new(1)
        for x, (p, c) in zip(e, stops):
            x.position = p
            x.color = (*c, 1)
        return n.outputs[0]


def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, Nodes(m.node_tree)


def mesh_object(name, verts, faces, mat=None, smooth=True, parent=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    if smooth:
        me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    ob.parent = parent
    return ob


# ---------- noise for the clouds (plain numpy, the same clouds every time) ----------
def hash2(ix, iy, k):
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + k * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffffff).astype(np.float32) / 0xffffff


def value2(x, y, k):
    ix, iy = np.floor(x), np.floor(y)
    fx, fy = x - ix, y - iy
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    h = lambda a, b: hash2(ix + a, iy + b, k)
    return (h(0, 0) * (1 - fx) + h(1, 0) * fx) * (1 - fy) + (h(0, 1) * (1 - fx) + h(1, 1) * fx) * fy


def worley_tile(cells=8, res=112, seed=3):
    """A repeating block of round bumps: 1 in the middle of a bump, 0 in the creases."""
    rng = np.random.default_rng(seed)
    p = rng.random((cells, cells, cells, 3), np.float32)
    g = (np.arange(res, dtype=np.float32) + .5) * cells / res
    X = np.stack(np.meshgrid(g, g, g, indexing='ij'), -1)
    base = np.floor(X).astype(int)
    best = np.full(X.shape[:3], 9., np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                q = base + (a, b, c)
                w = q % cells
                d = q + p[w[..., 0], w[..., 1], w[..., 2]] - X
                np.minimum(best, (d * d).sum(-1), out=best)
    return np.clip(1 - best / .9, 0, 1).astype(np.float32)


def sample_tile(tile, x, y, z):
    """Smooth lookup in a repeating block; x, y, z in block lengths."""
    n = tile.shape[0]
    out = 0
    ix, fx = _split(x, n)
    iy, fy = _split(y, n)
    iz, fz = _split(z, n)
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (fx if a else 1 - fx) * (fy if b else 1 - fy) * (fz if c else 1 - fz)
                out = out + w * tile[(ix + a) % n, (iy + b) % n, (iz + c) % n]
    return out


def _split(v, n):
    v = (v % 1.0) * n
    i = v.astype(np.int32)
    return i, (v - i).astype(np.float32)


def smooth(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)
