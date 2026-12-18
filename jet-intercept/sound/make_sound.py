"""Makes the sound-effects mix of INTERCEPT (see ../SOUND.md): wind, the C-17's drone, the fighters'
fly-by with doppler, the bay doors, the missile launch, the explosion, the fire, the fall into the cloud.

Everything is calculated here from noise and tones: no recordings, so nothing to credit. No music
(the song, if any, is added on the app). About -21 LUFS, peaks under -1.5 dB. It loops: it starts and
ends on the same wind bed, like the picture.

Needs numpy. Blender brings a Python that has it:
    <blender folder>/5.2/python/bin/python.exe make_sound.py <output.wav>

Frame numbers are video frames at 30 fps, as in ../blender/timeline.py (SHOTS, ignition 258, hit 343).
"""
import sys
import wave

import numpy as np

RATE = 48000
FPS = 30
FRAMES = 630
LOUDNESS = -21.0               # LUFS, whole mix
PEAK = -1.5                    # dB, never louder than this
SHOTS = (("1", 1), ("2", 61), ("3", 121), ("3b", 181), ("4", 226), ("4b", 286), ("5", 316), ("6", 391), ("7", 511))
IGNITION, HIT, DECK = 258, 343, 494
C = 340.0                      # speed of sound, m/s

N = FRAMES * RATE // FPS
T = np.arange(N) / RATE
FREQ = np.fft.rfftfreq(N, 1.0 / RATE)
rng = np.random.default_rng(21)


def sec(frame):
    return (frame - 1) / FPS


def env(*points):
    """A curve through (frame, value) points."""
    return np.interp(T, [sec(f) for f, _ in points], [v for _, v in points])


def shaped(sound, gain):
    """Filters a sound: gain is a function of frequency. Works in a circle, so the loop stays a loop."""
    return np.fft.irfft(np.fft.rfft(sound) * gain(FREQ), N)


def low(f0, order=2):
    return lambda f: 1.0 / np.sqrt(1.0 + (f / f0) ** (2 * order))


def high(f0, order=2):
    return lambda f: 1.0 / np.sqrt(1.0 + (f0 / np.maximum(f, 1e-3)) ** (2 * order))


def band(lo, hi, order=2):
    return lambda f: high(lo, order)(f) * low(hi, order)(f)


def peak(f0, width, gain):
    return lambda f: 1.0 + gain / (1.0 + ((f - f0) / width) ** 2)


def noise():
    return rng.normal(0.0, 1.0, N)


def unit(x):
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def slow(cut, amount):
    """A slow random wobble around 1."""
    w = shaped(noise(), low(cut, 1))
    return 1.0 + amount * w / (np.std(w) + 1e-12)


def play(sound, ratio):
    """Plays a sound faster or slower over time (pitch follows): the doppler effect."""
    pos = np.cumsum(ratio)
    return np.interp(pos % N, np.arange(N), sound)


def burst(frame, decay, sound):
    """A sound that starts at a frame and dies away (decay in seconds)."""
    t = T - sec(frame)
    return sound * np.where(t >= 0, np.exp(-np.maximum(t, 0) / decay), 0.0)


def pan(x, p):
    """Mono to stereo; p from -1 (left) to 1 (right), can change over time."""
    p = np.clip(p, -1, 1)
    return np.stack([x * np.sqrt((1 - p) / 2), x * np.sqrt((1 + p) / 2)])


def sweep(f):
    """A sine whose frequency follows the curve f (Hz)."""
    return np.sin(2 * np.pi * np.cumsum(f) / RATE)


def saw(f):
    ph = np.cumsum(f) / RATE
    return 2 * (ph % 1.0) - 1


# ---- the sound sources ----------------------------------------------------------------------------
def wind():
    """High-altitude air: soft and broad, slow gusts; different in each ear."""
    return np.stack([unit(shaped(noise(), lambda f: band(90, 2600, 1)(f) * peak(450, 300, 1.5)(f))) * slow(0.4, 0.3)
                     for _ in "lr"])


def jet_roar():
    """A fighter's engine: a broad rumbling roar with a thin turbine whine. Returns (dull, bright)."""
    n = noise()
    rough = n * slow(40, 0.35)
    dull = unit(shaped(rough, lambda f: band(35, 700, 1)(f) * peak(110, 60, 2.0)(f)))
    bright = unit(shaped(rough, lambda f: band(700, 9000, 1)(f) * peak(2500, 1500, 1.0)(f)))
    return dull, bright


def drone(strain):
    """The C-17's four turbofans: slightly out of tune with each other, so they throb; strain bends them."""
    out = np.zeros(N)
    for f in (61.3, 62.0, 62.6, 63.4):
        out += saw(f * strain * slow(0.6, 0.004))
    body = unit(shaped(out, lambda f: low(380, 2)(f) * high(35)(f)))
    rumble = unit(shaped(noise(), band(40, 500, 1)))
    whine = sweep(2380.0 * strain) * 0.08
    return unit(body + 0.7 * rumble) + whine


def rocket():
    """The missile's motor: a hard tearing roar with crackle."""
    crack = noise() * (rng.random(N) < 0.004) * rng.exponential(1.0, N) * 6
    return unit(shaped(noise() * slow(60, 0.5) + crack, lambda f: band(120, 9000, 1)(f) * peak(900, 700, 1.0)(f)))


def flyby(source_dull, source_bright, frame, speed, miss, side=1.0, whine=0.0):
    """Something passing the camera at `speed` m/s, `miss` metres away at its closest (at frame):
    louder and brighter as it nears, pitch falling as it passes, moving across the stereo."""
    x = speed * (T - sec(frame))
    d = np.sqrt(x ** 2 + miss ** 2)
    ratio = C / (C + speed * x / d)
    near = (miss / d) ** 1.2
    out = play(source_dull, ratio) * near ** 0.8 + play(source_bright, ratio) * near ** 1.6
    if whine:
        out = out + whine * sweep(3100.0 * ratio) * near ** 2
    return pan(out, side * x / d)


def hydraulic(start, stop):
    """Bay doors: a rising hydraulic whine with a hiss, then the doors' heavy clunk."""
    f = env((start, 420), (stop, 690))
    whine = sweep(f) + 0.4 * sweep(2 * f) + 0.2 * sweep(3.02 * f)
    hiss = unit(shaped(noise(), band(1500, 7000, 1)))
    on = env((start - 2, 0), (start + 2, 1), (stop - 1, 1), (stop + 1, 0))
    clunk = burst(stop, 0.12, sweep(np.full(N, 58.0))) + 0.6 * burst(stop, 0.012, noise()) \
        + 0.4 * burst(stop, 0.05, sweep(np.full(N, 410.0)))
    return on * (0.35 * whine + 0.25 * hiss) + 1.2 * clunk


def explosion(frame):
    """A deep boom with a sharp front edge, then a crunching mid layer; long low tail."""
    boom = burst(frame, 1.1, sweep(env((frame, 72), (frame + 30, 30), (FRAMES, 30))))
    body = burst(frame, 0.7, unit(shaped(noise(), band(25, 380, 2))))
    crack = burst(frame, 0.04, unit(shaped(noise(), band(400, 12000, 1))))
    crunch = burst(frame, 0.3, unit(shaped(noise() * slow(30, 0.8), band(300, 3500, 1))))
    return 1.4 * boom + 1.1 * body + 1.3 * crack + 0.7 * crunch


def metal_tear(start, stop):
    """Metal bending and tearing: a few ringing tones that wobble and scrape."""
    out = np.zeros(N)
    for f in rng.uniform(280, 2200, 6):
        out += sweep(f * slow(8, 0.04)) * slow(14, 0.9).clip(0)
    scrape = unit(shaped(noise() * slow(20, 1.0).clip(0), band(600, 5000, 1)))
    return env((start, 0), (start + 2, 1), (stop - 6, 0.7), (stop, 0)) * (unit(out) + 0.6 * scrape)


def fire():
    """A big fire in the wind: roaring, fluttering, crackling."""
    roar = unit(shaped(noise() * slow(9, 0.5), lambda f: band(60, 1600, 1)(f) * peak(180, 120, 1.0)(f)))
    crackle = unit(shaped((rng.random(N) < 0.0012) * rng.exponential(1.0, N) * rng.choice([-1, 1], N), band(800, 7000, 1)))
    return roar + 0.5 * crackle


def breath(start, stop, inhale):
    """A breath through the oxygen mask: filtered air, rising or falling."""
    shape = env((start, 0), ((start + stop) / 2, 1), (stop, 0)) ** 1.5
    tone = band(500, 2600, 1) if inhale else band(300, 1800, 1)
    return shape * unit(shaped(noise(), tone))


def build():
    out = np.zeros((2, N))
    w = wind()
    # the wind runs all the way through (the loop), lower when something else is loud
    out += 0.032 * w * env((1, 1), (60, 1), (95, 0.6), (130, 1), (181, 0.15), (225, 0.15), (226, 1), (500, 1),
                          (510, 0.7), (600, 1), (630, 1))

    # shot 1: the C-17 slides in with its drone, rising; heard again (straining) as it is hit and falls
    calm = drone(1.0)
    out += pan(0.028 * calm * env((1, 0.15), (60, 1), (61, 0.35), (120, 0.2), (121, 0), (316, 0), (317, 0.6), (390, 0.8)), 0.2)
    strain = drone(env((380, 1.0), (420, 0.93), (470, 1.05), (510, 0.9)) * slow(0.8, 0.03))
    groan = unit(shaped(saw(env((391, 41), (450, 33), (510, 28)) * slow(0.5, 0.05)), low(260, 2)))
    fall = env((391, 0.9), (DECK, 1.0), (502, 0.4), (510, 0.0))
    out += pan(0.055 * (strain + 0.5 * groan) * fall, 0)

    # shot 2: the two fighters pass the lens with doppler (pitch falls about 4 semitones)
    dull, bright = jet_roar()
    out += 0.26 * flyby(dull, bright, 95, 45.0, 9.0, 1.0, whine=0.4) * env((61, 1), (120, 1), (121, 0))
    out += 0.18 * flyby(np.roll(dull, 9000), np.roll(bright, 9000), 101, 48.0, 14.0, 1.0, whine=0.3) \
        * env((61, 1), (120, 1), (121, 0))

    # shot 3: into the cloud beside the fighter: the roar dulls inside, a soft rush on the way in and out
    inside = env((121, 0), (135, 1), (165, 1), (180, 0.3))
    roar3 = (1 - 0.8 * inside) * bright + dull
    out += pan(0.04 * roar3 * env((120, 0), (121, 1), (180, 1), (181, 0)), -0.2)
    rush = unit(shaped(noise(), band(250, 3000, 1)))
    out += pan(0.05 * rush * (env((121, 0), (135, 1), (145, 0.3)) + env((160, 0), (172, 0.9), (180, 0))), 0.3)

    # shot 3b: in the cockpit: dull engine hum, two breaths through the mask, a small helmet creak
    hum = unit(shaped(dull, low(260, 2)))
    out += 0.05 * np.stack([hum, hum]) * env((180, 0), (181, 1), (225, 1), (226, 0))
    b = breath(183, 199, True) + 0.8 * breath(201, 224, False)
    out += pan(0.03 * b, 0.05)
    creak = unit(shaped((rng.random(N) < 0.0009) * rng.exponential(1.0, N), band(1500, 6000, 1)))
    out += pan(0.012 * creak * env((190, 0), (192, 1), (208, 1), (210, 0)), 0.2)

    # shot 4: the bay doors open (230-248), the release click, then ignition: crack and rocket roar
    out += pan(0.05 * hydraulic(230, 248) * env((225, 0), (226, 1), (285, 1), (286, 0)), -0.1)
    click = burst(251, 0.01, unit(shaped(noise(), band(1800, 9000, 1)))) + burst(251, 0.03, sweep(np.full(N, 900.0)))
    out += pan(0.05 * click, 0)
    motor = rocket()
    crack = burst(IGNITION, 0.035, unit(shaped(noise(), band(300, 12000, 1)))) \
        + 0.8 * burst(IGNITION, 0.25, unit(shaped(noise(), band(40, 300, 2))))
    out += pan(0.3 * crack, 0)
    out += pan(0.07 * motor * env((IGNITION, 0), (IGNITION + 1, 1.2), (IGNITION + 8, 0.8), (285, 0.7), (286, 0)), 0.1)
    # shot 4b: the missile tears past the camera
    out += 0.2 * flyby(motor, motor, 300, 60.0, 6.0, -1.0) * env((285, 0), (286, 1), (315, 1), (316, 0))

    # shot 5: the missile closing in, the hit (the loudest moment), metal tearing, debris, fire
    out += pan(0.06 * motor * env((316, 0.4), (HIT, 1.3), (HIT + 1, 0)), 0.15)
    out += pan(0.75 * explosion(HIT), 0)
    out += pan(0.035 * metal_tear(350, 378), 0.3)
    for f, side in ((352, -0.8), (360, 0.7), (368, -0.4)):
        whoosh = env((f, 0), (f + 3, 1), (f + 10, 0)) * unit(shaped(noise(), band(400, 4000, 1)))
        out += pan(0.04 * whoosh, side)
    burning = fire()
    out += pan(0.05 * burning * env((HIT, 0), (HIT + 6, 1), (DECK, 1.1), (505, 0.3), (510, 0)), -0.15)
    # shot 6: the fall: rising air past the plane, dulled as it sinks into the cloud
    rush6 = unit(shaped(noise(), band(200, 2500, 1)))
    deep = unit(shaped(noise(), band(60, 400, 1)))
    out += pan(0.05 * (rush6 * env((391, 0.3), (DECK, 1.0), (500, 0.2), (510, 0)) + deep * env((DECK, 0), (500, 1), (510, 0))), 0)

    # shot 7: beside the lead fighter: steady roar, the bay doors shut, the bank away, fading to the wind
    roar7 = dull + bright * env((511, 0.6), (584, 0.6), (600, 1.0), (630, 0.2))
    away = env((511, 0.8), (584, 0.8), (596, 1.25), (615, 0.5), (630, 0))
    out += pan(0.075 * play(roar7, env((511, 1.0), (590, 1.0), (630, 0.9))) * away, env((511, 0), (630, -0.6)))
    out += pan(0.04 * hydraulic(530, 570) * env((511, 1), (600, 1), (610, 0)), 0.1)
    return out


def loudness(x, start=0, stop=None):
    """Loudness in LUFS (ITU-R BS.1770: K weighting, 400 ms blocks, both gates)."""
    def biquad(b, a):
        z = np.exp(-2j * np.pi * FREQ / RATE)
        return (b[0] + b[1] * z + b[2] * z ** 2) / (1 + a[0] * z + a[1] * z ** 2)
    k = (biquad((1.53512485958697, -2.69169618940638, 1.19839281085285), (-1.69065929318241, 0.73248077421585))
         * biquad((1.0, -2.0, 1.0), (-1.99004745483398, 0.99007225036621)))
    y = np.fft.irfft(np.fft.rfft(x, axis=1) * k, N, axis=1)[:, start:stop]
    size, hop = int(0.4 * RATE), int(0.1 * RATE)
    power = np.array([np.mean(y[:, i:i + size] ** 2, axis=1).sum() for i in range(0, y.shape[1] - size + 1, hop)])
    db = -0.691 + 10 * np.log10(power + 1e-15)
    keep = power[db > -70]
    gate = -0.691 + 10 * np.log10(keep.mean()) - 10
    return -0.691 + 10 * np.log10(power[(db > -70) & (db > gate)].mean())


if __name__ == "__main__":
    out = sys.argv[1]
    mix = build()
    for _ in range(4):                                   # set the loudness, round off the highest peaks, repeat
        mix *= 10 ** ((LOUDNESS - loudness(mix)) / 20)
        top = 10 ** (PEAK / 20)
        mix = np.where(np.abs(mix) > 0.7 * top, np.sign(mix) * (0.7 * top + 0.3 * top * np.tanh((np.abs(mix) - 0.7 * top) / (0.3 * top))), mix)
    data = (np.clip(mix, -1, 1).T * 32767).astype("<i2")
    with wave.open(out, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes(data.tobytes())
    print("%.2f s, %.1f LUFS, peak %.1f dB" % (N / RATE, loudness(mix), 20 * np.log10(np.abs(mix).max())))
    ends = [f for _, f in SHOTS[1:]] + [FRAMES + 1]
    for (name, first), end in zip(SHOTS, ends):
        part = mix[:, int(sec(first) * RATE):int(sec(end) * RATE)]
        print("  shot %-3s frames %3d-%3d  %6.1f dB" % (name, first, end - 1, 20 * np.log10(np.sqrt(np.mean(part ** 2)))))
    # short-term loudness (3 s) at the quiet start, the pass and the hit
    for name, f in (("start", 1), ("pass", 95), ("hit", HIT)):
        i = int(sec(f) * RATE)
        print("  3 s from the %-5s %6.1f LUFS" % (name, loudness(mix, max(0, i - RATE // 2), max(0, i - RATE // 2) + 3 * RATE)))
