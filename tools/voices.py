"""Records every line in js/lines.js with the Kokoro speech model, then ruins it a little.
usage: voices.py KOKORO_DIR OUT_DIR [part/of]"""
import sys, json, re, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
sys.path.insert(0, os.path.dirname(sys.argv[1].rstrip('/')))
from kok import say as speak
SR = 24000
def say(*a):                           # the model leaves long silences at both ends
    x = speak(*a); w = SR // 100
    loud = np.flatnonzero(np.abs(x[:len(x) // w * w]).reshape(-1, w).max(1) > .012)
    first = np.flatnonzero(np.abs(x[:len(x) // w * w]).reshape(-1, w).max(1) > .05)[0]
    return x[max(loud[0], first - 3, 0) * w:(loud[-1] + 9) * w]
src = open(os.path.join(os.path.dirname(__file__), '../js/lines.js'), encoding='utf8').read()
LINES = json.loads(src[src.index('= {') + 2:src.rindex(';')])
rng = np.random.default_rng(7)

def filt(x, kind, f, order=2): return sosfilt(butter(order, np.array(f) / (SR / 2), kind, output='sos'), x)
def pitch(x, r):                       # lower r = deeper and slower, like a record under a thumb
    return resample_poly(x, 100, int(round(100 * r)))
def pad(x, a=.05, b=.6): return np.concatenate([np.zeros(int(a * SR)), x, np.zeros(int(b * SR))])
def wobble(x, depth, hz):              # slow pitch drift
    n = np.arange(len(x)); d = depth * SR * (1 + np.sin(2 * np.pi * hz * n / SR + rng.random() * 6)) / 2
    return np.interp(n - d, n, x)
def room(x, wet=.12, secs=.5, dark=2500):
    n = int(secs * SR); ir = rng.normal(size=n) * np.exp(-np.arange(n) / (secs * SR / 6)); ir = filt(ir, 'low', dark)
    ir /= np.sqrt((ir ** 2).sum()); y = fftconvolve(x, ir)[:len(x)]
    return x + wet * y
def layer(x, r, gain, late=0):
    y = pitch(x, r); y = np.concatenate([np.zeros(int(late * SR)), y]); n = max(len(x), len(y))
    return np.pad(x, (0, n - len(x))) + gain * np.pad(y, (0, n - len(y)))

def mother(t):
    x = pad(say(t, {'bf_emma': .55, 'bf_isabella': .45}, .74))
    x = wobble(x, .0016, 1.1)
    return room(layer(x, .74, .16, .012), .10)          # someone deeper says it with her
def father(t):
    x = pad(say(t, {'bm_lewis': .7, 'am_adam': .3}, .62))
    x = pitch(x, .86)
    return room(filt(x * 3, 'low', 420, 4), .2)          # he has no mouth
def gran(t):
    x = pad(say(t, {'bf_isabella': .45, 'bm_george': .25, 'af_nicole': .3}, .66))
    n = np.arange(len(x)); x = x * (1 - .38 * (0.5 + .5 * np.sin(2 * np.pi * (27 + 3 * np.sin(n / SR * 5)) * n / SR)))
    x = wobble(x, .003, 5.2)
    br = filt(rng.normal(size=len(x)), 'band', [900, 4200]); env = filt(np.abs(x), 'low', 14)
    return room(x + br * env * .5, .14)
def sister(t):
    x = pad(say(t, {'af_nicole': 1}, .92))
    return filt(x, 'high', 140) * 1.15                   # dry and close, right in the ear
def guest(t):
    x = pad(say(t, {'bm_george': .6, 'af_nicole': .4}, .8), .05, 1.2)
    x = pitch(x, .66)
    rev = room(x[::-1], 1.2, 1.2)[::-1]
    return room(x + .45 * rev, .5, 1.4)
def home(t):
    x = pad(say(t, {'af_bella': .7, 'af_sarah': .3}, .82, 'en-us'), .05, 1)
    return room(layer(x, .74, .10, .01), .08)

if __name__ == '__main__':
    out = sys.argv[2]; k, n = map(int, (sys.argv[3] if len(sys.argv) > 3 else '0/1').split('/'))
    os.makedirs(out, exist_ok=True)
    for i, (key, v) in enumerate(LINES.items()):
        if i % n != k: continue
        x = globals()[v[0]](v[1])
        x = np.tanh(x / np.abs(x).max() * 1.15) * .82
        rms = np.sqrt((x[np.abs(x) > .02] ** 2).mean()); x *= min(1.25, .16 / rms); x = np.clip(x, -.98, .98)
        p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '64k', f'{out}/{key}.mp3'], input=x.astype(np.float32).tobytes())
        print(key, round(len(x) / SR, 2), p.returncode, flush=True)
