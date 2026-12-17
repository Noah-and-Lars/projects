# The spoken lines, synthesised offline with Piper (free neural text-to-speech; the voice models are public
# downloads from the rhasspy/piper-voices collection and are NOT kept in this repository).
#   pip install piper-tts numpy
#   python3 tools/voices.py <folder with the .onnx voice models>
# Writes out/voice/<id>.wav (48 kHz mono) and out/voice/lines.json (how long each line really is).
# Each line is made to fit its time window from src/timeline.js by speaking a little faster if needed.
# The whisper is the same kind of voice with its pitch removed (only breath noise shaped by the words).
import json, os, re, subprocess, sys, wave
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICES = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'voices')
OUT = os.path.join(ROOT, 'out', 'voice')
os.makedirs(OUT, exist_ok=True)

# id: (voice model, what is said (spelled for the speech engine), slowest pace, extra)
CAST = {
    'radio1': ('en_US-norman-medium', 'Bright Harvest reminds you. After the horn, nobody is outside.', 1.0, {}),
    'mom': ('en_US-hfc_female-medium', "Honey, I'm outside. Open the door. It's cold.", 1.02, {}),
    'door': ('en_US-hfc_female-medium', 'You never let me in anymore.', 1.3, {'pitch': 0.84}),      # the same voice, slower and lower: wrong
    'radio2': ('en_US-norman-medium', 'If a loved one knocks after the horn, remember. You have already said goodbye.', 1.0, {}),
    'whisper': ('en_US-lessac-high', "I'm already inside.", 1.25, {'whisper': True}),
}

def windows():
    src = open(os.path.join(ROOT, 'src', 'timeline.js')).read()
    w = {}
    for m in re.finditer(r"\{ id: '(\w+)', who: '[^']*', t: ([\d.]+), end: ([\d.]+)", src):
        w[m.group(1)] = float(m.group(3)) - float(m.group(2))
    return w

def read(path):
    with wave.open(path) as f:
        sr = f.getframerate()
        x = np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32) / 32768
    return x, sr

def trim(x, sr, thr=0.012):
    idx = np.where(np.abs(x) > thr)[0]
    if not len(idx): return x
    return x[max(0, idx[0] - int(0.02 * sr)): min(len(x), idx[-1] + int(0.06 * sr))]

def speak(model, text, scale):
    tmp = os.path.join(OUT, '_tmp.wav')
    subprocess.run([sys.executable, '-m', 'piper', '-m', os.path.join(VOICES, model + '.onnx'), '-f', tmp,
                    '--length-scale', str(scale), '--sentence-silence', '0.16'], input=text.encode(), check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    x, sr = read(tmp); os.remove(tmp)
    return trim(x, sr), sr

def resample(x, sr, to):
    n = int(len(x) * to / sr)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)

def whisperise(x, sr):
    # keep the loudness shape of each frequency band over time, replace the voice itself with noise
    n, hop = 1024, 128
    win = np.hanning(n).astype(np.float32)
    pad = np.concatenate([np.zeros(n, np.float32), x, np.zeros(n, np.float32)])
    frames = 1 + (len(pad) - n) // hop
    out = np.zeros(len(pad), np.float32); norm = np.zeros(len(pad), np.float32)
    rng = np.random.default_rng(7)
    for i in range(frames):
        seg = pad[i * hop: i * hop + n] * win
        mag = np.abs(np.fft.rfft(seg))
        # smooth away the pitch harmonics (a whisper has none)
        k = 9; mag = np.convolve(mag, np.ones(k) / k, mode='same')
        ph = rng.uniform(0, 2 * np.pi, len(mag))
        y = np.fft.irfft(mag * np.exp(1j * ph)).astype(np.float32) * win
        out[i * hop: i * hop + n] += y; norm[i * hop: i * hop + n] += win * win
    y = out / np.maximum(norm, 1e-3)
    y = y[n: n + len(x)]
    # breathier: lift the top, drop the rumble
    spec = np.fft.rfft(y); f = np.fft.rfftfreq(len(y), 1 / sr)
    spec *= np.clip(f / 500, 0.05, 1) * (1 + np.clip((f - 1500) / 3000, 0, 1.2))
    y = np.fft.irfft(spec, len(y)).astype(np.float32)
    return y / (np.max(np.abs(y)) + 1e-6) * 0.6

W = windows()
info = {}
for lid, (model, text, pace, extra) in CAST.items():
    room = W[lid]
    pitch = extra.get('pitch', 1.0)
    scale = pace
    for _ in range(6):
        x, sr = speak(model, text, scale)
        dur = len(x) / sr / pitch            # lowering the pitch (playing slower) also makes it longer
        if dur <= room or scale <= 0.72: break
        scale = max(0.72, scale * room / dur * 0.98)
    if extra.get('whisper'): x = whisperise(x, sr)
    y = resample(x, sr * pitch, 48000)       # pitch < 1: plays lower and slower
    y = y / (np.max(np.abs(y)) + 1e-6) * 0.8
    with wave.open(os.path.join(OUT, lid + '.wav'), 'w') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(48000)
        f.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes())
    info[lid] = {'seconds': round(len(y) / 48000, 3), 'window': round(room, 3), 'pace': round(scale, 3)}
    print(f"{lid:8s} {info[lid]['seconds']:.2f} s in a {room:.2f} s window (pace {scale:.2f})")
json.dump(info, open(os.path.join(OUT, 'lines.json'), 'w'), indent=1)
