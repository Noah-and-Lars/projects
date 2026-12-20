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


# ---------------------------------------------------------------- life: nothing flies on rails
def _n(t, seed, freqs):
    """Smooth random wobble, about -1..1 (sum of sines at uneven frequencies, phases from the seed)."""
    s = 0.0
    for i, f in enumerate(freqs):
        s += math.sin(2 * math.pi * f * t + (seed * 2.3999 + i * 1.618) % (2 * math.pi))
    return s / math.sqrt(len(freqs) / 2.0) / 1.6


_LIFE_F = (0.23, 0.41, 0.67, 1.13)


def _life(t, seed, pos, rot, rate=1.0):
    """Turbulence and station-keeping: a small drift (metres) and a small attitude wobble (degrees)."""
    f = [x * rate for x in _LIFE_F]
    off = Vector((pos[0] * _n(t, seed + 1, f), pos[1] * _n(t, seed + 2, f), pos[2] * _n(t, seed + 3, f)))
    r, p, y = (math.radians(a) * _n(t, seed + 4 + i, f) for i, a in enumerate(rot))
    return off, _rot(y, p, r)


def c17_base(t):
    """The C-17's smooth path (no turbulence): the cameras ride on this, so the plane moves in frame."""
    return Matrix.Translation(_c17_pos(t)) @ _rot(*_c17_attitude(t))


def c17(t):
    """World matrix of the C-17's rig (the plane's middle) at world time t: the path plus turbulence
    (it bobs, rolls a little), much rougher once it is hit."""
    k = 1.0 + 2.5 * smooth(t, T_HIT, T_HIT + 0.5)
    off, R = _life(t, 7, (0.6 * k, 0.4 * k, 0.9 * k), (1.2 * k, 0.5 * k, 0.35 * k), 0.9 + 0.5 * (k - 1) / 2.5)
    return Matrix.Translation(off) @ c17_base(t) @ R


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


T_PASS = 3.1                  # the lead fighter's closest pass by the shot 2 camera


def _bump(t, a, b, ramp):
    return smooth(t, a, a + ramp) * (1 - smooth(t, b - ramp, b))


def viper1_base(t):
    return _fighter(t, V1_START)


def viper2_base(t):
    # the wingman tightens up for the pass by the camera (shot 2), then drifts back out
    tight = _bump(t, 1.6, 4.6, 1.0)
    return Matrix.Translation(Vector((20, -22, 4)) * tight) @ _fighter(t, V1_START + V2_OFFSET, delay=0.25)


def viper1(t):
    """The lead: its path, plus station-keeping drift and wobble, and a hard roll as it screams past
    the shot 2 camera (right wing down, showing its top), back level for the chase."""
    off, R = _life(t, 11, (2.0, 1.4, 1.1), (3.0, 1.0, 0.6), 1.4)
    roll = math.radians(48) * _bump(t, T_PASS - 0.55, T_PASS + 0.6, 0.35)
    return Matrix.Translation(off) @ viper1_base(t) @ R @ Matrix.Rotation(roll, 4, "X")


def viper2(t):
    off, R = _life(t, 23, (3.0, 2.2, 1.6), (4.0, 1.4, 0.9), 1.3)
    roll = math.radians(34) * _bump(t, T_PASS - 0.35, T_PASS + 0.8, 0.4)
    return Matrix.Translation(off) @ viper2_base(t) @ R @ Matrix.Rotation(roll, 4, "X")


# ---------------------------------------------------------------- the pilot's head (shot 3b)
def _spring(schedule, t, t0, w, z):
    """A head that follows where it wants to look like a muscle does: accelerates, overshoots a
    little, settles. schedule(tt) = the angle it is aiming for (degrees)."""
    x, v = schedule(t0), 0.0
    t = min(t, 7.8)
    n = int(max(0.0, t - t0) * 240)
    dt = 1 / 240.0
    for i in range(n):
        tt = t0 + (i + 1) * dt
        a = w * w * (schedule(tt) - x) - 2 * z * w * v
        v += a * dt; x += v * dt
    return x


def _yaw_aim(t):     # a small counter-move first, the big turn, then a small re-fixation on the C-17
    return 4.0 * _bump(t, 6.12, 6.30, 0.04) - 40.0 * (t >= 6.30) - 2.5 * (t >= 7.10)


def _pitch_aim(t):   # chin down a touch as it starts, up as it spots the target, up again to lock on
    return 2.5 * _bump(t, 6.22, 6.32, 0.03) - 2.0 * smooth(t, 6.30, 6.40) * (1 - smooth(t, 6.6, 6.9)) \
        - 2.5 * (t >= 7.12)


def _roll_aim(t):    # the head tilts into the turn, then mostly back
    return 6.0 * smooth(t, 6.28, 6.40) - 3.0 * smooth(t, 6.8, 7.1)


def head_rot(t):
    """(roll, pitch, yaw) radians of the pilot's head: the big turn toward the C-17 driven like a
    muscle (springs), with small restless movements and a fine tremor on top."""
    yaw = _spring(_yaw_aim, t, 5.9, 13.0, 0.62)
    pitch = _spring(_pitch_aim, t, 5.9, 11.0, 0.7)
    roll = _spring(_roll_aim, t, 5.9, 9.0, 0.8)
    yaw += 0.8 * _n(t, 31, (0.9, 1.7, 3.1)) + 0.15 * _n(t, 32, (7.3, 9.1))
    pitch += 0.6 * _n(t, 33, (0.8, 1.9, 2.9)) + 0.12 * _n(t, 34, (6.7, 8.3))
    roll += 0.4 * _n(t, 35, (0.7, 1.5, 2.6))
    return math.radians(roll), math.radians(pitch), math.radians(yaw)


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
def _shake(t, amp, seed, rate=1.0):
    """Camera shake: a small turn about the camera's own axes (amp in degrees)."""
    f = (2.1 * rate, 3.7 * rate, 5.3 * rate)
    a = math.radians(amp)
    return _rot(a * _n(t, seed + 1, f), a * _n(t, seed + 2, f), 0.5 * a * _n(t, seed + 3, f))


def _look(loc, target, lens, roll=0.0, shake=None):
    q = (target - loc).to_track_quat("-Z", "Y")
    m = Matrix.Translation(loc) @ q.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, "Z")
    if shake is not None:
        m = m @ shake
    return m, lens


def _angles(v):
    return math.atan2(v.y, v.x), math.atan2(v.z, math.hypot(v.x, v.y))


def _follow(loc, aim, t0, t, w=9.0, z=0.8):
    """Where a camera operator on a fixed spot points while tracking something fast: the aim lags,
    whips round as it passes, and catches up (a damped spring on pan and tilt)."""
    where = loc if callable(loc) else (lambda tt: loc)     # the camera may move: aim from where it was then
    az, el = _angles(aim(t0) - where(t0))
    vaz = vel = 0.0
    prev = az
    n = int(max(0.0, t - t0) * 240)
    dt = 1 / 240.0
    for i in range(n):
        tt = t0 + (i + 1) * dt
        taz, tel = _angles(aim(tt) - where(tt))
        taz = prev + ((taz - prev + math.pi) % (2 * math.pi) - math.pi)
        prev = taz
        vaz += (w * w * (taz - az) - 2 * z * w * vaz) * dt; az += vaz * dt
        vel += (w * w * (tel - el) - 2 * z * w * vel) * dt; el += vel * dt
    return where(t) + Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))


def camera(frame, ctx, shot=None):
    """Camera world matrix and lens for a video frame. ctx holds things known only after the build
    (the missile's path, the pilot head position). shot forces a shot (for the motion-blur key just
    past a shot's last frame)."""
    s = shot or shot_at(frame)
    t = world_t(frame)
    first = next(x for x in SHOTS if x[0] == s)
    ts = world_t(first[1])                      # world time at the shot's first frame
    u = t - ts
    if s == "1":    # calm: the C-17 slides in from the left past a side camera, clouds below; it bobs
        c = c17_base(t).translation
        loc = c + Vector((62 - 30 * t, -78, 5))
        return _look(loc, loc + Vector((0, 1, -0.06)), 24, shake=_shake(t, 0.12, 1, 0.5))
    if s == "2":    # a spotter's camera: the fighters scream past close to the lens; it whips round after them
        p = viper1_base(T_PASS).translation + Vector((0, -10, -4))
        aim = lambda tt: (viper1(tt).translation.lerp(viper2(tt).translation, 0.3)
                          .lerp(c17(tt).translation, 0.2 * smooth(tt - ts, 1.3, 2.0)))
        hit = math.exp(-((t - T_PASS) / 0.2) ** 2)                 # the pass rattles the camera
        sh = _shake(t, 0.25 + 2.2 * hit, 2, 1.0 + 1.6 * hit)
        lens = 28 - 4 * hit
        return _look(p, _follow(p, aim, ts, t, 10.0, 0.75), lens, shake=sh)
    if s == "3":    # chase, rolling through the one cloud: the camera rides the smooth path, the jet moves in it
        mb = viper1_base(t)
        loc = mb @ Vector((-34, -13, 5))
        return _look(loc, viper1(t) @ Vector((10, 0, 0)), 35, math.radians(-14 * smooth(u, 0, 2.0)),
                     shake=_shake(t, 0.45, 3, 1.2))
    if s == "3b":   # side close-up of the cockpit
        m = viper1(t)
        head = m @ ctx["head_local"]
        return _look(m @ (ctx["head_local"] + Vector((0.9, -2.5, 0.35))), head, 50, shake=_shake(t, 0.3, 4, 1.4))
    if s == "4":    # under the wing: bay opens, missile drops, ignition; then the camera swings after the missile
        cam4 = lambda tt: viper1(tt) @ Vector((-1.5, -6.0, -2.2))
        bay = lambda tt: viper1(tt) @ Vector((1.0, -0.6, -1.4))
        aim = lambda tt: bay(tt).lerp(ctx["missile_at"](tt).translation, smooth(tt, T_IGNITE - 0.05, T_IGNITE + 0.25))
        kick = math.exp(-max(0.0, t - T_IGNITE) / 0.2) * (t > T_IGNITE)
        lens = 24 + 26 * smooth(t, T_IGNITE + 0.1, T_IGNITE + 0.9)        # zooms in as it pulls away
        return _look(cam4(t), _follow(cam4, aim, ts, t, 12.0, 0.75), lens,
                     shake=_shake(t, 0.3 + 1.6 * kick, 5, 1.2 + 1.5 * kick))
    if s == "4b":   # a camera strapped to the missile's side, looking ahead past its nose at the C-17
        mm = ctx["missile_at"](t)                  # the missile is 2.6 m long, +X forward
        axis = Vector((0.0, 1.207, 0.677))         # the body's axis in the missile's own space (its mesh is off-origin)
        mount = axis + Vector((-0.7, -0.30, 0.14)) # on its flank, behind the middle
        loc = mm @ mount
        ahead = ((mm @ (mount + Vector((30.0, 0.9, -1.6)))) - loc).normalized()   # along the body, a touch in and down
        to_c17 = (c17(t) @ (ENGINE_FRONT - ctx["mid"]) - loc).normalized()     # where the C-17 is now
        aim = loc + (ahead + 0.8 * to_c17).normalized() * 30.0   # turned toward the C-17, so it shows where it's going
        buzz = _shake(t, 0.35, 6, 3.2) @ _shake(t, 0.5, 16, 1.1)     # motor vibration and the missile's own wobble
        return _look(loc, aim, 16, shake=buzz)
    if s == "5":    # the C-17 big in frame; the trail comes in from the left; the engine explodes
        mb = c17_base(t)
        loc = mb.translation + Vector((-4, -62, 4))
        kick = math.exp(-max(0.0, t - T_HIT) / 0.3) * (t > T_HIT)
        return _look(loc, c17(t) @ Vector((2, -8, 2)), 32, shake=_shake(t, 0.25 + 2.4 * kick, 7, 1.0 + 1.5 * kick))
    if s == "6":    # it rolls onto its wing and drops nose-first into the cloud deck
        c = c17(t).translation
        # a close chase (round 3 let it shrink to a sliver 350 m away): the camera follows it down into
        # the clear hollow over the entry point (clouds.deck) and stops just above the fog there, so the
        # cloud swallows the plane only over the last half-second
        off = Vector((-58, -95, 28)).lerp(Vector((-40, -62, 34)), smooth(u, 0.5, 3.5))
        loc = c + off
        loc.z = max(loc.z, DECK_TOP + 60)
        return _look(loc, c, 38, shake=_shake(t, 0.5, 8, 1.1))
    # "7": alongside the lead fighter as its bay doors close; it banks away; the trail sinks behind
    def cam7(tt):   # flies alongside, then eases off (260 -> 60 m/s over 1.2 s) as the jet banks away
        x = min(1.0, max(0.0, (tt - T_BANK) / 1.2))
        slowed = 200 * 1.2 * (x ** 3 - x ** 4 / 2) + 200 * max(0.0, tt - T_BANK - 1.2)
        return (viper1_base(min(tt, T_BANK)).translation
                + Vector((3.5 + F22_SPEED * max(0.0, tt - T_BANK) - slowed, -24, 1.2)))
    loc = cam7(t)
    aim = lambda tt: viper1(tt).translation + Vector((6, 0, -1.0))
    turn = smooth(t, T_BANK, T_BANK + 0.6)
    return _look(loc, _follow(cam7, aim, ts, t, 12.0, 0.8), 35, shake=_shake(t, 0.3 + 0.5 * turn, 9, 1.0 + 0.6 * turn))
