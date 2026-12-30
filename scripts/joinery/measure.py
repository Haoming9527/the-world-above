"""Compare fixed native desktop crops from study.mjs or a pair of views.mjs runs."""
from pathlib import Path
import argparse

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter


def read(path):
    with Image.open(path) as image:
        assert image.size == (1920, 1080), 'Use the desktop run at native scale'
        return np.asarray(image.convert('RGB'))


def metrics(a, b):
    def values(frame):
        y = (frame/255.)**2.2 @ np.array([.2126, .7152, .0722])
        return 255*y.mean()**(1/2.2), 100*(y-gaussian_filter(y, 2.)).std()/y.mean()
    d = np.abs(b.astype(float)-a)
    return np.round([*values(a), *values(b), d.mean(), d.max()], 3)


def samples(a, b, rects):
    for name, (x0, y0, x1, y1) in rects.items():
        print(name, metrics(a[y0:y1, x0:x1], b[y0:y1, x0:x1]))


def compare(first, second):
    # Coordinates are only for reading these PNGs. The wake image includes
    # the normal auto-exposure response. A study holds exposure fixed.
    regions = {
        'wake': {'back': (1520, 450, 1588, 490), 'knit': (1605, 449, 1635, 480),
                 'window': (1758, 523, 1903, 532), 'pillow': (1832, 450, 1865, 503)},
        'back': {'back': (719, 507, 979, 680), 'knit': (1069, 463, 1160, 670)},
        'seat': {'pad': (1046, 695, 1352, 865), 'bolster': (1065, 373, 1305, 526)},
    }
    print('Approximate display level and relative detail RMS (%) at 2 px,',
          'first then second, followed by mean and peak absolute RGB differences')
    for pose, rects in regions.items():
        if second:
            name = 'bed.png' if pose == 'wake' else pose+'.png'
            print(name)
            samples(read(first/name), read(second/name), rects)
        else:
            if pose == 'wake':
                rects['floor'] = (500, 811, 1405, 930)
                rects['outside'] = (780, 192, 1230, 445)
            full = read(first/(pose+'-pile.png'))
            for variant in ('none', 'plain', 'sheen', 'slope'):
                print(pose, variant, 'to pile')
                samples(read(first/(pose+'-'+variant+'.png')), full, rects)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('first', type=Path)
    parser.add_argument('second', nargs='?', type=Path)
    args = parser.parse_args()
    compare(args.first, args.second)
