"""Measure luma variation after rotating each exposure onto identical rays.

Use the native, undistorted display values. A fifth-order spline avoids
quantizing subpixel coordinates during inverse projection. Broad contrast
and high-frequency energy provide independent penalties for loss of detail.
"""
from pathlib import Path
import json
import sys
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

def rms(a):
    return float(np.mean(a*a)**.5)

def regions(tag):
    if tag=='touch':
        return {
           'bird':(211,698,245,731),'leg':(200,714,244,737),
           'landingTop':(341,692,410,731),'skyline':(61,643,412,690),
           'upperRail':(65,714,258,750),'grip':(152,745,197,856),
           'post':(148,854,180,979),'landing':(145,856,325,893),
           'pier':(176,884,417,909),'wall':(240,934,392,951),
           'box':(225,915,435,953),'brace':(203,946,235,975),
           'handrail':(180,961,384,977),'full':(82,841,425,985)}
    if tag=='desktop':
        return {
           'bird':(614,965,704,1035),'head':(667,964,703,991),
           'crest':(673,968,699,980),'tail':(616,1007,660,1034),
           'rail':(689,1011,849,1051),'ferry':(574,916,713,959),
           'wave':(713,956,844,1008),'full':(573,892,846,1058)}
    raise ValueError(tag)

def read(path):
    meta=json.loads((path/'log.json').read_text())
    info=meta['info']
    x,y,w,h=info['box']
    W,H=info['width'],info['height']
    k=np.array([[.5*W*info['p'][0],0,x-(W-1)/2],[0,-.5*H*info['p'][5],y-(H-1)/2],[0,0,-1.]])
    yy,xx=np.mgrid[:h,:w]
    world=np.linalg.inv(k)@np.stack([xx,yy,np.ones_like(xx)]).reshape(3,-1)
    def images(a):
        assert a['gl']==0
        data=np.fromfile(path/a['name'],np.uint8).reshape(info['frames'],h,w,4)[:,::-1,:,:3]
        assert np.ptp(data)>80
        return data.astype(np.float32)@np.array([.2126,.7152,.0722],np.float32)
    def align(im,theta):
        s,c=np.sin(theta),np.cos(theta)
        rot=np.array([[c,0,-s],[0,1,0],[s,0,c]])
        proj=(k@rot@world).reshape(3,h,w)
        uv=proj[1::-1]/proj[2:]
        return map_coordinates(im,uv,order=5,mode='nearest')
    def evaluate(a):
        scans=images(a)
        aligned=np.stack([align(scan,theta) for scan,theta in zip(scans,a['angles'])])
        residual=np.std(aligned,axis=0)
        band=scans-gaussian_filter(scans,(0,.84,.84))
        coarse=gaussian_filter(scans,(0,2.,2.))
        result={}
        for name,(x0,y0,x1,y1) in regions(path.name).items():
            r=np.s_[y0-y:y1-y,x0-x:x1-x]
            if x0<x or y0<y or x1>x+w or y1>y+h:continue
            v=residual[r]
            result[name]=dict(
                flicker=rms(v),p95=float(np.percentile(v,95)),
                p999=float(np.percentile(v,99.9)),fine=rms(band[(slice(None),)+r]),
                broad=float(np.mean(np.std(coarse[(slice(None),)+r],axis=(1,2)))))
        return result
    summary={}
    for item in meta['results']:
        assert len(item['angles'])==info['frames']
        pair=str(item['sampleCount'])+'x '+str(item['speed'])+'px'
        summary.setdefault(pair,{})['old' if item['legacy'] else 'now']=evaluate(item)
    print(path.name,'Per-ray RMS and native detail, display codes')
    for pair,profiles in summary.items():
        print(pair,' '.join(profiles))
        for label in regions(path.name):
            if any(label not in p for p in profiles.values()):continue
            print('%9s'%label,' '.join('%6.2f'%p[label]['flicker'] for p in profiles.values()),' ',
                  ' '.join('%6.2f'%p[label]['fine'] for p in profiles.values()))
    (path/'variation.json').write_text(json.dumps(summary,indent=2))
if __name__=='__main__':
    for root in sys.argv[1:]:
        for folder in sorted(Path(root).iterdir()):
            if (folder/'log.json').exists():
                read(folder)
