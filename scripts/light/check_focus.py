"""Cross-check tagged static vertices against a fresh, higher-path solve."""
import argparse, gzip, json, subprocess
from pathlib import Path
import numpy as np
from pack import compress, encode


def verify(root,solver,index,spp):
    meta=json.loads((root/'meta.json').read_text())
    install=root/'finished'
    cache=json.loads((install/'index.json').read_text())
    assert cache['hash']==meta['hash']
    item=meta['refinements'][index]
    assert item in cache['refinements'] and spp>item['samples']>cache['samples']
    start=item['start']; end=start+item['count']
    name=root/f'focus-{index}'
    pts=name.with_suffix('.pts')
    points=np.memmap(root/'pts.bin','<f4','r').reshape(-1,6)
    assert pts.read_bytes()==points[start:end].tobytes()
    original=np.fromfile(name.with_suffix('.base'),'<f4').reshape(end-start,18)
    refined=np.fromfile(name.with_suffix('.lit'),'<f4').reshape(end-start,18)
    whole=np.memmap(root/'response.bin','<f4','r').reshape(-1,18)
    np.testing.assert_array_equal(refined,whole[meta['totalPixels']+start:meta['totalPixels']+end])
    codes=gzip.decompress((install/'details.bin').read_bytes())[12*start:12*end]
    merged=refined
    if (root/'coincident.json').is_file():
        corrected=np.memmap(root/'corrected/response.bin','<f4','r').reshape(-1,18)
        merged=corrected[meta['totalPixels']+start:meta['totalPixels']+end]
    assert codes==encode(compress(merged)).tobytes()

    reference=name.with_suffix('.reference')
    args=[str(solver.resolve()),str(root/'tri.bin'),str(pts),str(reference),
          '--spp',str(spp),'--bounces',str(cache['bounces']),'--batch','8388608',
          '--seed','19757','--portal','-3.85','0.055','3.85','2.692','-3.786']
    for sun in meta['suns']:
        args+=['--sun',*map(str,sun)]
    subprocess.run(args,check=True)
    truth=np.fromfile(reference,'<f4').reshape(end-start,18)
    assert np.isfinite(truth).all() and truth.min()>=0
    report={'receivers':end-start,'control':cache['samples'],'selected':item['samples'],'reference':spp}
    # Compare every receiver. RMS-relative error avoids dividing by nearly
    # black irradiance at enclosed points under cuffs or between stitches.
    def rms(x):return float(np.sqrt(np.mean(x*x)))
    for key,column in [('sky',0),('sunriseBounce',3),('lamps',6)]:
        def y(data):return data[:,column:column+3]@np.array([.2126,.7152,.0722])
        goal=y(truth)
        before,after,pooled=(rms(y(q)-goal)/rms(goal) for q in (original,refined,merged))
        report[key]=dict(original=before,refined=after,pooled=pooled,referenceRms=rms(goal))
        print(f'{key} normalized RMS error {100*before:.3f}% -> {100*after:.3f}% -> {100*pooled:.3f}% pooled')
        assert after<before and pooled<before
    name.with_suffix('.json').write_text(json.dumps(report,indent=2))


if __name__=='__main__':
    command=argparse.ArgumentParser()
    command.add_argument('scratch',type=Path)
    command.add_argument('executable',type=Path)
    command.add_argument('--index',default=0,type=int)
    command.add_argument('--samples',default=32768,type=int)
    a=command.parse_args()
    verify(a.scratch,a.executable,a.index,a.samples)
