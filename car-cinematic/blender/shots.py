"""The shots of the video and their timing.

Everything is counted in beats of the song. One number, BPM, turns beats into frames, so when
the real song is picked only that number changes and every cut moves with it.
The whole video is 32 beats (8 bars), which is 24 s at the stand-in 80 BPM, and loops.

The numbers of each shot stand at the top of this file, with what the shot shows.

Shot 1 (beats 0 to 6): the dark warehouse, the camera already creeping towards the car when the
video starts; on beat 2 the headlights flick on. The camera passes through the framing of the
first still two thirds of the way through.
"""
import math

import bpy
from mathutils import Matrix, Vector

import interior
import labels
import stage

BPM = 80.0
FPS = 30
TOTAL_BEATS = 32

SHOT1 = (0.0, 6.0)             # first and last beat
SHOT1_PUSH = 1.1               # metres the camera creeps forward during the shot
SHOT1_RISE = 0.10              # metres it rises meanwhile
SHOT1_STILL_AT = 2.0 / 3.0     # share of the shot after which it is exactly at the still's framing
LIGHTS_FLICK = 1.5             # beat of the short first flicker
LIGHTS_ON = 2.0                # beat on which the headlights come on for good
DUST_DRIFT = (0.012, 0.016, -0.010)    # metres per second the dust floats
DUST_PACE = 2.5                # shot 6: how much faster than in still air every speck goes its own way (at 1 it reads as frozen)

# Shot 2 (beats 6 to 12): a long lens glides forward along the car's right side at door-handle
# height, between the car and the window wall. Places are in metres: where the camera is, the
# point it looks at, and the point that is sharp.
SHOT2 = (6.0, 12.0)
SHOT2_LENS = 70.0
SHOT2_FSTOP = 4.0
SHOT2_FROM = {"camera": (5.6, 2.30, 0.70), "aim": (8.9, 3.45, 0.72), "focus": (8.4, 3.40, 0.60)}
SHOT2_TO = {"camera": (7.5, 2.30, 0.70), "aim": (10.6, 3.45, 0.68), "focus": (10.2, 3.40, 0.60)}
SHOT2_EXPOSURE = 0.0           # stops; darker than shot 1, because here the moon shines straight onto the floor

# Shot 3 (beats 12 to 15): outside, just through the barn door, in the rain. A long lens low
# over the wet ground creeps straight towards the rear wheel; the car stands still the whole time;
# on beat 14 its brake lights come on. (It used to roll and stop while the camera glided sideways:
# that looked like the car sliding forwards and then backwards. So: no sideways camera here.)
SHOT3 = (12.0, 15.0)
SHOT3_CAR = (22.36, 7.55)      # the middle of the parked car
SHOT3_BRAKE = 14.0             # beat on which the brake lights come on
SHOT3_LENS = 85.0
SHOT3_FSTOP = 4.0
SHOT3_FROM = {"camera": (17.98, 12.66, 0.26), "aim": (20.70, 8.55, 0.70)}
SHOT3_TO = {"camera": (18.52, 11.82, 0.30), "aim": (20.70, 8.55, 0.70)}
SHOT3_SHARP = (0.95, 1.43, 0.37)   # what is sharp, in the car's own coordinates: the left rear wheel
SHOT3_EXPOSURE = 0.5

BRAKE_GLOW = 28.0              # brightness of the rear lamp glass with the brakes on (lights only: stage.TAILLIGHT_GLOW)
BRAKE_POWER = 12.0             # watts of red light each rear lamp throws on the ground and the rain
WHEEL_RADIUS = {"F": 0.35, "R": 0.37}

# The badge (beats 15 to 17): a macro lens creeps towards the badge on the nose. The car is parked
# where shot 3 left it, in the rain. It starts dark; a strip of light glides over the paint and
# crosses the badge on beat 16. Places are in the car's own coordinates (the nose is at -Y).
BADGE = (15.0, 17.0)
BADGE_PLACE = "yard"           # in the hall a moonbeam falls right on the nose: far too bright to start dark
BADGE_LENS = 70.0
BADGE_FSTOP = 8.0
BADGE_FROM = {"camera": (-0.150, -2.390, 0.730), "aim": (0.006, -2.088, 0.478), "focus": (0.0, -2.095, 0.476)}
BADGE_TO = {"camera": (-0.085, -2.300, 0.660), "aim": (0.003, -2.088, 0.478), "focus": (0.0, -2.095, 0.476)}
BADGE_EXPOSURE = 0.5
BADGE_LAMPS = 0.25             # share of the yard and distant lamps left: dark
BADGE_SWEEP = {"from": (-1.1, -2.64, 1.46), "to": (1.7, -2.64, 1.46), "aim": (0.0, -2.09, 0.48), "size": (0.16, 1.2), "power": 5.0, "color": (0.86, 0.93, 1.0)}
BADGE_FILL = {"at": (0.9, -2.5, 1.5), "aim": (0.0, -2.09, 0.48), "size": (0.9, 0.9), "power": 0.7, "color": (0.70, 0.82, 1.0)}

# Ignition (beats 17 to 19): inside the parked car, from between the seats over the steering wheel.
# Dark at first; on beat 18 the instruments light up, the needle sweeps to the end of the scale and
# back to idling speed, the headlights come on and a soft light fills the cabin. Nobody inside.
IGNITION = (17.0, 19.0)
IGNITION_ON = 18.0
IGNITION_PLACE = "yard"        # "yard" (rain and far lights through the windscreen, like the shots around it) or "hall" (cool moonlight)
IGNITION_LENS = 30.0
IGNITION_FSTOP = 2.0
IGNITION_FROM = {"camera": (0.07, 0.10, 0.815), "aim": (0.345, -0.58, 0.775), "focus": (0.314, -0.551, 0.760)}
IGNITION_TO = {"camera": (0.13, 0.03, 0.835), "aim": (0.340, -0.58, 0.780), "focus": (0.314, -0.551, 0.760)}
IGNITION_EXPOSURE = 1.0
IGNITION_GLOW = {"lit": 2.6, "needle": 9.0, "gauges": 3.0}
IGNITION_SWEEP = [(0.0, 0.0), (0.42, 322.0), (0.55, 322.0), (0.98, 38.0)]      # (beats after "on", degrees on the dial)
IGNITION_LIGHTS = [            # (place, looks at, size, watts, colour, share of it burning before "on")
    ((0.10, -0.05, 1.06), (0.25, -0.50, 0.60), 0.45, 16.0, (1.0, 0.86, 0.70), 0.0),       # cabin light above
    ((0.36, -0.50, 0.50), (0.36, -0.35, 0.20), 0.30, 12.0, (0.62, 0.80, 1.0), 0.0),       # footwell
    ((-0.35, -0.15, 0.98), (0.35, -0.45, 0.70), 0.35, 3.0, (0.62, 0.78, 1.0), 1.0)]     # faint night light from the side: shapes in the dark

# The car stays parked in the whole video: DRIVING = False shows these two shots in beats 19 to 29.
# (True: shots 4a, 4b and 5 instead, in which it drives. They were set up and tried, but left out.)
DRIVING = False
PARKED_AT = (38.0, 7.55)       # the middle of the parked car in both: in the yard, its nose to the east, the hall 19 m behind it
# The front in the rain (beats 19 to 24): a slow, low arc round the front corner, headlights on.
FRONT = (19.0, 24.0)
FRONT_LENS = 36.0
FRONT_FSTOP = 4.0
FRONT_ROUND = (38.25, 7.45, 0.72)     # the point the camera circles and looks at
FRONT_ARC = ((-25.0, 8.3, 0.32), (-41.0, 8.5, 0.46))   # first and last: degrees off the nose (minus = the car's right side), metres away, height
FRONT_SHARP = (-0.75, -1.75, 0.55)    # what is sharp, in the car's own coordinates: the right headlight
FRONT_FOG = 0.016
FRONT_BEAMS = (5.0, 0.0, 0.8, 0.12)
FRONT_LAMPS = 0.8
FRONT_SKY = {"at": (-2.6, -3.6, 3.2), "aim": (-0.3, -0.8, 0.6), "size": (4.2, 1.4), "power": 170.0, "color": (0.80, 0.89, 1.0)}   # a soft cool light that only the car sees
FRONT_SIDE = {"at": (-4.6, 0.6, 1.9), "aim": (-0.9, 0.2, 0.5), "size": (5.0, 0.7), "power": 130.0, "color": (0.80, 0.89, 1.0)}    # a long strip beside it: one clean line of light along the doors
RAIN_LIGHT = 1100.0            # watts of a lamp behind the car that only the falling rain sees: streaks against the dark
# The exhaust (beats 19 to 24, in place of the front): very close, the engine runs. Vapour drifts from
# the two pipes, the air over them shimmers, rain drops hiss on the hot rim. Set EXHAUST_SHOT = False for the front.
EXHAUST_SHOT = True
EXHAUST = (19.0, 24.0)
EXHAUST_LENS = 45.0
EXHAUST_FSTOP = 2.4
EXHAUST_FROM = {"camera": (0.76, 2.82, 0.245), "aim": (0.030, 2.13, 0.280), "focus": (0.090, 2.165, 0.335)}
EXHAUST_TO = {"camera": (0.53, 2.63, 0.262), "aim": (0.015, 2.13, 0.272), "focus": (0.085, 2.165, 0.335)}
EXHAUST_EXPOSURE = 0.5
EXHAUST_LAMPS = 0.25
EXHAUST_PLATE = 0.60           # how much of its white the plate above the exhaust keeps in this shot: else it outshines the exhaust
EXHAUST_RED = {"at": (0.80, 2.95, 0.42), "aim": (0.0, 2.15, 0.31), "size": (0.16, 0.70), "power": 5.0, "color": (1.0, 0.045, 0.015)}      # the glow of the tail lights
EXHAUST_RIM = {"at": (-0.60, 3.05, 0.30), "aim": (0.0, 2.15, 0.31), "size": (0.10, 0.80), "power": 12.0, "color": (0.74, 0.86, 1.0)}      # a soft cool edge from the other side
EXHAUST_TOP = {"at": (-0.1, 2.9, 1.7), "aim": (0.0, 2.15, 0.40), "size": (1.2, 0.5), "power": 1.0, "color": (0.74, 0.86, 1.0)}
EXHAUST_KEY = {"at": (0.62, 3.10, 0.55), "aim": (0.0, 2.15, 0.30), "size": (0.5, 0.5), "power": 30.0, "color": (0.80, 0.90, 1.0)}        # soft light from the camera's side: the exhaust is black
EXHAUST_OWN = (                # small lamps: name, place, aim (None: shines all round), cone in degrees, watts, colour, lights the vapour?, mirrors in gloss?
    ("Vapour", (-0.42, 2.52, 0.10), (0.0, 2.36, 0.30), 30.0, 12.0, (0.74, 0.86, 1.0), True, False),      # from low on the far side: the vapour against the light, and it misses the plate
    ("Heat", (0.0, 1.90, 0.305), None, 0.0, 6.0, (1.0, 0.36, 0.10), True, True),                       # a faint warm light deep inside
    ("GroundL", (0.72, 2.36, 0.66), (0.40, 3.0, 0.0), 95.0, 60.0, (1.0, 0.03, 0.01), False, False),      # the rear lamps' red on the wet ground
    ("GroundR", (-0.72, 2.36, 0.66), (-0.40, 3.0, 0.0), 95.0, 60.0, (1.0, 0.03, 0.01), False, False),
)
# The rear in the rain (beats 24 to 29): the tail lights glow, the camera draws back and rises.
REAR = (24.0, 29.0)
REAR_LENS = 46.0
REAR_FSTOP = 4.0
REAR_WAY = ((6.3, 0.10, 0.28), (9.6, 0.45, 1.25))      # first and last: metres behind the tail, to the car's left, height
REAR_TILT = 3.0                # degrees the camera looks up, all the time: the horizon stays where it is
REAR_GLOW = {"ahead": (107.0, 3.0, 14.0), "power": 13000.0, "size": 0.5, "color": (0.55, 0.72, 1.0)}   # the one distant light, only a glow in the fog, seen from the camera
REAR_FOG = 0.028
REAR_LAMPS = 0.22
REAR_RED = 7.0                 # watts of red light each rear lamp throws on the road and the rain

# Shots 4a and 4b (beats 19 to 21.5 and 21.5 to 24): the car drives away from the hall over the wet
# yard in rain and fog.
# 4a: a wide lens low beside the front left wheel, looking back along the car. The camera rides
#     along, so its places are in the car's own coordinates (X = towards its left, Y = tail, Z = up).
# 4b: a camera stands low at the edge of the road and looks towards the car: it comes out of the fog,
#     grows, shoots past close by and is gone to the right just before the cut.
ROAD_SPEED = 15.0              # metres per second (at this speed the spokes blur and turn the right way on film)
ROAD_START = 30.0              # how far east (X) the car is when a road shot starts
ROAD_EXPOSURE = 0.5
ROAD_SHEEN = 900.0             # watts of the faint light the wet road mirrors in shots 4b and 5
SHOT4A = (19.0, 21.5)
SHOT4A_LENS = 24.0
SHOT4A_FSTOP = 4.0
SHOT4A_FROM = {"camera": (2.30, -2.70, 0.22), "aim": (0.55, -0.60, 0.55), "focus": (0.95, -1.26, 0.35)}
SHOT4A_TO = {"camera": (2.10, -3.10, 0.26), "aim": (0.55, -0.60, 0.55), "focus": (0.95, -1.26, 0.35)}
# Headlights on the road: degrees below level, degrees to the left, times normal power on the
# road, the rain and the car's surroundings, times normal power in the fog (the visible beam:
# kept faint, or it turns into a solid white cone)
SHOT4A_BEAMS = (8.0, 0.0, 1.0, 0.03)
SHOT4B = (21.5, 24.0)
SHOT4B_LENS = 28.0
SHOT4B_FSTOP = 5.6
SHOT4B_CAMERA = (108.0, 5.05, 0.40)   # 2.5 m beside the middle of the car's way
SHOT4B_SPEED = 17.5            # metres per second: at this speed the spokes step clearly forwards from picture to picture
SHOT4B_PASS = (52, 0.7)        # so many pictures after the cut the car's middle is this far past the camera: its tail leaves the picture
SHOT4B_PAN = (8.0, 24.0, 34, 53)      # degrees the camera looks towards the road's middle at first and at the end; pictures between which it turns
SHOT4B_TILT = 3.0              # degrees the camera looks up
SHOT4B_FOG = 0.020
SHOT4B_BEAMS = (4.0, 0.0, 0.6, 0.30)
SHOT4B_LAMPS = 0.45            # share of the (mostly warm) yard and distant lamps left: more turns the silver brown
SHOT4B_SKY = {"at": (-1.6, -4.2, 3.0), "aim": (-0.3, -1.0, 0.6), "size": (3.6, 1.6), "power": 130.0, "color": (0.80, 0.89, 1.0)}   # a soft cool light that lights only the car: keeps it silver

SHOT4B_ROADSIDE = {"at": (104.2, 3.2, 3.0), "aim": (105.6, 7.0, 0.5), "size": (3.0, 0.5), "power": 420.0, "color": (0.80, 0.90, 1.0)}   # a lamp beside the road, out of the picture: its light sweeps along the car's side as it shoots past

# Shot 5 (beats 24 to 29): right behind the left rear tyre, low over the wet road, riding along in its
# spray. Then the car speeds up and pulls away; the camera slows down, stops and lets it go into the
# fog, which is thicker here. (First version: a steady car and a camera that stood still, tilting
# after the car. The road did not move, the car hardly shrank towards the end and the light ahead
# rose and grew: it felt as if the car came backwards. So: the horizon and the light keep their place.)
SHOT5 = (24.0, 29.0)
SHOT5_LENS = 30.0
SHOT5_FSTOP = 4.0
SHOT5_CAR = 37.5               # how far east (X) the car's middle is when the shot starts
SHOT5_SPEED = ((0.9, 16.5), (3.7, 25.0))    # the car: (seconds, metres per second), steady before and after, soft in between
SHOT5_FOLLOW = ((0.75, 16.5), (2.9, 0.0))   # the camera: rides along at first, stands still at the end
SHOT5_CAMERA = (1.42, 2.75, 0.27)           # where it starts, in the car's own coordinates
SHOT5_AIM = ((0.90, 1.60, 0.48), (0.0, 2.20, 0.70))     # what it looks at, first and last (the car's coordinates)
SHOT5_SHARP = ((0.90, 1.78, 0.35), (0.0, 2.20, 0.70))   # what is sharp, first and last
SHOT5_TURN = (0.7, 2.3)        # seconds between which it turns from the tyre to the whole car
SHOT5_TILT = 4.0               # degrees the camera looks up at the end: the horizon stays where it is
SHOT5_WHEEL_LIGHT = (0.8, 2.4) # seconds between which the light beside the tyre fades out
SHOT5_RAIN = (0.9, 1.7)        # seconds between which the rain streaming past the riding camera fades out
SHOT5_BEAMS = (4.0, 0.0, 0.5, 0.10)   # low, or the lit road shows as a white bar under the car
SHOT5_LAMPS = 0.22             # share of the yard and distant lamps left, so the night stays black and not brown
SHOT5_GLOW = {"ahead": (107.0, 2.5, 11.2), "power": 13000.0, "fade": 0.6, "size": 0.5, "color": (0.55, 0.72, 1.0)}   # one distant light far down the road, only a glow in the fog: the car is a dark shape in front of it. "ahead" = metres in front of the camera, to the left of the car as it is seen at the end, and up. It moves with the camera, so it never comes closer; "fade" = share of its power left at the end
SHOT5_RED = 5.0                # watts of red light each rear lamp throws on the road and the spray
SHOT5_FOG = 0.028              # fog per metre during this shot (the yard's own: outside.FOG_DENSITY)

# Shot 6 (beats 29 to 32): back in the hall, behind the car, pulling slowly back; on beat 30.5
# all its lights go out.
SHOT6 = (29.0, 31.0)
SHOT6_LENS = 42.0
SHOT6_FSTOP = 2.8
SHOT6_FROM = {"camera": (2.60, 5.50, 0.62), "aim": (8.00, 4.40, 0.85), "focus": (7.20, 4.60, 0.70)}
SHOT6_TO = {"camera": (2.00, 5.60, 0.66), "aim": (8.00, 4.40, 0.85), "focus": (7.20, 4.60, 0.70)}
LIGHTS_OUT = 30.5

# The loop (beats 31 to 32): shot 1's own camera, on the last stretch of its path before frame 0,
# in the dark hall. The frame after the last one is frame 0: camera, lights and dust run on.
LOOP = (31.0, 32.0)

# A soft lamp low beside the wheel that a shot shows, so the spokes, the brake disc and the
# calliper read against the dark wheel arch. The camera never sees the lamp itself, only what
# it lights. Places are in the car's own coordinates (X = towards its left, Y = towards its tail).
# "only": True = the lamp lights nothing but that wheel and its brake (else it would wash out the paint).
WHEEL_LIGHTS = {"S2": {"wheel": "FR", "at": (-2.2, -2.8, 0.45), "power": 22.0, "size": 0.5, "color": (0.80, 0.90, 1.0), "only": True},
                "S3": {"wheel": "RL", "at": (2.85, -0.70, 0.35), "power": 40.0, "size": 0.5, "color": (0.85, 0.92, 1.0), "only": False},
                "S4a": {"wheel": "FL", "at": (3.2, -2.2, 0.75), "power": 60.0, "size": 0.7, "color": (0.80, 0.90, 1.0), "only": False},
                "S5": {"wheel": "RL", "at": (2.6, 2.6, 1.3), "power": 30.0, "size": 1.4, "color": (0.80, 0.90, 1.0), "only": False},
                "S5_Rim": {"wheel": "RL", "at": (2.2, 2.5, 0.75), "power": 75.0, "size": 0.6, "color": (0.88, 0.94, 1.0), "only": True},
                "S4a_Rim": {"wheel": "FL", "at": (2.6, -2.6, 0.75), "power": 110.0, "size": 0.5, "color": (0.88, 0.94, 1.0), "only": True}}

MOTION_BLUR = 0.5              # share of each frame the shutter is open (0 = no motion blur)
SHOT4A_BLUR = 0.26             # shorter in shot 4a, so the spinning spokes stay readable as streaks


def frame(beat):
    return int(round(beat * 60.0 / BPM * FPS))


def fcurves(idblock):
    """All animation curves of a data block (Blender 5 keeps them in layers)."""
    ad = idblock.animation_data
    if not ad or not ad.action:
        return []
    out = []
    for layer in ad.action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                out.extend(bag.fcurves)
    return out


def straight(idblock, since=None):
    """Straight lines between keys: constant speed, no easing in or out, so a move is already
    under way on its first frame and still under way on its last. With `since`, keys before that
    frame are left as they are."""
    for fc in fcurves(idblock):
        for k in fc.keyframe_points:
            if since is None or k.co[0] >= since - 0.001:
                k.interpolation = "LINEAR"
        fc.update()


def key(owner, path, f, value=None, index=-1):
    if value is not None:
        setattr(owner, path, value)
    owner.keyframe_insert(path, frame=f, index=index)


def timeline():
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start = 0
    sc.frame_end = frame(TOTAL_BEATS) - 1
    sc.render.use_motion_blur = MOTION_BLUR > 0.0
    sc.render.motion_blur_shutter = MOTION_BLUR
    sc.render.motion_blur_position = "START"   # the shutter opens on the frame: nothing smears across a cut
    if MOTION_BLUR > 0.0:                      # shot 1 and the loop: next to none
        for beat, share in ((0.0, 0.01), (SHOT2[0], MOTION_BLUR), (SHOT4A[0], SHOT4A_BLUR if DRIVING else MOTION_BLUR),
                            (SHOT4B[0], MOTION_BLUR), (LOOP[0], 0.01)):
            key(sc.render, "motion_blur_shutter", frame(beat), share)
        for fc in fcurves(sc):
            if fc.data_path == "render.motion_blur_shutter":
                for k in fc.keyframe_points:
                    k.interpolation = "CONSTANT"
                fc.update()


def true_axis(points):
    """The line a wheel really turns round, so that its tyre neither swings sideways nor hops.
    points: the wheel's corners in the car's coordinates (metres). Returns its centre and how far
    the axis leans (degrees round Y: camber, round Z: toe)."""
    import numpy as np
    centre, axis = (points.min(0) + points.max(0)) / 2.0, np.array([1.0, 0.0, 0.0])
    parts = 36
    for _ in range(8):                                       # each round gets closer
        e1 = np.cross([0.0, 0.0, 1.0], axis); e1 /= np.linalg.norm(e1)
        e2 = np.cross(axis, e1)
        d = points - centre
        x, y, z = d @ axis, d @ e1, d @ e2
        r = np.hypot(y, z)
        part = ((np.arctan2(z, y) + np.pi) / (2 * np.pi) * parts).astype(int) % parts
        a = (np.arange(parts) + 0.5) / parts * 2 * np.pi - np.pi
        wave = np.c_[np.cos(a), np.sin(a), np.ones(parts)]
        wall = (r > r.max() * 0.86) & (r < r.max() * 0.90)   # the tyre's two side walls: the middle between them
        middle = np.array([(x[wall & (part == k)].max() + x[wall & (part == k)].min()) / 2.0 for k in range(parts)])
        lean = np.linalg.lstsq(wave, middle, rcond=None)[0] / (0.88 * r.max())
        tread = np.array([r[part == k].max() for k in range(parts)])          # its outline: the same distance all round
        off = np.linalg.lstsq(wave, tread, rcond=None)[0]
        centre = centre + e1 * off[0] + e2 * off[1]
        axis = axis - e1 * lean[0] - e2 * lean[1]
        axis /= np.linalg.norm(axis)
    return Vector(centre), math.degrees(math.atan2(-axis[2], axis[0])), math.degrees(math.atan2(axis[1], math.hypot(axis[0], axis[2])))


def axles(state):
    """Gives every wheel an axle to turn on (made once). Returns {"FL": axle, ...}. The model's wheels
    lean in a little (camber, 1 to 2 degrees) and so do the axles: turned round a level axle, the
    tyres' sides would swing in and out by up to 2 cm, and the tyres would wiggle."""
    import numpy as np
    car = state["car"]
    if "axles" in car:
        return car["axles"]
    root = car["root"]
    bpy.context.view_layer.update()
    out = {}
    for tag in ("FL", "FR", "RL", "RR"):
        wheel = car["wheels"]["Wheel_" + tag]
        co = np.empty(len(wheel.data.vertices) * 3); wheel.data.vertices.foreach_get("co", co)
        M = np.array(root.matrix_world.inverted() @ wheel.matrix_world)
        centre, camber, toe = true_axis(co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
        axle = bpy.data.objects.new("Axle_" + tag, None)
        axle.empty_display_size = 0.15
        bpy.context.scene.collection.objects.link(axle)
        axle.parent = root
        axle.location = centre
        axle["lean"] = (math.radians(camber), math.radians(toe))
        axle.rotation_euler = (0.0,) + tuple(axle["lean"])     # order XYZ: turns round its own X first, then leans
        out[tag] = axle
        print("    axle %s leans %.2f degrees (camber), %.2f (toe)" % (tag, camber, toe), flush=True)
    bpy.context.view_layer.update()
    for tag, axle in out.items():
        wheel = car["wheels"]["Wheel_" + tag]
        where = wheel.matrix_world.copy()
        wheel.parent = axle
        wheel.matrix_parent_inverse = axle.matrix_world.inverted()
        wheel.matrix_basis = where
    car["axles"] = out
    return out


def drive(state, keys):
    """Puts the car somewhere at certain frames and turns its wheels to match.
    keys: (frame, (x, y), heading in degrees, metres rolled so far, how it gets to the next key):
    "HOLD" stays until the next key and jumps, "STEADY" is constant speed, "SLOWING" rolls out
    to a stop at the next key."""
    root = state["car"]["root"]
    turning = axles(state)
    how = {}
    for f, at, heading, rolled, way in keys:
        how[round(f, 2)] = way
        root.location = (at[0], at[1], 0.0)
        root.rotation_euler = (0.0, 0.0, math.radians(heading))
        root.keyframe_insert("location", frame=f)
        root.keyframe_insert("rotation_euler", frame=f)
        for tag, axle in turning.items():
            axle.rotation_euler = (rolled / WHEEL_RADIUS[tag[0]],) + tuple(axle["lean"])
            axle.keyframe_insert("rotation_euler", frame=f)
    for ob in [root] + list(turning.values()):
        for fc in fcurves(ob):
            for k in fc.keyframe_points:
                way = how.get(round(k.co[0], 2))
                if way == "HOLD":
                    k.interpolation = "CONSTANT"
                elif way == "STEADY":
                    k.interpolation = "LINEAR"
                elif way == "SLOWING":
                    k.interpolation = "QUAD"
                    k.easing = "EASE_OUT"
            fc.update()


def brake_lights(state, keys):
    """Keys the brake lights. `keys` is a list of (frame, 0..1): 0 = only the dim tail lights."""
    lights = state["lights"]
    if "brake" not in lights:
        lights["brake"] = []
        for side, x in (("L", 0.72), ("R", -0.72)):
            light = bpy.data.lights.new("Brake_" + side, "POINT")
            light.color = (1.0, 0.03, 0.01)
            light.shadow_soft_size = 0.10
            light.energy = 0.0
            ob = bpy.data.objects.new("Brake_" + side, light)
            ob.parent = state["car"]["root"]
            ob.location = (x, 2.32, 0.70)                    # just behind the rear lamps (the tail is at +Y)
            bpy.context.scene.collection.objects.link(ob)
            lights["brake"].append(ob)
    for lamp in lights["brake"]:
        for f, v in keys:
            key(lamp.data, "energy", f, BRAKE_POWER * v)
        straight(lamp.data)
    for o in state["car"]["body"].values():
        for m in o.data.materials:
            node = m.node_tree.nodes.get("LampPower") if m and m.node_tree else None
            if not node:
                continue
            s = node.inputs["To Min"]
            for f, v in keys:
                s.default_value = stage.TAILLIGHT_GLOW + (BRAKE_GLOW - stage.TAILLIGHT_GLOW) * v
                s.keyframe_insert("default_value", frame=f)
            straight(m.node_tree)
            return


def yard(state, keys):
    """Opens or shuts the barn door and switches the lamps outside with it. keys: (frame, open?).
    While the door is shut the yard is dark, so nothing out there changes the light in the hall."""
    out = state.get("outside")
    if not out:
        return
    for f, is_open in keys:
        for leaf in out["door"]:
            leaf.rotation_euler = (0.0, 0.0, leaf["open"] if is_open else 0.0)
            leaf.keyframe_insert("rotation_euler", frame=f)
        for lamp in out["lamps"]:
            lamp.data.energy = lamp["power"] if is_open else 0.0
            lamp.data.keyframe_insert("energy", frame=f)
    for block in list(out["door"]) + [lamp.data for lamp in out["lamps"]]:
        for fc in fcurves(block):
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"
            fc.update()


def wheel_light(state, tag, f0, f1):
    """Switches on the soft lamp beside a shot's wheel for frames f0 .. f1 - 1 (see WHEEL_LIGHTS)."""
    spec = WHEEL_LIGHTS[tag]
    light = bpy.data.lights.new(tag + "_WheelLight", "AREA")
    light.shape = "DISK"
    light.size = spec["size"]
    light.color = spec["color"]
    ob = bpy.data.objects.new(tag + "_WheelLight", light)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = state["car"]["root"]
    ob.location = spec["at"]
    ob.visible_camera = False
    if spec["only"]:
        lit = bpy.data.collections.new(tag + "_WheelOnly")
        for part in ("Wheel_", "Calliper_"):
            lit.objects.link(state["car"]["wheels"][part + spec["wheel"]])
        ob.light_linking.receiver_collection = lit
    look = ob.constraints.new("TRACK_TO")
    look.target = axles(state)[spec["wheel"]]
    look.track_axis = "TRACK_NEGATIVE_Z"
    look.up_axis = "UP_Y"
    for f, power in ((0, 0.0), (f0, spec["power"]), (f1, 0.0)):
        key(light, "energy", f, power)
    for fc in fcurves(light):
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"
        fc.update()
    return ob


def rain_drops(state, keys):
    """Shows or hides the water drops standing on the paint. keys: (frame, wet?)."""
    for name in ("beads", "nose_drops", "glass_drops"):
        wet = state.get("outside", {}).get(name)
        if not wet:
            continue
        for f, on in keys:
            size = 1.0 if on else 0.0
            wet.scale = (size, size, size)
            wet.keyframe_insert("scale", frame=f)
        for fc in fcurves(wet):
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"
            fc.update()


def spray(state, keys):
    """Shows or hides the water the tyres throw up. keys: (frame, on?)."""
    switch(state, "spray", keys)


def switch(state, name, keys):
    """Shows or hides one of the things outside (state["outside"][name]). keys: (frame, on?)."""
    drops = state.get("outside", {}).get(name)
    if not drops:
        return
    for f, on in keys:
        size = 1.0 if on else 0.0
        drops.scale = (size, size, size)
        drops.keyframe_insert("scale", frame=f)
    for fc in fcurves(drops):
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"
        fc.update()


def lamp_level(state, f, share):
    """From frame f on all lamps outside burn at this share of their normal power."""
    for lamp in state.get("outside", {}).get("lamps", []):
        lamp.data.energy = lamp["power"] * share
        lamp.data.keyframe_insert("energy", frame=f)
        for fc in fcurves(lamp.data):
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"
            fc.update()


def beams(state, tag, f0, f1, aim):
    """The headlights on the road, for frames f0 .. f1 - 1 (the hall's own headlights are off
    meanwhile). Two lamps per side: one lights the road, the rain and everything else but not the
    fog; the other, faint and soft-edged, lights only the fog, so the beam is a thin glow.
    aim: (degrees below level, degrees to the car's left, power on things, power in the fog),
    both as a share of the normal power."""
    dip, turn, on_things, in_fog = aim
    for lamp in state["lights"]["head"]:
        for f, v in ((f0, 0.0), (f1, 1.0)):
            key(lamp.data, "energy", f, stage.HEADLIGHT_POWER * v)
        for fc in fcurves(lamp.data):                        # off and on again at the cuts, no fading
            for k in fc.keyframe_points:
                if k.co[0] > frame(LIGHTS_ON) + 1:
                    k.interpolation = "CONSTANT"
            fc.update()
        for what, share, cone in (("Road", on_things, 34.0), ("Beam", in_fog, 26.0)):
            name = "%s_%s_%s" % (tag, what, lamp.name[-1])
            light = bpy.data.lights.new(name, "SPOT")
            light.color = stage.HEADLIGHT_COLOR
            light.spot_size = math.radians(cone)
            light.spot_blend = 1.0
            light.shadow_soft_size = 0.06
            ob = bpy.data.objects.new(name, light)
            bpy.context.scene.collection.objects.link(ob)
            ob.parent = lamp.parent
            ob.location = lamp.location
            ob.rotation_euler = (math.radians(dip - 90.0), 0.0, math.radians(turn))
            if what == "Road":
                ob.visible_volume_scatter = False
            else:
                ob.visible_diffuse = ob.visible_glossy = ob.visible_transmission = False
            for f, v in ((0, 0.0), (f0, share), (f1, 0.0)):
                key(light, "energy", f, stage.HEADLIGHT_POWER * v)
            for fc in fcurves(light):
                for k in fc.keyframe_points:
                    k.interpolation = "CONSTANT"
                fc.update()


def sky_light(state, tag, f0, f1, spec, skip=()):
    """A large soft light riding with the car that lights nothing but the car (and not its parts named in `skip`)."""
    car = state["car"]
    light = bpy.data.lights.new(tag + "_Sky", "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = spec["size"]
    light.color = spec["color"]
    ob = bpy.data.objects.new(tag + "_Sky", light)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = car["root"]
    ob.location = spec["at"]
    ob.rotation_euler = (Vector(spec["aim"]) - Vector(spec["at"])).to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = False
    ob.visible_volume_scatter = False
    lit = bpy.data.collections.new(tag + "_CarOnly")
    for part, o in list(car["body"].items()) + list(car["wheels"].items()):
        if part not in skip:
            lit.objects.link(o)
    for name in ("beads", "nose_drops", "running", "pipe_drops", "diffuser_drops", "tail_drops", "hot_air"):      # the drops on it need their highlights too; and what is seen through the hot air is lit like the rest
        if state.get("outside", {}).get(name):
            lit.objects.link(state["outside"][name])
    ob.light_linking.receiver_collection = lit
    for f, v in ((0, 0.0), (f0, spec["power"]), (f1, 0.0)):
        key(light, "energy", f, v)
    for fc in fcurves(light):
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"
        fc.update()
    return ob


def rain_light(state, tag, f0, f1, at, aim, power):
    """A lamp that lights nothing but the falling rain (world coordinates), for frames f0 .. f1 - 1."""
    light = bpy.data.lights.new(tag + "_Rain", "SPOT")
    light.spot_size, light.spot_blend, light.shadow_soft_size, light.color = math.radians(95.0), 0.8, 0.3, (0.80, 0.90, 1.0)
    ob = bpy.data.objects.new(tag + "_Rain", light)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = at
    ob.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = ob.visible_volume_scatter = ob.visible_glossy = False
    lit = bpy.data.collections.new(tag + "_RainOnly")
    for name in ("rain", "crowns"):
        lit.objects.link(state["outside"][name])
    ob.light_linking.receiver_collection = lit
    for f, v in ((0, 0.0), (f0, power), (f1, 0.0)):
        key(light, "energy", f, v)
    jumps(light, 0)


def sheen(state, tag, f0, eyes, towards, power):
    """A wide, weak light high up ahead of the camera that only the road sees: the puddles mirror it,
    so the wet road does not sink into black. eyes: where the camera is on every frame from f0 on;
    towards: 1 = it looks east, -1 = west, or the point it looks at."""
    towards = Vector((towards, 0.0)) if isinstance(towards, float) else (Vector(towards) - Vector(eyes[len(eyes) // 2])).to_2d().normalized()
    light = bpy.data.lights.new(tag + "_Sheen", "AREA")
    light.shape, light.size, light.size_y, light.color = "RECTANGLE", 46.0, 9.0, (0.62, 0.76, 1.0)
    ob = bpy.data.objects.new(tag + "_Sheen", light)
    bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = Vector((-towards.x, -towards.y, -0.22)).to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = ob.visible_volume_scatter = False
    lit = bpy.data.collections.new(tag + "_RoadOnly")
    lit.objects.link(state["outside"]["ground"])
    lit.objects.link(state["outside"]["lines"])
    ob.light_linking.receiver_collection = lit
    steps(ob, f0, [(eye[0] + towards.x * 60.0, eye[1] + towards.y * 60.0, 13.0) for eye in eyes])
    for f, v in ((0, 0.0), (f0, power), (f0 + len(eyes) - 1, 0.0)):
        key(light, "energy", f, v)
    jumps(light, 0)


def fog(state, keys):
    """How thick the fog in the yard is from a frame on. keys: (frame, density per metre or
    None for the yard's own)."""
    box = state.get("outside", {}).get("fog")
    if not box:
        return
    tree = box.data.materials[0].node_tree
    socket = next(n for n in tree.nodes if n.type == "VOLUME_SCATTER").inputs["Density"]
    for f, density in keys:
        socket.default_value = box["density"] if density is None else density
        socket.keyframe_insert("default_value", frame=f)
    for fc in fcurves(tree):
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"
        fc.update()
    socket.default_value = box["density"]


def soft(t, a, b):
    """0 before a, 1 after b, a soft curve in between."""
    s = min(max((t - a) / (b - a), 0.0), 1.0)
    return s * s * (3.0 - 2.0 * s)


def speeding(f0, f1, plan):
    """plan: ((seconds, speed), (seconds, speed)), steady outside, soft in between. Returns the
    metres covered at each frame f0 .. f1 and the speed at each of them."""
    (t0, v0), (t1, v1) = plan
    fine = 20
    way, speeds, total = [0.0], [], 0.0
    for i in range((f1 - f0) * fine):
        total += (v0 + (v1 - v0) * soft((i + 0.5) / fine / FPS, t0, t1)) / fine / FPS
        if (i + 1) % fine == 0:
            way.append(total)
    return way, [v0 + (v1 - v0) * soft(i / FPS, t0, t1) for i in range(f1 - f0 + 1)]


def road(state, f0, f1, start_x, plan):
    """The car drives east along the road line from frame f0 until just before frame f1 (so the next
    shot can put it somewhere else on its own first frame). Its wheels turn to match, the water on
    it runs backwards (the faster it drives, the faster), the tyres' tracks in the wet road follow
    it. Returns the metres covered at each frame."""
    import outside
    car = state["car"]
    rolled = car.get("rolled", 1.0)
    way, speeds = speeding(f0, f1, plan)
    last = way[-2] + (way[-1] - way[-2]) * 0.99              # just before the cut
    stops = [(f0 + i, d, "STEADY") for i, d in enumerate(way[:-1])] + [(f1 - 0.01, last, "HOLD")]
    drive(state, [(f, (start_x + d, outside.ROAD_Y), 90.0, rolled + d, how) for f, d, how in stops])
    car["rolled"] = rolled + last
    tree = bpy.data.node_groups["RunningDrops"]
    run = tree.nodes["Run"].outputs[0]
    ran = car.get("ran", 0.0)
    for i, v in enumerate(speeds[:-1]):
        key(run, "default_value", f0 + i, ran)
        ran += (v / 15.0) ** 1.5 / FPS
        outside.tyre_tracks(f0 + i, start_x + way[i] - 1.436)
    key(run, "default_value", f1 - 0.01, ran)                # no jump inside the last picture's open shutter
    car["ran"] = ran
    straight(tree)
    straight(bpy.data.materials["WetAsphalt"].node_tree)
    return way


def steps(ob, f0, places):
    """Puts something at a place on every frame from f0 on."""
    for i, at in enumerate(places):
        key(ob, "location", f0 + i, at)
    straight(ob)


def glide(name, f0, f1, lens, fstop, start, end, rides=None):
    """A camera that moves in a straight line at constant speed from `start` to `end` between
    frames f0 and f1, always looking at its aim point and sharp at its focus point (both of
    which glide too). Becomes the active camera at frame f0. With `rides` (the car) the camera
    and its points travel with the car and all places are in the car's own coordinates."""
    sc = bpy.context.scene
    points = {}
    for what, size in (("Aim", 0.2), ("Focus", 0.1)):
        e = bpy.data.objects.new("%s_%s" % (name, what), None)
        e.empty_display_size = size
        sc.collection.objects.link(e)
        e.parent = rides
        if what.lower() in start:
            key(e, "location", f0, start[what.lower()])
            key(e, "location", f1, end[what.lower()])
            straight(e)
        points[what] = e
    cam = bpy.data.cameras.new(name + "_Camera")
    cam.lens = lens
    cam.clip_start, cam.clip_end = 0.05, 300.0
    cam.dof.use_dof = True
    cam.dof.focus_object = points["Focus"]
    cam.dof.aperture_fstop = fstop
    ob = bpy.data.objects.new(name + "_Camera", cam)
    sc.collection.objects.link(ob)
    ob.parent = rides
    look = ob.constraints.new("TRACK_TO")
    look.target = points["Aim"]
    look.track_axis = "TRACK_NEGATIVE_Z"
    look.up_axis = "UP_Y"
    key(ob, "location", f0, start["camera"])
    key(ob, "location", f1, end["camera"])
    straight(ob)
    marker = sc.timeline_markers.new(name, frame=f0)
    marker.camera = ob
    return ob


def exposure(f, stops):
    """From frame f on the picture is this bright (jumps on the cut, no fade)."""
    view = bpy.context.scene.view_settings
    view.exposure = stops
    view.keyframe_insert("exposure", frame=f)
    for fc in fcurves(bpy.context.scene):
        if fc.data_path == "view_settings.exposure":
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"
            fc.update()


def headlight_switch(state, keys):
    """Keys the car's lamps. `keys` is a list of (frame, brightness 0..1)."""
    power = stage.HEADLIGHT_POWER
    for lamp in state["lights"]["head"]:
        for f, v in keys:
            key(lamp.data, "energy", f, power * v)
        straight(lamp.data, since=keys[0][0])
    for o in state["car"]["body"].values():
        for m in o.data.materials:
            node = m.node_tree.nodes.get("LampPower") if m and m.node_tree else None
            if not node:
                continue
            for socket, full in (("To Max", stage.HEADLIGHT_GLOW * 2.0), ("To Min", stage.TAILLIGHT_GLOW)):
                s = node.inputs[socket]
                for f, v in keys:
                    s.default_value = full * v
                    s.keyframe_insert("default_value", frame=f)
            straight(m.node_tree)
            return


def shot1(state):
    """Dark warehouse, slow push towards the car, headlights flick on."""
    sc = bpy.context.scene
    f0, f1 = frame(SHOT1[0]), frame(SHOT1[1])
    still = stage.CAMERA_STILL
    loc, aim = Vector(still["location"]), Vector(still["aim"])
    forward = (aim - loc)
    forward.z = 0.0
    forward.normalize()
    travel = forward * SHOT1_PUSH + Vector((0.0, 0.0, SHOT1_RISE))
    start, end = loc - travel * SHOT1_STILL_AT, loc + travel * (1.0 - SHOT1_STILL_AT)

    target = bpy.data.objects.new("S1_Aim", None)
    target.empty_display_size = 0.2
    target.location = aim
    sc.collection.objects.link(target)
    focus = bpy.data.objects.new("S1_Focus", None)
    focus.empty_display_size = 0.1
    focus.location = still["focus"]
    sc.collection.objects.link(focus)

    cam = bpy.data.cameras.new("S1_Camera")
    cam.lens = still["lens"]
    cam.clip_start, cam.clip_end = 0.05, 200.0
    cam.dof.use_dof = True
    cam.dof.focus_object = focus
    cam.dof.aperture_fstop = still["fstop"]
    ob = bpy.data.objects.new("S1_Camera", cam)
    sc.collection.objects.link(ob)
    look = ob.constraints.new("TRACK_TO")
    look.target = target
    look.track_axis = "TRACK_NEGATIVE_Z"
    look.up_axis = "UP_Y"
    key(ob, "location", f0, start)
    key(ob, "location", f1, end)
    straight(ob)

    marker = sc.timeline_markers.new("S1", frame=f0)
    marker.camera = ob
    sc.camera = ob
    exposure(f0, stage.EXPOSURE)

    flick, on = frame(LIGHTS_FLICK), frame(LIGHTS_ON)
    headlight_switch(state, [(f0, 0.0), (flick - 1, 0.0), (flick, 0.7), (flick + 2, 0.7), (flick + 3, 0.0),
                             (on - 1, 0.0), (on + 2, 1.0)])

    dust = state.get("dust")
    if dust:
        loop, end = frame(LOOP[0]), frame(TOTAL_BEATS)       # from the loop on: where the dust was before frame 0
        for f, seconds in ((0, 0.0), (loop - 0.01, (loop - 0.01) / FPS), (loop, (loop - end) / FPS), (end, 0.0)):
            key(dust, "location", f, tuple(d * seconds for d in DUST_DRIFT))
        straight(dust)
    floor = next((m.node_tree for m in bpy.data.materials if m.node_tree and m.node_tree.nodes.get("HallTime")), None)
    if floor:                                        # the rings on the hall's puddles: the same trick, so they run through the loop
        clock = floor.nodes["HallTime"].outputs[0]
        loop, end = frame(LOOP[0]), frame(TOTAL_BEATS)
        for f, seconds in ((0, 0.0), (loop - 0.01, (loop - 0.01) / FPS), (loop, (loop - end) / FPS), (end, 0.0)):
            key(clock, "default_value", f, seconds)
        straight(floor)
    sc.frame_set(f0)
    return {"camera": ob, "frames": (f0, f1 - 1), "lights_on": on}


def shot2(state):
    """Slow glide along the car's side: the windows and light beams slide over the paint."""
    f0, f1 = frame(SHOT2[0]), frame(SHOT2[1])
    cam = glide("S2", f0, f1, SHOT2_LENS, SHOT2_FSTOP, SHOT2_FROM, SHOT2_TO)
    exposure(f0, SHOT2_EXPOSURE)
    wheel_light(state, "S2", f0, f1)
    return {"camera": cam, "frames": (f0, f1 - 1)}


def shot3(state):
    """Outside in the rain: the parked car's rear wheel, its brake lights come on."""
    f0, f1 = frame(SHOT3[0]), frame(SHOT3[1])
    brake = frame(SHOT3_BRAKE)
    cam = glide("S3", f0, f1, SHOT3_LENS, SHOT3_FSTOP, SHOT3_FROM, SHOT3_TO)
    sharp = bpy.data.objects["S3_Focus"]
    sharp.parent = state["car"]["root"]
    sharp.location = SHOT3_SHARP
    exposure(f0, SHOT3_EXPOSURE)

    drive(state, [(0, stage.CAR_SPOT[:2], stage.CAR_HEADING, 0.0, "HOLD"),
                  (f0, SHOT3_CAR, 90.0, 0.0, "HOLD")])
    brake_lights(state, [(0, 0.0), (brake - 1, 0.0), (brake + 1, 1.0)])
    yard(state, [(0, False), (f0, True)])
    wheel_light(state, "S3", f0, f1)
    rain_drops(state, [(0, False), (f0, True)])              # dry in the hall, wet from here on
    return {"camera": cam, "frames": (f0, f1 - 1), "brake": brake}


def put_car(state, f, place):
    """Parks the car in the "hall" (where shots 1 and 2 show it) or in the "yard" (shot 3)."""
    hall = place == "hall"
    drive(state, [(f, stage.CAR_SPOT[:2] if hall else SHOT3_CAR, stage.CAR_HEADING if hall else 90.0, 0.0, "HOLD")])
    yard(state, [(f, not hall)])


def jumps(idblock, since):
    """Keys from frame `since` on hold their value until the next one."""
    for fc in fcurves(idblock):
        for k in fc.keyframe_points:
            if k.co[0] >= since - 0.001:
                k.interpolation = "CONSTANT"
        fc.update()


def ignition(state):
    """Inside the car: the instruments come alive."""
    f0, f1, on = frame(IGNITION[0]), frame(IGNITION[1]), frame(IGNITION_ON)
    car = state["car"]
    root = car["root"]
    put_car(state, f0, IGNITION_PLACE)
    cam = glide("Ignition", f0, f1, IGNITION_LENS, IGNITION_FSTOP, IGNITION_FROM, IGNITION_TO, rides=root)
    cam.data.clip_start = 0.01
    exposure(f0, IGNITION_EXPOSURE)

    # markings, needle and gauges: off, a short flicker, on; afterwards as bright as in the other shots
    flicker = [(f0, 0.0), (on, 0.8), (on + 2, 0.15), (on + 3, 1.0)]
    for name, full, normal in (("LabelLit", IGNITION_GLOW["lit"], 1.2), ("LabelNeedle", IGNITION_GLOW["needle"], 2.5)):
        tree = bpy.data.materials[name].node_tree
        glow = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Emission Strength"]
        for f, v in [(0, normal)] + [(f, full * v) for f, v in flicker] + [(f1, normal)]:
            key(glow, "default_value", f, v)
        jumps(tree, 0)
    gauges = interior.backlight(car)
    for f, v in [(0, 0.0)] + [(f, IGNITION_GLOW["gauges"] * v) for f, v in flicker] + [(f1, 0.0)]:
        key(gauges.outputs[0], "default_value", f, v)
    jumps(gauges.id_data, 0)

    for ob in car.get("labels", []):
        if "axis" in ob:
            beat = 60.0 / BPM * FPS
            for f, degrees in [(0, 0.0), (f0, 0.0)] + [(on + b * beat, d) for b, d in IGNITION_SWEEP] + [(f1 - 0.01, 41.0), (f1, 0.0)]:
                labels.turn_needle(ob, degrees)
                ob.keyframe_insert("rotation_axis_angle", frame=f)
            for fc in fcurves(ob):
                for k in fc.keyframe_points:
                    k.interpolation = "SINE" if on <= k.co[0] < f1 - 0.02 else "CONSTANT"
                    k.easing = "EASE_IN_OUT"
                fc.update()

    for i, (at, to, size, watts, color, before) in enumerate(IGNITION_LIGHTS):
        light = bpy.data.lights.new("Cabin_%d" % i, "AREA")
        light.shape, light.size, light.color = "DISK", size, color
        ob = bpy.data.objects.new("Cabin_%d" % i, light)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = root
        ob.location = at
        ob.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        ob.visible_camera = ob.visible_volume_scatter = ob.visible_glossy = False
        for f, v in ((0, 0.0), (f0 - 0.01, 0.0), (f0, before), (on + 2, before), (on + 9, 1.0), (f1 - 0.01, 1.0), (f1, 0.0)):
            key(light, "energy", f, watts * v)
        straight(light)
    for lamp in state["lights"]["head"]:
        for f, v in ((f0, 0.0), (on + 3, 1.0)):
            key(lamp.data, "energy", f, stage.HEADLIGHT_POWER * v)
        jumps(lamp.data, f0)
    return {"camera": cam, "frames": (f0, f1 - 1), "on": on}


def badge(state):
    """The badge on the nose, very close; a strip of light passes over it."""
    f0, f1 = frame(BADGE[0]), frame(BADGE[1])
    root = state["car"]["root"]
    put_car(state, f0, BADGE_PLACE)
    cam = glide("Badge", f0, f1, BADGE_LENS, BADGE_FSTOP, BADGE_FROM, BADGE_TO, rides=root)
    cam.data.clip_start = 0.01
    exposure(f0, BADGE_EXPOSURE)
    if BADGE_PLACE != "hall":
        lamp_level(state, f0, BADGE_LAMPS)
    beams(state, "Badge", f0, f1, (10.0, 0.0, 0.0, 0.0))     # the lamp glass glows, but throws no beam
    sky_light(state, "BadgeFill", f0, f1, BADGE_FILL)
    strip = sky_light(state, "BadgeSweep", f0, f1, dict(BADGE_SWEEP, at=BADGE_SWEEP["from"]))
    key(strip, "location", f0, BADGE_SWEEP["from"])
    key(strip, "location", f1, BADGE_SWEEP["to"])
    straight(strip)
    aim = bpy.data.objects.new("Badge_SweepAim", None)
    bpy.context.scene.collection.objects.link(aim)
    aim.parent = root
    aim.location = BADGE_SWEEP["aim"]
    look = strip.constraints.new("TRACK_TO")
    look.target, look.track_axis, look.up_axis = aim, "TRACK_NEGATIVE_Z", "UP_Y"
    return {"camera": cam, "frames": (f0, f1 - 1)}


def park_in_rain(state, f0):
    """The car stands on the wet road in the yard, with still drops on it, rain bursting on it and around it."""
    drive(state, [(f0, PARKED_AT, 90.0, 0.0, "HOLD")])
    yard(state, [(f0, True)])
    rain_drops(state, [(f0, True)])
    for name in ("splashes", "crowns"):
        switch(state, name, [(0, False), (f0, True)])
    brake_lights(state, [(f0 - 0.01, 1.0), (f0, 0.0)])


def front(state):
    """Parked in the rain, headlights on: a slow arc round the front corner."""
    f0, f1 = frame(FRONT[0]), frame(FRONT[1])
    here = {"camera": (0.0, 0.0, 1.0)}
    cam = glide("Front", f0, f1, FRONT_LENS, FRONT_FSTOP, here, here)
    exposure(f0, ROAD_EXPOSURE)
    park_in_rain(state, f0)
    (a0, r0, z0), (a1, r1, z1) = FRONT_ARC
    middle, eyes = Vector(FRONT_ROUND), []
    for i in range(f1 - f0 + 1):                             # even speed all the way
        s = i / (f1 - f0)
        a, r = math.radians(a0 + (a1 - a0) * s), r0 + (r1 - r0) * s
        eyes.append(Vector((middle.x + r * math.cos(a), middle.y + r * math.sin(a), z0 + (z1 - z0) * s)))
    steps(cam, f0, eyes)
    bpy.data.objects["Front_Aim"].location = middle
    sharp = bpy.data.objects["Front_Focus"]
    sharp.parent, sharp.location = state["car"]["root"], FRONT_SHARP
    beams(state, "Front", f0, f1, FRONT_BEAMS)
    sky_light(state, "Front", f0, f1, FRONT_SKY)
    fog(state, [(0, None), (f0, FRONT_FOG), (f1, None)])
    lamp_level(state, f0, FRONT_LAMPS)
    sky_light(state, "FrontSide", f0, f1, FRONT_SIDE)
    sheen(state, "Front", f0, eyes, FRONT_ROUND, ROAD_SHEEN * 1.6)
    rain_light(state, "Front", f0, f1, (33.0, 11.5, 4.5), (41.0, 5.5, 1.2), RAIN_LIGHT)
    return {"camera": cam, "frames": (f0, f1 - 1)}


def exhaust(state):
    """The exhaust, very close, with the engine running: a slow slide and push towards it."""
    f0, f1 = frame(EXHAUST[0]), frame(EXHAUST[1])
    root = state["car"]["root"]
    park_in_rain(state, f0)
    cam = glide("Exhaust", f0, f1, EXHAUST_LENS, EXHAUST_FSTOP, EXHAUST_FROM, EXHAUST_TO, rides=root)
    cam.data.clip_start = 0.02
    exposure(f0, EXHAUST_EXPOSURE)
    beams(state, "Exhaust", f0, f1, FRONT_BEAMS)
    fog(state, [(0, None), (f0, FRONT_FOG), (f1, None)])
    lamp_level(state, f0, EXHAUST_LAMPS)
    sky_light(state, "ExhaustRed", f0, f1, EXHAUST_RED)
    for tag, spec in (("ExhaustRim", EXHAUST_RIM), ("ExhaustTop", EXHAUST_TOP), ("ExhaustKey", EXHAUST_KEY)):
        sky_light(state, tag, f0, f1, spec, skip=("ManufacturerPlate",))        # the white plate would burn out: only the red reaches it
    for name in ("pipe_drops", "diffuser_drops", "tail_drops", "exhaust_air", "hot_air"):
        switch(state, name, [(0, False), (f0, True), (f1, False)])
    tree = state["car"]["body"]["ManufacturerPlate"].data.materials[0].node_tree
    skin = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    if skin.inputs["Base Color"].is_linked:
        dim = tree.nodes.new("ShaderNodeVectorMath")
        dim.operation = "SCALE"
        tree.links.new(skin.inputs["Base Color"].links[0].from_socket, dim.inputs[0])
        tree.links.new(dim.outputs[0], skin.inputs["Base Color"])
        for f, v in ((0, 1.0), (f0, EXHAUST_PLATE), (f1, 1.0)):
            key(dim.inputs["Scale"], "default_value", f, v)
        jumps(tree, 0)
    sc = bpy.context.scene                                  # the vapour is worked out the quick way: it looks the same and takes half the time
    for f, v in ((0, False), (f0, True), (f1, False)):
        sc.cycles.volume_biased = v
        sc.cycles.keyframe_insert("volume_biased", frame=f)
    for fc in fcurves(sc):
        if fc.data_path == "cycles.volume_biased":
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"
            fc.update()
    for name, at, aim, cone, watts, colour, in_vapour, in_gloss in EXHAUST_OWN:
        lamp = bpy.data.lights.new("Exhaust_" + name, "SPOT" if aim else "POINT")
        lamp.color, lamp.shadow_soft_size = colour, 0.05
        if aim:
            lamp.spot_size, lamp.spot_blend = math.radians(cone), 1.0
        ob = bpy.data.objects.new("Exhaust_" + name, lamp)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent, ob.location = root, at
        if aim:
            ob.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        ob.visible_camera, ob.visible_volume_scatter, ob.visible_glossy = False, in_vapour, in_gloss
        for f, v in ((0, 0.0), (f0, watts), (f1, 0.0)):
            key(lamp, "energy", f, v)
        jumps(lamp, 0)
    return {"camera": cam, "frames": (f0, f1 - 1)}


def rear(state):
    """Parked in the rain, seen from behind: the tail lights, their mirror image in the wet road and
    one light in the fog. The camera draws back and rises."""
    f0, f1 = frame(REAR[0]), frame(REAR[1])
    here = {"camera": (0.0, 0.0, 1.0)}
    cam = glide("Rear", f0, f1, REAR_LENS, REAR_FSTOP, here, here)
    exposure(f0, ROAD_EXPOSURE)
    park_in_rain(state, f0)
    tail = Vector((PARKED_AT[0] - 2.2, PARKED_AT[1], 0.0))
    first, last = Vector(REAR_WAY[0]), Vector(REAR_WAY[1])
    eyes, aims = [], []
    for i in range(f1 - f0 + 1):
        back, side, high = first.lerp(last, i / (f1 - f0))
        eye = tail + Vector((-back, side, high))
        eyes.append(eye)
        aims.append(Vector((tail.x, tail.y, high + (tail - eye).to_2d().length * math.tan(math.radians(REAR_TILT)))))
    steps(cam, f0, eyes)
    steps(bpy.data.objects["Rear_Aim"], f0, aims)
    sharp = bpy.data.objects["Rear_Focus"]
    sharp.parent, sharp.location = state["car"]["root"], (0.0, 2.2, 0.70)
    beams(state, "Rear", f0, f1, FRONT_BEAMS)
    fog(state, [(f0, REAR_FOG), (f1, None)])
    lamp_level(state, f0, REAR_LAMPS)
    sheen(state, "Rear", f0, eyes, 1.0, ROAD_SHEEN)
    rain_light(state, "Rear", f0, f1, (41.5, 9.0, 5.0), (32.0, 7.5, 1.2), RAIN_LIGHT * 0.6)
    spec = REAR_GLOW
    glow = bpy.data.lights.new("Rear_Glow", "POINT")
    glow.color, glow.shadow_soft_size = spec["color"], spec["size"]
    ob = bpy.data.objects.new("Rear_Glow", glow)
    bpy.context.scene.collection.objects.link(ob)
    far, left, up = spec["ahead"]
    steps(ob, f0, [(eye.x + far, eye.y + left, up) for eye in eyes])
    lamps = [(glow, spec["power"])]
    for side, x in (("L", 0.72), ("R", -0.72)):
        red = bpy.data.lights.new("Rear_Red_" + side, "POINT")
        red.color, red.shadow_soft_size = (1.0, 0.03, 0.01), 0.10
        at = bpy.data.objects.new("Rear_Red_" + side, red)
        bpy.context.scene.collection.objects.link(at)
        at.parent, at.location = state["car"]["root"], (x, 2.32, 0.70)
        at.visible_glossy = False                            # the lamp glass itself is what mirrors in the road
        lamps.append((red, REAR_RED))
    for lamp, power in lamps:
        for f, v in ((0, 0.0), (f0, power), (f1, 0.0)):
            key(lamp, "energy", f, v)
        jumps(lamp, 0)
    return {"camera": cam, "frames": (f0, f1 - 1)}


def shot4a(state):
    """On the road: low beside the front wheel, looking back along the car."""
    f0, f1 = frame(SHOT4A[0]), frame(SHOT4A[1])
    cam = glide("S4a", f0, f1, SHOT4A_LENS, SHOT4A_FSTOP, SHOT4A_FROM, SHOT4A_TO, rides=state["car"]["root"])
    exposure(f0, ROAD_EXPOSURE)
    road(state, f0, f1, ROAD_START, ((0.0, ROAD_SPEED), (1.0, ROAD_SPEED)))
    yard(state, [(f0, True)])
    brake_lights(state, [(f0 - 0.01, 1.0), (f0, 0.0)])       # brakes off: the car drives on
    rain_drops(state, [(f0, False)])                         # the standing drops go, the running ones come
    for name in ("spray", "running", "torn_off", "splashes"):
        switch(state, name, [(0, False), (f0, True)])
    switch(state, "road_rain", [(0, False), (f0, True)])     # only while a camera rides along
    beams(state, "S4a", f0, f1, SHOT4A_BEAMS)
    wheel_light(state, "S4a", f0, f1)
    wheel_light(state, "S4a_Rim", f0, f1)
    return {"camera": cam, "frames": (f0, f1 - 1)}


def shot4b(state):
    """At the edge of the road: the car comes out of the fog and shoots past."""
    import outside
    f0, f1 = frame(SHOT4B[0]), frame(SHOT4B[1])
    here = {"camera": SHOT4B_CAMERA}
    cam = glide("S4b", f0, f1, SHOT4B_LENS, SHOT4B_FSTOP, here, here)
    exposure(f0, ROAD_EXPOSURE)
    after, past = SHOT4B_PASS
    start_x = SHOT4B_CAMERA[0] + past - after * SHOT4B_SPEED / FPS
    way = road(state, f0, f1, start_x, ((0.0, SHOT4B_SPEED), (1.0, SHOT4B_SPEED)))
    first, last, a, b = SHOT4B_PAN
    eye = Vector(SHOT4B_CAMERA)
    aims = []
    for i in range(f1 - f0 + 1):                             # it stands still and only turns a little after the car
        turn = math.radians(first + (last - first) * soft(i, a, b))
        aims.append(eye + Vector((-math.cos(turn), math.sin(turn), math.tan(math.radians(SHOT4B_TILT)))) * 10.0)
    steps(bpy.data.objects["S4b_Aim"], f0, aims)
    sharp = [(min(start_x + d + 2.0, SHOT4B_CAMERA[0] - 2.2), outside.ROAD_Y - 0.6, 0.5) for d in way]      # on the nose until it is close
    steps(bpy.data.objects["S4b_Focus"], f0, sharp)
    beams(state, "S4b", f0, f1, SHOT4B_BEAMS)
    lamp_level(state, f0, SHOT4B_LAMPS)
    sky_light(state, "S4b", f0, f1, SHOT4B_SKY)
    sheen(state, "S4b", f0, [SHOT4B_CAMERA] * (f1 - f0 + 1), -1.0, ROAD_SHEEN)
    lamp = sky_light(state, "S4b_Side", f0, f1, SHOT4B_ROADSIDE)
    lamp.parent = None                                       # this one stands still
    lit = lamp.light_linking.receiver_collection
    for name in ("side_splash", "spray", "torn_off"):
        lit.objects.link(state["outside"][name])
    fog(state, [(0, None), (f0, SHOT4B_FOG), (f1, None)])
    switch(state, "road_rain", [(f0, False)])
    switch(state, "side_splash", [(0, False), (f0, True), (f1, False)])
    switch(state, "crowns", [(0, False), (f0, True)])
    return {"camera": cam, "frames": (f0, f1 - 1)}


def shot5(state):
    """Behind the rear tyre; then the car pulls away into the fog and the camera stays behind."""
    import outside
    f0, f1 = frame(SHOT5[0]), frame(SHOT5[1])
    here = {"camera": (0.0, 0.0, 1.0)}
    cam = glide("S5", f0, f1, SHOT5_LENS, SHOT5_FSTOP, here, here)
    exposure(f0, ROAD_EXPOSURE)
    way = road(state, f0, f1, SHOT5_CAR, SHOT5_SPEED)
    follow, _ = speeding(f0, f1, SHOT5_FOLLOW)
    def there(place, x):                                     # from the car's coordinates (its middle at X = x) into the world
        return Vector((x - place[1], outside.ROAD_Y + place[0], place[2]))
    eyes = [there(SHOT5_CAMERA, SHOT5_CAR + d) for d in follow]
    aims, sharp = [], []
    for i, eye in enumerate(eyes):
        s = soft(i / FPS, *SHOT5_TURN)
        x = SHOT5_CAR + way[i]
        a, b = there(SHOT5_AIM[0], x), there(SHOT5_AIM[1], x)
        b.z = eye.z + (b - eye).to_2d().length * math.tan(math.radians(SHOT5_TILT))
        a, b = (a - eye).normalized(), (b - eye).normalized()
        aims.append(eye + a.lerp(b, s).normalized() * 10.0)
        sharp.append(there(SHOT5_SHARP[0], x).lerp(there(SHOT5_SHARP[1], x), s))
    steps(cam, f0, eyes)
    steps(bpy.data.objects["S5_Aim"], f0, aims)
    steps(bpy.data.objects["S5_Focus"], f0, sharp)
    sheen(state, "S5", f0, eyes, 1.0, ROAD_SHEEN)
    for tag in ("S5", "S5_Rim"):
        side = wheel_light(state, tag, f0, f1).data
        for f in range(f0, f1):
            key(side, "energy", f, WHEEL_LIGHTS[tag]["power"] * (1.0 - soft((f - f0) / FPS, *SHOT5_WHEEL_LIGHT)))
        jumps(side, 0)
    fog(state, [(0, None), (f0, SHOT5_FOG), (f1, None)])
    # a black panel under the car, seen by nobody else: without it the bright fog ahead shows as a
    # white bar between the rear wheels
    me = bpy.data.meshes.new("UnderShade")
    me.from_pydata([(-0.80, 1.0, 0.0045), (0.80, 1.0, 0.0045), (0.80, 1.0, 0.30), (-0.80, 1.0, 0.30)], [], [(0, 1, 2, 3)])
    black = bpy.data.materials.new("UnderShade")
    black.use_nodes = True
    skin = next(n for n in black.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    skin.inputs["Base Color"].default_value = (0.002, 0.002, 0.002, 1.0)
    skin.inputs["Roughness"].default_value = 1.0
    skin.inputs["Specular IOR Level"].default_value = 0.0
    me.materials.append(black)
    shade = bpy.data.objects.new("UnderShade", me)
    bpy.context.scene.collection.objects.link(shade)
    shade.parent = state["car"]["root"]
    for f, size in ((0, 0.0), (f0, 1.0), (f1, 0.0)):
        key(shade, "scale", f, (size, size, size))
    jumps(shade, 0)
    beams(state, "S5", f0, f1, SHOT5_BEAMS)
    switch(state, "road_rain", [(f0, True)])
    switch(state, "tread_spray", [(0, False), (f0, True), (f1, False)])
    tree = bpy.data.materials["RoadRain"].node_tree
    seen = tree.nodes["Seen"].inputs[0]
    for f in range(f0 - 1, f1 + 1):
        t = (f - f0) / FPS
        key(seen, "default_value", f, outside.RAIN_SEEN * (1.0 - soft(t, *SHOT5_RAIN)) if f < f1 else outside.RAIN_SEEN)
    jumps(tree, 0)
    lamp_level(state, f0, SHOT5_LAMPS)
    spec = SHOT5_GLOW
    glow = bpy.data.lights.new("S5_Glow", "POINT")
    glow.color = spec["color"]
    glow.shadow_soft_size = spec["size"]
    ob = bpy.data.objects.new("S5_Glow", glow)
    bpy.context.scene.collection.objects.link(ob)
    gone = there(SHOT5_AIM[1], SHOT5_CAR + way[-1]) - eyes[-1]      # the way to the car at the end
    far, left, up = spec["ahead"]
    steps(ob, f0, [(eye.x + far, eye.y + gone.y / gone.x * far + left, up) for eye in eyes])
    ob.visible_glossy = True                                 # a long broken streak in the wet road
    reds = []
    for side, x in (("L", 0.72), ("R", -0.72)):              # the rear lamps' red on the fog, the spray and the road
        red = bpy.data.lights.new("S5_Red_" + side, "POINT")
        red.color = (1.0, 0.03, 0.01)
        red.shadow_soft_size = 0.10
        at = bpy.data.objects.new("S5_Red_" + side, red)
        bpy.context.scene.collection.objects.link(at)
        at.parent = state["car"]["root"]
        at.location = (x, 2.32, 0.70)
        at.visible_glossy = False                            # the lamp glass itself is what mirrors in the road
        reds.append(red)
    for lamp, power, left in [(glow, spec["power"], spec["fade"])] + [(red, SHOT5_RED, 1.0) for red in reds]:
        for f, v in ((f0 - 0.01, 0.0), (f0, power), (f1 - 0.01, power * left), (f1, 0.0)):
            key(lamp, "energy", f, v)
        straight(lamp)
    return {"camera": cam, "frames": (f0, f1 - 1)}


def shot6(state):
    """Back in the hall behind the car; its lights go out; cut to frame 0."""
    f0, f1 = frame(SHOT6[0]), frame(SHOT6[1])
    out = frame(LIGHTS_OUT)
    cam = glide("S6", f0, f1, SHOT6_LENS, SHOT6_FSTOP, SHOT6_FROM, SHOT6_TO)
    exposure(f0, stage.EXPOSURE)
    drive(state, [(f0, stage.CAR_SPOT[:2], stage.CAR_HEADING, 0.0, "HOLD")])
    yard(state, [(f0, False)])
    for name in ("spray", "running", "torn_off", "splashes", "road_rain", "crowns"):
        switch(state, name, [(f0, False)])
    rain_drops(state, [(f0, False)])
    headlight_switch(state, [(out - 1, 1.0), (out + 1, 0.0)])
    dust = state.get("dust")
    if dust:                                         # every speck floats its own way here; as one block it looked frozen
        ways = dust.modifiers["DustWays"].node_group
        half = (f1 - f0) / 2.0 / FPS
        seconds = ways.nodes["Seconds"].outputs[0]
        for f, s in ((f0 - 0.01, 0.0), (f0, -half * DUST_PACE), (f1 - 0.01, half * DUST_PACE), (f1, 0.0)):
            key(seconds, "default_value", f, s)
        straight(ways)
    return {"camera": cam, "frames": (f0, f1 - 1), "lights_out": out}


def loop(state):
    """Shot 1's camera on the stretch of its path just before frame 0, so the video runs on
    into its own first frame."""
    sc = bpy.context.scene
    f0, f1 = frame(LOOP[0]), frame(LOOP[1])
    first = bpy.data.objects["S1_Camera"]
    ob = bpy.data.objects.new("Loop_Camera", first.data)
    sc.collection.objects.link(ob)
    look = ob.constraints.new("TRACK_TO")
    look.target = bpy.data.objects["S1_Aim"]
    look.track_axis = "TRACK_NEGATIVE_Z"
    look.up_axis = "UP_Y"
    s0, s1 = frame(SHOT1[0]), frame(SHOT1[1])
    path = {fc.array_index: fc for fc in fcurves(first) if fc.data_path == "location"}
    start = Vector([path[i].evaluate(s0) for i in range(3)])
    step = (Vector([path[i].evaluate(s1) for i in range(3)]) - start) / (s1 - s0)      # metres per frame
    key(ob, "location", f0, start - step * (f1 - f0))
    key(ob, "location", f1, start)
    straight(ob)
    sc.timeline_markers.new("Loop", frame=f0).camera = ob
    return {"camera": ob, "frames": (f0, f1 - 1)}
