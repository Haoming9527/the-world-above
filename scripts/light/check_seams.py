"""Check exact-coincident receiver means and sample independent chair estimates."""
import argparse
import gzip
import json
import shutil
from pathlib import Path

import numpy as np

from pack import compress,encode
from seams import read,trace


def verify(root,solver,spp):
    d=read(root/'meta.json')
    counts=read(root/'coincident.json')
    settings=read(root/'settings.json')
    seat=counts['cushions']
    a=seat['start']
    b=a+seat['count']
    first=d['totalPixels']
    last=first+d['vertexCount']
    points=np.memmap(root/'pts.bin','<f4','r').reshape(-1,6)
    base=np.memmap(root/'response.bin','<f4','r').reshape(-1,18)[first:last]
    fixed=np.memmap(root/'corrected/response.bin','<f4','r').reshape(-1,18)[first:last]
    emitted=gzip.decompress((root/'finished/details.bin').read_bytes())
    assert encode(compress(fixed)).tobytes()==emitted[:len(points)*12]
    # Paired browser controls use the original vertex rows, retaining
    # the final air, chart, ceramic and scene records byte for byte.
    control=root/'before-seams'
    shutil.copytree(root/'finished',control,dirs_exist_ok=True)
    prior=encode(compress(base)).tobytes()+emitted[len(points)*12:]
    (control/'details.bin').write_bytes(gzip.compress(prior,compresslevel=6,mtime=0))
    # Recover the expected result without using the production grouping code.
    # Sort numerically by all six coordinates. A normal discontinuity may be
    # physically meaningful even when the position is exactly the same.
    order=np.lexsort(points.T)
    change=np.any(points[order[1:]]!=points[order[:-1]],axis=1)
    boundaries=np.r_[0,np.flatnonzero(change)+1,len(points)]
    sizes=np.diff(boundaries)
    assert counts['groups']==int(np.sum(sizes>1))
    assert counts['receivers']==int(sizes[sizes>1].sum())
    assert np.all(fixed[order[:-1][~change]]==fixed[order[1:][~change]])
    source=base.copy()
    weights=np.full(len(points),settings['samples'],dtype=float)
    for part in settings.get('refinements',[]):
        region=slice(part['start'],part['start']+part['count'])
        weights[region]=part['samples']
    if seat['samples']>settings['samples']:
        source[a:b]=np.fromfile(root/'cushions.lit','<f4').reshape(-1,18)
        assert (root/'cushions.pts').read_bytes()==points[a:b].tobytes()
        weights[a:b]=seat['samples']
    flat=order[boundaries[:-1]]
    singleton=flat[sizes==1]
    np.testing.assert_array_equal(fixed[singleton],source[singleton])
    expected=np.add.reduceat(weights[order],boundaries[:-1])
    for i in range(18):
        sums=np.add.reduceat(source[order,i]*weights[order],boundaries[:-1])
        np.testing.assert_allclose(fixed[flat,i]*expected,sums,rtol=8e-8,atol=1e-10)
    # Sample all distinct seat locations at an independent angular scramble.
    unique=flat[(flat>=a)&(flat<b)]
    assert spp>seat['samples']>=settings['samples']
    truth=trace(root,solver,points[unique],spp,99729,'chair-reference')
    report={'distinct':len(unique),'reference':spp}
    coeff=np.array([.2126,.7152,.0722])
    for label,col in [('sky',0),('sunriseBounce',3),('lamps',6)]:
        def y(data):return data[:,col:col+3]@coeff
        def rms(data):return np.sqrt(np.mean(data*data))
        ref=y(truth)
        before,after=(float(rms(y(v[unique])-ref)/rms(ref)) for v in (base,fixed))
        report[label]=dict(original=before,final=after)
        print(label,'relative RMS %.3f%% -> %.3f%%'%(100*before,100*after))
        assert after<before
    report['poles']=[]
    for idx in np.flatnonzero((sizes>8)&(flat>=a)&(flat<b)):
        # Skip unlit undersides when computing relative lamp error.
        group=order[boundaries[idx]:boundaries[idx+1]]
        if fixed[group[0],6:9]@coeff<.0001:continue
        lamp=base[group,6:9]@coeff
        report['poles'].append(dict(n=len(group),spread=float(lamp.std()/lamp.mean()),
                                    mean=float(lamp.mean()),pooled=float(fixed[group[0],6:9]@coeff)))
    print('Poles above lamp threshold',report['poles'])
    (root/'chair-accuracy.json').write_text(json.dumps(report,indent=2))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('root',type=Path)
    p.add_argument('solver',type=Path)
    p.add_argument('--spp',type=int,default=65536)
    a=p.parse_args()
    verify(a.root,a.solver,a.spp)
