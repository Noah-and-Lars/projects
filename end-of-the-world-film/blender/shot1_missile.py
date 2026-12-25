"""Shot 1: on the missile. Builds the whole scene from nothing (no downloads) and renders it.

Test still:   blender -b -P shot1_missile.py -- --still 11 --res 960x540 --samples 48 --out C:/film/stills
Whole shot:   blender -b -P shot1_missile.py -- --anim --device OPTIX --res 1920x1080 --samples 160 --out D:/film/shot1
Options: --still can list several moments in seconds (1.2,3.2,11); --frames 100-200 renders a part.
Sizes are metres. The missile flies towards +Y, right is +X, up is +Z. Second 11 is above the origin.
"""
import bpy, sys, os, math, argparse, time, tempfile
import numpy as np
from mathutils import Matrix, Vector
sys.dont_write_bytecode = True          # leave no cache files in the repo
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

ap = argparse.ArgumentParser()
ap.add_argument('--still', default='')
ap.add_argument('--anim', action='store_true')
ap.add_argument('--frames', default='')
ap.add_argument('--res', default='960x540')
ap.add_argument('--samples', type=int, default=48)
ap.add_argument('--device', default='CPU')
ap.add_argument('--out', default=os.path.join(tempfile.gettempdir(), 'eotw_shot1'))
ap.add_argument('--fine', type=float, default=1.0, help='cloud block size: 1 = normal, 0.7 = finer (more memory)')
ap.add_argument('--bounces', type=int, default=3, help='light bounces inside clouds')
ap.add_argument('--no-clouds', action='store_true')
ap.add_argument('--raw', action='store_true', help='no glow and rays')
ap.add_argument('--save', default='')
A = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])

SECONDS, U = 13.0, 150.0          # U: metres in one unit of the camera planner
R_EARTH = 400e3                    # smaller than the real one, so the horizon curves a little
SEA = -1100.0
BASE = -190.0                      # cloud bottoms; the missile leaves the cloud at height 0
SUN_AZ, SUN_EL = math.radians(13), math.radians(3.2)
SUN = Vector((math.sin(SUN_AZ) * math.cos(SUN_EL), math.cos(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_EL)))
rad = math.radians

# ---------- flight (the approved numbers from the camera planner) ----------
ez = lambda u: (lambda k: k * k * (3 - 2 * k))(min(max(u, 0), 1))
speed = lambda c: .62 + .115 * c + .0045 * c * c
pitch = lambda c, a, b: rad(a + (b - a) * ez((c - 5) / 9))


def walk(c0, c1, a, b):
    d = h = 0
    n = max(1, math.ceil(abs(c1 - c0) * 40))
    s = (c1 - c0) / n
    for i in range(n):
        c = c0 + (i + .5) * s
        q = speed(c) * s
        d += math.cos(pitch(c, a, b)) * q
        h += math.sin(pitch(c, a, b)) * q
    return d, h


D11, H41 = walk(0, 11, 40, 15)[0], walk(0, 4.1, 40, 15)[1]


def me_at(t):
    d, h = walk(0, t, 40, 15)
    return (d - D11) * U, (h - H41) * U


# other missiles: right, ahead (at second 11), heading, second they leave the clouds
# (same bearings and headings as the planner, brought nearer so they show; the left one sits higher, clear of our nose)
FLEET = [(24, 52, 58, .8), (8.6, 74, -68, 0), (3.7, 18, 112, 2.2), (-9, 24, 150, -2.2)]
SIZE = 2.2                         # the others are drawn bigger than life so they still read far away


def other_at(m, age):
    hd = rad(m[2])
    far = walk(5, 5 + 11 - m[3], 42, 15)[0]
    d, h = walk(5, 5 + max(age, 0), 42, 15)
    k = d - far
    x, y = (m[0] + math.sin(hd) * k) * U, (m[1] + math.cos(hd) * k) * U
    return Vector((x, y, (.1 + h) * U - (x * x + y * y) / (2 * R_EARTH)))


sc = reset()
sc.frame_start, sc.frame_end = 1, int(SECONDS * FPS)
fr = lambda t: 1 + t * FPS
os.makedirs(A.out, exist_ok=True)


def key(owner, path, fn, times):
    for t in times:
        setattr(owner, path, fn(t))
        owner.keyframe_insert(path, frame=fr(t))


# ---------- missile ----------
def radius(y):
    """Long smooth pointed nose from 5.5 m to the tip at 21 m; the camera sits at 0."""
    if y <= 5.5:
        return 1.0
    u = min((y - 5.5) / 15.5, 1)
    return max((1 - u ** 1.85) ** .92, .012) if u < 1 else .012


SEAMS = [-3.0, .4, 2.6, 5.5, 8.3, 12.0, 16.2]


def metal(name, base=(.075, .078, .083), rough=.40):
    m, n = material(name)
    co = n.add('ShaderNodeTexCoord').outputs['Object']
    sx = n.add('ShaderNodeSeparateXYZ', {0: co})
    long_ = n.add('ShaderNodeMapping', {'Vector': co, 'Scale': (1, .06, 1)}).outputs[0]
    streak = n.noise(long_, 9, 6, .62)
    fine = n.noise(long_, 70, 3, .6)
    blot = n.noise(co, 1.6, 6, .62, .4)
    grit = n.noise(co, 55, 4, .7)
    # each section between two seams has its own slight tone, like separately made parts
    tone = 0.0
    for i, y in enumerate(SEAMS):
        step = n.math('GREATER_THAN', sx.outputs[1], y)
        tone = n.math('ADD', tone, n.math('MULTIPLY', step, [.14, -.22, .2, -.12, .2, -.24, .16][i]))
    # soot and handling dirt gathers behind each seam
    dirt = 0.0
    for y in SEAMS:
        d = n.math('SUBTRACT', y, sx.outputs[1])
        dirt = n.math('MAXIMUM', dirt, n.math('MULTIPLY', n.math('GREATER_THAN', d, 0.0),
                                              n.remap(n.math('ADD', d, n.math('MULTIPLY', streak, .9)), .35, .95, 1, 0)))
    k = n.math('ADD', n.math('ADD', .62, tone), n.math('MULTIPLY', n.math('ADD', streak, blot), .42))
    col = n.vec('SCALE', base, k)
    col = n.mix(n.math('MULTIPLY', dirt, .55), col, (.018, .016, .014))
    bare = n.math('MULTIPLY', n.remap(fine, .63, .72), n.remap(blot, .5, .68))
    col = n.mix(n.math('MULTIPLY', bare, .55), col, (.30, .29, .27))
    ro = n.math('ADD', n.math('ADD', rough - .17, n.math('MULTIPLY', blot, .22)), n.math('MULTIPLY', grit, .16))
    ro = n.math('ADD', ro, n.math('MULTIPLY', dirt, .16))
    bump = n.add('ShaderNodeBump', {'Strength': .25, 'Distance': .004,
                                    'Height': n.math('ADD', n.math('MULTIPLY', fine, .35), n.math('MULTIPLY', grit, .3))})
    wave = n.add('ShaderNodeBump', {'Strength': .5, 'Distance': .012, 'Height': n.noise(co, 2.3, 1, .4), 'Normal': bump})
    b = n.add('ShaderNodeBsdfPrincipled', {'Base Color': col, 'Metallic': .82, 'Roughness': ro, 'Normal': wave})
    n.add('ShaderNodeOutputMaterial', {0: b})
    return m


M_BODY = metal('Gunmetal')
M_PART = metal('Gunmetal parts', (.10, .10, .102), .46)
M_TIP = metal('Nose tip', (.045, .043, .042), .34)


def paint():
    m, n = material('Worn lettering')
    co = n.add('ShaderNodeTexCoord').outputs['Object']
    long_ = n.add('ShaderNodeMapping', {'Vector': co, 'Scale': (1, .22, 1)}).outputs[0]
    chips = n.math('ADD', n.math('MULTIPLY', n.noise(long_, 34, 6, .7), .65), n.math('MULTIPLY', n.noise(co, 5, 4), .35))
    a = n.math('MULTIPLY', n.remap(chips, .60, .50), .85)
    col = n.mix(n.noise(co, 12, 4), (.23, .22, .20), (.42, .40, .36))
    b = n.add('ShaderNodeBsdfPrincipled', {'Base Color': col, 'Roughness': .62, 'Alpha': a})
    n.add('ShaderNodeOutputMaterial', {0: b})
    return m


M_PAINT = paint()
m, n = material('Gap')
n.add('ShaderNodeOutputMaterial', {0: n.add('ShaderNodeBsdfPrincipled', {'Base Color': (.006, .006, .006), 'Roughness': .9})})
M_GAP = m


def on_skin(deg, y, lift=0.0):
    """A point on the body: deg = round from the top towards the camera side."""
    r = radius(y) + lift
    return (math.sin(rad(deg)) * r, y, math.cos(rad(deg)) * r)


def lathe(name, prof, seg, mat, parent):
    v, f = [], []
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    for y, r in prof:
        v += [(math.sin(q) * r, y, math.cos(q) * r) for q in a]
    for i in range(len(prof) - 1):
        for j in range(seg):
            k = (j + 1) % seg
            f.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
    ob = mesh_object(name, v, f, mat, parent=parent)
    ob.data.set_sharp_from_angle(angle=rad(28))
    return ob


def plate(name, deg, y, wdeg, h, lift, mat, parent, nx=14, ny=8, round_=0.0):
    """A thin curved plate lying on the body (an access panel)."""
    v, f = [], []
    for i in range(ny + 1):
        for j in range(nx + 1):
            v.append(on_skin(deg + wdeg * (j / nx - .5), y + h * i / ny, lift))
    for i in range(ny):
        for j in range(nx):
            q = i * (nx + 1) + j
            f.append((q, q + nx + 1, q + nx + 2, q + 1))
    return mesh_object(name, v, f, mat, parent=parent)


def domes(name, spots, mat, parent):
    """Rivets and screws: small flat domes, all in one mesh. spots: (deg, y, size, lift)."""
    v, f = [], []
    for deg, y, s, lift in spots:
        p = Vector(on_skin(deg, y, lift))
        out = Vector((math.sin(rad(deg)), 0, math.cos(rad(deg))))
        ax, side = Vector((0, 1, 0)), Vector((math.cos(rad(deg)), 0, -math.sin(rad(deg))))
        b = len(v)
        for rr, hh in ((1, -.05), (.93, .2), (.6, .36)):
            v += [p + (ax * math.cos(q) + side * math.sin(q)) * s * rr + out * s * hh
                  for q in [k * math.pi / 5 for k in range(10)]]
        v.append(p + out * s * .4)
        for ring in (0, 1):
            f += [(b + ring * 10 + k, b + ring * 10 + (k + 1) % 10, b + ring * 10 + 10 + (k + 1) % 10, b + ring * 10 + 10 + k)
                  for k in range(10)]
        f += [(b + 20 + k, b + 20 + (k + 1) % 10, b + 30) for k in range(10)]
    return mesh_object(name, v, f, mat, parent=parent)


def lettering(items, parent):
    """Words bent round the body. items: (text, deg, y, height in m, stretch)."""
    import bmesh
    V, F = [], []
    for s, deg, y, size, stretch in items:
        cu = bpy.data.curves.new('t', 'FONT')
        cu.body, cu.size, cu.align_x, cu.resolution_u = s, 1, 'CENTER', 4
        ob = bpy.data.objects.new('t', cu)
        sc.collection.objects.link(ob)
        bpy.context.view_layer.update()
        bm = bmesh.new()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bm.from_mesh(me)
        k = size / .72                              # letter height is about .72 of the font size
        w = max(abs(p.co.x) for p in bm.verts)
        step = .05 / k * stretch
        for i in range(int(-w / step), int(w / step) + 1):   # cut into strips so it can follow the curve
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(i * step, 0, 0), plane_no=(1, 0, 0))
        bm.verts.index_update()
        b = len(V)
        for p in bm.verts:
            yy = y + p.co.y * k
            V.append(on_skin(deg + math.degrees(p.co.x * k / stretch / radius(yy)), yy, .0022))
        F += [[b + q.index for q in fc.verts] for fc in bm.faces]
        bm.free()
        bpy.data.objects.remove(ob)
    return mesh_object('Lettering', V, F, M_PAINT, parent=parent)


rig = bpy.data.objects.new('Missile rig', None)
sc.collection.objects.link(rig)


def build_missile():
    ys = set(np.round(np.concatenate([np.linspace(-15, 5.5, 42), 5.5 + 15.5 * np.linspace(0, 1, 90) ** .8]), 4))
    prof = [(y, radius(y)) for y in ys if all(abs(y - s) > .03 for s in SEAMS)]
    for s in SEAMS:                                  # real grooves with a tiny rounded lip
        for dy, dr in ((-.024, 0), (-.012, -.0006), (-.0075, -.003), (-.006, -.014), (.006, -.014), (.0075, -.003), (.012, -.0006), (.024, 0)):
            prof.append((s + dy, radius(s) + dr))
    prof.sort()
    lathe('Body', [p for p in prof if p[0] <= 19.2], 320, M_BODY, rig)
    lathe('Nose tip', [(19.2, radius(19.2) + .002)] + [(y, radius(y) + .003) for y in np.linspace(19.22, 20.93, 24)] + [(21.0, .001)], 96, M_TIP, rig)
    spots = []
    for s in SEAMS:
        r = radius(s)
        for side in (-.055, .055):
            cnt = int(84 * r)
            spots += [(360 * i / cnt, s + side, .0085, 0) for i in range(cnt)]
    # access panels: angle, start, width in degrees, length
    for i, (d, y, w, h) in enumerate([(33, 3.15, 17, .85), (66, 4.15, 11, .55), (8, 6.4, 14, .75), (52, 9.0, 16, .7), (20, 1.2, 20, .7), (58, 13.0, 20, .5), (-18, 3.6, 14, .9)]):
        plate(f'Panel gap {i}', d, y - .011, w + 1.3 / radius(y), h + .022, .0007, M_GAP, rig)
        plate(f'Panel {i}', d, y, w, h, .0022, M_PART if i % 2 else M_BODY, rig)
        nx, ny = max(3, round(w / 3)), max(3, round(h / .13))
        e, g = 1.1 / radius(y), .035
        edge = [(d - w / 2 + e + (w - 2 * e) * k / nx, yy) for k in range(nx + 1) for yy in (y + g, y + h - g)]
        edge += [(dd, y + g + (h - 2 * g) * k / ny) for k in range(1, ny) for dd in (d - w / 2 + e, d + w / 2 - e)]
        spots += [(a, b, .0075, .002) for a, b in edge]
    # cable cover along the sunny side, with clamps
    sec = [(-.105, -.02), (-.10, .012), (-.078, .052), (-.05, .066), (.05, .066), (.078, .052), (.10, .012), (.105, -.02)]
    deg0, v, f = 79, [], []
    ys = [-9, *np.linspace(-8.5, 9.6, 60), 10.2]
    for y in ys:
        taper = 1 if y < 9.7 and y > -8.8 else .12
        r = radius(y)
        for sx_, h in sec:
            a = rad(deg0) + sx_ / max(r, .3)
            rr = r + h * (taper if h > 0 else 1)
            v.append((math.sin(a) * rr, y, math.cos(a) * rr))
    k = len(sec)
    for i in range(len(ys) - 1):
        f += [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for j in range(k - 1)]
    ob = mesh_object('Cable cover', v, f, M_PART, parent=rig)
    ob.data.set_sharp_from_angle(angle=rad(50))
    v, f = [], []
    for y in np.arange(-6, 9.5, 1.15):
        b = len(v)
        for yy, o in ((y - .035, 0), (y - .03, .009), (y + .03, .009), (y + .035, 0)):
            r = radius(yy)
            for sx_, h in [(-.17, .0)] + sec[1:-1] + [(.17, .0)]:
                a = rad(deg0) + sx_ / max(r, .3)
                rr = r + h + o
                v.append((math.sin(a) * rr, yy, math.cos(a) * rr))
        for i in range(3):
            f += [(b + i * k + j, b + i * k + j + 1, b + (i + 1) * k + j + 1, b + (i + 1) * k + j) for j in range(k - 1)]
        spots += [(deg0 + e * math.degrees(.14 / radius(y)), y, .011, .008) for e in (-1, 1)]
    ob = mesh_object('Clamps', v, f, M_BODY, parent=rig)
    ob.data.set_sharp_from_angle(angle=rad(35))
    domes('Rivets', spots, M_PART, rig)
    # made-up numbers and handling notes only: nothing real
    lettering([('XR-2187', 44, 5.85, .21, 1.25), ('07', 44, 6.35, .42, 1.3), ('SERIAL 0419-7', 44, 5.68, .055, 1.1),
               ('NO STEP', 12, 5.0, .07, 1.1), ('ACCESS 3', 33, 4.08, .045, 1.1), ('ACCESS 4', 66, 4.78, .04, 1.1),
               ('LIFT POINT', 50, 2.75, .05, 1.1), ('STAGE 1  /  STAGE 2', 48, 5.33, .045, 1.1), ('NO STEP', 60, 8.05, .06, 1.1),
               ('VENT  KEEP CLEAR', 20, 7.25, .04, 1.1), ('07', 38, 12.5, .2, 1.3), ('NO STEP', 28, 8.42, .055, 1.1)], rig)


build_missile()

# ---------- camera ----------
cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera'))
sc.collection.objects.link(cam)
sc.camera = cam
cam.parent = rig
cam.data.sensor_fit = 'HORIZONTAL'
cam.data.angle = rad(72)
cam.data.clip_start, cam.data.clip_end = .05, 2e5
cam.rotation_mode = 'QUATERNION'
CAM_AT = Vector((math.sin(rad(41)) * 3.1, 0, math.cos(rad(41)) * 3.1))


def shake(t, k):
    """Smooth random wobble made of a few fixed waves."""
    return sum(math.sin(t * w + p + k * 2.1) * a for w, p, a in ((23, 1, .5), (37, 4, .35), (61, 2, .22), (9, 5, .6)))


def cam_rot(t):
    d, h = me_at(t)
    h /= U
    inside = min(ez((h + 1.5) / .4), 1 - ez((h - .1) / .8))
    thin = 1 - ez(h / 3)
    amp = rad(.035 + .10 * thin + .24 * inside)
    look = 4 + 9 * ez((t - 5.2) / 4.8)
    m = Matrix.Rotation(-rad(4) + shake(t, 1) * amp * .7, 4, 'Z') @ Matrix.Rotation(rad(90 - look) + shake(t, 0) * amp, 4, 'X')
    return (m @ Matrix.Rotation(-rad(14) + shake(t, 2) * amp * .8, 4, 'Z')).to_quaternion()


for f in range(0, sc.frame_end + 2):
    t = (f - 1) / FPS
    y, z = me_at(t)
    rig.location = (0, y, z)
    rig.rotation_euler = (pitch(t, 40, 15), 0, 0)
    rig.keyframe_insert('location', frame=f)
    rig.keyframe_insert('rotation_euler', frame=f)
    cam.rotation_quaternion = cam_rot(t)
    cam.location = CAM_AT
    cam.keyframe_insert('rotation_quaternion', frame=f)

# ---------- sky, sun, sea ----------
HAZE = (1.0, .46, .20)


def sky_color(n, direction, dip):
    """Orange at the horizon, then pale blue, then almost space. dip: how far the horizon sits below level (degrees)."""
    el = n.math('ADD', n.math('MULTIPLY', n.math('ARCSINE', n.add('ShaderNodeSeparateXYZ', {0: direction}).outputs[2]), 57.2958), dip)
    towards = n.vec('DOT_PRODUCT', direction, tuple(SUN))
    warm = n.ramp(n.math('DIVIDE', el, 70, clamp=True), [
        (0, (.95, .36, .10)), (.035, (.98, .46, .17)), (.085, (.80, .52, .33)), (.15, (.42, .46, .50)),
        (.26, (.13, .22, .36)), (.48, (.022, .05, .12)), (1, (.003, .007, .02))])
    cold = n.ramp(n.math('DIVIDE', el, 70, clamp=True), [
        (0, (.26, .20, .24)), (.05, (.36, .25, .25)), (.11, (.30, .28, .34)), (.2, (.13, .20, .33)),
        (.34, (.05, .10, .22)), (.55, (.014, .034, .09)), (1, (.003, .006, .018))])
    c = n.mix(n.remap(towards, -.35, .97), cold, warm)
    ang = n.math('MULTIPLY', n.math('ARCCOSINE', n.math('MINIMUM', towards, 1.0)), 57.2958)
    glow = n.math('ADD', n.math('MULTIPLY', n.math('EXPONENT', n.math('DIVIDE', ang, -2.2)), 3.2),
                  n.math('MULTIPLY', n.math('EXPONENT', n.math('DIVIDE', ang, -9)), .75))
    return n.mix(1.0, c, n.vec('SCALE', (1, .55, .24), glow), 'ADD'), ang


w = bpy.data.worlds.new('Sky')
sc.world = w
w.use_nodes = True
n = Nodes(w.node_tree)
g = n.vec('NORMALIZE', n.add('ShaderNodeTexCoord').outputs['Generated'])
dipn = n.add('ShaderNodeValue')
col, ang = sky_color(n, g, dipn.outputs[0])
disk = n.math('MULTIPLY', n.remap(ang, .62, .45), 60.0)
lp = n.add('ShaderNodeLightPath')
col = n.mix(1.0, col, n.vec('SCALE', (1, .72, .42), n.math('MULTIPLY', disk, lp.outputs['Is Camera Ray'])), 'ADD')
n.add('ShaderNodeOutputWorld', {0: n.add('ShaderNodeBackground', {0: col, 1: 1.0})})


def dip(t):
    return math.degrees(math.sqrt(2 * (me_at(t)[1] - SEA) / R_EARTH))


for t in np.arange(0, SECONDS + .5, .5):
    dipn.outputs[0].default_value = dip(t)
    dipn.outputs[0].keyframe_insert('default_value', frame=fr(t))

sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
sc.collection.objects.link(sun)
sun.data.energy, sun.data.color, sun.data.angle = 4.6, (1, .56, .26), rad(1.2)
sun.rotation_mode = 'QUATERNION'
sun.rotation_quaternion = SUN.to_track_quat('Z', 'Y')

V, F = [(0, 0, SEA)], []
rings = np.concatenate([np.linspace(300, 6000, 20), np.linspace(7000, 60000, 90)])
for r in rings:
    V += [(math.sin(a) * r, math.cos(a) * r, SEA - r * r / (2 * R_EARTH)) for a in np.linspace(0, 2 * math.pi, 180, endpoint=False)]
F += [(0, 1 + (j + 1) % 180, 1 + j) for j in range(180)]
for i in range(len(rings) - 1):
    F += [(1 + i * 180 + j, 1 + i * 180 + (j + 1) % 180, 1 + (i + 1) * 180 + (j + 1) % 180, 1 + (i + 1) * 180 + j) for j in range(180)]
m, n = material('Sea')
geo = n.add('ShaderNodeNewGeometry')
dist = n.add('ShaderNodeCameraData').outputs['View Distance']
b = n.add('ShaderNodeBsdfPrincipled', {'Base Color': (.004, .010, .022), 'Roughness': .42, 'Specular IOR Level': .16,
    'Normal': n.add('ShaderNodeBump', {'Strength': .35, 'Distance': 12, 'Height': n.noise(geo.outputs['Position'], .012, 6, .65)})})
d = n.vec('NORMALIZE', n.vec('SCALE', geo.outputs['Incoming'], -1.0))
to_sun = n.remap(n.vec('DOT_PRODUCT', d, tuple(SUN)), .55, 1.0)
hz = n.add('ShaderNodeEmission', {0: n.mix(to_sun, (.23, .20, .25), (.95, .40, .14)), 1: .95})
fog = n.math('SUBTRACT', 1.0, n.math('EXPONENT', n.math('MULTIPLY', n.math('POWER', n.math('DIVIDE', dist, 24000), 1.7), -1.0)))
n.add('ShaderNodeOutputMaterial', {0: n.add('ShaderNodeMixShader', {0: fog, 1: b, 2: hz})})
mesh_object('Sea', V, F, m)

# ---------- clouds ----------
CROSS_Y = me_at(3.3)[0]


def cloud_height(x, y):
    """Height of the cloud tops above BASE at each place: big domes, domes on them, puffs on those; 0 = gap."""
    x0, y0 = x, y                                  # bend the round domes out of shape
    for lam, amp, k in ((420, 95, 40), (150, 42, 44)):
        x, y = x + amp * (value2(x0 / lam, y0 / lam, k) - .5) * 2, y + amp * (value2(x0 / lam, y0 / lam, k + 1) - .5) * 2
    c = .6 * value2(x / 4200 + 7, y / 4200, 1) + .4 * value2(x / 1500, y / 1500 + 3, 2)
    grow = .55 + .95 * smooth(.3, .75, value2(x / 2600 + 2, y / 2600, 5))      # calm areas and tall areas

    def domes2(s, k, rmin, rmax, want):
        out = np.zeros_like(x)
        ix, iy = np.floor(x / s), np.floor(y / s)
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                cx, cy = ix + a, iy + b
                px, py = (cx + .1 + .8 * hash2(cx, cy, k)) * s, (cy + .1 + .8 * hash2(cx, cy, k + 1)) * s
                r = s * (rmin + (rmax - rmin) * hash2(cx, cy, k + 2))
                on, h = want(hash2(cx, cy, k + 3), hash2(cx, cy, k + 4))
                q = 1 - ((x - px) ** 2 + (y - py) ** 2) / (r * r)
                np.maximum(out, np.where(on & (q > 0), h * np.sqrt(np.clip(q, 0, 1)), 0), out=out)
        return out
    big = domes2(760, 10, .45, .8, lambda p, h: (p < -.10 + 1.05 * c, 55 + 80 * h + 210 * h ** 6))
    cross = 1 - ((x / 520) ** 2 + ((y - CROSS_Y) / 620) ** 2)
    big = np.where(cross > 0, np.maximum(172 * np.sqrt(np.clip(cross, 0, 1)), np.minimum(big, 172)), big * grow)
    mid = domes2(300, 20, .5, .85, lambda p, h: (p < .02 + .85 * c, 35 + 60 * h))
    mid = mid * grow
    small = domes2(135, 30, .55, .85, lambda p, h: (p < .75, 20 + 34 * h))
    H = np.maximum(big, np.where((big > 12) | (mid > 55), mid + .62 * big, 0))
    return np.where(H > 8, H + small * np.clip(H / 60, 0, 1), 0)


def cloud_grid(name, x0, x1, y0, y1, vx, vz, path, hole=None):
    tile = worley_tile()
    xs, ys = np.arange(x0, x1, vx, np.float32), np.arange(y0, y1, vx, np.float32)
    X, Y = np.meshgrid(xs, ys, indexing='ij')
    drop = (X * X + Y * Y) / (2 * R_EARTH)
    H = cloud_height(X, Y)
    if hole:
        H[(X > hole[0]) & (X < hole[1]) & (Y > hole[2]) & (Y < hole[3])] = 0
    zlo = BASE - 45 - float(drop[H > 0].max())
    zs = np.arange(zlo, BASE + 560, vz, np.float32)
    D = np.zeros((len(xs), len(ys), len(zs)), np.float32)
    soft = 60 if hole else 44                      # a wide soft edge; the material carves the fine detail out of it
    for k, z in enumerate(zs):
        up = z + drop - BASE                       # height above the cloud bottom
        i = np.nonzero((H > 0) & (up > -48) & (up < H + 45))
        if not len(i[0]):
            continue
        x, y, u, h = X[i], Y[i], up[i], H[i]
        bump = 0
        for lam, amp, o in ((150, 50, .1), (64, 36, .4), (28, 20, .7)):
            if lam > vx * 1.8:
                bump = bump + amp * (sample_tile(tile, x / lam / 8 + o, y / lam / 8 + o * 2, u / lam / 8 + o * 3) - .5)
        top, bot = h - u + bump, u + 12 + bump * .85
        D[i[0], i[1], k] = np.clip(np.minimum(top, bot) / soft, 0, 1)
    v = vdb()
    g = v.FloatGrid()
    g.copyFromArray(D, tolerance=1e-3)
    g.name = 'density'
    g.transform = v.createLinearTransform([[vx, 0, 0, 0], [0, vx, 0, 0], [0, 0, vz, 0], [x0, y0, float(zlo), 1]])
    v.write(path, grids=[g])
    vol = bpy.data.volumes.new(name)
    vol.filepath = path
    ob = bpy.data.objects.new(name, vol)
    sc.collection.objects.link(ob)
    print(f'{name}: {D.shape}, {D.size / 1e6:.0f} M blocks, {(D > 0).mean():.0%} cloud')
    return ob


def cloud_material(name, wisps):
    m, n = material(name)
    d = n.add('ShaderNodeAttribute', attribute_name='density').outputs['Fac']
    pos = n.add('ShaderNodeNewGeometry').outputs['Position']
    rel = n.add('ShaderNodeTexCoord', object=cam).outputs['Object']
    dist = n.vec('LENGTH', rel)
    # carve cauliflower lumps and torn wisps out of the soft edge
    vo = n.add('ShaderNodeTexVoronoi', {'Vector': pos, 'Scale': 1 / 46 if wisps else 1 / 150, 'Detail': 1.0 if wisps else 0.0, 'Roughness': .55, 'Lacunarity': 2.3})
    lump = n.math('MULTIPLY', n.math('SUBTRACT', vo.outputs['Distance'], .45), .75)
    torn = n.math('MULTIPLY', n.math('SUBTRACT', n.noise(pos, 1 / 38 if wisps else 1 / 170, 4 if wisps else 2, .66, .7), .5), 1.5)
    e = n.math('SUBTRACT', n.math('SUBTRACT', d, lump), torn)
    d = n.math('MULTIPLY', n.math('POWER', n.remap(e, .22, .85, 0, 1, False), 1.4), n.math('GREATER_THAN', d, .001))
    if wisps:                                       # fine streaks and holes, only close to the camera
        near = n.remap(dist, 500, 60)
        tilt = n.add('ShaderNodeMapping', {'Vector': pos, 'Rotation': (-rad(37), 0, 0)}).outputs[0]
        run = n.add('ShaderNodeMapping', {'Vector': tilt, 'Scale': (1, .10, 1)}).outputs[0]     # drawn out along the flight
        z = n.math('ADD', n.math('MULTIPLY', n.noise(run, .16, 3, .62, .4), .72), n.math('MULTIPLY', n.noise(pos, .013, 1), .55))
        d = n.math('MULTIPLY', d, n.math('ADD', n.math('SUBTRACT', 1.0, near), n.math('MULTIPLY', near, n.remap(z, .57, .74, .02, 1.8))))
    sig = n.math('MULTIPLY', d, .075)
    glow = 1.0
    if wisps:                                       # inside the cloud: darker and brighter banks drifting past
        bank = n.remap(n.noise(run, .06, 3, .6, .8), .36, .64, .15, 2.3)
        glow = n.math('ADD', n.math('SUBTRACT', 1.0, near), n.math('MULTIPLY', near, bank))
    fog = n.math('SUBTRACT', 1.0, n.math('EXPONENT', n.math('MULTIPLY', n.math('POWER', n.math('DIVIDE', dist, 20000), 1.8), -1.0)))
    look = n.vec('NORMALIZE', n.vec('SUBTRACT', pos, n.add('ShaderNodeVectorTransform', {0: (0, 0, 0)}, vector_type='POINT', convert_from='CAMERA', convert_to='WORLD').outputs[0]))
    to_sun = n.remap(n.vec('DOT_PRODUCT', look, tuple(SUN)), .55, 1.0)
    hz = n.mix(to_sun, (.27, .23, .28), (1.0, .46, .17))
    # light that has bounced many times inside the cloud, which we don't trace: a weak blue fill, stronger near the tops
    zc = n.add('ShaderNodeSeparateXYZ', {0: pos}).outputs[2]
    fill = n.vec('SCALE', (.020, .034, .066), n.remap(zc, BASE - 40, BASE + 230, .12, 1.0))
    if wisps:
        warm = n.vec('SCALE', (.11, .058, .028), n.math('MULTIPLY', n.math('MULTIPLY', near, n.remap(zc, BASE + 40, BASE + 150)), n.remap(n.vec('DOT_PRODUCT', look, tuple(SUN)), .55, 1.0)))
        fill = n.vec('SCALE', n.vec('ADD', fill, warm), glow)
    scat = n.add('ShaderNodeVolumeScatter', {'Color': (.985, .985, .985), 'Density': n.math('MULTIPLY', sig, n.math('SUBTRACT', 1.0, fog)), 'Anisotropy': .62})
    absb = n.add('ShaderNodeVolumeAbsorption', {'Color': (0, 0, 0), 'Density': n.math('MULTIPLY', sig, fog)})
    em = n.add('ShaderNodeEmission', {0: n.mix(fog, fill, hz), 1: sig})
    s = n.add('ShaderNodeAddShader', {0: n.add('ShaderNodeAddShader', {0: scat, 1: absb}), 1: em})
    n.t.links.new(s.outputs[0], n.add('ShaderNodeOutputMaterial').inputs['Volume'])
    return m


if not A.no_clouds:
    t0 = time.time()
    y0 = me_at(0)[0] - 500
    NEAR = (-2600, 2600, y0, 3600)
    ob = cloud_grid('Clouds near', *NEAR, 12 * A.fine, 10 * A.fine, os.path.join(A.out, 'clouds_near.vdb'))
    ob.data.materials.append(cloud_material('Cloud near', True))
    ob = cloud_grid('Clouds far', -24000, 25000, 0, 31000, 60 * A.fine, 32 * A.fine, os.path.join(A.out, 'clouds_far.vdb'), NEAR)
    ob.data.materials.append(cloud_material('Cloud far', False))
    print(f'clouds built in {time.time() - t0:.0f} s')

# ---------- the other missiles and their smoke ----------
small = lathe('Small missile', [(-15, .7), (-14.9, 1)] + [(y, radius(y)) for y in np.linspace(-14, 21, 40)], 24, M_BODY, None)
bpy.data.objects.remove(small)
small = bpy.data.meshes['Small missile']
m, n = material('Engine fire')
yy = n.add('ShaderNodeSeparateXYZ', {0: n.add('ShaderNodeTexCoord').outputs['Object']}).outputs[1]
k = n.remap(yy, -48, -15, 0, 1, False)
face = n.add('ShaderNodeLayerWeight', {0: .35}).outputs['Facing']
a = n.math('MULTIPLY', n.math('POWER', k, 1.5), n.math('POWER', n.math('SUBTRACT', 1.0, face), 1.2))
n.add('ShaderNodeOutputMaterial', {0: n.add('ShaderNodeMixShader', {0: a, 1: n.add('ShaderNodeBsdfTransparent'),
      2: n.add('ShaderNodeEmission', {0: n.mix(k, (1, .30, .06), (1, .74, .42)), 1: 45.0})})})
M_FIRE = m

m, n = material('Smoke trail')
age = n.add('ShaderNodeAttribute', attribute_name='age').outputs['Fac']
pos = n.add('ShaderNodeNewGeometry').outputs['Position']
face = n.math('SUBTRACT', 1.0, n.add('ShaderNodeLayerWeight', {0: .5}).outputs['Facing'])
puff = n.remap(n.noise(pos, .022, 5, .6, .5), .25, .7, .35, 1.0)
thin = n.math('EXPONENT', n.math('MULTIPLY', age, -.20))
a = n.math('MULTIPLY', n.math('MULTIPLY', n.math('POWER', face, 1.5), puff), n.math('MULTIPLY', thin, .85))
hot = n.math('MULTIPLY', n.math('EXPONENT', n.math('MULTIPLY', age, -9.0)), 14.0)
lit = n.add('ShaderNodeMixShader', {0: .55, 1: n.add('ShaderNodeBsdfDiffuse', {0: (.75, .73, .71)}), 2: n.add('ShaderNodeBsdfTranslucent', {0: (.8, .76, .72)})})
lit = n.add('ShaderNodeAddShader', {0: lit, 1: n.add('ShaderNodeEmission', {0: (1, .45, .14), 1: hot})})
n.add('ShaderNodeOutputMaterial', {0: n.add('ShaderNodeMixShader', {0: a, 1: n.add('ShaderNodeBsdfTransparent'), 2: lit})})
M_SMOKE = m


def trail_nodes():
    """Smoke stays where it was left; it only widens with age. Smoke from the future is hidden."""
    g = bpy.data.node_groups.new('Trail', 'GeometryNodeTree')
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    n = Nodes(g)
    gi, go = n.add('NodeGroupInput'), n.add('NodeGroupOutput')
    named = lambda s, ty: n.add('GeometryNodeInputNamedAttribute', {'Name': s}, data_type=ty).outputs[0]
    born = named('born', 'FLOAT')
    now = n.add('GeometryNodeInputSceneTime').outputs['Seconds']
    age = n.math('SUBTRACT', n.math('SUBTRACT', now, 1 / FPS), born)
    old = n.math('MAXIMUM', age, 0.0)
    wide = n.math('ADD', 2.2, n.math('MULTIPLY', n.math('POWER', old, .62), 9.0))
    wob = n.add('ShaderNodeTexNoise', {'Vector': named('mid', 'FLOAT_VECTOR'), 'Scale': .006, 'Detail': 3.0}).outputs['Color']
    drift = n.vec('SCALE', n.vec('SUBTRACT', wob, (.5, .5, .5)), n.math('MULTIPLY', old, 7.0))
    p = n.vec('ADD', n.vec('ADD', named('mid', 'FLOAT_VECTOR'), drift), n.vec('SCALE', named('out', 'FLOAT_VECTOR'), wide))
    s = n.add('GeometryNodeSetPosition', {'Geometry': gi.outputs[0], 'Position': p})
    st = n.add('GeometryNodeStoreNamedAttribute', {'Geometry': s, 'Name': 'age', 'Value': old}, data_type='FLOAT', domain='POINT')
    n.set(go.inputs[0], n.add('GeometryNodeDeleteGeometry', {'Geometry': st, 'Selection': n.math('LESS_THAN', age, 0.0)}))
    return g


GN = trail_nodes()
for i, mi in enumerate(FLEET):
    grp = bpy.data.objects.new(f'Other {i}', None)
    sc.collection.objects.link(grp)
    grp.rotation_mode = 'QUATERNION'
    b = bpy.data.objects.new(f'Other body {i}', small)
    sc.collection.objects.link(b)
    fire = lathe(f'Other fire {i}', [(-48, .15), (-38, .7), (-26, 1.25), (-18, 1.1), (-15, .7)], 20, M_FIRE, grp)
    b.parent = grp
    for o in (b, fire):
        o.scale = (SIZE,) * 3
        o.visible_shadow = False
    P = lambda t: other_at(mi, t - mi[3])
    q0 = None
    for f in range(1, sc.frame_end + 2, 2):
        t = (f - 1) / FPS
        grp.location = P(t)
        v = P(max(t, mi[3]) + .1) - P(max(t, mi[3]))
        grp.rotation_quaternion = v.to_track_quat('Y', 'Z')
        grp.keyframe_insert('location', frame=f)
        grp.keyframe_insert('rotation_quaternion', frame=f)
    for o in (b, fire):                             # not there before it leaves the clouds
        for f, hid in ((1, True), (max(2, round(fr(mi[3]))), False)):
            o.hide_render = hid
            o.keyframe_insert('hide_render', frame=f)
    ts = np.arange(mi[3], SECONDS + .1, .03)
    mid = [P(t) for t in ts]
    V, F, born, mids, outs = [], [], [], [], []
    for j, p in enumerate(mid):
        ax = (mid[min(j + 1, len(mid) - 1)] - mid[max(j - 1, 0)]).normalized()
        s1 = ax.cross(Vector((0, 0, 1))).normalized()
        s2 = s1.cross(ax)
        back = p - ax * 15 * SIZE
        for q in np.linspace(0, 2 * math.pi, 12, endpoint=False):
            o = s1 * math.cos(q) + s2 * math.sin(q)
            V.append(back + o); mids.append(back); outs.append(o); born.append(ts[j])
    for j in range(len(mid) - 1):
        F += [(j * 12 + a, j * 12 + (a + 1) % 12, (j + 1) * 12 + (a + 1) % 12, (j + 1) * 12 + a) for a in range(12)]
    tr = mesh_object(f'Trail {i}', V, F, M_SMOKE)
    me = tr.data
    me.attributes.new('born', 'FLOAT', 'POINT').data.foreach_set('value', np.array(born, np.float32))
    for nm, arr in (('mid', mids), ('out', outs)):
        me.attributes.new(nm, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array([tuple(v) for v in arr], np.float32).ravel())
    tr.modifiers.new('Trail', 'NODES').node_group = GN

# ---------- picture finishing: soft glow and soft sun rays ----------
g = bpy.data.node_groups.new('Finish', 'CompositorNodeTree')
g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
n = Nodes(g)
rl = n.add('CompositorNodeRLayers')
beams = n.add('CompositorNodeGlare', {'Image': rl.outputs['Image']})
beams.inputs['Type'].default_value = 'Sun Beams'
beams.inputs['Threshold'].default_value = 2.5
beams.inputs['Strength'].default_value = .05
beams.inputs['Size'].default_value = .45
bloom = n.add('CompositorNodeGlare', {'Image': beams.outputs[0]})
bloom.inputs['Type'].default_value = 'Bloom'
bloom.inputs['Threshold'].default_value = 1.6
bloom.inputs['Strength'].default_value = .28
bloom.inputs['Size'].default_value = .6
n.set(n.add('NodeGroupOutput').inputs[0], bloom.outputs[0])
if not A.raw:
    sc.compositing_node_group = g
pos = beams.inputs['Sun Position']
for t in np.arange(0, SECONDS + .01, .25):          # keep the rays centred on the sun
    y, z = me_at(t)
    W = Matrix.Translation((0, y, z)) @ Matrix.Rotation(pitch(t, 40, 15), 4, 'X') @ Matrix.Translation(CAM_AT) @ cam_rot(t).to_matrix().to_4x4()
    v = W.to_3x3().inverted() @ SUN
    f = .5 / math.tan(rad(36))
    pos.default_value = (.5 + f * v.x / -v.z, .5 + f * v.y / -v.z * 16 / 9)
    pos.keyframe_insert('default_value', frame=fr(t))

# ---------- render settings ----------
W_, H_ = map(int, A.res.split('x'))
r = sc.render
r.resolution_x, r.resolution_y, r.resolution_percentage = W_, H_, 100
r.use_motion_blur, r.motion_blur_shutter = True, .5
r.image_settings.file_format = 'PNG'
c = sc.cycles
use_device(sc, A.device)
c.samples, c.use_adaptive_sampling, c.adaptive_threshold = A.samples, True, .02
c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.volume_bounces = 8, 2, 3, A.bounces
c.transparent_max_bounces = 24
c.sample_clamp_indirect = 4
c.caustics_reflective = c.caustics_refractive = False
r.use_persistent_data = False
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
# the "camera" adjusts to the light: brighter setting in the cloud, normal above it
key(sc.view_settings, 'exposure', lambda t: 1.7 - 2.0 * ez((t - 2.6) / 2.6), np.arange(0, SECONDS, .25))

if '--where' in os.environ.get('EOTW', ''):
    for t in (6, 8, 11, 12.5):
        sc.frame_set(round(fr(t)))
        M = cam.matrix_world.inverted()
        for i, mi in enumerate(FLEET):
            v = M @ other_at(mi, t - mi[3])
            f = .5 / math.tan(rad(36))
            print(t, i, 'x %.2f y %.2f' % (.5 + f * v.x / -v.z, .5 + f * v.y / -v.z * 16 / 9), 'dist %.0f' % v.length)
if A.save:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(A.save))
for s in filter(None, A.still.split(',')):
    sc.frame_set(round(fr(float(s))))
    r.filepath = os.path.join(A.out, f'shot1_{float(s):04.1f}s.png')
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'STILL {s} s: {time.time() - t0:.0f} seconds to render')
if A.anim:
    if A.frames:
        sc.frame_start, sc.frame_end = map(int, A.frames.split('-'))
    r.filepath = os.path.join(A.out, 'frames', 'shot1_####')
    r.use_overwrite = False                          # a stopped render carries on where it was
    bpy.ops.render.render(animation=True)
