"""Makes the sound-effects bed of the video: rain, engine start, the engine idling.

Everything is calculated here, no recordings are used, so there is nothing to credit. The song is
not in it (it is added on Instagram), so the bed is kept quiet: about -21 LUFS. It loops: the
last moment runs on into the first, like the picture.

Needs numpy. Blender brings a Python that has it:
    <blender folder>/5.2/python/bin/python.exe make_sound.py <output.wav>

The order of the shots, and so when each sound comes, is read from ../finish/edit.py.
"""
import os
import sys
import wave

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "finish"))
from edit import BPM, FPS, SHOTS, cuts, moment, total

RATE = 48000
LOUDNESS = -21.0               # LUFS, whole bed
PEAK = -2.0                    # dB, never louder than this

BEAT = 60.0 / BPM                # the unit of time in here: a beat of the rendered pictures (0.75 s), not of the song
END = total() / (BEAT * FPS)     # the length of the video in those beats
N = int(round(END * BEAT * RATE))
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
    # where we are: in the hall, outside in the rain, or in the car
    level = {where: cut_level(*[(place_ / (BEAT * FPS), 1.0 if SHOTS[name][4] == where else 0.0) for name, _, _, place_ in cuts()])
             for where in ("hall", "outside", "cabin")}
    hall, outside, cabin = level["hall"], level["outside"], level["cabin"]
    common = unit(shaped(noise(), band(400, 5000, 1)))
    sides = [0.055 * (hall + 0.6 * cabin) * rain_on_roof() + 0.085 * outside * rain_outside(common) for _ in "lr"]
    middle = 0.030 * unit(shaped(noise(), band(30, 130, 2))) * (hall + 0.5 * cabin)              # the hall's own hum

    # relay clicks: the headlights' flicker, on, the brake lights, the dash, all lights off
    for name, beat, loud, tail in (("open", 1.5, 0.05, 0.8), ("open", 2.0, 0.09, 0.8), ("wheel", 14.0, 0.05, 0.15),
                                   ("ignition", 18.0, 0.14, 0.15), ("out", 30.5, 0.06, 0.8)):
        middle = middle + echo(place(click(1700, 0.006), at(moment(name, beat))), 0.35, tail, 4000) * loud
    # a soft breath of air under the light that glides over the badge, strongest on its beat 16
    breath = np.exp(-((T - at(moment("badge", 16.05))) / 0.28) ** 2)
    middle = middle + 0.030 * breath * unit(shaped(noise(), band(350, 2600, 1)))
    # the needle sweeps: a thin rising and falling electric hum
    dash = moment("ignition", 18.0)
    tone = np.sin(2 * np.pi * np.cumsum(line((0, 420), (dash, 420), (dash + 0.45, 980), (dash + 0.55, 980), (dash + 1.0, 520), (END, 520))) / RATE)
    middle = middle + 0.007 * tone * line((0, 0), (dash, 0), (dash + 0.06, 1), (dash + 0.6, 1), (dash + 0.95, 0), (END, 0))

    # engine: silent until the starter right after the dash comes on; fires half a beat later, flares, then
    # idles through every shot after that until all lights go out (the car stays parked)
    fires, off = dash + 0.5, moment("out", 30.5)
    spin = np.sin(2 * np.pi * np.cumsum(line((0, 150), (dash + 0.08, 150), (dash + 0.2, 235), (fires, 270), (fires + 0.1, 90), (END, 90))) / RATE)
    starter = unit(shaped(np.sign(spin) * (1 + 0.6 * np.sin(2 * np.pi * 9.5 * T)), band(150, 2600, 1)))
    starter *= line((0, 0), (dash + 0.08, 0), (dash + 0.14, 1), (fires, 1), (fires + 0.1, 0), (END, 0))
    rpm = line((0, 700), (fires - 0.05, 350), (fires + 0.22, 2500), (fires + 0.48, 1900), (fires + 1.2, 1000), (fires + 1.9, 860), (off, 820),
               (off + 0.4, 250), (END, 250)) * (1.0 + 0.012 * shaped(noise(), low(3)) * np.sqrt(RATE / 6.0))
    load = line((0, 0.15), (fires - 0.05, 0.9), (fires + 0.48, 0.5), (fires + 1.5, 0.15), (END, 0.1))
    motor = engine(np.maximum(rpm, 200.0), load)
    motor = motor * line((0, 0), (fires - 0.05, 0), (fires + 0.05, 0.9), (fires + 0.25, 1.1), (fires + 0.48, 0.8), (fires + 0.52, 0.85),
                         (fires + 1.9, 0.60), (off, 0.60), (off + 0.25, 0.0), (END, 0.0))
    # how close the engine is heard: loudest at the rear wheel, next to the exhausts
    near = cut_level(*[(place_ / (BEAT * FPS), {"exhaust": 1.35, "wheel": 1.10, "side": 0.60, "out": 0.75}.get(name, 1.0)) for name, _, _, place_ in cuts()])
    motor = motor * near
    middle = middle + 0.050 * echo(motor * hall, 0.45, 0.7, 1800) + 0.060 * motor * outside
    middle = middle + 0.062 * shaped(motor * cabin, low(650, 1)) + 0.060 * shaped(starter, low(1900, 1))          # heard from inside: duller

    # the engine ticks as it cools in the dark, right up to the loop
    for beat in (off + share * (END - off) for share in (0.30, 0.50, 0.81)):      # spread over the dark that is left
        middle = middle + echo(place(click(3100, 0.004), at(beat)), 0.3, 0.6, 5000) * 0.016
    return np.stack([x + middle for x in sides])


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
    for name, _, count, first in cuts():
        part = mix[:, int(first / FPS * RATE):int((first + count) / FPS * RATE)]
        print("  %-9s from %5.2f s %6.1f dB" % (name, first / FPS, 20 * np.log10(np.sqrt(np.mean(part ** 2)))))
