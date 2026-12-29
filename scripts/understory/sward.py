"""Build the paired, two-metre ground scans consumed by the field shader."""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter


MEAN = np.array([.138066, .181233, .057715], dtype='float32')


def linear(rgb):
    return np.where(rgb <= .04045, rgb/12.92, ((rgb+.055)/1.055)**2.4)


def srgb(x):
    x = np.clip(x, 0., 1.)
    return np.where(x <= .0031308, x*12.92, x**(1/2.4)*1.055-.055)


def normalized(vector):
    return vector/np.maximum(.001, np.linalg.norm(vector, axis=-1, keepdims=True))


def tune(f):
    return f*(MEAN/f.mean(axis=(0, 1), dtype='float64').astype('float32'))


def resize(f, n):
    return cv2.resize(f, (n, n), interpolation=cv2.INTER_AREA)


def broad(channel, size):
    # Coarser, wrapped illumination field in the original photograph.
    low = gaussian_filter(resize(channel, 256), size/8, mode='wrap')
    return cv2.resize(low, channel.shape[::-1], interpolation=cv2.INTER_LINEAR)


def build_ground(cache, out, manifest):
    def scan(key, layer):
        url = manifest[key]['files'][layer]['url']
        with Image.open(cache/url.split('/')[-1]) as image:
            return np.asarray(image.convert('RGB'), dtype='float32')/255

    # Short trampled blades collect below the live canopy. Keep the
    # arrangement of actual cut stems. Bring back a fraction of the live
    # leaf scan wherever there is a broad, still-green blade or creeping herb.
    cut = linear(scan('withered_grass', 'Diffuse'))
    shoots = linear(scan('leafy_grass', 'Diffuse'))
    chlorophyll = shoots[:, :, 1]-shoots[:, :, 0]
    plant = np.clip((chlorophyll+.036)*8., 0., 1.)
    low = broad(plant, 113)
    placement = np.clip(.69+1.14*(low-low.mean()), .41, .89)
    factor = np.clip(.026+.96*plant*placement, 0., .91)[:, :, None]
    leaf = tune(shoots)
    straw = tune(cut)
    luminosity = straw[:, :, 1]
    slope = luminosity-broad(luminosity, 37)
    straw = np.maximum(.011, straw+slope[:, :, None]*np.array([.48, .68, .225], dtype='float32'))
    # The fine ridges and broader changes of leaf colour coexist in
    # each source. Keep the corresponding slopes at identical coordinates.
    # The living scan supplies clustered moisture. Propagate this
    # colour and light variation into the cut blades at lower mip levels.
    stand = broad(plant, 39)
    stand = np.clip((stand-stand.mean())/max(.008, stand.std()), -2., 2.)
    damp = np.exp(-stand[:, :, None]*np.array([.189, .147, .091], dtype='float32'))
    color = tune((straw*(1.-factor)+leaf*factor)*damp)
    a = scan('withered_grass', 'nor_gl')*2.-1.
    b = scan('leafy_grass', 'nor_gl')*2.-1.
    normals = a*(1.-factor)+b*factor
    size = 0
    for name, diffuse, normal, quality in [('', 1152, 448, 74), ('compact', 384, 192, 73)]:
        directory = out/name
        directory.mkdir(parents=True, exist_ok=True)
        target = directory/'meadow-c.webp'
        pic = tune(resize(color, diffuse))
        for _ in range(2):
            data = np.rint(srgb(pic)*255).astype('uint8')
            Image.fromarray(data).save(target, quality=quality, method=6)
            decoded = np.asarray(Image.open(target).convert('RGB'), dtype='float32')/255
            mean = linear(decoded).mean(axis=(0, 1), dtype='float64')
            pic *= MEAN/mean
        print(name, target.name, target.stat().st_size, 'mean', mean)
        if np.max(np.abs(mean-MEAN)) > .0017:
            raise ValueError('Turf calibration failed')
        size += target.stat().st_size
        target = directory/'meadow-n.webp'
        v = resize(normals, normal)
        expected = .228 if normal == 448 else .141
        for _ in range(2):
            v[:, :, :2] *= expected/v[:, :, :2].std()
            v = normalized(v)
        data = np.clip(128+np.rint(v*31.75)*4, 0, 255).astype('uint8')
        Image.fromarray(data).save(target, lossless=True, method=6)
        size += target.stat().st_size
        print(name, target.name, target.stat().st_size, 'tangent sigma', v[:, :, :2].std())
    return size
