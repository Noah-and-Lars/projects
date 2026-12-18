"""Story timing, flight paths and the shot cameras.

Video time = world time, except a 4-frame freeze at the missile hit (plan: "flash 2, 4-frame hold").
Everything is worked out here in Python and keyed on every frame, so any frame can be rendered alone.
World: +X flight direction, +Z up, the cameras stay on the -Y side (the C-17 always goes left to right)."""
import math
from mathutils import Vector, Matrix, Euler

FPS = 30
FRAMES = 630
HOLD = 4                      # frames frozen at the hit

# story times (seconds of world time)
T_BAY_OPEN = 7.65             # shot 4 starts 7.5
T_DROP = 8.25
T_IGNITE = 8.55               # flash 1
T_HIT = 11.40                 # flash 2
T_HOLD = T_HIT + 0.10         # the 4-frame hold freezes here, 3 frames into the fireball (at T_HIT it is not born yet)
T_ROLL = 12.6                 # the C-17 starts to roll onto its right wing
T_BAY_CLOSE = 17.5            # shot 7: the lead fighter's doors close (model's own movement)
T_BANK = 19.3                 # the fighters bank away

DECK_TOP = -420.0             # top of the cloud deck, metres below the cruise height (z = 0)
C17_SPEED, F22_SPEED = 230.0, 260.0
V1_START = Vector((-1800.0, 30.0, 45.0))          # lead fighter at t = 0, behind-left and a bit high
V2_OFFSET = Vector((-45.0, 42.0, -6.0))           # wingman, from the lead
ENGINE_FRONT = Vector((6.4, -14.2, 3.6))          # outer right engine intake, C-17 file metres (see planes)

# shots: (name, first video frame, last video frame)
SHOTS = [("1", 1, 60), ("2", 61, 120), ("3", 121, 180), ("3b", 181, 225), ("4", 226, 285),
         ("4b", 286, 315), ("5", 316, 390), ("6", 391, 510), ("7", 511, 630)]


def world_t(frame):
    """World time (s) seen on a video frame (may be fractional, for motion blur)."""
    tv = (frame - 1) / FPS
    hold_start = T_HOLD
    if tv <= hold_start:
        return tv
    return max(hold_start, tv - HOLD / FPS)


def shot_at(frame):
    frame = int(math.floor(frame))
    for s in SHOTS:
        if s[1] <= frame <= s[2]:
            return s[0]
    return SHOTS[-1][0]


def smooth(t, a, b):
    if t <= a:
        return 0.0
    if t >= b:
        return 1.0
    x = (t - a) / (b - a)
    return x * x * (3 - 2 * x)


# ---------------------------------------------------------------- the C-17
def _c17_attitude(t):
    roll = math.radians(82) * smooth(t, T_ROLL, T_ROLL + 2.2)            # right wing (-Y) down
    pitch = math.radians(58) * smooth(t, T_ROLL + 0.5, T_ROLL + 3.2)     # nose down
    yaw = -math.radians(22) * smooth(t, T_ROLL + 0.3, T_ROLL + 4.0)      # turning right, toward -Y
    if t > T_HIT:                                                        # the hit shakes it
        k = math.exp(-(t - T_HIT) * 2.5) * 0.03 + 0.004
        roll += k * math.sin(t * 37.0); pitch += k * 0.6 * math.sin(t * 29.0 + 1)
    return yaw, pitch, roll


def _rot(yaw, pitch, roll):
    return (Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(pitch, 4, "Y") @ Matrix.Rotation(roll, 4, "X"))


_STEP = 1 / 240.0
_C17_PATH = []


def _c17_pos(t):
    """Position along the path, integrated once into a table (240 steps a second)."""
    if not _C17_PATH:
        pos = Vector((0, 0, 0))
        for i in range(int(23 / _STEP) + 2):
            _C17_PATH.append(pos.copy())
            tt = (i + 0.5) * _STEP
            yaw, pitch, _ = _c17_attitude(tt)
            v = C17_SPEED + 45 * smooth(tt, T_ROLL + 1, T_ROLL + 4)
            pos = pos + (_rot(yaw, pitch, 0).to_3x3() @ Vector((1, 0, 0))) * v * _STEP
    k = max(0.0, t) / _STEP
    i = min(int(k), len(_C17_PATH) - 2)
    return _C17_PATH[i].lerp(_C17_PATH[i + 1], k - i)


def c17(t):
    """World matrix of the C-17's rig (the plane's middle) at world time t."""
    return Matrix.Translation(_c17_pos(t)) @ _rot(*_c17_attitude(t))


def c17_point(t, local):
    return c17(t) @ Vector(local)


# ---------------------------------------------------------------- the fighters
def _fighter(t, start, delay=0.0):
    tb = T_BANK + delay
    pos = start + Vector((F22_SPEED * min(t, tb), 0, 0))
    if t > tb:
        n = max(1, int((t - tb) * 120)); dt = (t - tb) / n
        yaw = 0.0
        for i in range(n):
            tt = tb + (i + 0.5) * dt
            rate = math.radians(14) * smooth(tt, tb + 0.3, tb + 1.4)         # turning left, away
            yaw += rate * dt
            climb = math.radians(6) * smooth(tt, tb + 0.3, tb + 1.4)
            pos += Vector((math.cos(yaw) * math.cos(climb), math.sin(yaw) * math.cos(climb), math.sin(climb))) * F22_SPEED * dt
        roll = -math.radians(68) * smooth(t, tb, tb + 1.1)                  # left wing (+Y) down
        return Matrix.Translation(pos) @ _rot(yaw, -math.radians(6) * smooth(t, tb + .3, tb + 1.4), roll)
    return Matrix.Translation(pos)


def viper1(t):
    return _fighter(t, V1_START)


def viper2(t):
    return _fighter(t, V1_START + V2_OFFSET, delay=0.25)


# ---------------------------------------------------------------- the missile
def missile(t, drop_matrix, target):
    """World matrix of the missile after it leaves the rail. drop_matrix: its world matrix at
    T_DROP; target: world point it hits at T_HIT."""
    v_f = Vector((F22_SPEED, 0, 0))
    rot = drop_matrix.to_3x3().normalized()
    p0 = drop_matrix.translation
    if t <= T_IGNITE:
        tau = t - T_DROP
        p = p0 + v_f * tau + Vector((0, 0, -(5.0 * tau + 4.9 * tau * tau)))
        return Matrix.Translation(p) @ rot.to_4x4()
    tau = T_IGNITE - T_DROP
    pi = p0 + v_f * tau + Vector((0, 0, -(5.0 * tau + 4.9 * tau * tau)))
    vi = v_f + Vector((0, 0, -(5.0 + 9.8 * tau)))
    D = T_HIT - T_IGNITE
    v1 = (target - pi).normalized() * 950.0
    s = min(1.0, (t - T_IGNITE) / D)
    h00, h10 = 2 * s ** 3 - 3 * s ** 2 + 1, s ** 3 - 2 * s ** 2 + s
    h01, h11 = -2 * s ** 3 + 3 * s ** 2, s ** 3 - s ** 2
    p = h00 * pi + h10 * D * vi + h01 * target + h11 * D * v1
    d00, d10 = 6 * s ** 2 - 6 * s, 3 * s ** 2 - 4 * s + 1
    d01, d11 = -6 * s ** 2 + 6 * s, 3 * s ** 2 - 2 * s
    vel = (d00 * pi + d10 * D * vi + d01 * target + d11 * D * v1) / D
    q = vel.normalized().to_track_quat("X", "Z")
    return Matrix.Translation(p) @ q.to_matrix().to_4x4()


# ---------------------------------------------------------------- shot cameras
def _look(loc, target, lens, roll=0.0):
    q = (target - loc).to_track_quat("-Z", "Y")
    m = Matrix.Translation(loc) @ q.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, "Z")
    return m, lens


def camera(frame, ctx, shot=None):
    """Camera world matrix and lens for a video frame. ctx holds things known only after the build
    (the missile's path, the pilot head position). shot forces a shot (for the motion-blur key just
    past a shot's last frame)."""
    s = shot or shot_at(frame)
    t = world_t(frame)
    first = next(x for x in SHOTS if x[0] == s)
    ts = world_t(first[1])                      # world time at the shot's first frame
    u = t - ts
    if s == "1":    # calm: the C-17 slides in from the left past a side camera, clouds below
        c = c17(t).translation
        loc = c + Vector((62 - 30 * t, -78, 5))
        return _look(loc, loc + Vector((0, 1, -0.06)), 24)
    if s == "2":    # far camera: the two fighters pass close by the lens toward the C-17
        p = viper1(3.05).translation + Vector((14, -16, -3))
        tgt = (viper1(t).translation + viper2(t).translation) / 2
        return _look(p, tgt.lerp(c17(t).translation, 0.15 * smooth(u, 0.8, 2.0)), 28)
    if s == "3":    # chase, rolling through the one cloud
        m = viper1(t)
        loc = m @ Vector((-34, -13, 5))
        return _look(loc, m @ Vector((10, 0, 0)), 35, math.radians(-14 * smooth(u, 0, 2.0)))
    if s == "3b":   # side close-up of the cockpit
        m = viper1(t)
        head = m @ ctx["head_local"]
        return _look(m @ (ctx["head_local"] + Vector((0.9, -2.5, 0.35))), head, 50)
    if s == "4":    # under the wing: bay opens, missile drops, ignition
        m = viper1(t)
        return _look(m @ Vector((-1.5, -6.0, -2.2)), m @ Vector((1.0, -0.6, -1.4)), 24)
    if s == "4b":   # whip along the missile's trail
        anchor = ctx["missile_at"](world_t(first[1]) + 0.55).translation + Vector((0, -32, 6))
        return _look(anchor, ctx["missile_at"](t).translation, 30)
    if s == "5":    # the C-17 big in frame; the trail comes in from the left; the engine explodes
        m = c17(t)
        loc = m.translation + Vector((-4, -62, 4))
        return _look(loc, m @ Vector((2, -8, 2)), 32)
    if s == "6":    # it rolls onto its wing and drops nose-first into the cloud deck
        c = c17(t).translation
        # a close chase (round 3 let it shrink to a sliver 350 m away): the camera follows it down into
        # the clear hollow over the entry point (clouds.deck) and stops just above the fog there, so the
        # cloud swallows the plane only over the last half-second
        off = Vector((-58, -95, 28)).lerp(Vector((-40, -62, 34)), smooth(u, 0.5, 3.5))
        loc = c + off
        loc.z = max(loc.z, DECK_TOP + 60)
        return _look(loc, c, 38)
    # "7": alongside the lead fighter as its bay doors close; it banks away; the trail sinks behind
    m0 = viper1(world_t(first[1]))
    m = viper1(min(t, T_BANK + 0.2))
    loc = m.translation + Vector((3.5 + 60 * max(0, t - T_BANK - 0.2), -24, 1.2))
    aim = viper1(t).translation + Vector((6, 0, -1.0))
    return _look(loc, aim, 35)
