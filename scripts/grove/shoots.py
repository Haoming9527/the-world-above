"""Construct texture cutouts from photographed individual leaves.

Local y is distance along a sprig, x is width, both measured in fractions
of image size. Samples are premultiplied only inside the compositing step.
"""
from math import sin,cos,tau,pi
from functools import lru_cache

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter

from atlas import u8,bleed


def lerp(a,b,s):
    return np.add(a,s*np.subtract(b,a))


def stem_path(a,b,bow):
    t=np.linspace(0.,1.,11)
    return np.array([lerp(a,b,k) + np.sin(k*pi)*np.array(bow) for k in t])


def flower(rng):
    n=144
    y,x=np.mgrid[-1:1:complex(n),-1:1:complex(n)]
    img=np.zeros((n,n,4),dtype=np.uint8)
    for i in range(5):
        # Shallow oval petals around a small, open yellow-green nectary.
        a=tau*i/5
        u,v=x*cos(a)+y*sin(a),y*cos(a)-x*sin(a)
        r=rng.uniform(.92,.993)
        d=((u-r*.53)/(.448*r))**2 + (v/(.209+.14*u))**2
        f=(d<1+.021*np.cos(37*v+9*u))
        brightness=.79+.18*u+.04*v+.028*np.cos(16*v/(.28+u))+.01*rng.standard_normal(x.shape)
        img[f,:3]=u8(brightness[f,None]*np.array([248,243,234]))
        img[f,3]=255
    cv2.circle(img,(72,72),15,(184,158,78,255),-1)
    for i in range(14):
        a=i*2.4
        r=rng.uniform(7,24)
        p=round(72+r*cos(a)),round(72+r*sin(a))
        cv2.line(img,(72,72),p,(242,225,182,255),1)
        cv2.circle(img,p,int(rng.choice([2,3])),(98,46,45,255),-1)
    return img


def trunk_line(rng):
    return stem_path([0.,0.],[rng.uniform(-.12,.08),.872],[rng.uniform(-.068,.083),0.])


@lru_cache(maxsize=None)
def attachment(name):
    from atlas import TILES
    # The same centreline that was painted into this particular twig.
    return trunk_line(np.random.default_rng(75361+list(TILES).index(name)*347))[9]


class Twig:
    def __init__(self, images, width, height, seed):
        self.images=images
        self.rng=np.random.default_rng(75361+seed*347)
        self.width,self.height=width*2,height*2
        self.page=np.zeros((height*2,width*2,4),np.uint8)
        self.finish=np.empty((height*2,width*2,3),np.float32)
        self.finish[:]=(128,128,152)
        if 'petal' not in images:
            images['petal']=flower(np.random.default_rng(77))

    def coord(self,p):
        return np.array([(p[0]+.5)*self.width,(1-p[1])*self.height],dtype=np.float32)

    def stroke(self,pts,colour,width):
        pixels=np.rint([self.coord(p) for p in pts]).astype(np.int32)
        w=max(1,round(width*self.height))
        cv2.polylines(self.page,[pixels],False,tuple(colour)+(255,),w)
        cv2.polylines(self.finish,[pixels],False,(128,128,195),w)
        if w>=4:
            cv2.polylines(self.page,[pixels-[[w//5,0]]],False,
                          tuple(min(255,round(v*1.25)) for v in colour)+(255,),max(1,w//4))

    def place(self,specimen,base,tip,width,value,roll=0.,light=0.):
        a,b=self.coord(base),self.coord(tip)
        direction=b-a
        length=max(.1,np.linalg.norm(direction))
        v=direction/length
        u=np.array([-v[1],v[0]])
        size=max(2.,float(width*self.width))
        span=u*size
        points=np.stack([a-span*.5,b-span*.5,b+span*.5,a+span*.5])
        x0,y0=np.maximum(0,np.floor(points.min(0)-1).astype(int))
        x1,y1=np.minimum([self.width,self.height],np.ceil(points.max(0)+1).astype(int))
        if x0>=x1 or y0>=y1:return
        src=self.images[specimen]
        h,w=src.shape[:2]
        if max(size,length)<h/2:
            src=cv2.resize(src,(max(2,round(size)),max(2,round(length))),interpolation=cv2.INTER_AREA)
            h,w=src.shape[:2]
        mat=np.column_stack((span/w,-direction/h,b-span*.5-[x0,y0]))
        cut=cv2.warpAffine(src,mat,(x1-x0,y1-y0),flags=cv2.INTER_LINEAR).astype(np.float32)
        opacity=cut[:,:,3:4]/255
        if value!=1:
            cut[:,:,:3]*=value
        target=self.page[y0:y1,x0:x1]
        target[:]=u8(target*(1-opacity)+cut)
        # The lacquered face of each blade catches a different highlight.
        # A convex fold across its width distinguishes specular grain from veins.
        yp,xp=np.mgrid[y0:y1,x0:x1].astype(np.float32)
        lateral=((xp-a[0])*u[0]+(yp-a[1])*u[1])/size
        bend=np.clip(roll+lateral*.6,-.62,.62)
        depth=light*28
        rx=(bend*u[0]*117+v[0]*depth)+128
        ry=128-(bend*u[1]*117+v[1]*depth)
        rough=164 if specimen in ('pine','petal') else 122 if specimen=='ivy' else 147
        surface=self.finish[y0:y1,x0:x1]
        surface[:,:,0]+=(rx-surface[:,:,0])*opacity[:,:,0]
        surface[:,:,1]+=(ry-surface[:,:,1])*opacity[:,:,0]
        surface[:,:,2]+=(rough-surface[:,:,2])*opacity[:,:,0]

    def blossom(self,centre,diameter,number=5):
        q=self.rng
        factor=self.height/self.width
        for j in range(number):
            a=j*2.399+q.uniform(-.42,.5)
            r=diameter*(.38+1.05*q.random()) if j<number-1 else 0.
            d=np.array([factor*cos(a),sin(a)])
            base=centre+r*d
            span=diameter*q.uniform(.77,1.20)
            self.stroke([centre,base],(149,134,76),.0028)
            self.place('petal',base-d*span*.5,base+d*span*.5,
                       span*factor*q.uniform(.68,1.05),q.uniform(.77,1.08),
                       q.uniform(-.43,.43),q.uniform(-1.,1.))

    def bouquet(self):
        for x,y,n in [(-.18,.52,4),(.18,.39,4),(.019,.68,5)]:
            c=np.array([x,y])
            self.stroke(stem_path((0.,0.),c,(.03,.02)),(96,88,49),.019)
            self.blossom(c,.21,n)

    def fork(self,species,mid):
        q=self.rng
        def rand(a,b):return q.uniform(a,b)
        # Asymmetric stem forks. A few spent tips remain in the inner crown.
        density=1.20 if mid else 1
        main=trunk_line(q)
        f=[]; flowers=[]
        limit={'plane':7,'pear':7,'shrub':8,'pine':8,'ivy':7,'willow':10}[species]
        if mid:limit+=5
        wood=(108,86,58) if species in ('plane','pear','pine') else (83,94,49)
        self.stroke(main,wood,.006 if mid else .009)
        for j in range(limit+1):
            idx=round(1.+j*(7.2/limit))
            sign=1 if j%2 else -1
            extent=rand(.214,.372)
            tx=sign*extent*(1.-.52*(j/limit)**2.7)
            tip=np.array([tx,min(.896,main[idx,1]+rand(.11,.34))])
            stem=stem_path(main[idx],tip,[sign*rand(-.02,.043),rand(-.056,.02)])
            self.stroke(stem,wood,.0055 if mid else .0075)
            n=int(q.integers(5,9)*density)
            for i in range(n):
                k=int(round(1.+i*(8/(n-1))))
                p=stem[k]
                phase=sign*(1 if i%2 else -1)
                # Older blades extend laterally. Young tips face the sun.
                label=species
                length={'plane':.162,'shrub':.185,'pine':.241,'pear':.142,'ivy':.181,'willow':.171}[species]
                length*=rand(.72,1.24)/(1.095 if mid else .96)
                if species=='pine':
                    width=rand(.4,.64)
                    dx=phase*rand(.15,.72)+sign*.25
                    dy=rand(.54,1.)
                elif species=='willow':
                    width=rand(.14,.31)
                    dx=phase*rand(.18,.91)+sign*.20
                    dy=rand(-.44,.95)
                    if q.random()<.16:label='willowPale'
                elif species=='shrub':
                    width=rand(.42,.69)
                    dx=phase*rand(.12,.79)+sign*.09
                    dy=rand(.37,1.12)
                    if j>=3 and q.random()<.15:label='shrubPale'
                else:
                    width=rand(.75,1.04) if species!='pear' else rand(.37,.68)
                    dx=phase*rand(.28,.92)+sign*.31
                    dy=rand(-.48,1.)
                if abs(p[0]+length*dx)>.41:dx*=-.68
                end=np.array([np.clip(p[0]+length*dx,-.419,.419),
                              np.clip(p[1]+length*dy,.056,.945)])
                f.append((label,p,end,length*width,
                          (.70+rand(0,.35)+.16*p[1]),rand(-.31,.35),rand(-.9,.9)))
                if species=='pear' and (i%2 or i==n-1):
                    flowers.append((p,rand(.042,.063)/density,int(q.integers(3,7))))
        for k in (1.,-1.,.19):
            base=main[8 if k==1 else 9]
            tip=main[-1]+np.array([.11*k,.082+.026*q.random()])
            f.append((species,base,tip,.047 if species=='willow' else .126,rand(.88,1.15),rand(-.25,.32),-.3))
        if species=='pear':
            flowers.append((main[-1],.043,5))
        for args in f:self.place(*args)
        if flowers:
            for args in flowers:self.blossom(*args)

    def hanging(self,mid):
        q=self.rng
        for j in range(4 if mid else 2):
            start=(0.,0.)
            end=((j-(1.5 if mid else .5))*(.203 if mid else .32),.918-q.uniform(.0,.16)*(j%2))
            ln=stem_path(start,end,((1 if j%2 else -1)*q.uniform(.011,.15),0.))
            self.stroke(ln,(102,106,52),.0041)
            for i in range(26):
                t=.34+i*.372
                k=min(9,int(t))
                base=lerp(ln[k],ln[k+1],t-k)
                side=(-1 if i%2 else 1)
                dx=side*q.uniform(.063,.223)*(.57 if mid else 1.)
                tip=[np.clip(base[0]+dx,-.469,.469),base[1]+q.uniform(.064,.135)]
                tip[1]=min(.981,tip[1])
                self.place('willow' if q.random()>.17 else 'willowPale',base,tip,
                           q.uniform(.043,.089)*(.65 if mid else 1),q.uniform(.62,1.16),
                           q.uniform(-.53,.57),q.uniform(-1.,1.))

    def grass(self):
        q=self.rng
        for j in range(35):
            x=q.uniform(-.48,.48)
            tip=(x,q.uniform(.63,.96)-x*x*.89)
            self.place('grass' if j%4 else 'grassB',(x*.25,.0),tip,
                       q.uniform(.024,.049),q.uniform(.65,1.2),q.uniform(-.47,.54))
        self.stroke([(0.,0.),(.004,.089)],(81,107,46),.008)

    def draw(self,name):
        mid=name.endswith('M')
        if name=='blossom':self.bouquet()
        elif name.endswith('Leaf'):
            label=name[:-4]
            width={'ivy':.97,'plane':.99,'pine':.69,'pear':.94,'shrub':.92,'willow':.37}[label]
            if label!='pine':
                self.stroke([(0.,0.),(0.,.26)],(108,103,52),.012)
            self.place(label,(0.,-.001),(0.,.992),width,1.,.11,.21)
        elif name=='grassM':self.grass()
        elif name.startswith('grass'):
            self.place('grassB' if name=='grass1' else 'grass',(0.,-.004),(0.,.998),
                       .98,(.96,.99,.83,1.)[int(name[-1])],self.rng.uniform(-.12,.23))
            if name=='grass3':
                # Loss of chlorophyll first appears at the exposed tips.
                age=np.linspace(1.,0.,self.height)**3
                factor=np.array([.38,-.064,.17])*age[:,None,None]
                self.page[:,:,:3]=u8(self.page[:,:,:3]*(1.+factor))
        elif name=='willowCap':self.fork('willow',False)
        elif name.startswith('willow'):self.hanging(mid)
        else:self.fork(name[:-1],mid)
        # Filter fragments before unpremultiplying. Tiny leaves and pine
        # needles need a modest coverage correction at their native scale.
        out=cv2.resize(self.page,(self.width//2,self.height//2),interpolation=cv2.INTER_AREA)
        nr=cv2.resize(self.finish,(self.width//2,self.height//2),interpolation=cv2.INTER_AREA)
        alpha=out[:,:,3]
        rgb=out[:,:,:3].astype(float)*(255./np.maximum(1,alpha[:,:,None]))
        out[:,:,:3]=bleed(u8(rgb),alpha>=114)
        out[:,:,3]=u8(np.minimum(alpha*1.12,255))
        # Feed leaf veins to the normal map apart from the broad central crease.
        relief=out[:,:,1].astype(float)
        y,x=np.gradient(relief-gaussian_filter(relief,1.38))
        nr[:,:,0]-=np.clip(.52*x,-25,25)
        nr[:,:,1]+=np.clip(.52*y,-25,25)
        return out,bleed(u8(nr),alpha>=96)

