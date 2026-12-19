"""The edit list: which shot comes when. The joining (join.py) and the sound (../sound/make_sound.py)
both read it here, so the shots can change places without rendering anything again.

A picture keeps the number it was rendered with (its place in blender/shots.py); the order of the
list below is the order in the video. The person chose the order; the opening stays first and
the last two stay last, because the lights go out just before the loop, which runs into the opening.
"""
BPM, FPS, BEATS = 80.0, 30, 32          # BPM: the same as in blender/shots.py (join.py checks it)


def frame(beat):
    return int(round(beat * 60.0 / BPM * FPS))          # as in blender/shots.py


# short name: (what it is, first beat and beat it ends on in blender/shots.py, folder in <render folder>/clips, where it plays)
SHOTS = {
    "open": ("1 hall, headlights on", 0.0, 6.0, "open_v3", "hall"),
    "side": ("2 along the side", 6.0, 12.0, "s2_full", "hall"),
    "wheel": ("3 parked wheel in the rain", 12.0, 15.0, "s3_v2", "outside"),
    "badge": ("badge", 15.0, 17.0, "badge_ignition", "outside"),
    "ignition": ("ignition", 17.0, 19.0, "badge_ignition", "cabin"),
    "exhaust": ("exhaust, close up", 19.0, 24.0, "exhaust", "outside"),          # was: the front in the rain, "front_rain"
    "rear": ("rear in the rain", 24.0, 29.0, "rear_v2", "outside"),
    "out": ("6 hall, lights out", 29.0, 31.0, "out_v2", "hall"),
    "loop": ("loop, runs into frame 0", 31.0, 32.0, "loop_v2", "hall"),
}
ORDER = ("open", "badge", "side", "rear", "ignition", "exhaust", "wheel", "out", "loop")

# Cut to the song ("worry (ultra slowed)", a kick about every 0.86 s): of each shot only a part is shown, so
# that the cuts fall on the song's kicks. short name: (first picture shown, how many). A shot that is not
# named is shown whole. Nothing is rendered again for this; no shot has spare pictures, so the video
# gets shorter (21.8 s instead of 24 s). The dashboard lights up (picture 405) on the song's drop.
SHOWN = {
    "badge": (348, 26),         # the light glides over the badge in the middle of it
    "side": (138, 130),
    "rear": (543, 106),
    "exhaust": (433, 107),
    "wheel": (287, 51),
    "out": (659, 39),           # the lights go out (picture 686) on a kick
    "loop": (706, 14),          # ends on picture 719, which runs on into picture 0
}
DROP = ("ignition", 405)        # this picture sits on the song's drop
# the song's kicks, in seconds from the drop (High Command measured them); the beat at -8.62 has no kick
KICKS = (-13.81, -12.93, -12.07, -11.20, -10.34, -9.49, -7.75, -6.89, -6.03, -4.31, -3.44, -2.57, 0.0,
         0.88, 1.74, 3.46, 4.33, 5.19, 6.05, 6.92, 7.78, 8.64)


def cuts():
    """[(short name, first picture as rendered, number of pictures, place of its first picture in the video), ...]"""
    out, place = [], 0
    for name in ORDER:
        whole = (frame(SHOTS[name][1]), frame(SHOTS[name][2]) - frame(SHOTS[name][1]))
        first, count = SHOWN.get(name, whole)
        if first < whole[0] or first + count > whole[0] + whole[1] or count < 1:
            raise SystemExit("edit.py: SHOWN asks for pictures the shot %s does not have" % name)
        out.append((name, first, count, place))
        place += count
    if sorted(ORDER) != sorted(SHOTS):
        raise SystemExit("edit.py: every shot has to be in ORDER once")
    return out


def total():
    """How many pictures the video has."""
    return sum(count for _, _, count, _ in cuts())


def drop():
    """The place in the video of the picture that sits on the song's drop."""
    return next(place + DROP[1] - first for name, first, _, place in cuts() if name == DROP[0])


def off_kick(place):
    """How many pictures a place in the video is after (+) or before (-) the nearest kick of the song."""
    return min((place - (drop() + k * FPS) for k in KICKS), key=abs)


def film_order():
    """The rendered picture numbers in the order of the video."""
    return [first + i for _, first, count, _ in cuts() for i in range(count)]


def moment(name, beat):
    """When something is seen in the video, in beats, for a beat of that shot in blender/shots.py."""
    for shot, first, _, place in cuts():
        if shot == name:
            return (place + beat * 60.0 / BPM * FPS - first) / (60.0 / BPM * FPS)
    raise KeyError(name)
