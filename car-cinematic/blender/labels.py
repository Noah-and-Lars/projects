"""Sharp lettering for the car's interior.

The model's interior labels are painted into a small texture and turn to mush in a close-up.
Here the lettering is wiped from the texture (in memory only) and put back as real text and
line work that floats a fraction of a millimetre above the surface, so it stays crisp at any
distance. Font: Inter, the free typeface that ships with Blender (SIL Open Font License).

How things are placed: every label is described where it sits in the TEXTURE, in pixels of the
texture file (x from the left, y from the top). On this model the lettering is stored upside
down in the file, so for someone reading it "right" is +x and "up" is +y. `Surface` finds the
spot on the car that shows a given pixel, and the directions "right" and "up" there.
"""
import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

import car

LIFT = 0.0003        # metres above the surface
FONT_FILE = "Inter.woff2"


class Surface:
    """Looks up where a texture pixel sits on an object (there can be several places)."""

    def __init__(self, obj, size):
        self.obj, self.size = obj, float(size)
        me = obj.data
        me.calc_loop_triangles()
        n = len(me.loop_triangles)
        loops = np.empty(n * 3, dtype=np.int32)
        me.loop_triangles.foreach_get("loops", loops)
        verts = np.empty(n * 3, dtype=np.int32)
        me.loop_triangles.foreach_get("vertices", verts)
        uv = np.empty(len(me.loops) * 2, dtype=np.float32)
        me.uv_layers.active.data.foreach_get("uv", uv)
        co = np.empty(len(me.vertices) * 3, dtype=np.float32)
        me.vertices.foreach_get("co", co)
        mw = np.array(obj.matrix_world, dtype=np.float64)
        world = co.reshape(-1, 3).astype(np.float64) @ mw[:3, :3].T + mw[:3, 3]
        # texture position of every triangle corner in file pixels (Blender's v runs the other way)
        t = uv.reshape(-1, 2)[loops].reshape(n, 3, 2).astype(np.float64)
        self.t = np.stack([t[..., 0] * self.size, (1.0 - t[..., 1]) * self.size], axis=-1)
        self.p = world[verts].reshape(n, 3, 3)

    def find(self, x, y):
        """All places on the object that show texture pixel (x, y). Each is a dict with the
        point, the metres-per-pixel directions `right` and `up`, and the surface `normal`."""
        a, b, c = self.t[:, 0], self.t[:, 1], self.t[:, 2]
        v0, v1 = b - a, c - a
        v2 = np.array([x, y]) - a
        den = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]
        ok = np.abs(den) > 1e-12
        den = np.where(ok, den, 1.0)
        u = (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / den
        v = (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / den
        inside = ok & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1.0 + 1e-6)
        hits = []
        for i in np.nonzero(inside)[0]:
            pa, pb, pc = self.p[i]
            e0, e1 = pb - pa, pc - pa
            point = pa + u[i] * e0 + v[i] * e1
            inv = np.linalg.inv(np.array([[v0[i, 0], v1[i, 0]], [v0[i, 1], v1[i, 1]]]))
            right = e0 * inv[0, 0] + e1 * inv[1, 0]      # metres per pixel in x
            up = e0 * inv[0, 1] + e1 * inv[1, 1]         # metres per pixel in y
            normal = np.cross(e0, e1)
            normal /= max(np.linalg.norm(normal), 1e-20)
            if any(np.linalg.norm(h["point"] - point) < 1e-4 for h in hits):
                continue
            hits.append({"point": point, "right": right, "up": up, "normal": normal})
        return hits


class Panel:
    """A flat piece of the interior (a dial, a row of buttons). Labels are placed on it in
    texture pixels around its anchor pixel."""

    def __init__(self, hit, anchor, name, parent=None):
        self.name, self.anchor, self.parent = name, anchor, parent
        self.origin = Vector(hit["point"])
        right, up = Vector(hit["right"]), Vector(hit["up"])
        self.sx, self.sy = right.length, up.length          # metres per pixel
        self.scale = (self.sx + self.sy) / 2.0
        self.right = right.normalized()
        n = Vector(hit["normal"])
        self.up = (up - self.right * up.dot(self.right)).normalized()
        self.mirrored = self.right.cross(self.up).dot(n) < 0   # the model shows this piece mirrored
        self.normal = self.right.cross(self.up) * (-1.0 if self.mirrored else 1.0)

    def point(self, px, py, lift=LIFT):
        return (self.origin + self.right * ((px - self.anchor[0]) * self.sx)
                + self.up * ((py - self.anchor[1]) * self.sy) + self.normal * lift)

    def frame(self, px, py, turn=0.0, lift=LIFT):
        """Object matrix for something lying on the panel at (px, py), facing outwards and
        reading the right way round, turned anticlockwise by `turn` degrees."""
        y, z = self.up, self.normal
        x = y.cross(z)
        m = Matrix((x, y, z)).transposed().to_4x4()
        m = m @ Matrix.Rotation(math.radians(turn), 4, "Z")
        m.translation = self.point(px, py, lift)
        return m


_FONT = {}


def font():
    if "f" not in _FONT:
        path = os.path.join(bpy.utils.system_resource("DATAFILES"), "fonts", FONT_FILE)
        try:
            _FONT["f"] = bpy.data.fonts.load(path, check_existing=True)
        except Exception:
            _FONT["f"] = None       # fall back to Blender's built-in font
    return _FONT["f"]


def material(name, color, glow=0.0):
    """Printed lettering; with `glow` it is lit from behind like instrument markings."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = tuple(color) + (1.0,)
    b.inputs["Roughness"].default_value = 0.5
    b.inputs["Emission Color"].default_value = tuple(color) + (1.0,)
    b.inputs["Emission Strength"].default_value = glow
    return m


CAP = 0.727   # height of a capital letter as a share of Inter's font size


def text(panel, string, px, py, height, mat, turn=0.0, align="CENTER", bold=False, squeeze=1.0, spacing=1.0):
    """Text whose capital letters are `height` texture pixels tall, centred on (px, py)."""
    cu = bpy.data.curves.new("Label", "FONT")
    cu.body = string
    f = font()
    if f:
        cu.font = f
    cu.size = height * panel.scale / CAP
    cu.align_x = align
    cu.align_y = "BOTTOM_BASELINE"
    cu.space_character = spacing
    cu.offset = cu.size * (0.024 if bold else 0.008)   # Inter Regular is thin: thicken the strokes
    cu.materials.append(mat)
    ob = bpy.data.objects.new("Label_%s_%s" % (panel.name, string[:12]), cu)
    m = panel.frame(px, py, turn)
    # centre the capital height on the point, squeeze sideways if asked
    ob.matrix_world = m @ Matrix.Translation((0.0, -height * panel.scale / 2.0, 0.0)) @ Matrix.Diagonal((squeeze, 1.0, 1.0, 1.0))
    _link(ob, panel)
    return ob


def strokes(panel, name, polys, mat, lift=LIFT, turns=False):
    """Flat line work. `polys` is a list of polygons, each a list of (px, py) corners. With
    `turns` it can be turned around the panel's anchor like a needle (see turn_needle)."""
    verts, faces = [], []
    for poly in polys:
        i = len(verts)
        verts += [panel.point(px, py, lift) for px, py in poly]
        faces.append(tuple(range(i, i + len(poly))))
    pivot = panel.point(*panel.anchor, lift=0.0)
    if turns:
        verts = [v - pivot for v in verts]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    ob = bpy.data.objects.new("Mark_%s_%s" % (panel.name, name), me)
    if turns:
        ob.matrix_world = Matrix.Translation(pivot)
        ob["axis"] = list(panel.right.cross(panel.up))
    _link(ob, panel)
    if turns:
        ob.rotation_mode = "AXIS_ANGLE"
        turn_needle(ob, 0.0)
    return ob


def turn_needle(ob, degrees):
    """Turns a needle made with strokes(turns=True): degrees clockwise on the dial from where it was drawn."""
    ob.rotation_axis_angle = (math.radians(-degrees),) + tuple(ob["axis"])


def _link(ob, panel):
    bpy.context.scene.collection.objects.link(ob)
    if panel.parent:
        mw = ob.matrix_world.copy()
        ob.parent = panel.parent
        ob.matrix_parent_inverse = panel.parent.matrix_world.inverted()
        ob.matrix_world = mw


# --- shapes, all in texture pixels -------------------------------------------------------------

def tick(cx, cy, angle, r0, r1, width):
    """A short radial line. Angle in degrees, 0 = straight down, growing clockwise as seen on the dial."""
    a = math.radians(angle)
    d = (-math.sin(a), -math.cos(a))
    n = (-d[1], d[0])
    h = width / 2.0
    return [(cx + d[0] * r0 - n[0] * h, cy + d[1] * r0 - n[1] * h), (cx + d[0] * r1 - n[0] * h, cy + d[1] * r1 - n[1] * h),
            (cx + d[0] * r1 + n[0] * h, cy + d[1] * r1 + n[1] * h), (cx + d[0] * r0 + n[0] * h, cy + d[1] * r0 + n[1] * h)]


def on_dial(cx, cy, angle, r):
    a = math.radians(angle)
    return cx - math.sin(a) * r, cy - math.cos(a) * r


def arc(cx, cy, r, a0, a1, width, steps=None):
    """A ring segment from angle a0 to a1 (same angle convention as `tick`), as small quads."""
    steps = steps or max(4, int(abs(a1 - a0) / 3.0))
    out = []
    for i in range(steps):
        b0 = a0 + (a1 - a0) * i / steps
        b1 = a0 + (a1 - a0) * (i + 1) / steps
        out.append([on_dial(cx, cy, b0, r - width / 2), on_dial(cx, cy, b1, r - width / 2),
                    on_dial(cx, cy, b1, r + width / 2), on_dial(cx, cy, b0, r + width / 2)])
    return out


def line(x0, y0, x1, y1, width):
    dx, dy = x1 - x0, y1 - y0
    l = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / l * width / 2, dx / l * width / 2
    return [(x0 - nx, y0 - ny), (x1 - nx, y1 - ny), (x1 + nx, y1 + ny), (x0 + nx, y0 + ny)]


# --- wiping the old lettering from the texture --------------------------------------------------

def opened(img, radius):
    """Grey 'opening' of a picture region: everything bright and thinner than about 2 x radius
    disappears (letters, ticks), wider light areas (bands, knobs) stay."""
    def run(a, fn):
        out = a.copy()
        for axis in (0, 1):
            acc = out.copy()
            for s in range(1, radius + 1):
                for sh in (s, -s):
                    acc = fn(acc, np.roll(out, sh, axis=axis))
            out = acc
        return out
    return run(run(img, np.minimum), np.maximum)


def wipe_marks(px, boxes=(), discs=(), radius=4, ref=1024):
    """Removes thin bright lettering inside boxes (x0, y0, x1, y1) and discs (cx, cy, r), all in
    file pixels of a texture `ref` pixels wide."""
    h, w = px.shape[:2]
    k = w / float(ref)
    rad = max(1, int(round(radius * k)))
    pad = rad + 2
    todo = [(x0, y0, x1, y1, None) for x0, y0, x1, y1 in boxes]
    todo += [(cx - r, cy - r, cx + r, cy + r, (cx, cy, r)) for cx, cy, r in discs]
    for x0, y0, x1, y1, disc in todo:
        c0, c1 = max(int(x0 * k), 0), min(int(math.ceil(x1 * k)), w)
        r0, r1 = max(int(y0 * k), 0), min(int(math.ceil(y1 * k)), h)
        ra, rb, ca, cb = max(r0 - pad, 0), min(r1 + pad, h), max(c0 - pad, 0), min(c1 + pad, w)
        clean = opened(px[ra:rb, ca:cb, :3], rad)[r0 - ra:r1 - ra, c0 - ca:c1 - ca]
        if disc:
            yy, xx = np.mgrid[r0:r1, c0:c1]
            inside = ((xx - disc[0] * k) ** 2 + (yy - disc[1] * k) ** 2 <= (disc[2] * k) ** 2)[:, :, None]
            px[r0:r1, c0:c1, :3] = np.where(inside, clean, px[r0:r1, c0:c1, :3])
        else:
            px[r0:r1, c0:c1, :3] = clean
    return px


class Placer:
    """Puts labels on one object: each label finds its own spot (and every copy of that spot,
    for parts the model uses twice)."""

    def __init__(self, obj, size, name, parent=None):
        self.surface = Surface(obj, size)
        self.name, self.parent = name, parent
        self.made = []
        self.missed = []

    def panels(self, px, py):
        hits = self.surface.find(px, py)
        if not hits:
            self.missed.append((px, py))
        return [Panel(h, (px, py), self.name, self.parent) for h in hits]

    def text(self, string, px, py, height, mat, **kw):
        for panel in self.panels(px, py):
            self.made.append(text(panel, string, px, py, height, mat, **kw))

    def strokes(self, name, polys, mat, at, **kw):
        """Line work placed with the flat frame found at pixel `at`."""
        for panel in self.panels(*at):
            self.made.append(strokes(panel, name, polys, mat, **kw))
