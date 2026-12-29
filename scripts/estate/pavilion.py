"""Bake the three standard municipal shade-house kit assemblies.

Compile the portable cosine-weighted tracer in a temporary directory.
All geometry used in the solve is regenerated from the live site kit.
"""
from pathlib import Path
import argparse
from itertools import permutations
import json
import os
from io import BytesIO
import subprocess
import tempfile

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ORDER = list(permutations(range(3)))


def buildings():
    code = subprocess.check_output(['node', HERE/'shelter-design.mjs'], cwd=ROOT)
    return json.loads(code)


def chapters(sets, pitch, width=1024):
    """Descending-height shelf pack after sorting cuboid axes by extent."""
    pending = []
    for scene in sets:
        for entry in scene['bodies']:
            if entry['round']:
                entry['address'] = [0]*8
                continue
            dim = entry['dimensions']
            a = sorted(range(3), key=lambda j: -dim[j])
            order = [a[0], a[1], a[2]]
            bins = [max(1, int(round(pitch*dim[j]))) for j in order]
            X, Y, Z = bins
            assert max(bins) <= 255
            pending.append([2*(X+Z+4), Y+Z+4, entry, bins, order])
    lines = []
    tail = 0
    for w, h, entry, bins, order in sorted(pending, key=lambda r: (-r[1], -r[0])):
        candidates = [b for b in lines if width-b[0] >= w and b[2] >= h]
        if candidates:
            shelf = min(candidates, key=lambda s: (s[2]-h, width-s[0]-w))
        else:
            shelf = [0, tail, h]
            tail += h
            lines.append(shelf)
        x, y = shelf[:2]
        shelf[0] += w
        entry['address'] = [x, y]+bins+order
    return width, (tail+15)//16*16


def serialize(path, groups, size, samples):
    table = []
    cuts = []
    with path.open('w') as f:
        print(*size, samples, len(groups), file=f)
        for scene in groups:
            head = len(table)
            print(len(scene['bodies']), file=f)
            for b in scene['bodies']:
                print(*b['centre'], *b['rotation'], *b['dimensions'], *b['albedo'],
                      int(b['round']), int(b['emitter']), *b['address'], file=f)
                if b['round']:
                    continue
                x, y, X, Y, Z, *order = b['address']
                table.append([x, y, X+Y*256+Z*65536, ORDER.index(tuple(order))])
            cuts.append([head, len(table)-head])
    return np.asarray(table, dtype='<u4'), cuts


def solve(options, groups, size):
    with tempfile.TemporaryDirectory() as d:
        stage = Path(d)
        table, cuts = serialize(stage/'work.txt', groups, size, options.samples)
        cmd = [os.environ.get('CXX', 'c++'), '-O3', '-std=c++17', HERE/'pavilion.cpp', '-o', stage/'pavilion']
        if options.threads > 1:
            cmd.append('-fopenmp')
        subprocess.run(cmd, check=True)
        subprocess.run([stage/'pavilion', stage/'work.txt', stage/'result.bin'], check=True,
                       env={**os.environ, 'OMP_NUM_THREADS': str(options.threads)})
        raw = np.fromfile(stage/'result.bin', dtype='<f4').reshape(size[1], size[0], 3)
        assert np.all(np.isfinite(raw)) and np.min(raw) >= 0.
        assert np.max(raw[:, :, 0]) < 1.0001 and np.max(raw[:, :, 1]) < 1.
        print('Mean radiance', np.mean(raw, axis=(0, 1)), 'peak', np.max(raw, axis=(0, 1)))
        return raw, table, cuts


def encode(raw, table, cuts):
    # The unnormalised disk response can exceed 1 adjacent to the pendant.
    # A rational transform preserves precision on the underside of the seat.
    out = raw.copy()
    out[:, :, 1] *= 3.2
    lamp = out[:, :, 2]
    lamp[:] = lamp/(lamp+.228)
    value = np.uint8(np.rint(255.*np.sqrt(np.clip(out, 0., 1.))))
    pic = Image.fromarray(value)
    stream = BytesIO()
    pic.save(stream, 'WEBP', quality=95, method=6)
    data = stream.getvalue()
    # Reject an atlas with a large shift in the mean over its occupied area.
    check = np.asarray(Image.open(BytesIO(data)), np.float32)/255.
    a, b = check**2, (value/255.)**2
    print('Error', np.mean(abs(a-b), axis=(0, 1)), 'compressed bytes', len(data))
    assert np.max(abs(np.mean(a-b, axis=(0, 1)))) < .021
    lines = ['// Generated from the actual shade-house frame by scripts/estate/pavilion.py.',
             '// Each record stores the origin, three sorted dimensions and their axis order.',
             'export const assemblies='+json.dumps(cuts, separators=(',', ':'))+';',
             'export const addresses=new Float32Array([']
    for i in range(0, len(table), 6):
        lines.append('  '+','.join(map(str, table[i:i+6].ravel()))+',')
    lines.append(']);')
    return data, ('\n'.join(lines)+'\n').encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT/'public'/'estate')
    parser.add_argument('--address', type=Path, default=ROOT/'src'/'land'/'estate'/'yards'/'irradiance.js')
    parser.add_argument('--samples', type=int, default=160)
    parser.add_argument('--pitch', type=float, default=34.)
    parser.add_argument('--threads', type=int, default=1)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    groups = buildings()
    size = chapters(groups, args.pitch)
    print('Texture extent', size, flush=True)
    raw, table, cuts = solve(args, groups, size)
    webp, js = encode(raw, table, cuts)
    for path, data in [(args.output/'pavilion.webp', webp), (args.address, js)]:
        if args.check:
            assert path.read_bytes() == data
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)


if __name__ == '__main__':
    main()

