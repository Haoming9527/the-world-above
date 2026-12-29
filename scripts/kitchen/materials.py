"""Generate measured, tileable kitchen finishes. Heights and pixel sizes are in mm."""
from pathlib import Path
import numpy as np
import cv2
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'public' / 'kitchen'
OUT.mkdir(exist_ok=True, parents=True)
rng = np.random.default_rng(81356)


def grid(w, h):
    y, x = np.indices((h, w), dtype=np.float32)
    return x, y


def fract(x):
    return x - np.floor(x)


def noise(x, y, period_x, period_y=None):
    h, w = x.shape
    ny = max(2, int(h / (period_y or period_x)))
    nx = max(2, int(w / period_x))
    v = rng.standard_normal((ny, nx), dtype=np.float32)
    return cv2.remap(v, x * nx / w, y * ny / h, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)


def save(name, arr, q):
    im = Image.fromarray(np.clip(np.rint(arr), 0, 255).astype('uint8'))
    im.save(OUT / (name + '.webp'), quality=q, method=6)
    print(name, im.size)


def finish(name, albedo, height, rough, px):
    # Image origin is top left, tangent V points up.
    gx = (np.roll(height, 1, axis=1) - np.roll(height, -1, axis=1)) / (2 * px)
    gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) / (2 * px)
    n = np.stack((gx, gy, np.ones_like(gx)), axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    save(name + '-c', albedo, 90)
    save(name + '-n', (n + 1) * 127.5, 90)
    save(name + '-r', cv2.resize(rough * 255, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), 82)


def stone():
    # Reconstituted pale limestone. Vary aggregate using two mineral phases.
    x, y = grid(1024, 1024)
    coarse = noise(x, y, 120) + .6 * noise(x, y, 37) + .37 * noise(x, y, 12)
    grain = noise(x, y, 1.3)
    large = np.clip((noise(x, y, 3.7) + .36 * grain - 1.5) * 3, 0, 1)
    flecks = np.clip((noise(x, y, 1.6) - 1.65) * 3, 0, 1)
    pits = np.clip((grain - 2.2) * 5, 0, 1)
    brightness = 2.7 * coarse + 5 * grain + 22 * large - 45 * flecks - 67 * pits
    body = [204, 198, 184] + brightness[..., None]
    body += np.array([.8, .4, -1.6]) * (large * 4 - coarse)[..., None]
    rough = .35 + coarse * .019 + .055 * grain + .13 * pits - .06 * large
    elev = .003 * coarse + grain * .009 - .056 * pits - .022 * flecks
    finish('aggregate', body, elev, rough, .8)


def tiles():
    # 36 narrow ash-glazed tiles per course, four courses. No hard-coded shadow.
    x, y = grid(2048, 1024)
    px = 2700 / 2048
    ox, oy = noise(x, y, 9) * .11 + x, noise(x, y, 9) * .11 + y
    fx, fy = ox * 36 / 2048, oy * 4 / 1024
    idx = (np.floor(fx).astype(int) % 36) + (np.floor(fy).astype(int) % 4) * 36
    u, v = fract(fx), fract(fy)
    dx = np.minimum(u, 1 - u) * 75
    dy = np.minimum(v, 1 - v) * 337.5
    dist = np.minimum(dx, dy)
    mottling = .5 * noise(x, y, 18, 36) + .5 * noise(x, y, 10) + .27 * noise(x, y, 3)
    waviness = noise(x, y, 19, 26) + noise(x, y, 32) * .4
    plate = np.clip((dist - .88) / 1.4, 0, 1)
    bevel = 1 - np.clip((dist - .6) / 3.5, 0, 1)
    tilted = (u - .5) * rng.normal(size=144)[idx] * .8 + .8 * (v - .5) * rng.normal(size=144)[idx]
    ash = rng.normal(size=144)[idx] + .5 * mottling
    zircon = 1.0 - np.exp(-np.maximum(0, dist - 1) / 2.)
    pock = np.clip((noise(x, y, 1) - 3.1) * 1.9, 0, 1)
    shade = ash * 3 - (1 - zircon) * 18 - 34 * pock
    glaze = [186, 194, 186] + shade[..., None] + np.array([3, 1, -1.2]) * ash[..., None]
    grout = [155, 154, 143] + (noise(x, y, 1) * 6)[..., None]
    body = grout * (1 - plate[..., None]) + glaze * plate[..., None]
    rough = .78 * (1 - plate) + (.20 + .015 * ash + .027 * mottling + .05 * pock) * plate
    elev = plate * (tilted + .26 * waviness - .3 * pock + .055 * mottling) - 1.8 * bevel ** 1.6
    finish('glaze', body, elev, rough, px)


def loaf():
    # UV map of a baked sourdough batard, with three slashes and a flour coating.
    # Top surface is at V=.75, U increases along the length of the loaf.
    x, y = grid(768, 768)
    u, v = x / 768, y / 768
    coarse = noise(x, y, 67, 38) + .5 * noise(x, y, 24, 28) + .2 * noise(x, y, 11, 13)
    meal = noise(x, y, 4) + 1.1 * noise(x, y, 1.3)
    pores = np.clip((noise(x, y, 3.2) + meal * .19 - 1.33) * 2.7, 0, 1)
    pores += np.clip((noise(x, y, 8) + meal * .17 - 1.9) * 2.3, 0, 1)
    dist = np.ones_like(u)
    for i in [.26, .5, .74]:
        du = u - i - .75 * (v - .25)
        dv = v - .25
        dist = np.minimum(dist, np.sqrt((du / .04)**2 + (dv / .136)**2))
    scored = np.clip(1 + 4 * (.97 + .12 * coarse + .067 * meal - dist), 0, 1)
    ridge = np.exp(-((dist - 1.39 - .16 * coarse - .06 * meal)/.25)**2)
    toast = 1 + np.clip(np.cos((v - .25) * np.pi * 2), 0, 1)
    crust = -10 * toast + 13 * coarse + 4.5 * meal - 62 * pores - 49 * ridge
    flour = np.clip((noise(x, y, 26) + .29 * meal + .31 * coarse - 1.25) * 1.75, 0, 1) * (toast - .94) * 1.28
    flour = np.clip(flour * (1 - .84 * scored), 0, .86)
    body = [173, 88, 36] + crust[..., None] + (np.array([58, 74, 55]) * scored[..., None])
    body = body * (1 - flour[..., None]) + (np.array([234, 220, 198]) + meal[..., None] * 8) * flour[..., None]
    elev = .29 * coarse + .032 * meal - .39 * pores + .29 * ridge - .26 * scored
    rough = .58 + meal * .04 + .22 * flour + .07 * scored
    # A separate planar UV patch in the unused right edge prevents the
    # texture from pinching at the rounded heel. Match the side at the seam.
    yy, zz = (.48 - v) / (2.06 * .064), (u - .875) / (2.06 * .079)
    ring = np.hypot(yy, zz) / ((1 - abs(2 * .056 - 1)**2.55)**.43)
    side_x = (.056 + .061*(ring-1)) * 768
    side_y = (.25 - np.arctan2(zz, yy)/(np.pi*2)) * 768
    blend = np.clip((ring-.72)/.235, 0, 1)
    def heel(source):
        rim = cv2.remap(source, side_x, side_y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)
        center = np.roll(source, (12, -181), axis=(0,1))
        alpha = blend if source.ndim==2 else blend[...,None]
        select = (ring<1.22) if source.ndim==2 else (ring<1.22)[...,None]
        return np.where(select, rim*alpha + center*(1.-alpha), source)
    body, elev, rough = map(heel, (body,elev,rough))
    finish('crust', body, elev, rough, .58)


def crumb():
    # Open crumb with elongated gluten pockets. Large bubbles vary independently
    # of the finer pores. Use a linear height field for the cut face.
    x, y = grid(512, 384)
    coarse = noise(x, y, 87, 50) + .45 * noise(x, y, 9)
    grain = noise(x, y, 1.3)
    alveoli = np.zeros_like(x)
    for period in [3.1, 6.2, 12.5, 22.5]:
        local = noise(x + .7 * grain, y + .8 * coarse, period, period*.79)
        hole = np.clip((local + .21 * coarse + .14 * grain - .95 - period*.047) * 2.3, 0, 1)
        alveoli = np.maximum(alveoli, hole * (.51 + .046 * period))
    alveoli = np.clip(alveoli, 0, 1)
    fiber = 8 * coarse + 15 * grain - 113 * alveoli
    body = [223, 184, 136] + fiber[..., None]
    height = .029 * grain + .078 * coarse - .65 * alveoli
    finish('crumb', body, height, .74 + grain * .023, .36)


def foliage():
    x, y = grid(256, 384)
    u = (x-128)/128
    v = y/384
    vein = np.exp(-((u-.004*np.sin(v*26))/.027)**2)
    line = v * (5.5 - .24 * np.abs(u)) - .272 * u**2 - .264 * np.abs(u)
    line += .035 * np.sign(u) + .02*noise(x, y, 20)
    branch = np.exp(-((fract(line+.5)-.5)/.022)**2) * (1-np.abs(u))
    mesophyll = noise(x,y,12,17)+.4*noise(x,y,4,5)+.48*noise(x,y,1.34)
    shade = 4 * mesophyll + 30*vein + 24*branch - 11*u**2
    body = [128, 170, 83] + shade[...,None]
    body += np.array([12,-4,0])*noise(x,y,40)[...,None]
    relief = .060 * mesophyll + .17*vein + .076*branch
    finish('herb', body, relief, .47 + mesophyll*.028, .158)


def kiln():
    # Iron-rich inclusions in the slip brighten the glaze at their edges.
    # Long channels follow the pull of the wheel and slight draining of glaze.
    x, y = grid(384, 384)
    drift = noise(x,y,33,51)
    wheel = noise(x,y,80,4) + .66*noise(x,y,44,3.2)
    peel = noise(x,y,3.3) + .42*noise(x,y,1.4)
    inclusions = noise(x,y,1.63) + .08*peel
    rust = np.clip((inclusions - 2.39) * 1.4, 0, 1)
    pits = np.clip((inclusions - 2.64) * 1.8, 0, 1)
    shade = drift * 3.55 + wheel * .94 + peel * 1.94
    body = [249,248,246] + shade[...,None] - rust[...,None] * np.array([59,86,125])
    body -= 45*pits[...,None]
    elev = .083*drift + .006*peel + .014*wheel - .135*pits
    rough = .226 + .019*drift + .016*wheel + .029*peel + .14*pits
    finish('kiln',body,elev,rough,.48)


if __name__ == '__main__':
    cv2.setNumThreads(1)
    stone()
    tiles()
    loaf()
    crumb()
    foliage()
    kiln()
