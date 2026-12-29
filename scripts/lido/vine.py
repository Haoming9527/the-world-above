"""Foliage for the west walk. Each spray starts at the bottom centre.

Leaf and bract sections carry an independent fold, curl and venation. Each
terminal display has three papery bracts and up to three tubular flowers.
Colour and tangent normals retain the same silhouettes through the atlas.
"""
from pathlib import Path
import numpy as np
import cv2 as cv
from PIL import Image
from scipy.ndimage import distance_transform_edt

root = Path(__file__).resolve().parents[2] / 'public/lido'
rng=np.random.default_rng(6118)
rand=rng.uniform
aa=3
unit=236
width=unit*aa
pi=np.pi
def vec(a):
    return np.array([np.sin(a),-np.cos(a)])

class Brush:
    def __init__(self):
        self.rgb=np.zeros((width,width,4),'f')
        self.normal=np.zeros((width,width,3),'f')
        self.normal[:,:,2]=1
    def rod(self,a,b,tint,d):
        cv.line(self.rgb,tuple(np.int32(a*aa)),tuple(np.int32(b*aa)),(*map(float,tint),255.),max(1,round(aa*d)))
    def leaf(self,start,a,L,bloom=False,young=False):
        direction=vec(a);other=vec(a+pi/2)
        x,y=start
        for delta in [-.35,.35]:
            q=direction+delta*other
            for position,s in zip(start,q):
                if abs(s)>.00001:L=min(L,((unit-7.1 if s>0 else 7.1)-position)/s)
        if L<1:return
        size=round((L+2)*aa)
        x0,x1=max(0,int(x*aa)-size),min(width,int(x*aa)+size)
        y0,y1=max(0,int(y*aa)-size),min(width,int(y*aa)+size)
        xx,yy=np.meshgrid(np.arange(x0,x1)/aa-x,np.arange(y0,y1)/aa-y)
        d=(direction[0]*xx+direction[1]*yy)/L
        t=np.clip(d,0,1)
        q=(other[0]*xx+other[1]*yy)/L
        bend=rand(-.214,.214)
        q=q-bend*t*(1-t)
        taper=rng.uniform(.207,.409) if bloom else rng.uniform(.179,.299)
        edge=taper*np.sin(pi*t)**(.697 if not bloom else .638)*(1+.301*np.cos(pi*t))*(1+.033*np.sin(11.547*t+a))
        mask=(d>0)&(d<1)&(np.abs(q)<edge)
        if not mask.any():return
        t=t[mask];q=q[mask];u=q/edge[mask]
        iq=np.abs(q)
        ch=rng.uniform(-.5,.5)
        crease=np.exp(-120*iq)
        rib=np.sin((t-1.034*iq+.47*iq**2)*24.1+ch)**18
        curl=rand(-.54,.54)
        coat=(.831+.178*t+.132*np.abs(u)+ch*u*.22)*(.93+.143*crease-.064*rib)
        coat+=.049*rng.standard_normal(q.shape)+.049*np.cos(q*49+t*37)*np.sin(t*17)
        if bloom:
            pigment=np.array([221,33,114])+np.array([rand(-19,27),rand(-12,18),rand(-21,33)])
        else:
            pigment=(np.array([120,138,46]) if young else np.array([68,103,43]))*rand(.69,1.236)
        self.rgb[y0:y1,x0:x1,:3][mask]=pigment*coat[:,None]
        self.rgb[y0:y1,x0:x1,3][mask]=255
        ripple=.175*np.cos(29*t+q*6)*np.sin(65*q+16*t)
        tx=.284*np.tanh(49*q)+.334*u+ch+rib*.097+ripple*.43
        ty=curl*2*(t-.5)+.316*ch+.104*np.sin(10*t+a)+ripple*.22
        n=np.stack([tx*other[0]+ty*direction[0],-tx*other[1]-ty*direction[1],np.ones_like(q)],axis=-1)
        self.normal[y0:y1,x0:x1][mask]=n/np.linalg.norm(n,axis=-1,keepdims=True)
    def bracts(self,root):
        root=np.clip(root,24,unit-24)
        a=rand(0,2*pi)
        for i in range(3):
            self.leaf(root,a+2*pi*i/3+rand(-.32,.32),rand(13.7,24),bloom=True)
        for i in range(rng.integers(1,4)):
            twig=vec(a+2*pi*(i-.5)/3)
            mid=root+twig*rand(1.8,4.7)
            self.rod(root,mid,[131,38,52],1.6)
            if rand()<.27:continue
            for j in range(7):
                p=mid+vec(2*pi*j/7)
                self.rod(p,p,[255,245,195],1.5)
            self.rod(mid,mid,[162,133,31],1.)
    def spray(self,crop):
        head=rand(-.256,.256)
        path=[np.array([unit*.5,unit-6.75])]
        for _ in range(7):
            path.append(path[-1]+vec(head+rand(-.312,.312))*rand(21.5,26))
            self.rod(path[-2],path[-1],[112,93,50],1.83)
        flowers=[]
        for i in range(1,len(path)):
            for sign in [-1,1]:
                a=sign*rand(.612,1.342)+head
                L=min(rand(20,61),unit-41-sign*(path[i][0]-unit*.5)-unit*.5)
                end=path[i]+vec(a)*L
                self.rod(path[i],end,[91,89,40],1.211)
                for j in range(2):
                    p=path[i]+vec(a)*L*(.366+.39*j)
                    self.leaf(p,a+(-1)**j*rand(.494,1.2),rand(23,43))
                self.leaf(end,a-.311*sign,rand(24,38),young=i>=6)
                if crop and i>=3 and rand()<(crop*.206):
                    flowers.append(end)
                    if crop>2 and rand()>.46:flowers.append(end+vec(a)*16)
        if crop:flowers.append(path[-1]+vec(head)*18)
        for f in flowers:self.bracts(f)
    def trim(self):
        # Edge feathering bleeds real pigment into transparent padding.
        border=6*aa
        self.rgb[:border]=0;self.rgb[-border:]=0
        self.rgb[:,:border]=0;self.rgb[:,-border:]=0
        alpha=self.rgb[:,:,3]/255
        d=(unit,unit)
        a=cv.resize(alpha,d,interpolation=cv.INTER_AREA)
        yy,xx=distance_transform_edt(a<.08,return_distances=False,return_indices=True)
        def reduce(col):
            x=cv.resize(col*alpha[:,:,None],d,interpolation=cv.INTER_AREA)/np.maximum(.01,a[:,:,None])
            return x[yy,xx]
        rgb=reduce(self.rgb[:,:,:3])
        n=reduce(self.normal);n=n/np.maximum(.01,np.linalg.norm(n,axis=2,keepdims=True))
        return np.dstack([rgb,255*a]),127.5+127.5*n

cards=[];normals=[]
for crop in [0,0,0,0,1,1,2,2,3,3,4,4]:
    brush=Brush();brush.spray(crop)
    rgb,n=brush.trim()
    cards.append(rgb);normals.append(n)
def stack(images):
    return np.vstack([np.hstack(images[i:i+4]) for i in range(0,12,4)])
for name,data,q in [('vine',cards,83),('vine-n',normals,76)]:
    arr=np.uint8(np.clip(stack(data)+.5,0,255))
    path=root/(name+'.webp')
    Image.fromarray(arr).save(path,method=6,quality=q,exact=True)
    print(path,path.stat().st_size)

