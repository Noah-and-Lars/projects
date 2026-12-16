"""Makes the sound-effects bed of the video: rain, engine start, engine, tyres on the wet road.

Everything is calculated here, no recordings are used, so there is nothing to credit. The song is
not in it (it is added on Instagram), so the bed is kept quiet: about -21 LUFS. It loops: the
last moment runs on into the first, like the picture.

Needs numpy. Blender brings a Python that has it:
    <blender folder>/5.2/python/bin/python.exe make_sound.py <output.wav>

Times follow the beat grid of blender/shots.py: change BPM here when it changes there.
"""
import sys
import wave

import numpy as np

BPM = 80.0
BEATS = 32
RATE = 48000
LOUDNESS = -21.0               # LUFS, whole bed
PEAK = -2.0                    # dB, never louder than this

BEAT = 60.0 / BPM
N = int(round(BEATS * BEAT * RATE))
T = np.arange(N) / RATE
FREQ = np.fft.rfftfreq(N, 1.0 / RATE)
rng = np.random.default_rng(8)


def at(beat):
    return beat * BEAT


def line(*points):
    """A curve through (beat, value) points."""
    return np.interp(T, [at(b) for b, _ in points], [v for _, v in points])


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


def drops(per_second, lo, hi, length):
    """Single drops hitting something: many tiny clicks, each with its own loudness."""
    hits = np.zeros(N)
    n = int(per_second * N / RATE)
    np.add.at(hits, rng.integers(0, N, n), rng.exponential(1.0, n) ** 1.5 * rng.choice([-1, 1], n))
    tail = np.zeros(N)
    k = int(length * 6 * RATE)
    tail[:k] = np.exp(-np.arange(k) / (length * RATE)) * rng.normal(0, 1, k)
    return unit(shaped(np.fft.irfft(np.fft.rfft(hits) * np.fft.rfft(tail), N), band(lo, hi)))


def rain_outside(stereo):
    return unit(0.8 * unit(shaped(noise(), band(700, 9000, 1))) + 0.6 * drops(900, 1500, 9000, 0.002) + 0.25 * stereo)


def rain_on_roof():
    """The same rain heard from inside the hall: dull, with a few heavy drips."""
    return unit(unit(shaped(noise(), band(120, 900, 2))) + 0.35 * drops(60, 300, 2500, 0.006))


def engine(rpm, load):
    """A V8: eight uneven firing pulses every two turns, rung through a few exhaust resonances."""
    turns = np.cumsum(rpm / 60.0) / RATE
    cycle = (turns / 2.0) % 1.0                       # one full working cycle = two turns
    strength = np.array([1.0, 0.45, 0.85, 0.60, 0.40, 1.0, 0.70, 0.50])
    shift = np.array([0.0, 0.10, -0.07, 0.08, -0.05, -0.09, 0.06, -0.04])
    out = np.zeros(N)
    for k in range(8):
        d = (cycle - (k / 8.0 + shift[k] / 8.0)) % 1.0
        t = d * 120.0 / rpm                           # seconds since this cylinder fired
        wobble = 1.0 + 0.30 * shaped(noise(), low(45)) * np.sqrt(RATE / 90.0)      # no two bangs alike
        out += strength[k] * wobble * (np.exp(-t / 0.0016) - 0.55 * np.exp(-t / 0.0042))
    out = np.tanh(1.6 * out / np.std(out))            # the exhaust overdrives: many overtones, a growl
    out *= 1.0 + 0.10 * shaped(noise(), low(18)) * np.sqrt(RATE / 36.0)      # never perfectly even
    rough = noise() * np.clip(out, 0.0, None)         # gas noise on every pulse
    body = lambda f: (0.25 + 1.0 / (1 + ((f - 85) / 45) ** 2) + 0.8 / (1 + ((f - 210) / 90) ** 2)
                      + 0.45 / (1 + ((f - 520) / 220) ** 2)) * high(32)(f)
    dull = shaped(out, lambda f: body(f) * low(700)(f))
    bright = shaped(out + 0.5 * rough, lambda f: body(f) * band(250, 4200, 1)(f))
    return dull / np.std(dull) + load * bright / np.std(bright)


def place(sound, start, total=None):
    """Puts a short sound at a time (seconds)."""
    out = np.zeros(N)
    i = int(start * RATE)
    k = min(len(sound), N - i)
    out[i:i + k] = sound[:k]
    return out


def click(f, length, seconds=0.25):
    t = np.arange(int(seconds * RATE)) / RATE
    return np.sin(2 * np.pi * f * t) * np.exp(-t / length) + 0.5 * rng.normal(0, 1, len(t)) * np.exp(-t / (length * 0.25))


def echo(sound, seconds, amount, cut):
    """The hall: a soft tail behind a sound."""
    k = int(seconds * 4 * RATE)
    tail = np.zeros(N)
    tail[:k] = rng.normal(0, 1, k) * np.exp(-np.arange(k) / (seconds * RATE))
    tail = shaped(tail, low(cut))
    tail /= np.sqrt(np.sum(tail ** 2))
    return sound + amount * np.fft.irfft(np.fft.rfft(sound) * np.fft.rfft(tail), N)


def cut_level(*points):
    """A loudness that jumps at the cuts, over 20 ms, so nothing clicks. points: (from beat, value)."""
    return line(*[p for i, (b, v) in enumerate(points)
                  for p in (([(b - 0.013, points[i - 1][1])] if i else []) + [(b + 0.013, v)])])


def build():
    # where we are: inside the hall until beat 12, outside until beat 29, inside again
    inside = cut_level((0, 1.0), (12, 0.0), (29, 1.0))
    outside = 1.0 - inside
    common = unit(shaped(noise(), band(400, 5000, 1)))
    left = 0.055 * inside * rain_on_roof() + 0.085 * outside * rain_outside(common)
    right = 0.055 * inside * rain_on_roof() + 0.085 * outside * rain_outside(common)
    room = 0.030 * unit(shaped(noise(), band(30, 130, 2))) * inside                 # the hall's own hum
    middle = room

    # lamps: a relay click for the flicker and one for "on", one for "off"
    for beat, loud in ((1.5, 0.05), (2.0, 0.09), (30.5, 0.06)):
        middle = middle + echo(place(click(1700, 0.006), at(beat)), 0.35, 0.8, 4000) * loud

    # engine: starter from beat 2.25, fires at 3.1, flares and settles; waits outside; pulls away
    starter = np.sin(2 * np.pi * np.cumsum(line((0, 150), (2.25, 150), (2.4, 235), (3.1, 265), (3.3, 90), (32, 90))) / RATE)
    starter = unit(shaped(np.sign(starter) * (1 + 0.6 * np.sin(2 * np.pi * 9.5 * T)), band(150, 2600, 1)))
    starter *= line((0, 0), (2.25, 0), (2.32, 1), (3.1, 1), (3.22, 0), (32, 0))
    rpm = line((0, 700), (3.05, 350), (3.45, 2300), (4.1, 1500), (5.2, 900), (11.97, 820), (12, 900), (14, 900), (15, 780),
               (15.97, 780), (16, 3300), (19.97, 4700), (20, 4000), (23.97, 5400), (24, 4300), (29, 6400), (29.03, 820), (30.5, 820),
               (30.9, 250), (32, 250)) * (1.0 + 0.012 * shaped(noise(), low(3)) * np.sqrt(RATE / 6.0))
    load = line((0, 0.15), (3.1, 0.9), (4.2, 0.35), (5.5, 0.12), (15.9, 0.12), (16, 0.8), (28.9, 1.0), (29.05, 0.1), (32, 0.1))
    motor = engine(np.maximum(rpm, 200.0), load)
    heard = line((0, 0), (3.05, 0), (3.2, 0.9), (3.6, 1.0), (5.2, 0.55), (6, 0.45), (11.98, 0.40), (12.02, 0.45), (15.98, 0.42),
                 (16.02, 0.95), (19.98, 1.0), (20.02, 0.75), (23.98, 0.85), (24.02, 0.95), (25.0, 0.62), (26.5, 0.30), (28.0, 0.15),
                 (28.97, 0.09), (29.02, 0.42), (30.5, 0.42), (30.75, 0.0), (32, 0.0))
    motor = motor * heard
    far = line((0, 0), (24.0, 0), (26.0, 0.7), (29.0, 1.0), (29.02, 0), (32, 0))      # driving away: the treble goes first
    motor = motor * (1 - far) + shaped(motor, low(420)) * far
    middle = middle + 0.050 * echo(motor * inside, 0.45, 0.7, 1800) + 0.060 * motor * outside
    middle = middle + 0.035 * echo(starter, 0.35, 0.6, 2500)

    # tyres on the wet road: a slow crunch in shot 3, a broad hiss while driving
    roll = unit(shaped(noise(), band(200, 2400, 1))) * (0.55 + 0.45 * np.clip(unit(shaped(noise(), low(14))), -1, 2))
    middle = middle + 0.028 * roll * cut_level((0, 0), (12, 1), (15, 0))
    squeak = np.sin(2 * np.pi * np.cumsum(line((0, 1950), (14, 1950), (15, 1780), (32, 1780))) / RATE)
    middle = middle + 0.0045 * squeak * line((0, 0), (14.15, 0), (14.45, 1), (14.9, 0.7), (15, 0), (32, 0))
    driving = line((0, 0), (15.98, 0), (16.02, 1.0), (23.98, 1.0), (24.02, 1.1), (25.2, 0.6), (27, 0.22), (28.97, 0.08), (29.02, 0), (32, 0))
    hiss_l, hiss_r = (unit(shaped(noise(), band(900, 7500, 1)) + 0.7 * shaped(noise(), band(150, 600, 1))) for _ in "lr")
    left, right = left + 0.085 * driving * hiss_l, right + 0.085 * driving * hiss_r

    # the engine ticks as it cools in the dark, right up to the loop
    for beat in (30.95, 31.25, 31.72):
        middle = middle + echo(place(click(3100, 0.004), at(beat)), 0.3, 0.6, 5000) * 0.016
    return np.stack([left + middle, right + middle])


def loudness(x):
    """Integrated loudness in LUFS (ITU-R BS.1770: K weighting, 400 ms blocks, both gates)."""
    def biquad(b, a):
        z = np.exp(-2j * np.pi * FREQ / RATE)
        return (b[0] + b[1] * z + b[2] * z ** 2) / (1 + a[0] * z + a[1] * z ** 2)
    k = (biquad((1.53512485958697, -2.69169618940638, 1.19839281085285), (-1.69065929318241, 0.73248077421585))
         * biquad((1.0, -2.0, 1.0), (-1.99004745483398, 0.99007225036621)))
    y = np.fft.irfft(np.fft.rfft(x, axis=1) * k, N, axis=1)
    size, hop = int(0.4 * RATE), int(0.1 * RATE)
    power = np.array([np.mean(y[:, i:i + size] ** 2, axis=1).sum() for i in range(0, N - size + 1, hop)])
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
    for a, b, name in ((0, 2, "dark hall"), (2.3, 3, "starter"), (3.2, 4, "engine fires"), (6, 12, "shot 2"), (12, 16, "shot 3"),
                       (16, 20, "shot 4a"), (20, 24, "shot 4b"), (24, 26, "shot 5 start"), (27, 29, "shot 5 end"), (29, 30.5, "shot 6"), (31, 32, "loop")):
        part = mix[:, int(at(a) * RATE):int(at(b) * RATE)]
        print("  %-13s %6.1f dB" % (name, 20 * np.log10(np.sqrt(np.mean(part ** 2)))))
