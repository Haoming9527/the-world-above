"""Pool identical diffuse receivers and resolve the two upholstered pads.

Raw path data, chart texels, air probes and every scene primitive stay
unchanged. Only the vertex portion of corrected/response.bin is written.
"""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np


def read(path):
    return json.loads(path.read_text())


def coalesce(points, light, weights):
    """Estimate one Lambertian transfer for each exact float32 (p,n).

    UVs, tint and material ID do not enter the outgoing *white* diffuse
    response. No distance threshold is used. Two surfaces a single ULP
    apart, or opposite sides of a thin shell, remain distinct. A weighted
    sum in linear space preserves the energy of all contributing paths.
    """
    assert points.shape == (len(light),6) and weights.shape == (len(light),)
    assert points.dtype == np.dtype('<f4') and np.isfinite(points).all()
    assert np.isfinite(light).all() and np.min(weights)>0
    key=np.ascontiguousarray(points).copy()
    key[key==0.]=0.  # Canonicalise negative zero, including axis normals.
    _,ids,counts=np.unique(key.view('V24').ravel(),return_inverse=True,return_counts=True)
    same=np.flatnonzero(counts[ids]>1)
    if len(same):
        groups=np.cumsum(counts>1)[ids[same]]-1
        w=weights[same].astype(np.float64)
        total=np.bincount(groups,weights=w)
        for j in range(light.shape[1]):
            response=np.bincount(groups,weights=w*light[same,j])/total
            light[same,j]=response[groups]
    return {'receivers':int(len(same)),'groups':int(np.sum(counts>1)),'largest':int(counts.max())}


def trace(root,solver,points,paths,seed,name):
    meta=read(root/'meta.json')
    cache=read(root/'settings.json')
    src=root/(name+'.pts')
    out=root/(name+'.lit')
    points.tofile(src)
    command=[str(solver.resolve()),str(root/'tri.bin'),str(src),str(out),
             '--spp',str(paths),'--bounces',str(cache['bounces']),'--batch','8388608',
             '--seed',str(seed),'--portal','-3.85','0.055','3.85','2.692','-3.786']
    for sun in meta['suns']:
        command+=['--sun',*map(str,sun)]
    subprocess.run(command,check=True)
    result=np.fromfile(out,'<f4').reshape(len(points),18)
    assert np.isfinite(result).all() and np.min(result)>=0
    return result


def stitch(root,solver,spp):
    meta=read(root/'meta.json')
    cache=read(root/'settings.json')
    fabric=read(root/'chair-fabric.json')
    first=meta['totalPixels']
    last=first+meta['vertexCount']
    points=np.memmap(root/'pts.bin','<f4','r').reshape(-1,6)
    assert len(points)==last-first
    original=np.memmap(root/'response.bin','<f4','r').reshape(-1,18)
    data=original[first:last].copy()
    weights=np.full(len(points),cache['samples'],dtype=np.int64)
    for part in cache.get('refinements',[]):
        weights[part['start']:part['start']+part['count']]=part['samples']
    start=fabric['start']
    end=start+fabric['count']
    assert 0<=start<end<=len(points)
    # The upholstery occupies one complete, untagged batch. A future
    # overlap with another selectively refined range must be resolved.
    assert np.all(weights[start:end]==cache['samples'])
    if spp>cache['samples']:
        data[start:end]=trace(root,solver,points[start:end],spp,5193,'cushions')
        weights[start:end]=spp
    report=coalesce(points,data,weights)
    corrected=np.memmap(root/'corrected/response.bin','<f4','r+').reshape(-1,18)
    assert len(corrected)==len(original)
    corrected[first:last]=data
    corrected.flush()
    report.update(cushions={**fabric,'samples':int(weights[start:end].min())})
    (root/'coincident.json').write_text(json.dumps(report,indent=2))
    print('Identical diffuse receivers',report)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=Path)
    parser.add_argument('solver',type=Path)
    parser.add_argument('--spp',type=int,default=32768)
    args=parser.parse_args()
    assert args.spp>0
    stitch(args.root,args.solver,args.spp)
