"""Solar survey of the spread, partly drawn and gathered apartment curtains.

Input is a fully solved, independently checked pot + garment survey.
Each block is reproducible and can be rendered on a separate worker.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from seams import coalesce


def read(path):
    return json.loads(path.read_text())


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()


def plan(root,paths):
    m=read(root/'meta.json')
    cfg=read(root/'settings.json')
    seats=read(root/'coincident.json')
    # Avoid expensive retracing of rays inside already surveyed cloth.
    # Preserve all ordinary row indices. Later blocks replace their own rows.
    panels=m['totalPixels']+m['vertexCount']
    anchors=(root/'anchors.bin').stat().st_size//24
    count=panels+anchors
    blocks=[]
    # Stable block boundaries preserve the per-receiver sampling sequence.
    chunk=196608
    for a in range(0,panels,chunk):
        blocks.append([a,min(a+chunk,panels),paths,11861])
    blocks.append([panels,count,max(paths,4096),11861])
    for item in cfg.get('refinements',[]):
        i=m['totalPixels']+item['start']
        if item['samples']>paths:
            blocks.append([i,i+item['count'],item['samples'],11861])
    fabric=seats['cushions']
    i=m['totalPixels']+fabric['start']
    if fabric['samples']>paths:
        blocks.append([i,i+fabric['count'],fabric['samples'],5193])
    files=['tri.bin','pts.bin','anchors.bin','samples.bin','meta.json','coincident.json']
    return dict(blocks=blocks,anchors=anchors,panels=panels,count=count,
                paths=paths,depth=cfg['bounces'],suns=m['suns'][:2],first=m['totalPixels'],
                files={k:digest(root/k) for k in files})


def measure(root,exe,out,cfg,low,high):
    src=np.memmap(root/'samples.bin','<f4','r').reshape(-1,6)
    static=src[:cfg['panels']]
    anchors=np.memmap(root/'anchors.bin','<f4','r').reshape(-1,6)
    points=np.r_[static,anchors]
    assert len(points)==cfg['count']
    for j,(a,b,spp,seed) in enumerate(cfg['blocks']):
        if not low<=j<high:continue
        stamp=out/f'b{j:02}.json'
        target=out/f'b{j:02}.lit'
        if stamp.exists():
            check=read(stamp)
            assert target.stat().st_size==(b-a)*72
            assert check['digest']==digest(target)
            print('Previously traced',j,flush=True)
            continue
        chunk=out/f'b{j:02}.pts'
        points[a:b].tofile(chunk)
        args=[str(exe.resolve()),str(root/'tri.bin'),str(chunk),str(target),'--spp',str(spp),
              '--bounces',str(cfg['depth']),'--seed',str(seed),'--folds','--batch','8388608']
        for sun in cfg['suns']:
            args+=['--sun',*map(str,sun)]
        print(f'Begin {j:02}',a,b,spp,flush=True)
        subprocess.run(args,check=True)
        data=np.fromfile(target,'<f4').reshape(b-a,18)
        assert np.isfinite(data).all() and np.min(data)>=0
        stamp.write_text(json.dumps(dict(digest=digest(target),points=digest(chunk))))
        print(f'Complete {j:02}',float(np.mean(data)),float(np.max(data)),flush=True)


def stitch(root,out,cfg):
    n=cfg['count']
    joined=np.zeros((n,18),dtype='<f4')
    weight=np.zeros(n,dtype=int)
    for j,(a,b,spp,_) in enumerate(cfg['blocks']):
        stamp=read(out/f'b{j:02}.json')
        target=out/f'b{j:02}.lit'
        assert digest(target)==stamp['digest']
        assert digest(out/f'b{j:02}.pts')==stamp['points']
        joined[a:b]=np.fromfile(target,'<f4').reshape(b-a,18)
        weight[a:b]=spp
    assert np.all(weight>=cfg['paths'])
    v=slice(cfg['first'],cfg['panels'])
    p=np.memmap(root/'pts.bin','<f4','r').reshape(-1,6)
    counts=coalesce(p,joined[v],weight[v])
    previous=read(root/'coincident.json')
    assert all(previous[k]==x for k,x in counts.items())
    print('Coalesced',counts)
    out_path=out/'morning.bin'
    joined.tofile(out_path)
    counts.update(sha256=digest(out_path),
                  paths=sum((b-a)*spp for a,b,spp,_ in cfg['blocks']))
    (out/'morning.json').write_text(json.dumps(counts,indent=2))


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('exe',type=Path)
    p.add_argument('out',type=Path)
    p.add_argument('--paths',type=int,default=2048)
    p.add_argument('--start',type=int,default=0)
    p.add_argument('--stop',type=int)
    args=p.parse_args()
    cfg=plan(args.root,args.paths)
    args.out.mkdir(exist_ok=True,parents=True)
    file=args.out/'plan.json'
    if file.exists():
        assert cfg==read(file),'The input data or survey changed. Use a fresh output folder.'
    else:file.write_text(json.dumps(cfg,indent=2))
    last=len(cfg['blocks']) if args.stop is None else args.stop
    measure(args.root,args.exe,args.out,cfg,args.start,last)
    if last>=len(cfg['blocks']):stitch(args.root,args.out,cfg)
