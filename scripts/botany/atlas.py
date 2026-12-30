"""Build guttered WebP cutout and XY-normal / roughness atlases in glTF UV space."""

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

from source import CALATHEA, PACHIRA, HEART, ZEBRA, VINCA, SORREL, FERN, SOIL
from kiln import oatmeal, terracotta, smooth, mix


def u8(values):
    return np.clip(np.rint(values), 0, 255).astype(np.uint8)


def noise(shape, step, seed):
    y, x = shape
    dy, dx = np.broadcast_to(step, (2,))
    field = np.random.default_rng(seed).standard_normal(
        (int(np.ceil(y / dy)), int(np.ceil(x / dx))), dtype=np.float32)
    return np.asarray(Image.fromarray(field).resize((x, y), Image.Resampling.BICUBIC))


def relief(h, rough):
    # UV origin at top left. OpenGL normals point along positive y toward image top.
    y, x = np.gradient(h)
    s = 1 / np.sqrt(1 + x*x + y*y)
    return np.stack([.5 - .5*x*s, .5 + .5*y*s, np.broadcast_to(rough, h.shape)], axis=2)


def scan(scans, asset, size, prefix='', tint=(1., 1., 1.), weight=1., rough=None, crop=None):
    def arr(key):
        im = scans.image(asset, prefix + key)
        if crop:
            im = im.crop(crop)
        return np.asarray(im.convert('RGB').resize(size, Image.Resampling.LANCZOS), dtype=np.float32) / 255

    rgb = arr('diff') * np.array(tint, dtype=np.float32)
    nr = arr('nor_gl')
    nr[:, :, :2] = .5 + (nr[:, :, :2] - .5)*weight
    orm = arr('arm')
    nr[:, :, 2] = np.clip(orm[:, :, 1] if rough is None else rough + .35*(orm[:, :, 1] - np.median(orm[:, :, 1])), .29, 1)
    name = 'opacity' if asset == VINCA else 'alpha'
    if (asset, prefix + name) in scans.files:
        alpha = arr(name)[:, :, 0]
        mask = alpha > .52
        # Carry the nearest live pigment into transparent pixels. A black sheet
        # behind a flower edge produces a telltale halo in bilinear filtering.
        u, v = distance_transform_edt(~mask, return_indices=True, return_distances=False)
        rgb = rgb[u, v]
        nr = nr[u, v]
    else:
        alpha = np.ones(rgb.shape[:2])
    if asset == SOIL:
        # Soil grains are substantially smaller in these pots than the clods
        # in the ploughed field. Keep the brightest porous pumice grains rare.
        s = np.random.default_rng(702)
        speckle = gaussian_filter(np.maximum(0.,s.normal(size=alpha.shape)-2.18),.54)
        dust = noise(alpha.shape,1,77)*.041
        rgb = rgb*(.83+dust[...,None]) + speckle[...,None] * (.74,.63,.56)
        nr[:,:,2] = np.clip(nr[:,:,2]-.13+speckle*.20+dust*.47,.59,.95)
    return rgb, alpha, nr


def compost(scans, size):
    rgb,alpha,nr = scan(scans,SOIL,size)
    # Preserve the scanned clods but include finer, pale porous material in
    # the gaps. A few of the coarser grains actually project above the mix.
    grid = alpha.shape
    dust = noise(grid,1,906)
    coarse = noise(grid,(2,4),991)
    scatter = noise(grid,(7,16),460)
    chip = smooth(1.9,2.62,.86*coarse+.38*dust+.25*scatter)
    rgb = mix(rgb,[.757,.675,.562],chip*.88)
    nr[:,:,2] = np.clip(nr[:,:,2]-.09+.25*chip,.43,.96)
    return rgb,alpha,nr


def cork(scans, size):
    """Pale scales of mature bark give way to fresh green growth."""
    rgb,alpha,nr = scan(scans,PACHIRA,size,'bark_',crop=(816,838,2048,2048))
    age = smooth(-.044,.033,rgb[:,:,0]-rgb[:,:,1])
    grain = noise(alpha.shape,1,110)
    streak = noise(alpha.shape,(4,1),111)
    scale = noise(alpha.shape,(6,11),573)
    value = rgb @ np.array([.45,.41,.14])
    mottling = gaussian_filter(value,(1.,2.9))
    flakes = smooth(.089,.26,value-mottling+.079*scale+.044*streak+.023*grain)
    warm = mix(rgb,value[...,None],.46*age)
    warm *= (1.16+.46*age)[...,None]
    warm += age[...,None]*[.046,.053,.069]
    warm += (age*(.009*grain+.015*streak+.038*scale))[...,None]
    rgb = mix(warm,[.793,.695,.519],(.18+.66*age)*flakes)
    nr[:,:,2] = np.clip(nr[:,:,2]-.08+.017*grain,.35,.94)
    return rgb,alpha,nr


def feeder(scans, size):
    rgb,alpha,nr = scan(scans,PACHIRA,size,'bark_',crop=(1294,1494,1438,1630))
    grain = noise(alpha.shape,(8,1),788)
    rgb = (rgb+.18)*[1.24,1.17,1.10]+.046*grain[...,None]
    return rgb,alpha,nr


def grit(size):
    w,h = size
    grid = (h,w)
    pumice = noise(grid,7,416)
    grain = noise(grid,1,852)
    pits = gaussian_filter(np.maximum(0.,noise(grid,3,61)-1.15),.6)
    color = 1.+.103*pumice+.083*grain-.45*pits
    nr = relief(.4*pumice+.21*grain-.8*pits,.74+.073*grain)
    return color[...,None]*[.736,.71,.67],np.ones(grid),nr


def clay(size, base, seed, fine=True):
    w, h = size
    grid = (h, w)
    y, x = np.meshgrid(np.linspace(0, 1, h), np.linspace(0, 1, w), indexing='ij')
    # Pinholing at fine grain, slight slip drag, salts near the evaporating base.
    grain = noise(grid, 1, seed)
    pits = gaussian_filter(np.maximum(0, -grain-1.75), .65)
    feldspar = gaussian_filter(np.maximum(0, grain-2.1), .33)
    mottling = noise(grid, 31, seed+1)
    runs = noise(grid, (48, 5), seed+2)
    drag = noise(grid, (2, 80) if fine else (130, 14), seed+3)
    rings = np.exp(-np.power((y - .89 - .011*mottling - .022*runs) * 20, 2))
    edge = np.clip((y - .69 + .028*mottling + .07*runs) * 6, 0, 1)
    salt = rings*.34 + .26*edge*np.maximum(0., runs*.35 + .5*grain + .8)
    values = 1 + .042*mottling + .038*grain + .022*drag + .009*runs - .53*pits + .23*feldspar - .125*edge
    color = values[..., None] * np.array(base)/255
    color += (np.array([.82, .77, .69]) - color)*salt[..., None]
    height = .049*grain + .17*drag + .11*runs + .28*feldspar - 1.13*pits
    return color, np.ones(grid), relief(height, .71 + grain*.05 + .044*drag + .07*salt)


def glaze(size):
    w, h = size
    shape = h, w
    v = np.linspace(0, 1, h)[:, None]
    fired = noise(shape, 17, 416)
    streaks = noise(shape, (57, 3), 417)
    slip = noise(shape, (2, 42), 418)
    grain = noise(shape, 1, 419)
    iron = gaussian_filter(np.maximum(0., -grain-2.28), .6)
    # A runny celadon pools around the foot and breaks to exposed iron-rich
    # clay along the raised upper lip, about one seventh along the profile.
    pooled = np.clip(14*(v-.76 + .013*streaks + .023*fired), 0, 1)
    lip = np.exp(-np.square(58*(v-.127 + .003*fired + .001*grain)))
    value = 1 + .052*fired + .029*grain + .021*slip + .021*streaks - .4*pooled
    pigment = np.array([.323,.425,.386])*value[...,None]
    pigment += (np.array([.445,.287,.184])-pigment)*(lip+.78*iron)[...,None]
    height = .116*slip + .117*fired + .12*streaks + .016*grain - .58*iron
    rough = .319 + .022*grain + .043*fired + .15*iron + .054*lip
    return pigment, np.ones(shape), relief(height, rough)


def leaflet(size, is_tomato):
    w, h = size
    shape = (h, w)
    x, y = np.meshgrid(np.linspace(-1, 1, w), np.linspace(0, 1, h))
    spine = x + .026*np.sin(5*y) + .006*np.sin(15*y)
    radius = np.abs(spine)
    k = np.clip((y - .04)/.91, 0, 1)
    half = .8*np.sin(k*np.pi)**.72 * (.83 + .43*k)
    if is_tomato:
        # Deep cuts toward the petiole, shallower serrations near apex.
        cuts = np.sin(2*np.pi*(4.1*y + .08*np.sign(x) + .32*y*y))*.5+.5
        half *= 1 - (.51*k + .09)*cuts**1.4
        half *= .94 + .096*np.sin(104*y + 2*np.sin(55*y + .45*np.sign(spine)))
    else:
        half *= 1 + .018*np.sin(139*y + .7*np.cos(y*19))
    half += .011*noise(shape, 4, 344)
    half = np.maximum(half, .024*np.clip((y-.5)*6, 0, 1))
    mask = np.clip((half-radius)*95, 0, 1) * (y > .04)
    # A dark, narrow petiole reaches the attachment point, even when a
    # blade bends enough to move the main vein off the UV centreline.
    mask = np.maximum(mask,np.clip((.044 - np.abs(x))*100,0,1) * (y > .89))
    main = np.exp(-np.square(spine/(.007 + .017*y)))
    ribs = y + .048*np.sign(spine) + .21*radius + .085*radius**2
    ridges = np.cos((ribs*(6.1 if is_tomato else 7.3) + .012*noise(shape, 13, 8))*2*np.pi)
    minor = np.maximum(0, ridges)**26
    fine = np.clip(noise(shape, 3, 21), -.5, 2.)*.023
    veins = (main*.6 + minor*.29 + .12*ridges)*(1-.65*radius) + fine
    shade = 1 + .048*noise(shape, 35, 3) + .043*noise(shape, 5, 5) + .068*np.sin(9*y) + .08*radius
    base = np.array([.282,.411,.192]) if is_tomato else np.array([.30,.486,.149])
    pigment = shade[...,None]*base + veins[...,None]*np.array([.29,.24,.15])
    height = 1.9*ridges + 1.44*minor + 1.89*main + fine*8 + noise(shape, 14, 15)
    nr = relief(height*.65, (.64 if is_tomato else .49) + .06*noise(shape, 16, 8))
    return pigment, mask, nr


def small_parts(size):
    w, h = size
    grid = (h, w)
    y, x = np.meshgrid(np.arange(h)/h, np.arange(w)/w, indexing='ij')
    cells = noise(grid, 1, 1)
    rind = noise(grid, 21, 6)
    grain = noise(grid, (41, 2), 9)
    inflections = np.sin(37*x + .3*np.cos(y*8) + .022*cells)
    # Left half is fruit skin. Right half is cane, rough jute and petioles.
    pigment = np.where(x<.5, .86 + .027*rind + .018*cells,
                        .84 + .05*inflections + .073*grain + .03*cells)
    height = np.where(x<.5, .018*cells + .34*rind, .07*cells+.39*grain)
    nr = relief(height, np.where(x<.5, .324+.03*rind, .62+.05*grain))
    return np.stack([pigment]*3, axis=2), np.ones(grid), nr


class Atlas:
    gutter = 6

    def __init__(self, name, width, height):
        self.name = name
        self.size = np.array([width,height])
        self.rgba = np.zeros((height,width,4), dtype=np.uint8)
        self.planes = np.empty((height,width,3), dtype=np.uint8)
        self.planes[:] = (128,128,175)
        self.uvs = {}

    def insert(self, name, x, y, width, height, func):
        g = self.gutter
        inner = (width - 2*g, height - 2*g)
        color, alpha, maps = func(inner)
        rgba = u8(255*np.dstack([color,alpha]))
        self.rgba[y:y+height,x:x+width,:] = np.pad(rgba, ((g,g),(g,g),(0,0)), mode='edge')
        self.planes[y:y+height,x:x+width,:] = np.pad(u8(255*maps), ((g,g),(g,g),(0,0)), mode='edge')
        self.uvs[name] = ((np.array([x+g,y+g]) + .5) / self.size, (np.array(inner) - 1) / self.size)

    def project(self, name, uv):
        offset, factor = self.uvs[name]
        return offset + factor*np.clip(uv, 0, 1)

    def save(self, cache, out):
        Image.fromarray(self.rgba).save(out / f'{self.name}.webp', quality=88, method=5, exact=True)
        Image.fromarray(self.planes).save(out / f'{self.name}-nr.jpg', quality=80, subsampling=0, optimize=True)
        self.rgba[:, :, 3].tofile(cache / f'{self.name}.mask')


def make_atlases(scans):
    room = Atlas('sill', 2816, 2048)
    room.insert('palm', 0, 0, 1024, 1024,
                lambda size: scan(scans, PACHIRA, size, 'leaves_', tint=(1.02,1.04,1.), weight=.77))
    room.insert('heart', 1024, 0, 1024, 1024,
                lambda size: scan(scans, HEART, size, 'leaves_', weight=.76))
    room.insert('calathea', 2048, 0, 768, 768, lambda size: scan(scans, CALATHEA, size, weight=.85))
    room.insert('glaze', 2048, 768, 768, 256, glaze)
    room.insert('pot', 0, 1024, 672, 304, lambda size: terracotta(scans,size))
    room.insert('root', 672, 1024, 96, 144, lambda size: feeder(scans,size))
    room.insert('grit', 672, 1168, 96, 48, grit)
    room.insert('zebra', 1792, 1024, 1024, 1024, lambda size: scan(scans, ZEBRA, size))
    room.insert('bark', 768, 1024, 1024, 384, lambda size: cork(scans,size))
    room.insert('soil', 768, 1408, 1024, 384, lambda size: compost(scans, size))
    room.insert('clay', 0, 1792, 1792, 256, oatmeal)

    terrace = Atlas('garden', 2048, 1536)
    terrace.insert('vinca', 0, 0, 768, 768, lambda size: scan(scans, VINCA, size, rough=.603))
    terrace.insert('fern', 768, 0, 512, 768, lambda size: scan(scans, FERN, size, rough=.56))
    terrace.insert('sorrel', 1280, 0, 384, 384, lambda size: scan(scans, SORREL, size))
    terrace.insert('tomato', 1664, 0, 384, 384, lambda size: leaflet(size, True))
    terrace.insert('basil', 1280, 384, 384, 384, lambda size: leaflet(size, False))
    terrace.insert('small', 1664, 384, 384, 384, small_parts)
    terrace.insert('tray', 0, 768, 2048, 248, lambda size: clay(size, (158,150,136), 6, False))
    terrace.insert('clay', 0, 1016, 960, 520, lambda size: clay(size, (155,90,67), 8))
    terrace.insert('soil', 960, 1016, 1088, 520, lambda size: scan(scans, SOIL, size))
    return room, terrace

