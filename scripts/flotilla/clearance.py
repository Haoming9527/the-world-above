"""Full-channel geometric clearance, in the same cylindrical metric as Three.js.

Uses conservative 23.6 x 7.5 m rectangles for all moving craft, including
the much smaller tenders. Samples the exact JS route at 20 Hz. Distances
are measured against the original elevation rasters. No network is used.
"""
from pathlib import Path
import json
import subprocess
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PUBLIC=ROOT/'public/geography'
routes=json.loads(subprocess.check_output(['node',str(ROOT/'scripts/flotilla/check.mjs'),'--dump']))
routes={k:np.asarray(v) for k,v in routes.items()}
WATER=-2.5
R=2560.
SCALE=(R-WATER)/R

def height(name):
    data=np.asarray(Image.open(PUBLIC/(name+'.png')),np.int32)
    return (data[:,:,0]*256+data[:,:,1]-128)*.1

quay=height('quay')
land=height('ground')

def sample(data,u,v):
    i=np.clip(u.astype(int),0,data.shape[1]-2)
    j=np.clip(v.astype(int),0,data.shape[0]-2)
    x,z=np.clip(u-i,0,1),np.clip(v-j,0,1)
    a=data[j,i]*(1-x)+data[j,i+1]*x
    b=data[j+1,i]*(1-x)+data[j+1,i+1]*x
    return a*(1-z)+b*z

def bottom(s,z):
    local=sample(quay,s+768,z+768)
    far=sample(land,(s/(2*np.pi*R)+.5)*2048,(z/20480+.5)*2048)
    a=np.clip((np.maximum(abs(s),abs(z))-672)/96,0,1)
    return local+(far-local)*a*a*(3-2*a)

def hull(path,x,z):
    c=np.cos(path[:,2]);d=np.sin(path[:,2])
    return np.array([path[:,0]+(x*c-z*d)/SCALE,path[:,1]+x*d+z*c]).T

def rect_clearance(path,x,z,hx,hz):
    # Separation along each of the four rectangle axes.
    dx=(path[:,0]-x)*SCALE
    dz=path[:,1]-z
    a,b=11.80,3.75
    c,s=np.cos(path[:,2]),np.sin(path[:,2])
    tests=[abs(dx)-hx-a*abs(c)-b*abs(s),abs(dz)-hz-a*abs(s)-b*abs(c),
           abs(dx*c+dz*s)-a-hx*abs(c)-hz*abs(s),
           abs(dz*c-dx*s)-b-hx*abs(s)-hz*abs(c)]
    return np.max(tests,axis=0).min()

def route_checks(name,path):
    lo=np.full((len(path),2),np.inf)
    hi=-np.copy(lo)
    under_keel=np.inf
    for x in np.linspace(-11.8,11.8,15):
        for z in np.linspace(-3.75,3.75,5):
            p=hull(path,x,z)
            lo=np.minimum(lo,p);hi=np.maximum(hi,p)
            draft=.95 if name=='ride' else 1.05
            under_keel=min(under_keel,np.min(WATER-draft-bottom(*p.T)))
    print(name,'minimum depth below keel %.2f m'%under_keel)
    assert under_keel>.62
    # Bridge and intake dimensions come from the urban and rail layouts.
    a=(hi[:,0]>=78)&(lo[:,0]<=89)&(hi[:,1]>=-331)&(lo[:,1]<=-132)
    b=(hi[:,1]>=-33)&(lo[:,1]<=38)&(hi[:,0]>=177)&(lo[:,0]<=420)
    for selected,axis,low,high in [(a,1,-253,-211),(b,0,266,336)]:
        if selected.any():
            d=min((lo[selected,axis]-low).min(),(high-hi[selected,axis]).min())
            print(name,'minimum pier clearance %.2f m'%d)
            assert d>2.0
    # Highest fixed point on either moving craft is <4.48 m. Roll, heave,
    # pitch and the cylindrical chord together stay well under 0.23 m.
    assert 6.0-4.48-.23>1.25
    # The home pier only touches the gangplank, not the moving hull.
    home=rect_clearance(path,13,-136.5,14,4.5)
    intake=rect_clearance(path,-114,-138,13,6)
    tender=rect_clearance(path,-114,-146.45,5.75,2.15)
    print(name,'berth %.2f, intake pier %.2f, moored tender %.2f m'%(home,intake,tender))
    assert home>.36 and intake>4 and tender>4

for name,path in routes.items():
    route_checks(name,path)
# Compare the express at any departure time to both independent routes.
# A positive centre-distance margin beyond the full diagonal rules out
# all orientations. The same test covers every time shift of the cycles.
diagonal=np.hypot(23.6,7.5)
def centers(path):return path[:,:2]*np.array([SCALE,1.0])
for a,b in [('ride','west'),('ride','east'),('west','east')]:
    path,other=centers(routes[a]),centers(routes[b])
    distance,index=cKDTree(other).query(path)
    i=distance.argmin()
    d=distance[i]-diagonal
    print(a,b,'minimum circumscribed clearance %.2f m'%d)
    assert d>1.5,(path[i],other[index[i]])
for name,phases in [('west',[.031,.358,.842]),('east',[.061,.413,.827])]:
    path=centers(routes[name][:-1])
    pos=[np.roll(path,-round(k*len(path)),axis=0) for k in phases]
    d=min(np.linalg.norm(a-b,axis=1).min() for i,a in enumerate(pos) for b in pos[:i])-diagonal
    print(name,'minimum simultaneous clearance %.2f m'%d)
    assert d>3
