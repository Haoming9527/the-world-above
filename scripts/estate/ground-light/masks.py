"""Check exposure-matched A/B/A triplets exported by verify.mjs."""
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

ROOT = Path(sys.argv[1])


def rgb(path):
    with Image.open(path) as image:
        return np.asarray(image.convert('RGB'), dtype=np.float32)


def compare(path):
    name = path.stem[:-5]
    reference = rgb(path)
    enabled = rgb(ROOT/(name+'.png'))
    control = rgb(ROOT/(name+'-repeat.png'))
    assert reference.shape == enabled.shape == control.shape
    drift = np.abs(reference-control).max()
    if drift > 1:
        raise RuntimeError(f'{name} is not reproducible. Wait for the scene to settle and recapture.')
    # Isolate pixels that changed beyond one code of A/A quantization.
    # Thresholding in display space is only for visual localization. The
    # path-traced reference uses scene-linear radiance before exposure.
    w = np.array([.2126, .7152, .0722], dtype=np.float32)
    change = (enabled-reference)@w
    mask = np.abs(change) > 1.05
    affected = np.mean(mask)
    if name == 'quarter':
        assert affected == 0
    if name == 'regional':
        assert affected > .06
    pixels = change[mask]
    return dict(name=name, baselineDrift=float(drift), changedPercent=100*float(affected),
                meanDelta=float(pixels.mean()) if len(pixels) else 0.,
                percentiles=np.percentile(pixels, [1, 10, 50, 90, 99]).tolist() if len(pixels) else [])


report = [compare(path) for path in sorted(ROOT.glob('*-base.png'))]
assert report, 'No camera triplets found'
by_name = {row['name']: row['changedPercent'] for row in report}
if 'front' in by_name:
    # The denser lighting covers this patch. Distant ground beyond the
    # north bank can still pick up light from the regional estimate.
    assert by_name['front'] < .1*by_name['regional'], by_name
for row in report:
    print(f"{row['name']:<11} {row['changedPercent']:5.2f}% "
          f"{row['meanDelta']:+6.2f} codes   baseline drift {row['baselineDrift']:.0f}")
(ROOT/'masks.json').write_text(json.dumps(report, indent=2)+'\n')
