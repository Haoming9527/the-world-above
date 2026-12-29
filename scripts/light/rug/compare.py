"""Compare GPU direct visibility against supersampled triangle projections."""
import cv2, json, sys
import numpy as np
from pathlib import Path
root=Path(sys.argv[1] if len(sys.argv)>1 else '../work/rug')
d=json.loads((root/'feet.json').read_text())
n,step=d['n'],d['step']
suns=np.asarray(d['suns'])
rings=np.array(d['rows']).reshape(8,5,4)
raw=np.fromfile(root/'silhouette.bin',np.uint8).reshape(8,len(suns),n,n)/255
ss=6; samples=32
radius=np.arange(n)-(n-1)*.5
rad=np.hypot(radius[:,None],radius[None,:])*step
def cone(s):
    a=np.cross(s,[0.,1.,0.]);a/=np.linalg.norm(a)
    b=np.cross(a,s)
    i=np.arange(samples)+.5
    w=2*np.pi*0.61803398875*i
    return s+(np.cos(w[:,None])*a+np.sin(w[:,None])*b)*np.tan(np.deg2rad(.265))*np.sqrt(i[:,None]/samples)
def trim(tri,rise):
    if not rise:return tri
    out=[]
    for face in tri-[0.,rise,0.]:
        poly=[]
        a=face[-1]
        for b in face:
            if (a[1]>=0)!=(b[1]>=0):
                poly.append(a+(b-a)*(a[1]/(a[1]-b[1])))
            if b[1]>=0:poly.append(b)
            a=b
        for j in range(2,len(poly)):
            out.append([poly[0],poly[j-1],poly[j]])
    return np.asarray(out)

def cast(tri,sun):
    mask=np.zeros((n*ss,n*ss),np.uint8)
    accum=np.zeros((n,n))
    for s in cone(sun):
        projected=tri[...,[0,2]]-tri[...,1:2]*(s[[0,2]]/s[1])
        px=np.rint(projected*(ss/step)+(ss*n-1)*.5).astype(np.int32)
        mask.fill(0)
        for face in px:cv2.fillConvexPoly(mask,face,1)
        accum+=mask.reshape(n,ss,n,ss).mean(axis=(1,3))
    return accum/samples
def compare(y,z,mask):
    actual=z[mask];reference=y[mask]
    miss=np.abs(actual-reference).mean()
    selected=reference>.98
    union=np.maximum(actual,reference).sum()
    iou=np.minimum(actual,reference).sum()/union if union else np.nan
    return (miss*100,iou*100,(actual[selected].mean()*100 if np.any(selected) else np.nan),(actual-reference).mean()*100)
reference=None
valid=np.ones((8,n,n),dtype=bool)
if d.get('heightField'):
    reference=np.fromfile(root/'visibility.bin','<f4').reshape(raw.shape)
    valid=np.fromfile(root/'valid.bin',np.uint8).reshape(8,n,n)>0
    assert valid[:,rad<.042].all()
    print('Covered probes',int(valid.sum()*len(suns)))
    assert np.isfinite(reference).all() and np.min(reference)>=0 and np.max(reference)<=1
near=[];mid=[];far=[]
for i in range(8):
    tri=np.asarray(d['strips'][i])
    tri[...,[0,2]]-=rings[i,0,:2]
    tri=trim(tri,d.get('rise',0.))
    for j,s in enumerate(suns):
        truth=cast(tri,s) if reference is None else reference[i,j]
        for array,lo,hi in [(near,.015,.042),(mid,.042,.075),(far,.075,.09)]:
            array.append(compare(truth,raw[i,j],valid[i]&(rad>=lo)&(rad<hi)))
for key,row in [('near',near),('mid',mid),('far',far)]:
    q=np.array(row)
    print(key,'MAE%, IoU%, actual full shade%, area bias%')
    print('ALL',np.round(np.nanmean(q,axis=0),3), 'max MAE',round(q[:,0].max(),2))
    for name,s in zip(d['hours'],np.nanmean(q.reshape(8,len(suns),4),axis=0)):print(name,np.round(s,2))
(root/'direct.json').write_text(json.dumps(dict(near=near,mid=mid,far=far),indent=2).replace("NaN","null"))
for rows,limit,maximum in [(near,.75,2.5),(mid,.5,1.4),(far,.8,3.2)]:
    q=np.asarray(rows)
    assert np.nanmean(q[:,0])<limit
    assert np.nanmax(q[:,0])<maximum
    assert np.nanmean(q[:,1])>90
