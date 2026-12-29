"""Coursed river pebbles and dark rosettes on the west and east walks."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter

out=Path(__file__).resolve().parents[2]/'public/lido'
rng=np.random.default_rng(6107)
n=512;count=39
# Laying out the courses on a 45-degree bias keeps the dark diamond
# bands continuous. The staggered picks retain a hand-laid edge.
u,v=np.meshgrid(np.arange(2*count),np.arange(-count,count))
a=u/count+(v%2)*.509/count
b=v/count
x=(a+b)*.5;z=(a-b)*.5
ok=(x>=0)&(x<1)&(z>=0)&(z<1)
a=a[ok];b=b[ok];x=x[ok];z=z[ok]
copies=np.column_stack([x,z])+rng.normal(0,.119/count,(len(x),2))
tree=cKDTree(copies%1.,boxsize=1.)
query=np.stack(np.meshgrid(*(2*[(np.arange(n)+.5)/n])),axis=-1)
d,q=tree.query(query,k=2)
where=q[:,:,0]
r=d[:,:,0]/np.maximum(.0001,d[:,:,1])
# Blue-black diamond, dot, quincunx corner. The coarser chalkwork is
# intentionally close in value to the bands of pale limestone at its sides.
dist=np.abs(x-.5)+np.abs(z-.5)
cross=(np.abs(np.abs(x-.5)-.301)+np.abs(np.abs(z-.5)-.301))
corners=(.5-np.abs(x-.5))+(.5-np.abs(z-.5))
black=(np.abs(dist-.441)<.021)|(dist<.074)|(np.abs(dist-.119)<.013)|(corners<.043)
black|=(np.abs(cross-.073)<.023)&(dist>.458)
black|=(np.abs((np.abs(x-.5)-.49))+.5*np.abs(np.abs(z-.5)-.288)<.026)
alb=np.where(black,rng.normal(.266,.046,x.shape),rng.normal(.784,.056,x.shape))
grout=np.clip((r-.716)/.242,0.,1.)
dust=gaussian_filter(rng.standard_normal((n,n)),4,mode='wrap')
chip=rng.standard_normal((n,n))
height=gaussian_filter(np.maximum(0,1-r**1.11)*(1+.12*chip),.681,mode='wrap')
shade=alb[where]*(1-.283*r**3)+.119*dust+.024*chip
shade=shade*(1-grout*.68)+grout*.68*.382
dx,dy=[(np.roll(height,-1,a)-np.roll(height,1,a))*.934 for a in [1,0]]
normal=np.stack([-dx,dy,np.ones_like(dx)],axis=-1)
normal/=np.linalg.norm(normal,axis=2,keepdims=True)
for name,im,q in [('pebbles',shade,79),('pebbles-n',.5+.5*normal,68)]:
    path=out/(name+'.webp')
    Image.fromarray(np.clip(im*255+.5,0,255).astype('uint8')).save(path,quality=q,method=6)
    print(path,path.stat().st_size)
print('mean',np.mean(np.maximum(.001,(shade+.055)/1.055)**2.4))

