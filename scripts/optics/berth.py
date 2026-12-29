"""Compare each moving exposure to an average of stratified sub-pixel rays."""
from pathlib import Path
import json
import sys
import numpy as np
from PIL import Image

directory = Path(sys.argv[1])
data = json.loads((directory / 'report.json').read_text())
n = len(list(directory.glob('reference-*.png')))
if n < 2:
    raise ValueError("Need reference frames")
print("RGB levels from 0 to 255. Error, its change per interval, and 99th percentile absolute error.")
print("Ferry landing, sky bridge, rail, foliage and whole image include moving edges.")
areas = {
    'landing': (151, 866, 386, 918),
    'gangway': (276, 881, 388, 906),
    'pier': (159, 875, 245, 909),
    'bridge': (350, 698, 498, 801),
    'rail': (99, 690, 240, 780),
    'bed': (195, 918, 456, 956),
    'aperture': (0, 196, 499, 329),
    'all': (0, 0, 499, 1080)
}

def frames(name):
    return np.stack([np.asarray(Image.open(directory / f'{name}-{i}.png').convert('RGB'), np.float32) for i in range(n)])

base = frames("reference")
for name in data['variants']:
    rendered = frames(name)
    delta = rendered - base
    print(name)
    for label, (x,y,u,v) in areas.items():
        d = delta[:, y:v, x:u]
        rms = np.sqrt(np.mean(d ** 2))
        change = np.sqrt(np.mean(np.diff(d,axis=0)**2))
        tail = np.quantile(np.abs(d), .99)
        print(f"{label:10s} {rms:6.2f} {change:6.2f} {tail:5.1f}")

