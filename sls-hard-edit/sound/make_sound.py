"""Makes the sound effects of the SLS hard edit (SOUND.md): the four poofs, the BOOM, liftoff, the
climb, separation and near-silent space. No music: the song is added on Instagram.

Everything is calculated here from noise and tones, no recordings, so there is nothing to download
or credit. About -21 LUFS for the whole clip, peaks under -1 dB. It loops: the quiet end runs into
the frost hiss of frame 1, and the filters work in a circle, so tails wrap round to the start.

Needs numpy. Blender brings a Python that has it:
    <blender folder>/5.2/python/bin/python.exe make_sound.py <output.wav>

Times come from the shot table below (the same beats as blender/edit.py's SHOTS; frame f starts at
(f - 1) / 30 s). If the song's tempo changes BPM, the sounds move with the picture.
"""
import sys
import wave

import numpy as np

BPM, FPS, RATE = 150.0, 30, 48000
LOUDNESS, PEAK = -21.0, -2.0              # LUFS for the whole clip; highest sample (dB), under -1 dBTP
BEAT = 60.0 / BPM
# (name, beats), as in edit.py's SHOTS (the edit uses one of the two "the wait" shots)
SHOTS = [("poof 1", 4), ("settle 1", 3), ("poof 2", 4), ("vapour", 3), ("poof 3", 4), ("deluge", 3),
         ("poof 4", 4), ("the wait", 5), ("the drop", 4), ("liftoff from below", 4), ("onboard a", 4),
         ("tower fly-by", 4), ("long view", 4), ("through the clouds", 4), ("darkening sky", 4),
         ("onboard c", 3), ("separation onboard", 3), ("separation outside", 4), ("booster's view", 4)]
BEATS = sum(b for _, b in SHOTS)
assert BEATS == 72
CUT = np.cumsum([0] + [b * BEAT for _, b in SHOTS])     # shot k runs from CUT[k] to CUT[k + 1] seconds
N = int(round(BEATS * BEAT * RATE))
T = np.arange(N) / RATE
FREQ = np.fft.rfftfreq(N, 1.0 / RATE)
rng = np.random.default_rng(3)


def sec(frame):
    return (frame - 1) / FPS


# the sync points (SOUND.md), from the engine and booster times in edit.py
POOFS = [(2 + 7 * i) * BEAT for i in range(4)]           # 0.8, 3.6, 6.4, 9.2 s (frames 25, 109, 193, 277)
DELUGE = 17.5 * BEAT                                     # 7.0 s (frame 211)
BOOM = 30 * BEAT                                         # 12.0 s (frame 361)
PASS = CUT[11] + 0.45 * 4 * BEAT                         # the tower fly-by's slowest point (frame 527)
CLOUD = sec(630)                                         # out of the cloud layer
SEP = sec(745)                                           # the separation motors fire


def line(*points):
    """A curve through (seconds, value) points."""
    return np.interp(T, [p for p, _ in points], [v for _, v in points])


def shaped(sound, gain):
    """Filters a sound: gain is a function of frequency. Works in a circle, so loops stay loops."""
    return np.fft.irfft(np.fft.rfft(sound) * gain(FREQ), N)


def low(f0, order=2):
    return lambda f: 1.0 / np.sqrt(1.0 + (f / f0) ** (2 * order))


def high(f0, order=2):
    return lambda f: 1.0 / np.sqrt(1.0 + (f0 / np.maximum(f, 1e-3)) ** (2 * order))


def band(lo, hi, order=2):
    return lambda f: high(lo, order)(f) * low(hi, order)(f)


def noise():
    return rng.normal(0.0, 1.0, N)


def unit(x):
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def burst(t0, attack, decay):
    """0 before t0, up over `attack` s, then dying away with time constant `decay` s."""
    s = T - t0
    return np.where(s < 0, 0.0, np.minimum(s / max(attack, 1e-4), 1.0) * np.exp(-np.maximum(s - attack, 0) / decay))


def step(t0, rise):
    s = np.clip((T - t0) / rise, 0.0, 1.0)
    return s * s * (3 - 2 * s)


def tone(freq_points, phase=0.0):
    """A sine whose pitch follows (seconds, Hz) points."""
    return np.sin(2 * np.pi * np.cumsum(line(*freq_points)) / RATE + phase)


def slow(rate):
    """A random wobble around 0, about `rate` times a second."""
    return unit(shaped(noise(), low(rate, 1)))


def crackle(per_second, lo, hi):
    """The solid boosters' crackle: sharp pops of every size, through a band."""
    hits = np.zeros(N)
    n = int(per_second * N / RATE)
    np.add.at(hits, rng.integers(0, N, n), rng.exponential(1.0, n) ** 2 * rng.choice([-1, 1], n))
    return unit(shaped(hits, band(lo, hi, 1)))


def clicks(t0, t1, count, lo, hi):
    """A few clicks spread between t0 and t1 (the igniters, rattles)."""
    hits = np.zeros(N)
    np.add.at(hits, rng.integers(int(t0 * RATE), int(t1 * RATE), count), rng.uniform(0.3, 1.0, count))
    return shaped(hits, band(lo, hi, 1))


def creak(t0, f0, length, loud):
    """Cold metal working: a rough tone gliding down, in stick-slip pulses."""
    f = line((0, f0), (t0, f0), (t0 + length, f0 * 0.75), (T[-1], f0 * 0.75))
    rough = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(f / 7.0) / RATE))
    body = np.sin(2 * np.pi * np.cumsum(f) / RATE) + 0.4 * np.sin(2 * np.pi * np.cumsum(2.03 * f) / RATE)
    env = np.clip((T - t0) / 0.05, 0, 1) * np.clip((t0 + length - T) / (0.4 * length), 0, 1)
    return loud * body * rough * env


def thud(t0, f0, decay, loud):
    """A low knock: a falling tone plus a short dull noise."""
    s = np.maximum(T - t0, 0)
    knock = np.sin(2 * np.pi * (f0 * s - 0.25 * f0 * s * s / max(decay * 4, 1e-3)))
    return loud * (knock * burst(t0, 0.003, decay) + 0.6 * shaped(noise(), low(f0 * 3, 1)) * burst(t0, 0.001, decay * 0.3))


def shot_level(values):
    """One value per shot, jumping at the cuts over 20 ms so nothing clicks."""
    pts = []
    for k, v in enumerate(values):
        pts += [(CUT[k] + (0.01 if k else 0.0), v), (CUT[k + 1] - 0.01, v)]
    return line(*pts)


def build():
    # ---- part 1: the pad. A bed of pump hum, frost hiss and cold metal under all of it
    hum = unit(sum(a * np.sin(2 * np.pi * f * T) for f, a in ((60, 1.0), (120, 0.5), (180, 0.3), (240, 0.15)))
               + 0.4 * unit(shaped(noise(), band(50, 220, 1))))
    hiss = [unit(shaped(noise(), band(2500, 9000, 1))) * (1 + 0.3 * slow(1.5)) for _ in "lr"]
    bed_lvl = line((0, 1.0), (CUT[8], 1.0), (BOOM, 0.6), (CUT[10], 0.0), (CUT[18] + 1.0, 0.0), (T[-1], 1.0))
    middle = 0.010 * hum * bed_lvl
    sides = [0.012 * h * bed_lvl for h in hiss]
    for t0, f0, length in ((0.25, 310, 0.5), (2.2, 240, 0.7), (5.0, 280, 0.45), (8.0, 210, 0.6)):
        middle = middle + creak(t0, f0, length, 0.012)

    # the engines, one by one: each poof is the same family of sound (so the ear counts them), a
    # touch bigger every time; then the flame catches, stutters and settles into the roar
    on = np.zeros(N)
    for i, t0 in enumerate(POOFS):
        size = 1.0 + 0.15 * i
        middle = middle + 0.05 * size * clicks(t0 - 0.13, t0 - 0.01, 9, 1800, 8000)                    # igniter crackle
        whump = tone(((0, 70), (t0, 70), (t0 + 0.45, 34), (T[-1], 34))) * burst(t0, 0.012, 0.28)
        whump = whump + 0.8 * shaped(noise(), low(260, 2)) * burst(t0, 0.004, 0.12)
        middle = middle + 0.42 * size * whump
        sides = [s + 0.07 * size * unit(shaped(noise(), band(700, 6500, 1))) * burst(t0 + 0.02, 0.03, 0.45) for s in sides]
        gate = np.clip(0.6 + 0.9 * slow(14), 0.0, 1.0)
        catch = step(t0 + 0.12, 0.05) * (1 - step(t0 + 0.7, 0.3)) * gate + step(t0 + 0.7, 0.3)
        on = on + catch
    rumble = unit(shaped(noise(), band(25, 240, 1)))
    roar_mid = [unit(shaped(noise(), band(220, 2400, 1))) for _ in "lr"]
    # how close the engines are heard in each shot (2 from below, 4 far off and dull, 6 the whole pad far off)
    near = shot_level([1.0, 1.3, 1.0, 0.45, 1.0, 0.6, 1.0, 1.4] + [1.0] * 11)
    eng = np.sqrt(on / 4.0) * near * (1 - step(BOOM - 0.15, 0.1))
    middle = middle + 0.050 * eng * rumble
    dull = shot_level([1.0, 1.0, 1.0, 0.35, 1.0, 0.45, 1.0, 1.0] + [1.0] * 11)
    sides = [s + 0.030 * eng * dull * r for s, r in zip(sides, roar_mid)]
    # ice pattering in shot 2, cold vapour streaming in shot 4
    sides = [s + 0.010 * shot_level([0, 1] + [0] * 17) * clicks(CUT[1], CUT[2], 70, 2500, 9000) * 6 for s in sides]
    sides = [s + 0.020 * shot_level([0, 0, 0, 1] + [0] * 15) * unit(shaped(noise(), band(400, 3000, 1))) * (1 + 0.4 * slow(0.8))
             for s in sides]
    # the water deluge: a rising rush from frame 211, loud in shot 6 (the whole pad), gone by part 2
    water = [unit(shaped(noise(), band(250, 7000, 1))) for _ in "lr"]
    wlvl = step(DELUGE, 0.8) * shot_level([1, 1, 1, 1, 0.8, 1.5, 0.9, 0.7, 0.6, 1.0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    sides = [s + 0.030 * wlvl * w for s, w in zip(sides, water)]
    # the wait: a low swell rising under the four engines, then 4 frames of held breath before the BOOM
    swell = tone(((0, 30), (CUT[7], 30), (BOOM, 46), (T[-1], 46))) + 0.5 * rumble
    middle = middle + 0.022 * swell * line((0, 0), (CUT[7], 0), (sec(357), 1.0), (sec(358), 0), (T[-1], 0))
    breath = 1 - 0.92 * (step(sec(357), 0.03) - step(BOOM - 0.005, 0.005))

    # ---- the BOOM (frame 361) and liftoff. Half speed on screen, so everything is pitched down
    crack = shaped(noise(), band(80, 6000, 1)) * burst(BOOM, 0.004, 0.05) + 1.4 * tone(((0, 42), (BOOM, 42), (BOOM + 1.5, 26), (T[-1], 26))) * burst(BOOM, 0.004, 1.1)
    middle = middle + 0.75 * crack
    middle = middle + thud(BOOM + 0.28, 85, 0.09, 0.25)                                    # the hold-downs let go
    groan = (tone(((0, 96), (BOOM + 0.3, 96), (BOOM + 1.4, 68), (T[-1], 68))) * (1 + 0.5 * slow(6))
             * np.clip((T - BOOM - 0.3) / 0.2, 0, 1) * np.clip((BOOM + 1.5 - T) / 0.6, 0, 1))
    middle = middle + 0.05 * shaped(groan + 0.3 * groan ** 3, band(50, 900, 1))
    # the boosters' tearing roar: low thunder plus the crackle, from the drop to tail-off at separation
    thunder = unit(shaped(noise(), band(18, 180, 1)))
    pops = [crackle(500, 120, 2600), crackle(500, 120, 2600)]                               # pitched down (half speed)
    pops_rt = [crackle(900, 250, 5500), crackle(900, 250, 5500)]                            # real time again
    half = 1 - step(CUT[9] + 0.6, 0.9)                                                     # shot 10 speeds up to real time
    srb = step(BOOM, 0.02) * (1 - step(SEP - 1.2, 1.15))
    #           9     10    11    12    13    14    15    16    17
    lvl = shot_level([0] * 8 + [1.0, 1.5, 0.55, 0.75, 0.5, 0.30, 0.2, 1.4, 0.9, 0, 0])
    lvl = lvl * (1 + 1.4 * np.exp(-((T - PASS) / 0.30) ** 2) * shot_level([0] * 11 + [1] + [0] * 7))     # the fly-by
    lvl = lvl * line((0, 1), (CUT[14], 1), (CUT[15], 0.25), (T[-1], 0.25))                 # the air thins
    lvl = lvl * line((0, 1), (CUT[15], 1), (SEP - 0.1, 0.25), (T[-1], 0.25))                # tail-off
    # what each shot hears: onboard (11, 16) through the structure, dull; far (13) dull; the rest open
    open_ = shot_level([0] * 8 + [1, 1, 0.15, 1, 0.25, 0.6, 0.5, 0.15, 0.15, 0, 0])
    # the fly-by: brighter as it comes, duller after it passes (the doppler drop)
    open_ = open_ * line((0, 1), (PASS - 0.05, 1.0), (PASS + 0.25, 0.45), (CUT[12], 0.45), (CUT[12] + 0.02, 1), (T[-1], 1))
    middle = middle + 0.16 * srb * lvl * (0.6 + 0.4 * (1 - open_)) * thunder
    dull_roar = unit(shaped(thunder + 0.4 * unit(shaped(noise(), band(150, 600, 1))), low(380, 2)))
    middle = middle + 0.06 * srb * lvl * (1 - open_) * dull_roar
    sides = [s + 0.075 * srb * lvl * open_ * (half * p + (1 - half) * q) for s, p, q in zip(sides, pops, pops_rt)]
    # steam and water blasting past in shots 9-10, the ground shaking (a slow wobble on the thunder)
    blast = shot_level([0] * 8 + [0.6, 1.0] + [0] * 9) * step(BOOM + 0.1, 0.4)
    sides = [s + 0.06 * blast * unit(shaped(noise(), band(500, 8000, 1))) * (1 + 0.5 * slow(3)) for s in sides]
    middle = middle * (1 + 0.25 * slow(9) * shot_level([0] * 8 + [1, 1] + [0] * 9))

    # ---- the climb: wind on the onboard cameras and the long view, rattles, the rush out of the cloud
    wind_lvl = shot_level([0] * 10 + [1.0, 0.5, 0.7, 0.8, 0.5, 0.25, 0.15, 0, 0]) * line((0, 1), (CUT[14], 1), (CUT[15], 0.2), (T[-1], 0.2))
    sides = [s + 0.030 * wind_lvl * unit(shaped(noise(), band(180, 1800, 1))) * (1 + 0.6 * slow(0.7)) for s in sides]
    middle = middle + 0.02 * shot_level([0] * 10 + [1] + [0] * 4 + [1, 0.7, 0, 0]) * clicks(CUT[10], CUT[17], 60, 600, 4000) * 8
    sides = [s + 0.09 * np.exp(-((T - CLOUD) / 0.22) ** 2) * unit(shaped(noise(), band(300, 5000, 1))) for s in sides]

    # ---- separation (frame 745): two sharp thuds through the structure, then metal scraping
    middle = middle + thud(SEP, 55, 0.16, 0.75) + thud(SEP + 0.09, 70, 0.12, 0.55)
    middle = middle + 0.12 * clicks(SEP - 0.005, SEP + 0.1, 30, 900, 6000) * 4
    scrape = unit(shaped(noise(), band(900, 4500, 1))) * np.clip(0.5 + slow(25), 0, None)
    sides = [s + 0.05 * scrape * np.clip((T - SEP - 0.12) / 0.05, 0, 1) * np.clip((SEP + 0.8 - T) / 0.4, 0, 1) for s in sides]
    # a resonance still ringing from it, faint and muffled once outside (shot 18)
    ring = tone(((0, 141), (T[-1], 141))) + 0.5 * tone(((0, 229), (T[-1], 229)))
    middle = middle + 0.030 * ring * burst(SEP + 0.02, 0.01, 1.4) * shot_level([1] * 17 + [0.5, 0.2])

    # ---- space: a low drone; on the booster (19) slow creaks of the empty case tumbling
    drone = unit(tone(((0, 38), (T[-1], 38))) + 0.6 * tone(((0, 57.5), (T[-1], 57.5))) + 0.5 * unit(shaped(noise(), band(30, 120, 1))))
    middle = middle + 0.050 * drone * line((0, 0), (CUT[16], 0), (CUT[17], 1), (CUT[18] + 0.8, 1), (T[-1], 0.2))
    for t0, f0, length in ((CUT[18] + 0.15, 190, 0.7), (CUT[18] + 0.9, 150, 0.6)):
        middle = middle + creak(t0, f0, length, 0.030)

    sides = [(s + middle) * breath for s in sides]
    return np.stack(sides)


def kweight(x):
    """K weighting (ITU-R BS.1770), in a circle like the rest."""
    def biquad(b, a):
        z = np.exp(-2j * np.pi * FREQ / RATE)
        return (b[0] + b[1] * z + b[2] * z ** 2) / (1 + a[0] * z + a[1] * z ** 2)
    k = (biquad((1.53512485958697, -2.69169618940638, 1.19839281085285), (-1.69065929318241, 0.73248077421585))
         * biquad((1.0, -2.0, 1.0), (-1.99004745483398, 0.99007225036621)))
    return np.fft.irfft(np.fft.rfft(x, axis=1) * k, N, axis=1)


def blocks(y, size):
    hop = int(0.1 * RATE)
    return np.array([np.mean(y[:, i:i + size] ** 2, axis=1).sum() for i in range(0, N - size + 1, hop)])


def lufs(p):
    return -0.691 + 10 * np.log10(np.asarray(p) + 1e-15)


def loudness(x):
    """Integrated loudness in LUFS (400 ms blocks, both gates)."""
    p = blocks(kweight(x), int(0.4 * RATE))
    keep = p[lufs(p) > -70]
    gate = lufs(keep.mean()) - 10
    return float(lufs(p[(lufs(p) > -70) & (lufs(p) > gate)].mean()))


def true_peak(x):
    """Highest level between the samples too (4 times oversampled), in dB."""
    up = np.fft.irfft(np.fft.rfft(x, axis=1), 4 * N, axis=1) * 4
    return 20 * np.log10(np.abs(up).max())


if __name__ == "__main__":
    out = sys.argv[1]
    mix = build()
    top = 10 ** (PEAK / 20)
    for _ in range(5):                                   # set the loudness, round off the highest peaks, repeat
        mix *= 10 ** ((LOUDNESS - loudness(mix)) / 20)
        # rounded off 4 times oversampled, so the peaks between the samples (the BOOM's crack) count too
        up = np.fft.irfft(np.fft.rfft(mix, axis=1), 4 * N, axis=1) * 4
        up = np.where(np.abs(up) > 0.7 * top, np.sign(up) * (0.7 * top + 0.3 * top * np.tanh((np.abs(up) - 0.7 * top) / (0.3 * top))), up)
        mix = np.fft.irfft(np.fft.rfft(up, axis=1)[:, :N // 2 + 1], N, axis=1) / 4
    data = (np.clip(mix, -1, 1).T * 32767).astype("<i2")
    with wave.open(out, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes(data.tobytes())
    print("SOUND %.2f s, %.1f LUFS, true peak %.1f dBTP -> %s" % (N / RATE, loudness(mix), true_peak(mix), out))
    st = blocks(kweight(mix), int(3.0 * RATE))           # short-term loudness (3 s), every 0.1 s
    mo = blocks(kweight(mix), int(0.4 * RATE))           # momentary (400 ms)
    for k, (name, _) in enumerate(SHOTS):
        a, b = int(CUT[k] * 10), int(CUT[k + 1] * 10)
        print("  %2d %-20s %5.2f s  momentary max %6.1f  short-term %6.1f" % (
            k + 1, name, CUT[k], lufs(mo[a:min(b, len(mo))].max()) if a < len(mo) else -99,
            lufs(st[max(0, min(a, len(st) - 1))])))
