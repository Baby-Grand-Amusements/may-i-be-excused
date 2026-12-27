"""Every sound that is not a voice, made from noise and arithmetic.  usage: foley.py OUT_DIR"""
import sys, os, subprocess, numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; TAU = 2 * np.pi
R = np.random.default_rng(1936)
T = lambda s: np.arange(int(s * SR)) / SR
def filt(x, k, f, o=2): return sosfilt(butter(o, np.array(f) / (SR / 2), k, output='sos'), x)
def noise(s): return R.normal(size=int(s * SR))
def env(n, a, d, curve=1.): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-5)) * np.exp(-np.maximum(0, t - a) / d) ** curve
def modes(s, fs, ds, gs): t = T(s); return sum(g * np.sin(TAU * f * t + R.random() * 6) * np.exp(-t / d) for f, d, g in zip(fs, ds, gs))
def place(buf, x, at):
    i = int(at * SR); n = min(len(x), len(buf) - i)
    if n > 0: buf[i:i + n] += x[:n]
def smooth(n, hz, lo=0., hi=1.):   # slow random curve
    k = max(4, int(n / SR * hz) + 4); p = R.random(k); x = np.linspace(0, k - 3.001, n); i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f)
    return lo + (hi - lo) * (p[i] * (1 - f) + p[i + 1] * f)
def room(x, wet=.25, secs=1.2, dark=2600):
    n = int(secs * SR); ir = filt(R.normal(size=n) * np.exp(-np.arange(n) / (secs * SR / 5)), 'low', dark); ir /= np.sqrt((ir ** 2).sum())
    return np.pad(x, (0, n // 2)) + wet * fftconvolve(x, ir)[:len(x) + n // 2]
def loop(x, fade=.5):              # crossfade the tail into the head so it repeats without a seam
    n = int(fade * SR); w = np.linspace(0, 1, n) ** .5; y = x[:-n].copy(); y[:n] = x[:n] * w + x[-n:] * w[::-1]; return y
def phase(f): return np.cumsum(np.broadcast_to(f, f.shape)) / SR * TAU
def voice(f0, formants, breath=.1):  # a throat
    src = 2 * ((phase(f0) / TAU) % 1) - 1; src = src + breath * R.normal(size=len(f0)); return sum(g * filt(src, 'band', [f * .86, f * 1.14], 1) for f, g in formants)

def clink(k):
    f = R.uniform(2100, 3300); x = modes(.5, f * np.array([1, 1.51, 2.18, 2.93, 3.7]), R.uniform(.03, .11, 5), [1, .7, .5, .3, .2])
    x[:200] += filt(noise(.01), 'high', 2000)[:200] * .5
    return room(x * .5, .12, .5, 5000)
def scrape(k):                      # fork, dragged
    s = R.uniform(.28, .6); n = int(s * SR); f = smooth(n, 9, 2300, 3500) + 160 * np.sin(phase(smooth(n, 6, 40, 70)))
    stick = np.maximum(0, np.sin(phase(smooth(n, 8, 60, 130)))) ** 3
    x = (np.sin(phase(f)) + .5 * np.sin(phase(f * 1.52))) * stick * .5 + filt(noise(s)[:n], 'band', [2600, 7000]) * .30 * smooth(n, 14)
    return room(x * np.hanning(n) ** .6, .12, .5, 5000)
def chew(k):
    x = np.zeros(int(.95 * SR))
    for i in range(3):
        n = int(R.uniform(.10, .17) * SR); c = smooth(n, 60) ** 3
        q = filt(R.normal(size=n), 'band', [280, 1500]) * c * np.hanning(n); f = np.linspace(R.uniform(500, 800), R.uniform(180, 300), n)
        place(x, q * 2.4 + .22 * np.sin(phase(f)) * np.hanning(n) * c, .04 + i * R.uniform(.24, .29))
    return x
def gulp(k):
    n = int(.42 * SR); f = np.concatenate([np.linspace(130, 330, n // 3), np.linspace(330, 85, n - n // 3)])
    return np.sin(phase(f)) * np.hanning(n) ** 2 + filt(noise(.42)[:n], 'band', [300, 900]) * np.hanning(n) ** 3 * .5
def spit(k): n = int(.4 * SR); x = filt(noise(.4), 'band', [900, 5200]) * env(n, .015, .05); place(x, filt(noise(.12), 'low', 500) * env(int(.12 * SR), .002, .03) * 3, .22); return x
def knock(k):
    x = np.zeros(int(1.3 * SR))
    for at, g in [(0, 1), (.34, 1.1)]:
        n = int(.35 * SR); place(x, g * (modes(.35, [92, 171, 263, 410, 655], [.07, .05, .04, .025, .012], [1, .8, .6, .4, .3]) + filt(noise(.35), 'low', 900) * env(n, .001, .008) * 1.5), at)
    return room(x, .22, 1)
def saw(k):                          # knife through old leather, loops while you work
    s = 2.4; n = int(s * SR); t = T(s); st = np.abs(np.sin(np.pi * t / .30)) ** .8
    x = filt(noise(s), 'band', [700, 3600]) * st * (.4 + .6 * (np.sin(phase(smooth(n, 5, 95, 150))) > .2)) + filt(noise(s), 'low', 260) * st * 1.6
    f = 210 + 60 * st; x += .20 * np.sign(np.sin(phase(f + smooth(n, 20, -30, 30)))) * st ** 4
    return loop(filt(x, 'low', 5200), .2)
def strain(k):                       # chair wood complaining; pitch is raised by the game
    s = 3.; n = int(s * SR); f = smooth(n, 5, 80, 150); p = (phase(f) / TAU) % 1; x = np.where(p < .06, 1., 0) * smooth(n, 7) ** 1.5
    return loop(sum(g * filt(x, 'band', [c * .93, c * 1.07], 1) for c, g in [(420, 3), (910, 3.4), (1540, 2.4), (2350, 1.4)]), .4)
def squeal(k):
    n = int(1.15 * SR); f = np.concatenate([np.linspace(640, 1480, n // 3), np.linspace(1480, 900, n - n // 3)]) + smooth(n, 40, -70, 70); p = (phase(f) / TAU) % 1
    x = (2 * p - 1) * (.6 + .4 * np.sin(phase(smooth(n, 12, 40, 90)))); return room(sum(g * filt(x, 'band', [c * .9, c * 1.1], 1) for c, g in [(1100, 1), (2200, .9), (3500, .7)]) * np.hanning(n) ** .4, .4, 1.4)
def snap(k): n = int(.7 * SR); x = filt(noise(.7), 'band', [500, 6000]) * env(n, .0005, .018) * 2 + modes(.7, [140, 236, 377], [.08, .05, .03], [1, .7, .4]); place(x, modes(.4, [2400, 3650, 5100], [.09, .06, .04], [.3, .25, .15]), .16); return room(x, .3, .9)
def thud(k): n = int(1.2 * SR); return room(np.sin(phase(np.linspace(95, 34, n))) * env(n, .002, .22) + filt(noise(1.2), 'low', 500) * env(n, .001, .03), .3, 1.2)
def clock(k):
    x = np.zeros(2 * SR)
    for at, f in [(0, 1), (1, .84)]: place(x, modes(.12, np.array([1250, 2380, 3900]) * f, [.012, .009, .006], [1, .8, .5]) + .5 * modes(.12, [310 * f], [.02], [1]), at)
    return x
def chime(k): return room(modes(5, [196, 392.7, 589, 743, 1066, 1490], [1.7, 1.2, .8, .6, .4, .2], [1, .7, .45, .5, .25, .15]), .4, 2.6)
def scrapechair(k): n = int(.9 * SR); f = smooth(n, 6, 62, 120); p = (phase(f) / TAU) % 1; x = np.where(p < .1, 1., 0); return room(sum(filt(x, 'band', [c * .9, c * 1.1], 1) * g for c, g in [(230, 3), (520, 3), (1150, 1.7)]) * np.hanning(n) ** .5 + filt(noise(.9), 'low', 700) * np.hanning(n) * .4, .3, 1.2)
def bare(k): n = int(.32 * SR); return room(filt(noise(.32), 'low', 420) * env(n, .004, .035) * 2.4 + filt(noise(.32), 'band', [900, 3200]) * env(n, .012, .03) * .28, .25, .9)
def shoe(k): n = int(.4 * SR); x = modes(.4, np.array([118, 214, 345]) * R.uniform(.9, 1.1), [.05, .04, .02], [1, .7, .5]) + filt(noise(.4), 'band', [300, 1800]) * env(n, .001, .012); return room(x, .3, 1.1)
def creak(k): n = int(R.uniform(.7, 1.2) * SR); f = smooth(n, 5, 35, 95); x = np.where((phase(f) / TAU) % 1 < .05, 1., 0); return room(sum(filt(x, 'band', [c * .94, c * 1.06], 1) * g for c, g in [(330, 3), (760, 3), (1400, 2)]) * np.hanning(n), .35, 1.3)
def breath(k):
    x = np.zeros(int(3.9 * SR))
    for at, d, lo, hi, g in [(.05, 1.35, 500, 2300, .8), (1.75, 1.9, 260, 1300, 1.15)]:
        n = int(d * SR); q = filt(R.normal(size=n), 'band', [lo, hi]) * np.hanning(n) ** .8; f = smooth(n, 6, 38, 60)
        q += filt(np.where((phase(f) / TAU) % 1 < .12, 1., 0) * smooth(n, 9), 'band', [200, 900]) * np.hanning(n) * .55; place(x, q * g, at)
    return x
def dogloop(k):
    s = 4.; x = np.zeros(int(s * SR))
    for i in range(9):
        n = int(R.uniform(.24, .36) * SR); f = smooth(n, 8, 58, 92); q = voice(f, [(430, 1.2), (950, .9), (2200, .3)], .6) * np.hanning(n) * (.6 + .4 * np.sin(phase(np.full(n, 31.)))); place(x, q * R.uniform(.6, 1), .06 + i * .43 + R.uniform(-.04, .04))
    return loop(x, .3)
def growl(k): n = int(1.9 * SR); f = smooth(n, 5, 46, 68); return room(np.tanh(3 * voice(f, [(260, 1.5), (640, 1.2), (1500, .5)], .8)) * (.55 + .45 * np.sin(phase(smooth(n, 5, 22, 34)))) * np.hanning(n) ** .5, .2, .8)
def bite(k): n = int(.9 * SR); f = np.linspace(330, 120, n) + smooth(n, 30, -50, 50); x = np.tanh(5 * voice(f, [(700, 1.4), (1400, 1.4), (2700, .9)], 1.2)) * env(n, .004, .32); place(x, clack(.0), .03); place(x, clack(0), .17); return room(x, .3, .9)
def clack(k): return modes(.1, [1100, 2050, 3300], [.012, .01, .006], [2, 1.6, 1])
def scuttle(k):
    x = np.zeros(int(1.25 * SR)); at = .02
    for i in range(15): place(x, modes(.06, np.array([1700, 2900]) * R.uniform(.8, 1.2), [.008, .006], [.5, .4]) + .7 * modes(.06, [150], [.02], [1]), at); at += R.uniform(.045, .09)
    return room(x, .2, .7)
def eat(k):
    x = np.zeros(int(2.6 * SR))
    for i in range(13): place(x, chew(0)[:int(.3 * SR)] * R.uniform(.7, 1.3), .05 + i * R.uniform(.15, .19))
    n = len(x); return x + voice(smooth(n, 5, 60, 95), [(400, .6), (900, .5)], .6) * smooth(n, 4) ** 2
def snuff(k): n = int(.5 * SR); return filt(noise(.5), 'band', [180, 1900]) * env(n, .02, .07) * 1.5 + filt(noise(.5), 'high', 4000) * env(n, .05, .10) * .25
def match(k): n = int(1.5 * SR); x = filt(noise(1.5), 'band', [1500, 8000]) * env(n, .07, .12); x += filt(noise(1.5), 'band', [500, 3500]) * np.minimum(1, T(1.5) / .15) * np.exp(-T(1.5) / .5) * .4 * smooth(n, 25, .3, 1); return x
def heart(k): x = np.zeros(int(1. * SR)); [place(x, np.sin(phase(np.linspace(72, 38, int(.22 * SR)))) * env(int(.22 * SR), .006, .06) * g, a) for a, g in [(0, 1), (.24, .7)]]; return x
def sting(k):                        # strings that all scream at once
    s = 2.5; n = int(s * SR); x = np.zeros(n); t = T(s)
    for i, st in enumerate([0, 1, 6, 7, 13, 14, 18, 25, 26]):
        f = [310, 262][k] * 2 ** (st / 12) * (1 + .012 * np.sin(TAU * R.uniform(6, 9) * t + i)) * (1 + [.25, -.12][k] * np.exp(-t / .12)); x += (2 * ((phase(f) / TAU + R.random()) % 1) - 1) * R.uniform(.6, 1)
    x = filt(x, 'band', [380, 7000]) * env(n, .004, .55) * .35; x += np.tanh(4 * np.sin(phase(np.linspace(88, 30, n)))) * env(n, .002, .5) * 1.3 + filt(noise(s), 'low', 2500) * env(n, .001, .05) * 1.4
    return room(np.tanh(x * 1.3), .35, 2)
def swell(k): n = int(2.4 * SR); t = T(2.4); x = sum((2 * ((phase(np.full(n, f)) / TAU) % 1) - 1) for f in [110, 116.5, 164.8, 174.6, 233, 247]); return filt(x, 'low', 1800) * (t / 2.4) ** 4 + filt(noise(2.4), 'band', [400, 3000]) * (t / 2.4) ** 6 * 1.4
def thunder(k): s = 6.5; n = int(s * SR); return filt(noise(s), 'low', 220) * env(n, [.05, .5][k], 1.9) * smooth(n, 6, .25, 1) * 3 + filt(noise(s), 'low', 1300) * env(n, .003, .16) * [.9, .1][k]
def door(k): x = np.zeros(int(3 * SR)); [place(x, creak(0) * .8, a) for a in (0, .55, 1.1, 1.5)]; place(x, modes(.3, [420, 980, 1720], [.05, .03, .02], [1, .7, .4]), .02); return x
def rain(k): s = 9.; n = int(s * SR); return loop(filt(noise(s), 'band', [350, 5200], 1) * smooth(n, 1.2, .55, 1) * .5 + filt(noise(s), 'low', 180) * smooth(n, .6, .2, 1) * 1.3, 1.2)
def drone(k):                        # the house
    s = 26.; n = int(s * SR); t = T(s); x = np.zeros(n)
    for f, g in [(36.7, 1), (55, .7), (55.6, .6), (73.8, .4), (110.7, .22), (117.4, .15), (155.9, .10), (220.9, .05)]: x += g * np.sin(TAU * f * t + 1.5 * np.sin(TAU * R.uniform(.04, .1) * t)) * smooth(n, .35, .25, 1)
    x += filt(noise(s), 'band', [90, 420]) * smooth(n, .4) * .5; x += voice(np.full(n, 98.) + smooth(n, .8, -2, 2), [(330, .5), (760, .3)], .2) * smooth(n, .25) ** 4 * .35
    return loop(x, 4)

# ---- the gramophone ----------------------------------------------------------
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def pluck(m, s, g=1.):               # a music-box comb with a tired spring
    f = hz(m); return g * modes(s, [f, f * 2.003, f * 3.01, f * 5.4], [s * .34, s * .2, s * .1, .04], [1, .38, .16, .12])
def waltz(k):
    beat = .60; bars = [('Am', [45, 57, 60, 64]), ('Am', [45, 57, 60, 64]), ('Dm', [50, 57, 62, 65]), ('Am', [45, 57, 60, 64]), ('F', [41, 57, 60, 65]), ('Dm', [38, 57, 62, 65]), ('E', [40, 56, 59, 64]), ('E', [40, 56, 62, 64]),
        ('Am', [45, 57, 60, 64]), ('C', [48, 55, 60, 64]), ('Dm', [50, 57, 62, 65]), ('Bb', [46, 58, 62, 65]), ('Am', [45, 57, 60, 64]), ('E', [40, 56, 59, 62]), ('Am', [45, 57, 60, 64]), ('Am', [45, 57, 60, 63])]
    tune = [(76, 2), (72, 1), (69, 2), (71, 1), (74, 2), (77, 1), (76, 3), (72, 1), (69, 1), (65, 1), (74, 2), (72, 1), (71, 2), (68, 1), (71, 3),
            (76, 2), (72, 1), (79, 2), (76, 1), (77, 1), (76, 1), (74, 1), (70, 2), (77, 1), (76, 2), (72, 1), (71, 1), (68, 1), (71, 1), (69, 3), (69, 2), (75, 1)]
    total = len(bars) * 3 * beat; x = np.zeros(int((total + 3) * SR)); t0 = 0
    for b, (_, c) in enumerate(bars):
        at = b * 3 * beat; place(x, pluck(c[0], 1.8, .75), at)
        for q in (1, 2): [place(x, pluck(m, .7, .26), at + q * beat + R.uniform(0, .018)) for m in c[1:]]
    for m, d in tune: j = t0 + R.uniform(0, .022); place(x, pluck(m, 2.2, .8), j); place(x, pluck(m + 12, 1.4, .22), j); t0 += d * beat
    n = int(total * SR); y = x[:n]; y[:len(x) - n] += x[n:]
    i = np.arange(n); warp = 95 * np.sin(TAU * i / n * round(total / .77)) + 170 * np.sin(TAU * i / n * 7); y = np.interp((i + warp) % n, i, y)      # warped record
    y = filt(np.concatenate([y, y]), 'band', [260, 3400], 2)[n:]; y = np.tanh(y * 1.6)
    hiss = filt(noise(total + .1)[:n], 'band', [900, 6000]) * .022; pop = np.zeros(n); at = R.integers(0, n - 200, 150); pop[at] = R.uniform(-1, 1, 150) * .9
    return y + hiss + filt(pop, 'band', [700, 5000]) * .8
def hum(k):                          # Grandmother's lullaby: the waltz, slower, with nobody's mouth open
    notes = [(64, 1.5), (60, .75), (57, 1.5), (59, .75), (62, 1.5), (65, .75), (64, 2.2), (60, .75), (57, .75), (53, .75), (62, 1.4), (60, .7), (59, 1.5), (56, .75), (59, 2.4)]
    f = np.concatenate([np.full(int(d * SR), hz(m - 5)) for m, d in notes]); g = np.concatenate([np.minimum(1, np.minimum(np.arange(int(d * SR)), np.arange(int(d * SR))[::-1]) / (.09 * SR)) * .85 + .15 for _, d in notes]); n = len(f)
    f = sosfilt(butter(2, 5 / (SR / 2), 'low', output='sos'), f - f[0]) + f[0]; f = f * (1 + .012 * np.sin(TAU * 5.1 * np.arange(n) / SR) * smooth(n, 1)) * smooth(n, 3, .985, 1.012)
    x = voice(f, [(270, 1.6), (900, .22), (2300, .08)], .16) * g * smooth(n, 4, .7, 1); return room(loop(x, .3), .3, 1.6)[:n - int(.3 * SR)]

SFX = {}
for name, fn, count in [('clink', clink, 5), ('scrape', scrape, 6), ('chew', chew, 3), ('bare', bare, 3), ('shoe', shoe, 3), ('creak', creak, 4), ('sting', sting, 2), ('thunder', thunder, 2)]:
    for i in range(count): SFX[f'{name}{i + 1}'] = (fn, i, 96)
for name, fn in dict(gulp=gulp, spit=spit, knock=knock, saw=saw, strain=strain, squeal=squeal, snap=snap, thud=thud, clock=clock, chime=chime, chair=scrapechair, breath=breath, dog=dogloop, growl=growl, bite=bite, scuttle=scuttle, eat=eat, snuff=snuff, match=match, heart=heart, swell=swell, door=door, rain=rain, drone=drone, waltz=waltz, hum=hum).items():
    SFX[name] = (fn, 0, 64 if name in ('drone', 'rain') else 96)

def make(a):
    global R
    out, name = a; fn, i, rate = SFX[name]; R = np.random.default_rng(abs(hash_(name)))
    x = fn(i); x = x / np.abs(x).max() * .9
    ext = 'wav' if name in ('saw', 'strain', 'dog', 'rain', 'drone') else 'mp3'      # short loops must not pick up mp3 padding
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-'] + (['-ar', '8000' if name == 'drone' else '22050', '-c:a', 'pcm_s16le'] if ext == 'wav' else ['-b:a', f'{rate}k']) + [f'{out}/{name}.{ext}']
    subprocess.run(cmd, input=x.astype(np.float32).tobytes(), check=True); return f'{name} {len(x) / SR:.2f}s'
def hash_(s):
    h = 5381
    for c in s: h = (h * 33 + ord(c)) & 0x7fffffff
    return h
if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    with ProcessPoolExecutor(4) as p: print(' | '.join(p.map(make, [(sys.argv[1], n) for n in SFX])))
