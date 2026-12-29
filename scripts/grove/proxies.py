"""Orthographic views and directional transfer of the actual source trees.

The images contain pigment, local coverage, stem normals and depth. Five basis
irradiances integrate an extra alpha-tested, self-shadowed sun pass on the exact
leaf geometry. They do not encode a time, weather, exposure or distant scene.
"""
import json
from math import cos, sin, pi
import numpy as np
from PIL import Image
from numba import njit
from scipy.ndimage import gaussian_filter
from atlas import bleed, u8, PAD, WOODSIDE, BARK_SIZE
from trees import DIMENSIONS

N=144
S=6
RES=640
WIDTH=1.65
SPAN=np.array(BARK_SIZE,dtype=np.float32)
DIRECTIONS=np.array([[1,.274,0],[-1,.274,0],[0,.274,1],[0,.274,-1],[0,1,0]],np.float32)
DIRECTIONS/=np.linalg.norm(DIRECTIONS,axis=1,keepdims=True)


@njit
def visibility(shadows,projection,index,x,y,z):
    """Depth measured in tree heights, filtered over the sub-pixel shoots."""
    m=projection[index]
    u=int(RES*(.5+(x*m[0,0]+y*m[0,1]+z*m[0,2])/WIDTH))
    v=int(RES*(.5-(x*m[1,0]+y*m[1,1]+z*m[1,2])/WIDTH))
    if u<2 or v<2 or u>=RES-2 or v>=RES-2:return 1.
    d=x*m[2,0]+y*m[2,1]+z*m[2,2]
    w=0.
    for k in range(5):
        tx=u+(1 if k==1 else -1 if k==2 else 0)
        ty=v+(1 if k==3 else -1 if k==4 else 0)
        diff=shadows[index,ty,tx]-d
        w+=min(1.,max(.018,1.-(diff-.0024)/.0096))
    return w*.2


@njit
def raster(v,tri,leaf,bark,n,height,shadows,project,solar):
    # v = st depth normalSTZ texUV type tone AO positionXYZ normalXYZ
    storage=np.zeros((n,n,1 if solar else 13),np.float32)
    depth=np.full((n,n),-1e6,np.float32)
    for it in range(len(tri)):
        a,b,c=v[tri[it,0]],v[tri[it,1]],v[tri[it,2]]
        xa,ya=a[0]*n,a[1]*n
        xb,yb=b[0]*n,b[1]*n
        xc,yc=c[0]*n,c[1]*n
        k=(yb-yc)*(xa-xc)+(xc-xb)*(ya-yc)
        if abs(k)<1.e-7:continue
        kind=int(a[8])
        for y in range(max(0,int(min(ya,yb,yc))),min(n,int(max(ya,yb,yc))+1)):
            for x in range(max(0,int(min(xa,xb,xc))),min(n,int(max(xa,xb,xc))+1)):
                la=((yb-yc)*(x+.5-xc)+(xc-xb)*(y+.5-yc))/k
                if la<0 or la>1:continue
                lb=((yc-ya)*(x+.5-xc)+(xa-xc)*(y+.5-yc))/k
                lc=1.-la-lb
                if lb<0 or lc<0:continue
                z=la*a[2]+lb*b[2]+lc*c[2]
                if z<=depth[y,x]:continue
                u=la*a[6]+lb*b[6]+lc*c[6]
                w=la*a[7]+lb*b[7]+lc*c[7]
                if kind==4:
                    tx=min(leaf.shape[1]-1,int(u*leaf.shape[1]))
                    ty=min(leaf.shape[0]-1,int(w*leaf.shape[0]))
                    if leaf[ty,tx,3]<93:continue
                depth[y,x]=z
                if solar:continue
                px=la*a[11]+lb*b[11]+lc*c[11]
                py=la*a[12]+lb*b[12]+lc*c[12]
                pz=la*a[13]+lb*b[13]+lc*c[13]
                nx=la*a[14]+lb*b[14]+lc*c[14]
                ny=la*a[15]+lb*b[15]+lc*c[15]
                nz=la*a[16]+lb*b[16]+lc*c[16]
                if kind==4:pixel=leaf[ty,tx]
                else:
                    if u<-.5:
                        # Triplanar structural timber has no cylinder seam.
                        # Use its dominant projection at this small footprint.
                        if abs(nx)>max(abs(ny),abs(nz)):
                            u=-pz/SPAN[kind,0]
                            w=-py/SPAN[kind,1]
                        elif abs(ny)>abs(nz):
                            u=px/SPAN[kind,0]
                            w=pz/SPAN[kind,0]
                        else:
                            u=px/SPAN[kind,0]
                            w=-py/SPAN[kind,1]
                    tx=(kind%2)*WOODSIDE+PAD+int((u%1.)*(WOODSIDE-PAD*2))
                    ty=(kind//2)*WOODSIDE+PAD+int((w%1.)*(WOODSIDE-PAD*2))
                    pixel=bark[ty,tx]
                shade=la*a[9]+lb*b[9]+lc*c[9]
                ao=la*a[10]+lb*b[10]+lc*c[10]
                ambient=(.23+.77*ao)
                for component in range(3):
                    storage[y,x,component]=pixel[component]**2*shade*ambient
                sign=1. if la*a[5]+lb*b[5]+lc*c[5]>0. else -1.
                storage[y,x,3]=sign*(la*a[3]+lb*b[3]+lc*c[3])
                storage[y,x,4]=sign*(la*a[4]+lb*b[4]+lc*c[4])
                storage[y,x,5]=z
                storage[y,x,6]=1.
                storage[y,x,12]=0. if kind==4 else 1.
                k0=min(1.,max(0.,(ao-.16)/.70))
                opening=.14+.86*k0*k0*(3.-2.*k0)
                for i in range(5):
                    sun=DIRECTIONS[i]
                    dot=sign*(nx*sun[0]+ny*sun[1]+nz*sun[2])
                    reflected=max(0.,dot)
                    if kind==4:reflected=.111+.87*(reflected+.58*max(0.,-dot))
                    seen=visibility(shadows,project,i,px/height,py/height-.5,pz/height)
                    storage[y,x,7+i]=min(1.,reflected*opening*seen/ambient)
    return storage,depth


def shadow_fields(vertices,indices,height,leaf,bark):
    depth=np.empty((5,RES,RES),np.float32)
    rotation=np.empty((5,3,3),np.float32)
    v=np.hstack([vertices[:,:11],vertices[:,:6]])
    centred=vertices[:,:3]/height-[0.,.5,0.]
    for i,sun in enumerate(DIRECTIONS):
        right=np.cross([0.,1.,0.],sun) if i<4 else np.array([1.,0.,0.])
        right/=np.linalg.norm(right)
        rotation[i]=np.stack((right,np.cross(sun,right),sun))
        v[:,:3]=centred@rotation[i].T
        v[:,0]=.5+v[:,0]/WIDTH
        v[:,1]=.5-v[:,1]/WIDTH
        _,depth[i]=raster(v,indices,leaf,bark,RES,height,depth,rotation,True)
    return depth,rotation


def view(vertices,indices,ao,heading,height,leaf,bark,shadow,projection):
    top=heading==3
    a=heading*pi/3
    matrix=np.array([[1,0,0],[0,0,-1],[0,1,0]]) if top else np.array([
        [cos(a),0,-sin(a)],[0,1.,0],[sin(a),0,cos(a)]])
    v=np.hstack([vertices[:,:11],vertices[:,:6]])
    v[:,:3]=v[:,:3]@matrix.T/height
    v[:,3:6]=v[:,3:6]@matrix.T
    v[:,0]=.5+v[:,0]/1.4
    v[:,1]=.5-v[:,1]/1.4 if top else .94-v[:,1]*.88
    v[:,2]=v[:,2]/1.4 if not top else (v[:,2]-.55)/1.4
    v[:,10]=ao/255
    buf,_=raster(v,indices,leaf,bark,N*S,height,shadow,projection,False)
    out=buf.reshape(N,S,N,S,13).mean((1,3))
    alpha=out[:,:,6].copy()
    wood=out[:,:,12].copy()
    out/=np.maximum(1.e-7,alpha[:,:,None])
    rgb=bleed(u8(np.sqrt(out[:,:,:3])),alpha>.17)
    nr=bleed(out[:,:,3:6],alpha>.17)
    norm=gaussian_filter(nr[:,:,:2],(.61,.61,0.))
    depth=gaussian_filter(nr[:,:,2],.91)
    irradiance=gaussian_filter(bleed(out[:,:,7:12],alpha>.17),(.33,.33,0.))
    # Alpha compresses losslessly. Five bits are sufficient for the zenith
    # coefficient after the interpolation of all six sub-pixels per axis.
    irradiance=u8(np.round(irradiance*31.)*(255./31.))
    # Keep alpha away from zero in data maps. Browsers that premultiply
    # decoded WebP for compositing then round-trip all RGB coefficients.
    irradiance[:,:,3:]=u8(64.+191.*irradiance[:,:,3:]/255.)
    # Keep light channels open between leaf groups. Preserve the
    # projected coverage of a fork whose bark is under one texel wide.
    m=u8(255*(alpha**.938+.339*np.sqrt(wood)))
    m[:2,:]=m[-2:,:]=m[:,:2]=m[:,-2:]=0
    shell=u8(np.dstack((128+127*norm,128+255*depth,irradiance[:,:,4])))
    return np.dstack((rgb,m)),shell,irradiance[:,:,:4]


def bake(cache,out):
    leaves=np.asarray(Image.open(out/'sprigs.webp').convert('RGBA'))
    bark=np.asarray(Image.open(out/'wood.webp').convert('RGBA'))
    silhouettes=np.zeros((8*N,4*N,4),np.uint8)
    detail=np.full((8*N,4*N,4),128,np.uint8)
    transfer=np.zeros((8*N,4*N,4),np.uint8)
    for item in json.loads((cache/'plants.json').read_text()):
        if item['id'] not in DIMENSIONS or item['variant']>=2:continue
        base=item['files'][0]
        vertices=np.fromfile(cache/(base+'.v'),'<f4').reshape(-1,12)
        idx=np.fromfile(cache/(base+'.i'),'<u4').reshape(-1,3)
        ao=np.fromfile(cache/(base+'.ao'),'uint8')
        y=(list(DIMENSIONS).index(item['id'])*2+item['variant'])*N
        fields=shadow_fields(vertices,idx,item['height'],leaves,bark)
        for heading in range(4):
            x=heading*N
            rgba,nr,light=view(vertices,idx,ao,heading,item['height'],leaves,bark,*fields)
            silhouettes[y:y+N,x:x+N]=rgba
            detail[y:y+N,x:x+N]=nr
            transfer[y:y+N,x:x+N]=light
    Image.fromarray(silhouettes).save(out/'canopy.webp',quality=88,method=5,exact=True)
    Image.fromarray(detail).save(out/'canopy-nr.webp',quality=81,method=5,exact=True)
    Image.fromarray(transfer).save(out/'canopy-drive.webp',quality=85,method=5,exact=True)

