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


def cuts():
    """[(short name, first picture as rendered, number of pictures, place of its first picture in the video), ...]"""
    out, place = [], 0
    for name in ORDER:
        first, count = frame(SHOTS[name][1]), frame(SHOTS[name][2]) - frame(SHOTS[name][1])
        out.append((name, first, count, place))
        place += count
    if sorted(ORDER) != sorted(SHOTS) or place != frame(BEATS):
        raise SystemExit("edit.py: every shot has to be in ORDER once")
    return out


def film_order():
    """The rendered picture numbers in the order of the video."""
    return [first + i for _, first, count, _ in cuts() for i in range(count)]


def moment(name, beat):
    """When something is seen in the video, in beats, for a beat of that shot in blender/shots.py."""
    for shot, first, _, place in cuts():
        if shot == name:
            return (place + beat * 60.0 / BPM * FPS - first) / (60.0 / BPM * FPS)
    raise KeyError(name)
