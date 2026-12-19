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

# Cut to the song ("worry (ultra slowed)", a beat about every 0.86 s): of each shot only a part is shown, so
# that the cuts fall on the song's beats. short name: (first picture shown, how many). A shot that is not
# named is shown whole. Nothing is rendered again for this; no shot has spare pictures, so the video
# gets shorter (21.8 s instead of 24 s). The dashboard lights up (picture 405) on the song's drop.
SHOWN = {
    "open": (0, 131),           # 4 pictures less at its end: the song then starts at its very beginning, together with the video
    "badge": (348, 26),         # the light glides over the badge in the middle of it
    "side": (138, 130),
    "rear": (543, 103),
    "exhaust": (433, 107),
    "wheel": (287, 51),
    "out": (659, 27),           # ends on the last picture with the lights on: the cut to the dark hall is the lights going out, on a beat
}
# A stretch that is shown a little slower than it was rendered, where a cut needs a few pictures more than
# there are. short name: (first picture, how many pictures, over how many places in the video). Only for
# dark, slow stretches: the pictures in between are mixed from their two neighbours (finish.py, `mixed`).
# The stretch's own first and last picture stay as they are, so the dashboard's light and the loop are untouched.
SLOWED = {
    "ignition": (382, 23, 26),  # the dark cabin before the dashboard lights up: the cut into it reaches the beat
    "loop": (698, 22, 26),      # the dark hall: the video ends on a beat; its last picture still runs on into picture 0
}
DROP = ("ignition", 405)        # the dashboard lights up: this picture sits on a beat, and KICKS counts from it
# The song's beats, in seconds from that picture, with the song starting at its very beginning together
# with the video. Measured in the person's screen recording of the editor (version 5 is cut for this).
# The song is quiet from about 1.4 to 3.4 s of the video and has no kick at 16.4 s; its big drop is the
# beat at +3.45 (17.3 s of the video).
KICKS = (-13.80, -12.94, -10.35, -9.49, -8.63, -7.76, -6.90, -6.04, -5.18, -4.31, -3.45, -2.59, -1.72, -0.86, 0.0,
         0.86, 1.72, 3.45, 4.32, 5.18, 6.04, 6.90, 7.77)


def pictures(name):
    """What a shot shows, picture by picture: rendered picture numbers; one with a fraction lies between two."""
    whole = (frame(SHOTS[name][1]), frame(SHOTS[name][2]) - frame(SHOTS[name][1]))
    first, count = SHOWN.get(name, whole)
    if first < whole[0] or first + count > whole[0] + whole[1] or count < 1:
        raise SystemExit("edit.py: SHOWN asks for pictures the shot %s does not have" % name)
    out = list(range(first, first + count))
    if name in SLOWED:
        a, n, m = SLOWED[name]
        if a < first or a + n > first + count or m < n:
            raise SystemExit("edit.py: SLOWED does not fit the shot %s" % name)
        slow = [a + k * (n - 1) / float(m - 1) for k in range(m)]       # from its first to its last picture: none mixes with what comes after
        out = out[:a - first] + [int(p) if p == int(p) else p for p in slow] + out[a - first + n:]
    return out


def cuts():
    """[(short name, first picture as rendered, number of pictures in the video, place of its first picture in the video), ...]"""
    out, place = [], 0
    for name in ORDER:
        shown = pictures(name)
        out.append((name, shown[0], len(shown), place))
        place += len(shown)
    if sorted(ORDER) != sorted(SHOTS):
        raise SystemExit("edit.py: every shot has to be in ORDER once")
    return out


def total():
    """How many pictures the video has."""
    return sum(count for _, _, count, _ in cuts())


def place_of(name, picture):
    """The place in the video (a picture count, with fractions) where a rendered picture of a shot is seen."""
    shown = pictures(name)
    start = next(place for shot, _, _, place in cuts() if shot == name)
    for i in range(len(shown) - 1):
        if shown[i] <= picture < shown[i + 1]:
            return start + i + (picture - shown[i]) / float(shown[i + 1] - shown[i])
    return start + (picture - shown[0] if picture < shown[0] else len(shown) - 1 + picture - shown[-1])


def drop():
    """The place in the video of the picture that sits on the song's drop."""
    return place_of(*DROP)


def off_kick(place):
    """How many pictures a place in the video is after (+) or before (-) the nearest beat of the song."""
    return min((place - (drop() + k * FPS) for k in KICKS), key=abs)


def film_order():
    """The rendered picture numbers in the order of the video (one with a fraction: mixed from two)."""
    return [p for name in ORDER for p in pictures(name)]


def picture_name(p):
    """The file of a picture in the folder of finished pictures."""
    return "f_%04d.png" % p if p == int(p) else "m_%04d_%03d.png" % (int(p), int(round((p - int(p)) * 1000)))


def moment(name, beat):
    """When something is seen in the video, in beats, for a beat of that shot in blender/shots.py."""
    return place_of(name, beat * 60.0 / BPM * FPS) / (60.0 / BPM * FPS)
