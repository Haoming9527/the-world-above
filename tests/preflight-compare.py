"""Compare paired preflight JSON and optional lossless captures. Requires Pillow."""
import argparse
from collections import Counter
import json
import math
from pathlib import Path
from PIL import Image, ImageChops


def require(ok, message):
    if not ok:
        raise ValueError(message)


def programs(run):
    require(run['opts']['signature'] and run['programs'], 'Enable SIGNATURE=1 on both traces')
    return Counter(tuple(sorted((s['len'], s['checksum']) for s in p['stages'])) for p in run['programs'])


def pixels(path, name):
    require(Path(name).name == name, 'Invalid view name')
    folder = path.with_name(path.stem + '-frames')
    with Image.open(folder / (name + '.png')) as image:
        return image.convert('RGB')


def plate_results(run):
    data = run['plateChecks']
    require(not data['remaining'] and not data['sum'], 'Some prepared images remain open')
    require(data['records'], 'No stored RGBA textures were checked')
    plates = Counter()
    for r in data['records']:
        require(len(r['hashes']) == r['levels'], 'Missing mip for ' + r['path'])
        key = (r['path'], r['w'], r['h'], r['format'], tuple(map(tuple, r['hashes'])))
        plates[key] += 1
    sampled = {x[1] for x in data['samples']}
    watched = {x[0] for x in plates}
    require(not sampled - watched, 'Unverified accelerated sources ' + str(sampled - watched))
    transfers = Counter((name, size) for name, size, _wire in data['transfers'])
    require(transfers, 'Resource timing did not record local image transfers')
    return plates, transfers


def compare(paths, max_step, max_removed, max_changes=None):
    a, b = [json.loads(p.read_text()) for p in paths]
    for run in [a, b]:
        require(not run['errors'], 'An input trace contains browser errors')
        require(run['opts']['checks'] and run['checksums'], 'Use camera checks with repeatable poses')
        if run['opts']['walk']:
            require('plateChecks' in run, 'Use UPLOADS=1 on both WALK runs')
    for option in ['walk', 'width', 'height', 'touch', 'dpr', 'tier', 'views', 'frames', 'warmup', 'repeat', 'dwell', 'pixels', 'frozen', 'solar']:
        require(a['opts'].get(option, False) == b['opts'].get(option, False), 'Different ' + option)
    old, new = programs(a), programs(b)
    removed = sum((old - new).values())
    print(sum(new.values()), 'programs in candidate,', removed, 'removed,', sum((new - old).values()), 'added')
    require(not new - old and removed <= max_removed, 'Unexpected program signatures')

    require(len(a['stores']) == len(b['stores']) > 0, 'Enable LEDGER=1 on both traces')
    for x, y in zip(a['stores'], b['stores']):
        for key in ['title', 'live', 'byKind', 'uploaded']:
            require(x[key] == y[key], f"{x['title']} changed {key}")
    print(len(a['stores']), 'matching GL storage and upload checkpoints')

    first, second = a['checksums'], b['checksums']
    require(list(first) == list(second), 'Different camera sequence')
    if 'plateChecks' in a or 'plateChecks' in b:
        require('plateChecks' in a and 'plateChecks' in b, 'Enable UPLOADS=1 on both traces')
        old_plates, old_requests = plate_results(a)
        new_plates, new_requests = plate_results(b)
        require(old_plates == new_plates, 'Texture or mip change in ' +
                str(sorted({x[0] for x in (old_plates - new_plates) + (new_plates - old_plates)})))
        require(not new_requests - old_requests, 'Extra image requests or changed sizes ' +
                str(new_requests - old_requests))
        data = b['plateChecks']
        ride = [size for label, _name, size in data['samples'] if label != 'boot']
        print(len(data['records']), 'matching image stores,', sum(r['levels'] for r in data['records']), 'mip levels')
        print(len(data['samples']), 'prepared images,', data['peak'], 'peak decoded bytes,',
              max(ride, default=0), 'during ride and walk')
        print(len(data['transfers']), 'image requests,', sum(r[2] for r in data['transfers']), 'transfer bytes')
        if data['fallback']:
            print('Forced failures', data['fallback'])
    if a['opts']['walk']:
        require(first == second, 'A destination or lift state changed')
        print(len(first), 'matching route endpoints')
        unmatched = []
    else:
        unmatched = [name for name, frame in first.items() if frame['hash'] != second[name]['hash']]
        print(len(first) - len(unmatched), 'matching framebuffer hashes of', len(first))
    names = set(filter(None, a['opts']['pixels']))
    require(names and names <= first.keys(), 'Select lossless comparison frames using PIXELS')
    for name in sorted(names):
        x, y = [pixels(path, name) for path in paths]
        expected = x.size if a['opts']['walk'] else (first[name]['w'], first[name]['h'])
        require(x.size == y.size == expected, name + ' size mismatch')
        hist = ImageChops.difference(x, y).histogram()
        count = sum(hist[i] for i in range(len(hist)) if i % 256)
        peak = max(i % 256 for i, n in enumerate(hist) if n)
        rms = math.sqrt(sum(n * (i % 256)**2 for i, n in enumerate(hist)) / sum(hist))
        print(f'{name:<16} {count:>8} changed RGB channels    max {peak}    RMS {rms:.7f}')
        require(peak <= max_step, name + ' exceeded channel tolerance')
        if max_changes is not None:
            require(count <= max_changes, name + ' exceeded changed channel count')
    if set(unmatched) - names:
        print('Differing hashes without saved pixels', sorted(set(unmatched) - names))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('logs', type=Path, nargs=2)
    parser.add_argument('--max-step', type=int, default=0, help='Maximum absolute 8-bit RGB change on saved frames')
    parser.add_argument('--max-removed', type=int, default=0, help='Allow up to this many unused programs to disappear')
    parser.add_argument('--max-changes', type=int, help='Limit the number of changed RGB channels per image')
    args = parser.parse_args()
    compare(args.logs, args.max_step, args.max_removed, args.max_changes)
