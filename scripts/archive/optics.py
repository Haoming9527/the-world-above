"""Measure the isolated archive at equal camera positions and exposure."""
from pathlib import Path
from itertools import combinations
from statistics import median
from PIL import Image
import json,sys
import numpy as np

def compare(directory):
    report=json.loads((directory/'views.json').read_text())
    print(directory,report['chrome'],report['driver'])
    poses=report['views']
    def load(name):
        with Image.open(directory/(name+'.png')) as im:
            assert im.size==tuple(poses[name].get('size',(1600,1000))),name
            data=np.asarray(im.convert('RGB'),dtype=np.float32)
        assert np.isfinite(data).all() and np.ptp(data)>0,name
        return data
    for key in poses:load(key)
    def match(a,b,ignore_time=False):
        keys=['eye','target','exposure','fov','size']
        if not ignore_time:keys.append('time')
        for k in keys:
            assert poses[a].get(k)==poses[b].get(k),(a,b,k)
    cards=['first','bridge','garden','boat']
    records={k:load(k)[193:719,207:1386] for k in cards}
    diffs=[]
    for a,b in combinations(cards,2):
        match(a,b)
        diffs.append(np.abs(records[a]-records[b]).mean())
    assert min(diffs)>0
    print('Six pairs of records, mean absolute RGB changes', np.round(diffs,3))
    # Same instrument, hour and exposure. The control disables just the
    # reflected cubemap and leaves the fallback sky radiance in place.
    match('reflection','diagnosticNoProbe')
    delta=np.abs(load('reflection')-load('diagnosticNoProbe'))
    assert np.count_nonzero(delta)>0
    print('Probe RGB absolute, mean p95 max',np.round([delta.mean(),np.percentile(delta,95),delta.max()],3))
    for close,far in [('at52','distant'),('near52night','far52night'),('oblique','obliqueFar')]:
        match(close,far)
        diff=(load(far)-load(close))[446:535,650:950]
        m=diff.mean(axis=(0,1))
        d=np.abs(diff)
        assert report['reports'][far]['triangles']<report['reports'][close]['triangles']
        print(f'{close} mean RGB shift',np.round(m,3),'absolute mean and p95',np.round([d.mean(),np.percentile(d,95)],3))
    standard='sunrise'
    for name in [standard,'daylight','late','closedShutters']:
        match(name,standard,True)
        image=load(name)
        delta=np.abs(image-load(standard))
        if name!=standard:assert delta.max()>0
        print(name,'fixed exposure, mean RGB',np.round(image.mean((0,1)),2),'mean absolute difference from sunrise',round(float(delta.mean()),2))
    if 'gpuMs' in report['reports']:
        times=report['reports']['gpuMs']
        for k,entry in times[0].items():
            if entry is None:
                print(k,'GPU timer unavailable')
                continue
            assert all(i[k]['samples']==48 for i in times)
            med,p90=[median(i[k][q] for i in times) for q in ['median','p90']]
            print(k,'median and p90 GPU time in ms',round(med,4),round(p90,4))

if __name__=='__main__':
    if len(sys.argv)==1:raise SystemExit('Expected one or more full archive capture directories.')
    for folder in sys.argv[1:]:compare(Path(folder))
