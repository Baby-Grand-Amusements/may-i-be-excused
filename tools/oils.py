"""Turns photographs of the puppets into old oil paintings.  python3 oils.py DIR_WITH_RENDERS ASSETS_DIR"""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1:3]; rng = np.random.default_rng(7)
def box(a, r):                                   # mean over a (2r+1) square
    p = np.pad(a, ((r + 1, r), (r + 1, r)), 'edge').cumsum(0).cumsum(1); n = 2 * r + 1
    return (p[n:, n:] - p[:-n, n:] - p[n:, :-n] + p[:-n, :-n]) / n ** 2
def daub(a, r):                                  # Kuwahara filter: each pixel takes the calmest quarter around it, like a loaded brush
    h = r // 2 or 1; lum = a.mean(2); m = box(lum, h); v = box(lum ** 2, h) - m ** 2; c = np.stack([box(a[..., i], h) for i in range(3)], 2); best = None
    for dy in (-h, h):
        for dx in (-h, h):
            vv, cc = np.roll(v, (dy, dx), (0, 1)), np.roll(c, (dy, dx), (0, 1))
            if best is None: best, out = vv.copy(), cc.copy()
            else: k = vv < best; best[k] = vv[k]; out[k] = cc[k]
    return out
def noise(h, w, s): return np.asarray(Image.fromarray(rng.random((max(2, h // s), max(2, w // s))).astype('f4')).resize((w, h), Image.BICUBIC))
def cracks(h, w, n):
    im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); p = rng.random((n, 2)) * (w, h)
    for x, y in p:
        a = rng.random() * 6.3
        for _ in range(int(rng.integers(8, 34))): nx, ny = x + np.cos(a) * 4, y + np.sin(a) * 4; d.line([x, y, nx, ny], fill=int(rng.integers(60, 190))); x, y = nx, ny; a += rng.normal() * .5
    return np.asarray(im.filter(ImageFilter.GaussianBlur(.5))) / 255.
def paint(im, r, gain):
    a = np.asarray(im.convert('RGB'), 'f4') / 255; h, w = a.shape[:2]
    a = (a * gain) ** .92; a = a / (1 + .55 * a) * 1.15; a += (noise(h, w, 60)[..., None] * [.075, .058, .034] + noise(h, w, 9)[..., None] * [.028, .022, .015]) * (1 - a.mean(2, keepdims=True))
    raw = a; a = daub(a, r); a = daub(a, max(2, r // 2)) * .62 + raw * .38; g = a.mean(2, keepdims=True); a = g + (a - g) * .92
    a *= [1.05, .95, .74]; a += [.018, .012, .002]                                     # a century of varnish
    a *= 1 + (noise(h, w, 2)[..., None] - .5) * .16 + (np.sin(np.arange(w) * 2.1)[None, :, None] + np.sin(np.arange(h) * 2.1)[:, None, None]) * .012
    a *= 1 - .55 * cracks(h, w, h * w // 5200)[..., None]
    yy, xx = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]; a *= (1 - .55 * np.clip(np.hypot(xx * .85, yy * .9) - .35, 0, 1) ** 1.4)[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1'))
def eyes(im, at, look=0, r=9):                   # painted over the lids by someone who could not bear them shut
    d = ImageDraw.Draw(im)
    for x, y in at:
        d.ellipse([x - r * 1.45, y - r * .85, x + r * 1.45, y + r * .85], fill=(214, 202, 176), outline=(40, 20, 14)); d.ellipse([x - r * .7 + look, y - r * .75, x + r * .7 + look, y + r * .65], fill=(52, 60, 48)); d.ellipse([x - r * .32 + look, y - r * .38, x + r * .32 + look, y + r * .26], fill=(8, 6, 5))
    return im
W, H = 512, 640; AT = {1: [(.522, .4007), (.3538, .405)], 4: [(.6429, .3824), (.4733, .3795)], 6: [(.6427, .3917), (.4733, .3855)]}
atlas = Image.new('RGB', (1024, 640))
for i in range(8):
    im = Image.open(f'{SRC}/port{i}.png').convert('RGB')
    if i in AT: im = eyes(im, [(x * W, y * H) for x, y in AT[i]], {1: 5, 4: 0, 6: -4}[i], 11)
    if i == 7: im = Image.blend(im, im.filter(ImageFilter.GaussianBlur(9)), .35)       # the paint has not dried on this one
    atlas.paste(paint(im, 5, 1.55 if i != 5 else 2.2).resize((256, 320), Image.LANCZOS), ((i % 4) * 256, (i // 4) * 320))
atlas.save(f'{OUT}/thomases.jpg', quality=86)
fam = Image.open(f'{SRC}/fam.png').convert('RGB'); fam = np.asarray(paint(fam, 6, 1.75)).copy(); fx, fy = 494, 772
im = Image.fromarray(fam); d = ImageDraw.Draw(im)
for k in range(150):                              # and somebody has had a fork at the boy's face, more than once
    a = rng.normal(-.75 if k % 3 else .8, .28); L = rng.uniform(30, 96); x, y = fx + rng.normal() * 26, fy + rng.normal() * 40; dx, dy = np.cos(a) * L / 2, np.sin(a) * L / 2; c = int(rng.uniform(95, 190))
    d.line([x - dx, y - dy, x + dx, y + dy], fill=(c, int(c * .86), int(c * .66)) if k % 4 else (14, 8, 6), width=int(rng.integers(2, 6)))
im.resize((512, 640), Image.LANCZOS).save(f'{OUT}/portrait.jpg', quality=88)
