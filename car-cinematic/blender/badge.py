"""The badge on the nose, rebuilt for the close-up.

On the model it is a 4 x 5 cm piece with a relief picture of about 110 x 155 pixels: fine from
two metres, mush in a macro shot. Here the same design is built as real geometry: the shield with
its rounded rim, the raised border, the diamonds and the small sign underneath. All lines were
measured on the model's own relief picture; the numbers below are pixels of that picture
(256 x 256, x to the right, y down), and only the left half is listed, the right half mirrors it.
The model's badge has no colours (dark clear shield, bright relief), so this one has none either.
"""
import math

import bmesh
import bpy
import numpy as np

CENTRE = 190.75                # x of the middle line
FINE = 5                       # points per picture pixel (about one per pixel of the film at the closest)

# half the width of the shield at each height: (y, half width)
SHIELD = [(99.4, 0.0), (102, 5.25), (109, 13.75), (116, 20.5), (123, 26.25), (130, 31.25), (137, 35.5), (144, 39.25),
          (151, 42.6), (158, 45.4), (165, 47.8), (172, 49.9), (179, 51.7), (186, 53.2), (193, 54.3), (200, 55.2),
          (207, 55.8), (214, 56.1), (220.4, 56.2), (228, 47.75), (235, 37.75), (242, 26.25), (249, 12.75), (254.2, 0.0)]
# the raised border: its middle line, from the top to the bottom, (distance from the middle, y)
BORDER = [(0.0, 109.5), (6.5, 114.6), (13.2, 120.4), (22.0, 130.0), (28.2, 140.0), (33.6, 150.0), (37.9, 160.0), (41.1, 170.0),
          (43.4, 180.0), (45.0, 190.0), (46.2, 200.0), (46.9, 205.4), (40.6, 208.5), (30.6, 213.0), (20.6, 217.0), (10.6, 219.8), (0.0, 221.3)]
BORDER_WIDTH = 2.3
# the diamonds on the middle line: (top, y of the widest place, bottom, half width)
DIAMONDS = [(114.6, 123.4, 129.2, 10.0), (130.2, 137.0, 144.6, 13.7), (145.6, 152.4, 159.6, 18.5), (160.6, 168.0, 175.0, 21.7),
            (176.0, 183.2, 190.6, 24.2), (191.6, 198.6, 205.8, 26.7)]
LAST = [(0.0, 207.0), (18.0, 211.4), (9.0, 215.4), (0.0, 217.0)]       # the bottom one is rounded
# the cut-off diamonds beside them: three corners each, (distance from the middle, y)
SIDES = [[(19.2, 134.4), (14.8, 136.8), (22.2, 140.4)], [(27.6, 148.5), (19.6, 152.4), (31.0, 157.4)],
         [(34.2, 164.2), (23.2, 168.0), (36.2, 172.5)], [(38.6, 179.2), (25.8, 183.2), (40.2, 188.0)],
         [(41.4, 194.4), (28.4, 198.6), (42.4, 202.8)]]
SIGN_BAR = (0.0, 125.6 + 100, 144.6 + 100, 1.5)                        # the stroke in the middle: x, from y, to y, width
SIGN_ARC = (6.4, 235.0, 5.0, 6.2, 1.5)                                 # the two arcs: middle x and y, radii, stroke width

RIM = 4.2                      # pixels over which the edge of the shield rounds off
HEIGHTS = {"rim": 0.00085, "border": 0.00026, "pads": 0.00022, "sign": 0.00024}    # metres
BEVEL = 0.75                   # pixels
METAL = (0.78, 0.79, 0.81)
SHIELD_COLOR = (0.006, 0.007, 0.009)


def _smooth(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


def _to_lines(px, py, points, closed):
    """Distance of every place to a chain of straight lines, and whether it is inside it."""
    best = np.full(px.shape, 1e9)
    inside = np.zeros(px.shape, bool)
    n = len(points)
    for i in range(n if closed else n - 1):
        (ax, ay), (bx, by) = points[i], points[(i + 1) % n]
        dx, dy = bx - ax, by - ay
        t = np.clip(((px - ax) * dx + (py - ay) * dy) / max(dx * dx + dy * dy, 1e-9), 0, 1)
        best = np.minimum(best, np.hypot(px - ax - t * dx, py - ay - t * dy))
        if closed:
            cross = (ay > py) != (by > py)
            with np.errstate(divide="ignore", invalid="ignore"):
                inside ^= cross & (px < (bx - ax) * (py - ay) / (by - ay if by != ay else 1e-9) + ax)
    return best, inside


def _curve(points, n):
    """A smooth line through the points (Catmull-Rom), n pieces between each two."""
    p = np.array(points, float)
    p = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.arange(n) / n:
            a, b, c, d = p[i - 1:i + 3]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(p[-2])
    return np.array(out)


def relief(x, y):
    """Height in metres, share of bright metal (0..1) and "belongs to the badge" at each place."""
    side = np.abs(x - CENTRE)                                       # both halves at once
    corner = next(i for i, (yy, _) in enumerate(SHIELD) if yy > 220)
    left = np.concatenate([_curve(SHIELD[:corner + 1], 6), _curve(SHIELD[corner:], 6)[1:]])
    ring = [(w, yy) for yy, w in left]
    d, inside = _to_lines(side, y, ring + [(-60.0, SHIELD[-1][0]), (-60.0, SHIELD[0][0])], True)
    edge, _ = _to_lines(side, y, ring, False)
    keep = inside
    rim = np.sqrt(np.clip(1.0 - (1.0 - np.clip(edge / RIM, 0, 1)) ** 2, 0, 1))      # a quarter circle
    height = HEIGHTS["rim"] * rim
    metal = 1.0 - _smooth((edge - RIM * 0.55) / 0.5)

    def raise_(shape, amount):
        """shape: distance inside the shape (negative = outside), in pixels."""
        nonlocal height, metal
        up = _smooth(shape / BEVEL)
        height = height + amount * up
        metal = np.maximum(metal, _smooth(shape / 0.35 + 0.5))

    corner = next(i for i, (w, yy) in enumerate(BORDER) if yy > 205)
    line = np.concatenate([_curve(BORDER[:corner + 1], 6), _curve(BORDER[corner:], 6)[1:]])
    d, _ = _to_lines(side, y, [tuple(p) for p in line], False)
    raise_(BORDER_WIDTH / 2.0 - d, HEIGHTS["border"])
    shapes = [[(-w, m), (0.0, t), (w, m), (0.0, b)] for t, m, b, w in DIAMONDS] + SIDES
    last = [tuple(p) for p in _curve(LAST[1:], 5)]
    shapes.append([LAST[0]] + last + [(-a, b) for a, b in reversed(last[:-1])])
    for s in shapes:
        d, inside = _to_lines(side, y, s, True)
        raise_(np.where(inside, d, -d), HEIGHTS["pads"])
    bx, y0, y1, wide = SIGN_BAR
    d, _ = _to_lines(side, y, [(bx, y0 + wide / 2), (bx, y1 - wide / 2)], False)
    sign = wide / 2.0 - d
    ax, ay, rx, ry, wide = SIGN_ARC
    turn = np.radians(np.linspace(62, 298, 40))                     # open towards the outside
    d, _ = _to_lines(side, y, [(ax + rx * math.cos(a), ay + ry * math.sin(a)) for a in turn], False)
    raise_(np.maximum(sign, wide / 2.0 - d), HEIGHTS["sign"])
    return height, np.clip(metal, 0, 1), keep


def _material():
    mat = bpy.data.materials.new("NoseBadge")
    mat.use_nodes = True
    nt = mat.node_tree
    N, L = nt.nodes.new, nt.links.new
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    part = N("ShaderNodeAttribute"); part.attribute_name = "metal"
    colour = N("ShaderNodeMix"); colour.data_type = "RGBA"
    colour.inputs[6].default_value = SHIELD_COLOR + (1.0,)
    colour.inputs[7].default_value = METAL + (1.0,)
    L(part.outputs["Fac"], colour.inputs[0])
    L(colour.outputs[2], b.inputs["Base Color"])
    L(part.outputs["Fac"], b.inputs["Metallic"])
    rough = N("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value, rough.inputs["To Max"].default_value = 0.10, 0.17
    L(part.outputs["Fac"], rough.inputs["Value"])
    L(rough.outputs["Result"], b.inputs["Roughness"])
    b.inputs["Coat Weight"].default_value = 0.6
    b.inputs["Coat Roughness"].default_value = 0.03
    return mat


def rebuild(car_parts):
    """Replaces the badge on the nose by the fine one. Returns the new object and how far, in
    millimetres, the smooth surface under it is from the model's own at most."""
    old = next(o for name, o in car_parts["body"].items() if "Badge" in name)
    root = car_parts["root"]
    bpy.context.view_layer.update()
    place = root.matrix_world.inverted() @ old.matrix_world
    bm = bmesh.new()
    bm.from_mesh(old.data)
    uv = bm.loops.layers.uv.active
    bm.faces.ensure_lookup_table()
    piece = [f for f in bm.faces if (place @ f.calc_center_median()).y < -1.9 and abs((place @ f.calc_center_median()).x) < 0.05]
    samples = {}
    for f in piece:
        for loop in f.loops:
            p = place @ loop.vert.co
            samples[(round(loop[uv].uv.x, 5), round(loop[uv].uv.y, 5))] = p
    pic = np.array([(u * 256.0, (1.0 - v) * 256.0) for u, v in samples])
    pos = np.array([tuple(p) for p in samples.values()])
    facing = sum(((place.to_3x3() @ f.normal) * f.calc_area() for f in piece), type(piece[0].normal)())

    # the model's few flat faces become one smooth curved surface
    def terms(x, y):
        a, b = (x - CENTRE) / 56.0, (y - 177.0) / 78.0
        return np.stack([np.ones_like(a), a, b, a * a, a * b, b * b, a * a * b, b ** 3, a ** 4, a * a * b * b], axis=-1)
    fit, *_ = np.linalg.lstsq(terms(pic[:, 0], pic[:, 1]), pos, rcond=None)
    off = np.abs(terms(pic[:, 0], pic[:, 1]) @ fit - pos).max() * 1000.0

    xs = np.arange(CENTRE - 57.5, CENTRE + 57.5 + 1e-6, 1.0 / FINE)
    ys = np.arange(98.5, 255.5, 1.0 / FINE)
    gx, gy = np.meshgrid(xs, ys)
    height, metal, keep = relief(gx, gy)
    ground = terms(gx, gy) @ fit
    e = 0.05
    tx = (terms(gx + e, gy) @ fit) - (terms(gx - e, gy) @ fit)
    ty = (terms(gx, gy + e) @ fit) - (terms(gx, gy - e) @ fit)
    n = np.cross(tx, ty)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    if (n.reshape(-1, 3).mean(0) @ np.array(facing)) < 0:
        n = -n
    points = ground + n * (height + 0.0001)[..., None]

    rows, cols = gx.shape
    index = np.arange(rows * cols).reshape(rows, cols)
    quad = np.stack([index[:-1, :-1], index[:-1, 1:], index[1:, 1:], index[1:, :-1]], -1)
    quad = quad[keep[:-1, :-1] & keep[:-1, 1:] & keep[1:, 1:] & keep[1:, :-1]]
    a, b, c = (points.reshape(-1, 3)[quad[len(quad) // 2, k]] for k in range(3))
    if np.dot(np.cross(b - a, c - a), np.array(facing)) < 0:
        quad = quad[:, ::-1]
    used, quad = np.unique(quad, return_inverse=True)
    quad = quad.reshape(-1, 4)
    me = bpy.data.meshes.new("NoseBadge")
    me.vertices.add(len(used))
    me.vertices.foreach_set("co", points.reshape(-1, 3)[used].ravel())
    me.loops.add(quad.size)
    me.loops.foreach_set("vertex_index", quad.ravel().astype(np.int32))
    me.polygons.add(len(quad))
    me.polygons.foreach_set("loop_start", (np.arange(len(quad)) * 4).astype(np.int32))
    me.polygons.foreach_set("loop_total", np.full(len(quad), 4, np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(quad), bool))
    me.attributes.new("metal", "FLOAT", "POINT").data.foreach_set("value", metal.ravel()[used].astype(np.float32))
    me.update(calc_edges=True)
    me.materials.append(_material())
    ob = bpy.data.objects.new("NoseBadge", me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = root
    car_parts["body"]["NoseBadge"] = ob

    bmesh.ops.delete(bm, geom=piece, context="FACES")
    bm.to_mesh(old.data)
    bm.free()
    old.data.update()
    return ob, off
