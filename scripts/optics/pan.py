"""Image stability under a precisely commanded pure rotation.

Compute residuals after returning every view to the first ray using the
perspective matrix, with a separate gradient measurement at native scale.
The source frames, stationary objects and camera poses are specified in
tests/integration.mjs. Reject sequences with moving clocks.
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np

root=Path(sys.argv[1])
settings=json.loads((root/'settings.json').read_text())
assert not settings["live"]
data=settings["meta"]
w,h=data['real']
px,py=data['p'][0],data['p'][5]
K=np.array([[.5*w*px,0,-(w-1)/2],[0,-.5*h*py,-(h-1)/2],[0,0,-1.]])
ik=np.linalg.inv(K)
pan=settings['pan']

def X(t):
    c,s=np.cos(t),np.sin(t)
    return np.array([[1,0,0],[0,c,-s],[0,s,c]])

def Y(t):
    c,s=np.cos(t),np.sin(t)
    return np.array([[c,0,s],[0,1,0],[-s,0,c]])

patches={
   'bed':(-.119,{'leaves':(283,165,662,403),'rug':(1422,700,1860,798),
                  'mullion':(836,120,878,553),'wood':(792,863,1317,975),
                  'outside':(893,333,1182,492),'chair':(1436,432,1677,659),
                  'throw':(191,876,656,1044)}),
   'door':(-.083,{'west':(212,120,695,866),'east':(1301,250,1702,615)}),
   'rail':(.145,{'truss':(561,154,1171,631),'shore':(565,621,1280,852),
                 'bridge':(1090,785,1513,995),'water':(685,881,1021,1006)}),
   'table':(-.319,{'centre':(753,351,1371,945)}),
   'street':(-.032,{'centre':(553,257,1325,916)})
}
results={}
for area,(pitch,regions) in patches.items():
    if not (root/area).exists():continue
    results[area]={}
    regions={k:tuple(round(v*(w/1920 if i%2==0 else h/1080)) for i,v in enumerate(b)) for k,b in regions.items()}
    for id in settings['variants']:
        stack={k:[] for k in regions}
        freq={k:[] for k in regions}
        grad={k:[] for k in regions}
        for f in sorted((root/area).glob(id+'-*.png')):
            i=int(f.stem.split('-')[-1])
            M=K@X(-pitch)@Y(-i*pan)@X(pitch)@ik
            im=cv2.imread(str(f),cv2.IMREAD_GRAYSCALE).astype(np.float32)
            assert im.shape==(h,w)
            out=cv2.warpPerspective(im,M,(w,h),flags=cv2.WARP_INVERSE_MAP|cv2.INTER_LANCZOS4)
            for k,(x0,y0,x1,y1) in regions.items():
                stack[k].append(out[y0:y1,x0:x1].copy())
                native=im[y0:y1,x0:x1]
                freq[k].append(np.sqrt(np.mean((native-cv2.GaussianBlur(native,(7,7),1.02))**2)))
                broad=cv2.GaussianBlur(native,(11,11),2.)
                grad[k].append(np.std(broad))
        result={}
        for name,frames in stack.items():
            assert len(frames)==settings['frames'] and len(frames)>1
            a=np.stack(frames,axis=0)
            residual=np.std(a,axis=0)
            result[name]=[round(float(v),3) for v in [np.mean(residual**2)**.5,
               np.percentile(residual,95), np.percentile(residual,99.9),np.mean(freq[name]),np.mean(grad[name])]]
        results[area][id]=result
    print(area,'RMS of per-ray variation, P95, P99.9, fine detail RMS, broad contrast RMS')
    for name in regions:
        print(name,*[f"{v}={results[area][v][name]}" for v in settings['variants']])
(root/'stability.json').write_text(json.dumps(results,indent=2))

