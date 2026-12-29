"""Independent energy, receiver and eight-plane checks for the courtyard."""
from pathlib import Path
import argparse
import json
import sys
import numpy as np
from PIL import Image

sys.dont_write_bytecode=True
base=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(base/'scripts'/'yard'))
from pack import pack


def check(root):
    meta=json.loads((root/'intake.json').read_text())
    n=meta['vertices']
    triangles=np.fromfile(root/'tri.bin','<f4').reshape(meta['count'],15).astype('f8')
    points=np.fromfile(root/'points.bin','<f4').reshape(n,6)
    output=np.fromfile(root/'points.lit','<f4').reshape(n,18)
    assert np.isfinite(points).all() and np.isfinite(triangles).all()
    assert np.isfinite(output).all() and output.min()>=0
    assert np.allclose(np.linalg.norm(meta['suns'],axis=1),1,atol=1e-9)
    assert np.allclose(np.linalg.norm(points[:,3:6],axis=1),1,atol=1e-6)
    a,b,c,albedo,light=np.split(triangles,5,axis=1)
    tri_area=.5*np.linalg.norm(np.cross(b-a,c-a),axis=1)
    assert np.all((tri_area>0)&np.isfinite(tri_area))
    assert albedo.max()<1.0 and albedo.min()>=0
    weighted=light@np.array([.2126,.7152,.0722])
    emitting=weighted>0
    count=emitting.sum()
    area=tri_area[emitting].sum()
    energy=weighted@tri_area
    assert count>0 and 2.8<area<2.95 and 70.5<energy<73.5
    # The transport image consists of eight successive monochrome slabs.
    # Compare against the uncompressed values, interleaved by vertex.
    image=Image.open(base/'public/plummet/indirect.webp').convert('L')
    assert image.width==1024 and image.height==8*((n+1023)//1024)
    table=np.asarray(image,dtype='f4').reshape(8,-1)[:,:n].T
    reference=pack(output).astype('f4')
    rms=float(np.sqrt(np.mean((table-reference)**2)))
    assert rms<5.1
    cosine=(table[:,:6]/255.)**2*np.array([1.08,.137,.22,.24,.21,.56])
    # Four different solar positions must have independently computed
    # responses. Keep the moving weight's light stations independently lit.
    for a in range(1,5):
        for b in range(a+1,5):
            assert np.abs(cosine[:,a]-cosine[:,b]).mean()>1e-4
    idx=[p for p in meta['bounds'] if p['count']==60 and p['label'].endswith('Worked metal')]
    assert len(idx)==1
    first=idx[0]['first']
    probes=cosine[first:first+60].reshape(10,6,6)
    weights=np.array([.34,.145,.145,.145,.145,.08])
    field=np.sum(weights[None,:,None]*probes,axis=1)
    assert np.all(field[:,0]>0) and np.all(field[:,5]>0)
    print('Opal area %.5f m² across %d faces, integrated Y × area %.3f'%(area,count,energy))
    print('WebP RMS %.3f / 255 across %d receiver sites'%(rms,n))
    print('Approximate local lamp term at ten stations',field[:,5].round(4).tolist())


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('directory',type=Path)
    check(p.parse_args().directory)
