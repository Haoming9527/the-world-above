"""Check the response of the observation shelf in actual live page captures."""
import argparse
from pathlib import Path
import json
import numpy as np
from PIL import Image

def read(folder, name):
    return np.asarray(Image.open(folder / (name+'.png')).convert('RGB'), dtype=np.int16)

def inset(frame, upper, lower):
    h,w = frame.shape[:2]
    return frame[round(h*upper):round(h*lower),round(w*.276):round(w*.722)]

def yprime(a):
    return np.dot(a,[.2126,.7152,.0722])

def metrics(folder):
    report = json.loads((folder/'report.json').read_text())
    assert not report['errors'], report['errors']
    assert all(row['error']==0 for row in report['records'].values())
    for name, top, bottom in [('bore',.901,.994),('console',.53,.62)]:
        day = read(folder,name)
        night = read(folder,name+'Night')
        diff = np.abs(day-night)
        panel = yprime(inset(day,top,bottom))
        values = np.percentile(panel,[5,50,95])
        glare = int(diff.max())
        drift = int(inset(diff,top,bottom).max())
        print(name,'5th, median and 95th Y′',np.round(values,3),
              'maximum day-night difference, frame and sill',glare,drift)
        # Guard against a crushed or blown-out sill and an interior that
        # changes with the exterior clock while in a fully enclosed bore.
        assert 8 < values[1] < 152 and values[2]-values[0] > 2.5
        assert drift<=3 and glare<=9
    phase = np.abs(read(folder,'bore')-read(folder,'phase'))
    gain = float(np.mean(inset(phase,.901,.994)))
    print('Moving 350 ms, mean absolute channel difference at sill',round(gain,4))
    assert gain>1, 'Unresponsive to the passing lamp'
    if report['stats']:
        s = report['stats']['summary']
        print('Arrival frame rate',round(s['scene']['fps'],2))
        print('Isolated vehicle GPU ms',s['vehicle']['gpu'])
        print('Visible vehicle triangles',s['vehicle']['tris'])

def timings(folder):
    paths = [folder/'report.json',*sorted(folder.glob('timing-*.json'))]
    values = []
    for path in paths:
        report = json.loads(path.read_text())
        stats = report['stats']
        assert not report['errors'] and stats
        assert stats['linkedAtStart'] and stats['linkedAtStart']==stats['linkedAtEnd'], 'Cold vehicle shader on arrival'
        s = stats['summary']
        scene,vehicle = s['scene'],s['vehicle']
        assert not scene['error'] and not vehicle['error']
        values.append([scene['fps'],scene['pacing']['p95'],scene['gpu']['p50'],scene['gpu']['p95'],
                vehicle['gpu']['p50'],vehicle['gpu']['p95'],vehicle['update']['p50'],
                vehicle['tris']['p50'],vehicle['draws']['p50']])
    print('Columns are fps, pacing p95 ms, scene GPU p50/p95 ms, vehicle GPU p50/p95 ms, update ms, triangles and draws')
    for path,row in zip(paths,values):
        print(path.name,*(f'{v:.3f}' for v in row))
    print('Median',*(f'{v:.3f}' for v in np.median(values,axis=0)))

def matching(a,b):
    records = [json.loads((folder/'report.json').read_text())['records'] for folder in (a,b)]
    count = pixels = changed = peak = 0
    for name in sorted(records[0].keys() & records[1].keys()):
        if 'platform' not in records[0][name]['pose']:continue
        assert records[0][name]['pose']==records[1][name]['pose']
        delta = np.max(np.abs(read(a,name)-read(b,name)),axis=2)
        pixels+=delta.size
        changed+=int(np.count_nonzero(delta))
        peak=max(peak,int(delta.max()))
        count+=1
    print('Matching platform views',count,'pixels',pixels,'changed',changed,'max difference',peak)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('directory',type=Path)
    parser.add_argument('--timing-only',action='store_true')
    parser.add_argument('--platform-baseline',type=Path,help='Compare platform-only captures at identical camera positions')
    args=parser.parse_args()
    if args.timing_only:
        timings(args.directory)
    elif args.platform_baseline:
        matching(args.directory,args.platform_baseline)
    else:
        metrics(args.directory)
