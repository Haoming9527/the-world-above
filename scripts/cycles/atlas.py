#!/usr/bin/env python3
"""Bake the local material swatches and maintenance markings used by the quay cycles."""
from pathlib import Path
import sys
import argparse
import json
from tempfile import TemporaryDirectory
from PIL import Image, ImageDraw, ImageFont
import numpy as np

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent))
from surfaces.build import get_file

N = 256
RIM = 12
Y, X = (np.mgrid[0:N, 0:N] + .5 - RIM) / (N - RIM * 2)
rng = np.random.default_rng(643105)
base = np.zeros((N * 4, N * 4, 3), np.float32)
rm = base.copy()
normal = base.copy()
glow = base.copy()


def cell(index, color=255, rough=.5, metal=0, n=(128, 128, 255), light=(0, 0, 0)):
    y, x = divmod(index, 4)
    area = np.s_[y*N:y*N+N, x*N:x*N+N]
    base[area] = color
    rm[area][..., 1] = rough * 255
    rm[area][..., 2] = metal * 255
    normal[area] = n
    glow[area] = light


def rgb(x):
    return x[:, :, None]


def load(path, portion=1, start=(0, 0)):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    left, top = round(start[0]*w), round(start[1]*h)
    patch = im.crop((left, top, left + round(portion*w), top + round(portion*h)))
    return np.asarray(patch.resize((N, N), Image.Resampling.LANCZOS), np.float32)


def reuse(key, amount=1, origin=(0, 0), library='surfaces'):
    return [load(APP/'public'/library/f'{key}-{channel}.webp', amount, origin) for channel in 'cnr']


def bump(source, strength=1.):
    xy = (source[:, :, :2] - 127.5) * strength
    z = np.sqrt(np.maximum(0., 127.5**2 - np.sum(xy*xy, axis=2)))
    return np.dstack((xy, z)) + 127.5


def from_height(height, strength):
    dy, dx = np.gradient(height)
    values = np.stack((-dx*strength, dy*strength, np.ones_like(dx)), axis=2)
    return 127.5 + 127.5 * values / rgb(np.linalg.norm(values, axis=2))


def swatch(source, level, contrast, roughness, metal, amount=1):
    color, n, r = source
    luma = color @ np.float32([.2126, .7152, .0722])
    tint = level + (luma - luma.mean()) * contrast
    reflect = roughness + (r[:, :, 1] - r[:, :, 1].mean()) / 255
    return rgb(tint), reflect, metal, bump(n, amount)


def relief():
    """Resolve the polishing direction and mould textures in the packed maps.

    Keep the colour photograph and its mip chain unchanged. The line fields
    are periodic around a tube and broad enough for the 2:1 normal bake.
    """
    tool = np.random.default_rng(642207)

    def field(nx, ny):
        samples = tool.standard_normal((ny, nx))
        u, v = X*nx, Y*ny
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        u, v = u-i, v-j
        u, v = u*u*(3.-2.*u), v*v*(3.-2.*v)
        def row(y):
            return samples[y % ny, i % nx]*(1.-u) + samples[y % ny, (i+1) % nx]*u
        return row(j)*(1.-v) + row(j+1)*v

    def tool_marks(tile, height, roughness):
        i, j = divmod(tile, 4)
        area = np.s_[i*N:(i+1)*N, j*N:(j+1)*N]
        # Add slopes before the final normalisation. The green channel
        # of the packed surface records scatter from unresolved scratches.
        dy, dx = np.gradient(height)
        normal[area][..., :2] += np.stack((-dx, dy), axis=2)*127.5
        rm[area][..., 1] += 255.*np.clip(roughness, -.105, .105)

    # Drawn tube striations run lengthwise. The spun metal button, bell
    # and ferrules are polished around the axis on a turning fixture.
    drawn = field(86, 4) + .36*field(49, 13)
    turned = field(3, 89) + .28*field(7, 43)
    tool_marks(1, .068*drawn + .018*field(59, 56), .027*drawn + .018*field(11, 8))
    tool_marks(6, .029*turned, .013*turned + .009*field(13, 14))
    # Fine orange peel under clear lacquer, and the matt imprint of the
    # mould on a casing and on injection-moulded controls.
    lacquer = field(49, 48)
    tool_marks(0, .028*lacquer, .008*lacquer)
    for tile, scale in [(2, .069), (7, .039), (8, .048)]:
        grain = field(87, 92)
        tool_marks(tile, scale*grain, .031*grain + .014*field(18, 24))
    # Preserve the larger pores of the scanned hide and the long oak
    # fibres while adding the shorter ridges left in the wax finish.
    pores = field(96, 86)
    tool_marks(3, .058*pores, .027*pores)
    cut = field(75, 8)
    tool_marks(4, .037*cut, .018*cut)
    canvas = field(94, 16) + field(16, 84)
    tool_marks(5, .052*canvas, .023*canvas)


def labels():
    image = Image.new('RGB', (N*3, N*3), '#e8ddb5')
    draw = ImageDraw.Draw(image)
    def rect(xy, fill):
        draw.rectangle(tuple(round(x*3) for x in xy), fill=fill)
    def text(xy, string, size, color):
        draw.text((xy[0]*3, xy[1]*3), string, fill=color,
                  font=ImageFont.load_default(size=size*3), anchor='mm')
    ink, paper, saffron = '#1c3937', '#ede6ce', '#dc9148'
    rect((0, 0, 256, 127), ink)
    for x in [51, 75]:
        draw.ellipse(((x-14)*3, 49*3, (x+14)*3, 77*3), outline=paper, width=9)
    draw.line([(50*3, 63*3), (60*3, 37*3), (74*3, 63*3), (50*3, 63*3)], fill=saffron, width=8, joint='curve')
    text((155, 52), 'QUAY', 40, paper)
    text((127, 91), 'ASTER   /   CYCLES', 18, paper)
    text((128, 161), 'T A M A R I N D', 24, ink)
    rect((34, 183, 221, 186), ink)
    text((128, 208), '12     /     REBUILT', 19, ink)
    return np.asarray(image.resize((N, N), Image.Resampling.LANCZOS), np.float32)


def screen():
    image = Image.new('RGB', (N, N), '#102627')
    d = ImageDraw.Draw(image)
    d.rounded_rectangle((63, 59, 189, 118), 8, outline='#93b6a1', width=4)
    d.rounded_rectangle((190, 76, 198, 102), 2, fill='#93b6a1')
    for i in range(4):
        d.rounded_rectangle((72+i*29, 68, 92+i*29, 109), 2, fill=('#72d9bb' if i < 3 else '#36524c'))
    d.text((128, 162), '75 %', font=ImageFont.load_default(size=48), anchor='mm', fill='#cfe9c1')
    d.text((128, 206), 'D O C K E D', font=ImageFont.load_default(size=18), anchor='mm', fill='#72c0af')
    return np.asarray(image, np.float32)


def weave():
    # The hard-wearing part of a tyre has two staggered shallow chevrons.
    u, v = X, Y - .5
    phase = (9*u - .77*np.abs(v) - .13*(v > 0)) % 1.
    groove = np.clip((.14 - np.abs(phase-.5)) * 17., 0., 1.) * np.clip(np.abs(v)*12.-.5, 0., 1.)
    groove += np.clip((.018 - np.abs(np.abs(v)-.34))*90., 0., 1.)
    relief = 1.-np.clip(groove, 0., 1.)
    dust = rng.normal(0., 6., X.shape)
    return rgb(139.+relief*80.+dust), .79+groove*.07, 0, from_height(relief, .74)


def bake(cache):
    source = json.loads((HERE/'leather.json').read_text())
    cache.mkdir(parents=True, exist_ok=True)
    paths = {k:get_file((ref, cache)) for k, ref in source.items()}
    leather = [load(paths[k], .77, (.09,.11)) for k in 'cnr']
    with Image.open(paths['r']) as im:
        if im.mode == 'I;16':
            im = im.convert('F').point(lambda x:x/257.).convert('L')
        im = im.crop((92, 113, 880, 901)).resize((N, N), Image.Resampling.LANCZOS)
        leather[2] = np.asarray(im.convert('RGB'), np.float32)
    steel = reuse('steel', .57, (.17,.12))
    alloy = reuse('alloy', .277, (.473,.715), 'fieldmats')
    cell(0, *swatch(alloy, 238, 2.1, .37, .08))
    cell(1, *swatch(steel, 226, .93, .38, .77))
    rubber = rng.normal(0., 5., X.shape)
    cell(2, rgb(231+rubber), .73, 0, from_height(rubber, .006))
    cell(3, *swatch(leather, 218, 1.7, .49, 0))
    oak = reuse('oak', .21, (.44,.21))
    cell(4, oak[0], oak[2][:,:,1]/255, 0, oak[1])
    cell(5, *swatch(reuse('linen'), 226, 1.6, .81, 0, .89))
    cell(6, *swatch(steel, 236, .43, .235, .92, .45))
    cell(7, 244, .49, .12)
    cell(8, *weave())
    cell(9, labels(), .46, .09)
    fluting = np.cos(2*np.pi*20*X)*.4+np.cos(2*np.pi*13*Y)*.13
    radius = np.hypot(X-.5, Y-.5)
    lamp = 203.+fluting*47.-60.*radius+16*np.sin(2*np.pi*radius*17.)
    cell(10, rgb(lamp), .175, .37, from_height(fluting, 1.64), (45, 37, 26))
    rib = np.abs(np.sin(12*np.pi*X))**.7
    # Use the lower quarter for sidewall lettering. The ribs occupy the upper strip.
    tire_mark = Image.new('L', (N,N), 19)
    d = ImageDraw.Draw(tire_mark)
    d.rounded_rectangle((15,187,241,217), 4, fill=31)
    d.polygon([(22,191),(40,191),(35,201),(17,201)], fill=218)
    d.polygon([(17,203),(35,203),(30,212),(12,212)], fill=172)
    d.text((141,202), 'TAMARIND   42-622', font=ImageFont.load_default(size=20), anchor='mm', fill=201)
    mark = np.array(tire_mark,np.float32)
    belt = np.where(Y < .69, 142.+rib*91., mark)
    cell(11, rgb(belt), .73, .03, from_height(np.where(Y<.69,rib,mark/255),1.94))
    cell(12, (110, 223, 193), .26, .04, light=(69, 212, 170))
    facets = np.abs(np.sin((X+Y)*54)*np.cos((X-Y)*56))
    # The rear rack has a running light, both the mudguard and pedal prisms
    # are passive retroreflectors.
    running = np.where(rgb(X) > .5, (75, 18, 7), (0, 0, 0))
    cell(13, rgb(162+facets*87.), .26, .25, from_height(facets, 1.1), running)
    gauge = screen()
    cell(14, gauge, .22, .08, light=gauge*.91)
    cell(15, *swatch(reuse('corten', .23, (.56,.5), 'fieldmats'), 197, 1.42, .62, .29))
    relief()


def output(dest):
    dest.mkdir(parents=True, exist_ok=True)
    specs = [('c', base, 1024, 88), ('n', normal, 512, 0), ('rm', rm, 512, 0), ('e', glow, 256, 0)]
    for suffix, values, side, quality in specs:
        pixels = Image.fromarray(np.clip(np.rint(values), 0, 255).astype(np.uint8))
        if side != N * 4:
            pixels = pixels.resize((side, side), Image.Resampling.LANCZOS)
        if suffix == 'n':
            # Quantize tangent components together with the neutral texel.
            v = (np.array(pixels, np.float32) - 127.5) / 127.5
            v /= rgb(np.maximum(np.linalg.norm(v, axis=2), .001))
            pixels = Image.fromarray(np.clip(np.rint((v*127.5-.5)/2)*2+128, 0, 255).astype(np.uint8))
        path = dest/f'{suffix}.webp'
        pixels.save(path, method=6, quality=quality or 100, lossless=not quality)
        print(path.name, path.stat().st_size)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--cache', type=Path)
    ap.add_argument('--out', type=Path, default=APP/'public'/'cycles')
    args = ap.parse_args()
    with TemporaryDirectory() as tmp:
        bake(args.cache or Path(tmp))
    output(args.out)
