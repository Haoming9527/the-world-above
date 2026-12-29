"""Sub-texel cotton on the four warp ends.

The rasterizer integrates actual yarn coverage at five morning angles.
A separate cosine-weighted integral over the visible hemisphere stores
the small correction to the coarser indirect transport. All distances
are in metres. Uses NumPy, SciPy, Numba, Pillow and the project's Node.
"""
import argparse
import json
import math
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from numba import njit
from PIL import Image
from scipy.ndimage import gaussian_filter


@njit(cache=True)
def project(triangles, u, v, width, height, spacing, pitch, offset, dx, dy):
    """Parallel projection onto one strip of boards, both windings."""
    pixels=np.zeros((height,width),dtype=np.uint8)
    scale=1./spacing
    shift=width*.5-dx
    h=1./pitch
    lift=offset*h-dy
    for tri in triangles:
        x0=(tri[0,0]+tri[0,1]*u)*scale+shift
        y0=(tri[0,2]+tri[0,1]*v)*h+lift
        x1=(tri[1,0]+tri[1,1]*u)*scale+shift
        y1=(tri[1,2]+tri[1,1]*v)*h+lift
        x2=(tri[2,0]+tri[2,1]*u)*scale+shift
        y2=(tri[2,2]+tri[2,1]*v)*h+lift
        i0=max(0,math.ceil(min(x0,x1,x2)))
        i1=min(width-1,math.floor(max(x0,x1,x2)))
        j0=max(0,math.ceil(min(y0,y1,y2)))
        j1=min(height-1,math.floor(max(y0,y1,y2)))
        if i1<i0 or j1<j0: continue
        a=x1-x0
        b=x2-x0
        c=y1-y0
        d=y2-y0
        ab=a*d-b*c
        if abs(ab)<1.e-12: continue
        for j in range(j0,j1+1):
            for i in range(i0,i1+1):
                if pixels[j,i]!=0: continue
                s=((i-x0)*d-(j-y0)*b)/ab
                if s<0 or s>1: continue
                t=((j-y0)*a-(i-x0)*c)/ab
                if t>=0 and s+t<=1: pixels[j,i]=1
    return pixels


@njit(cache=True)
def contour(triangles, u, v, w, h, n, side):
    # An envelope on the boards, registered to the same local position
    # as the yarns. Store a position rather than a fractional visibility.
    # It therefore moves continuously with the source above the valley.
    span=h+.36 if side else w+.16
    half=(w if side else h)*.5
    dst=np.full(n,-1.,dtype=np.float32)
    scale=n/span
    for tri in triangles:
        for k in range(3):
            p=tri[k]
            q=tri[(k+1)%3]
            xa=p[0]+u*p[1]
            za=p[2]+v*p[1]
            xb=q[0]+u*q[1]
            zb=q[2]+v*q[1]
            a=za if side else xa
            b=zb if side else xb
            lo=-xa if side else za
            hi=-xb if side else zb
            a=a*scale+n*.5-.5
            b=b*scale+n*.5-.5
            if abs(b-a)<1.e-7: continue
            j0=max(0,math.ceil(min(a,b)))
            j1=min(n-1,math.floor(max(a,b)))
            inv=(hi-lo)/(b-a)
            for i in range(j0,j1+1):
                dst[i]=max(dst[i],lo+(i-a)*inv-half)
    # The long and short projected boundaries meet at a moving corner.
    # Continue each tangentially where the other profile takes over. A
    # sentinel immediately beyond the corner would cut a rectangular
    # notch into the interpolated edge at every intermediate solar angle.
    if side:
        a=int((.5+(.5*h-.031)/span)*n)
        i=a+np.argmax(dst[a:])
        dst[i:]=dst[i]
        return np.clip((dst+.022)/.065,0.,1.)
    b=int((.5-(.5*w-.034)/span)*n)
    i=np.argmax(dst[:b])
    dst[:i]=dst[i]
    return np.clip((dst+.012)/.157,0.,1.)


def profiles(folder,data):
    atlas=data['atlas']
    contours=[]
    for rug in data['rugs']:
        arrays=[]
        for name in ('core','edge'):
            path=folder/(rug['body']+'-'+name+'.bin')
            arrays.append(np.fromfile(path,dtype='<f4').reshape(-1,3,3))
        mesh=np.concatenate(arrays)
        s,c=np.sin(rug['yaw']),np.cos(rug['yaw'])
        for side in (False,True):
            for x,z in data['light'][::4]:
                u=c*x-s*z
                v=s*x+c*z
                line=contour(mesh,u,v,rug['w'],rug['h'],atlas['width'],side)
                contours.append(line)
    return np.repeat(np.stack(contours),8,axis=0)



def contour_checks(folder,data,field):
    """Measure interpolation against intermediate-angle projections."""
    errors=[]
    atlas=data['atlas']
    width=field.shape[1]
    rows=field.shape[0]//(4*atlas['angles'])
    for index,rug in enumerate(data['rugs']):
        mesh=np.concatenate([
          np.fromfile(folder/(rug['body']+'-'+name+'.bin'),dtype='<f4').reshape(-1,3,3)
          for name in ('core','edge')])
        s,c=np.sin(rug['yaw']),np.cos(rug['yaw'])
        for side in (False,True):
            n=(index*2+int(side))*atlas['angles']*rows
            profile=field[n:n+atlas['angles']*rows].reshape(atlas['angles'],rows,width)
            lines=.5*(profile[:,rows//2-1]+profile[:,rows//2])
            span=rug['h']+.36 if side else rug['w']+.16
            extent=rug['h'] if side else rug['w']
            texel=(np.arange(width)+.5)/width-.5
            # Measure within the length of the actual projected edge.
            # The corner uses the intersection of two different profiles.
            use=np.abs(texel*span)<extent*.5-(.145 if side else .048)
            for k,(x,z) in enumerate(data['light']):
                ground=contour(mesh,c*x-s*z,s*x+c*z,rug['w'],rug['h'],width,side)
                a=min(k//4,atlas['angles']-2)
                f=k*.25-a
                estimated=(1.-f)*lines[a]+f*lines[a+1]
                errors.append(np.abs(estimated[use]-ground[use])*(65. if side else 157.))
    err=np.concatenate(errors)
    print('decoded absolute silhouette error mm',round(float(err.mean()),4),
          'p95',round(float(np.percentile(err,95)),4),'max',round(float(err.max()),4))
    assert np.mean(err)<.8 and np.percentile(err,95)<2.5



class Edge:
    def __init__(self,folder,rug,sign,atlas):
        self.yaw=rug['yaw']
        self.sign=sign
        self.mpp=atlas['span']/atlas['width']
        self.step=atlas['strip']/atlas['rows']
        self.inside=atlas['inside']
        self.height=atlas['rows']
        self.width=atlas['width']//(1 if rug['w']>atlas['span']*.5 else 2)
        self.parts={}
        for name in ('core','edge','cords'):
            path=folder/(rug['body']+'-'+name+'.bin')
            raw=np.fromfile(path,dtype='<f4').reshape(-1,3,3)
            raw[:,:,2]=sign*raw[:,:,2]-rug['h']*.5
            self.parts[name]=raw[raw[:,:,2].max(axis=1)>-.27]
        self.full=np.concatenate(list(self.parts.values()))
        self.cords=self.parts['cords']

    def key(self,ray,n=4):
        x,z=ray
        s,c=np.sin(self.yaw),np.cos(self.yaw)
        u=c*x-s*z
        v=(s*x+c*z)*self.sign
        data=project(self.cords,u,v,self.width*n,self.height*n,
                     self.mpp/n,self.step/n,self.inside,.5,.5)
        return data.reshape(self.height,n,self.width,n).mean(axis=(1,3),dtype=np.float32)

    def ambient(self,steps):
        # Each Hammersley direction has equal cosine-weighted area. Jitter
        # the quadrature point within each texel to integrate short fuzz.
        vis=np.zeros((self.height,self.width),dtype=np.float32)
        for i in range(steps):
            a=2.*np.pi*((.61803398875*i+.15)%1.)
            d=(i+.5)/steps
            r=np.sqrt(d/(1.-d))
            x,z=np.cos(a)*r,np.sin(a)*r
            dx,dy=(.754877666247*i+.5)%1.,(.569840291*i+.5)%1.
            vis+=project(self.full,x,z,self.width,self.height,self.mpp,self.step,self.inside,dx,dy)
        return gaussian_filter(1.-vis/steps,.43,mode='nearest')


def contact(resolved,spacing,step,density):
    # Some lost irradiance returns from the light cotton itself. Preserve
    # the warm broad response traced by the room solver. Correct only the
    # difference at the scale of an individual knot or cord.
    broad=gaussian_filter(resolved,(.66/(step*density),.66/(spacing*density)),mode='nearest')
    ratio=(.38+.62*resolved)/(.38+.62*broad)
    amount=np.clip(broad/.27,0.,1.)
    return (128.+224.*amount*np.clip(ratio-1.,-.47,.169))/255.


def quantise(a):
    return np.uint8(np.clip(np.rint(255.*a),0,255))


def build(folder,out,opts):
    data=json.loads((folder/'marks.json').read_text())
    atlas=data['atlas']
    rays=data['light']
    keys=np.arange(0,len(rays),4)
    maps=[]
    errors=[]
    for rug in data['rugs']:
        for sign in (-1,1):
            edge=Edge(folder,rug,sign,atlas)
            direct=[edge.key(rays[i],opts.samples) for i in keys]
            sky=edge.ambient(opts.sky)
            if opts.check:
                for k in range(len(rays)):
                    if k%4==0:continue
                    a=k//4
                    q=(k%4)/4.
                    exact=edge.key(rays[k],opts.samples)
                    estimate=(1-q)*direct[a]+q*direct[a+1]
                    mask=(exact+estimate)>.01
                    errors.append(np.abs(exact[mask]-estimate[mask]))
            print(rug['body'],sign,'triangles',len(edge.cords),
                  'sun coverage',round(float(direct[-1].mean()),4),
                  'cosine weighted visibility',round(float(sky.mean()),4))
            maps.append((direct,sky))
    if errors:
        err=np.concatenate(errors)
        print('intermediate visibility absolute error on partially occluded texels',
              round(float(err.mean()),5),'p90',round(float(np.percentile(err,90)),5))

    rim=profiles(folder,data)
    for compact in (False,True):
        strips=[]
        for direct,sky in maps:
            ratio=contact(sky,edge.mpp,edge.step,29 if compact else 58)
            strips.append(np.stack(direct+[ratio]))
        high,low,a,b=strips
        strip_set=np.concatenate((high,low,np.concatenate((a,b),axis=2)),axis=1)
        film=np.concatenate((strip_set.reshape(-1,atlas['width']),rim))
        if compact:film=film.reshape(film.shape[0]//2,2,film.shape[1]//2,2).mean(axis=(1,3))
        path=out/('ends-s.jpg' if compact else 'ends.jpg')
        im=Image.fromarray(quantise(film))
        im.save(path,quality=76 if compact else 77,optimize=True)
        actual=np.asarray(Image.open(path),dtype='f4')/255.
        if opts.check:
            n=rim.shape[0]//(2 if compact else 1)
            contour_checks(folder,data,actual[-n:])
        err=np.abs(actual-film)
        print(path,im.size,path.stat().st_size,'bytes',
              'mean quantisation error',round(float(err.mean()),5))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[3]/'public/loom')
    parser.add_argument('--samples',type=int,default=5)
    parser.add_argument('--sky',type=int,default=96)
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as target:
        subprocess.run(['node',str(Path(__file__).with_suffix('.mjs')),target],check=True)
        build(Path(target),args.out,args)
