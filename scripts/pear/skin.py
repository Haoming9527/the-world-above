"""Pyrus surface study, including aged stock, scion shoots and pruning wounds."""
import json
from pathlib import Path
from math import sin,cos,tau,pi

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from source import Scans
from atlas import bleed, specimen, u8
from shoots import Twig,stem_path

SIDE=1280
PAD=7
TILES={
    **{'shoot'+str(i):((i%6)*208,(i//6)*294,208,294) for i in range(12)},
    **{'crowd'+str(i):((i%4)*320,588,320,412) for i in range(4)},
    'tuft0':(0,1000,224,280),'tuft1':(224,1000,224,280),'tuft2':(448,1000,224,280),
    'bloom':(672,1000,264,264),'leaf':(936,1000,168,280),'bud':(1104,1000,168,280),
    'pollen':(1248,0,32,132),'pollenGold':(1248,142,32,132),
    'pollenDry':(1248,284,32,132),
}


# Opaque colour samples for the individual stamens in the low corymb.
ink={'filament':(243,225,183),'pollen':(151,33,58),'pollenGold':(172,119,57),
     'pollenDry':(94,27,39),'throat':(196,191,78)}
ink_uv={name:np.array([1264,438+i*32])/SIDE for i,name in enumerate(ink)}

def rect(name):
    x,y,w,h=TILES[name]
    return np.array([x+PAD+.5,y+PAD+.5,w-2*PAD-1,h-2*PAD-1])/SIDE


def study_scans(cache):
    scans=Scans(cache)
    scans.records={k:v for k,v in scans.records.items()
                   if k[0] in ('GreenLeaf07','japanese_zelkova_bark','bark_willow_02')}
    extra=json.loads(Path(__file__).with_name('sources.json').read_text())
    for name,entry in extra.items():
        for key,info in entry['files'].items():
            scans.records[name,key]=(scans.directory/info['url'].split('/')[-1],info)
    scans.fetch()
    return scans


def wood(scans,out):
    n=640
    border=6
    d=n-2*border
    def tile(key,maptype):
        return cv2.resize(scans.image(key,maptype),(d,d),interpolation=cv2.INTER_AREA).astype(float)
    def scan(key):
        normal=tile(key,'nor_gl')
        normal[:,:,2]=tile(key,'arm')[:,:,1].clip(142,239)
        return tile(key,'Diffuse'),normal
    aged,nra=scan('bark_willow_02')
    young,nry=scan('japanese_zelkova_bark')
    cork,nrc=scan('jolcham_oak_bark_01')
    # Muted rifts break the pale streaks in the stock. New growth has a
    # thinner skin. White oblong lenticels accumulate along the internodes.
    cracks=aged[:,:,1]-gaussian_filter(aged[:,:,1],2.,mode='wrap')
    old=aged*[.704,.673,.648]+cracks[:,:,None]*.29
    # Preserve zinc-grey lichen at the edges of shaded moss patches. The
    # cork patch owns its measured normal and roughness in the same mask.
    red,green,blue=cork.transpose(2,0,1)
    lichen=np.clip((green-red+12.)/12.,0.,1.)
    light=np.clip((green-93.)/54.,0.,1.)
    overlap=np.clip(.26+.39*lichen+.46*light,.17,.96)[:,:,None]
    old=(1.-overlap)*old+overlap*cork*[.944,1.116,1.275]
    nra=(1.-overlap)*nra+overlap*nrc
    mid=(aged*.63+young*.37)*[.712,.675,.621]
    fresh=young*[.676,.607,.565]
    root=np.random.default_rng(14)
    for _ in range(638):
        u,v=root.integers(1,d-1,size=2)
        w,h=int(root.integers(1,4)),1
        cv2.ellipse(fresh,(int(u),int(v)),(w,h),float(root.normal(0,8)),0,360,
                    tuple((np.array([159,138,103])*root.uniform(.72,1.21)).tolist()),-1)
    # End grain. Eccentric annual rings are interrupted by a few radial checks.
    y,x=np.mgrid[-1:1:complex(d),-1:1:complex(d)]
    a=np.arctan2(y+.092,x-.077)
    r=np.hypot(y+.092,x-.077)*(1+.032*np.cos(4*a)+.024*np.sin(7*a+.4))
    noise=lambda sigma:gaussian_filter(root.normal(size=x.shape),sigma)*sigma
    intervals=np.cumsum(root.uniform(.021,.049,62))
    t=np.interp(r+.027*np.sin(5*a)*r,intervals,np.arange(len(intervals)))
    t+=.074*noise(2.1)+.371*noise(21.)
    grooves=.49*np.cos(t*tau)+.41*np.sin(2*t*tau)+.218*np.cos(3*t*tau)
    checks=np.zeros_like(x)
    # Drying checks run inwards from the outer rings. A few reach the
    # pith, with secondary fractures opening towards the rolled margin.
    tooth=.0035*noise(1.)+.0048*noise(4.)
    for j in range(16):
        phase=tau*j/16+root.uniform(-.157,.202)
        start=root.uniform(.024,.106) if j%4==1 else root.uniform(.211,.721)
        line=phase+root.uniform(.021,.074)*np.sin(6.*r+phase)
        offset=np.sin(a-line)*r+tooth+.0021*np.sin(65.*r+phase)
        width=root.uniform(.0021,.0069)*(.437+.94*r)
        cutoff=np.clip(16*(r-start),0,1)*(np.cos(a-line)>0)
        checks+=np.exp(-(offset/width)**2)*cutoff
        if j%3:
            split=start+root.uniform(.14,.39)
            branch=offset+(r-split)*root.uniform(-.376,.274)
            checks+=.93*np.exp(-(branch/(width*.59))**2)*cutoff*np.clip(46*(r-split),0,1)
    # Faint parallel saw marks and the small pits between individual
    # exposed vessels. Their relief shares the albedo's coordinates.
    saw=gaussian_filter(root.normal(size=x.shape),(61.,.54))*13
    skew=np.round((y+.027*np.sin(5*x))*43).astype(int)
    saw=np.take_along_axis(saw,(np.arange(d)+skew)%d,axis=1)
    wear=noise(17.)
    smooth=noise(58.)
    pores=np.maximum(0,-noise(.74)-.31)*2.
    cracks=np.clip(checks,0,1)
    weather=.158*noise(.91)+.112*noise(5.)+.187*wear+.132*smooth
    tonal=.994+.091*grooves+weather+.112*saw-.384*pores
    lip=gaussian_filter(cracks,1.71)
    tonal+=.24*lip-.876*cracks
    end=tonal[:,:,None]*np.array([114,99,89])
    end+=wear[:,:,None]*np.array([9,3,-4])
    # Small islands of crustose lichen survive near the moist margin.
    flecks=np.zeros_like(x)
    islands=root.uniform(0,tau,6)
    for i in range(24):
        phase=islands[i%6]+root.normal(0,.032)
        dist=root.uniform(.621,.919)
        s=root.uniform(.0017,.014)
        edge=np.hypot(x-dist*np.cos(phase),y-dist*np.sin(phase))
        flecks=np.maximum(flecks,np.clip(.85-(edge-s)*179.,0,1))
    flecks=np.clip(flecks+.628*noise(.82),0,1)*np.sqrt(flecks)
    end+=flecks[:,:,None]*np.array([56,63,61])
    relief=gaussian_filter(1.24*grooves-6.4*cracks-.88*lip+noise(.77)+1.17*saw-1.4*pores+2.4*flecks,.54)
    dy,dx=np.gradient(relief)
    finish=np.stack([128-21*dx,128+21*dy,193-14*grooves+12*wear+24*cracks],axis=-1)
    pages=np.empty((2,n*2,n*2,3),np.uint8)
    for j,(rgb,nr) in enumerate(((old,nra),(mid,.68*nra+.32*nry),(fresh,nry),(end,finish))):
        a,b=(j%2)*n,(j//2)*n
        for page,im in zip(pages,(rgb,nr)):
            page[b:b+n,a:a+n]=np.pad(u8(im),((border,border),(border,border),(0,0)),mode='wrap')
    Image.fromarray(pages[0]).save(out/'orchard.webp',quality=84,method=6)
    Image.fromarray(pages[1]).save(out/'orchard-nr.jpg',quality=76,subsampling=0,optimize=True)


def corolla(seed,diameter=320):
    """Five cupped, overlapping ivory petals with green bases and wine anthers."""
    n=diameter
    rng=np.random.default_rng(seed)
    y,x=np.mgrid[-1:1:complex(n),-1:1:complex(n)]
    img=np.zeros((n,n,4),np.uint8)
    for i in range(5):
        theta=tau*i/5+rng.normal(0,.055)
        u,v=x*cos(theta)+y*sin(theta),y*cos(theta)-x*sin(theta)
        u=u/rng.uniform(.88,1.015)
        v=v+.039*np.sin(4*u+theta)
        d=((u-.494)/.475)**2+(v/(.201+.184*u))**2
        f=d<1.+.027*np.cos(32*v+9*u)+.014*np.sin(41*v-14*u)
        off=v/np.maximum(.128,u+.17)
        vein=.018*np.cos(24*off+u)+.017*np.sin(67*off+v)+.008*np.sin(137*off)
        light=.824+.137*u+vein+.015*np.sin(37*v)+.026*v+.037*d
        light+=.009*rng.normal(size=x.shape)
        pigment=np.array([245,242,229])*(light[:,:,None])
        img[f,:3]=u8(pigment[f])
        img[f,3]=255
    centre=n//2,n//2
    for k in range(23,0,-1):
        cv2.circle(img,centre,k,(121+3*k,129+2*k,48+4*k,255),-1)
    for i in range(20):
        a=i*2.399+rng.uniform(-.1,.1)
        r=rng.uniform(.117,.185)
        p=round(n*(.5+r*cos(a))),round(n*(.5+r*sin(a)))
        cv2.line(img,centre,p,(235,224,181,255),3)
        col=(121,53,61,255) if i%4 else (169,132,68,255)
        cv2.ellipse(img,p,(3,5),a*180/pi,0,360,col,-1)
        cv2.circle(img,(p[0]-1,p[1]),1,(198,143,114,255),-1)
    return img


def petal():
    """One thin rippled petal with pigmentation concentrated in the claw."""
    t,x=np.mgrid[1:0:480j,-1:1:384j]
    rng=np.random.default_rng(11)
    ox=x+.039*np.cos(7.2*t+.7)+.022*t
    u=ox/(.37+.81*t)
    limit=.96+.024*np.sin(17*x+12*t)+.015*np.cos(33*x-9*t)
    r=((t-.497)/.517)**2+u*u
    live=r<limit
    live|=(np.abs(x)<.073)&(t<.05)
    side=ox/(.22+t)
    # Ripple about each crease varies as the membrane expands.
    side+=.037*np.sin(7.*t+4*x)+.021*np.sin(17.*t+2.14*x)
    vein=.017*np.sin(21*side+.91*t)+.012*np.sin(41*side+3*t)
    vein+=.013*np.sin(89*side+9*t)+.011*np.sin(4*x-5*t+.44)
    vein+=.12*gaussian_filter(rng.normal(size=x.shape),2.9)
    grain=gaussian_filter(rng.normal(size=t.shape),.61)
    l=.795+.212*t+vein+.017*grain+.046*r
    claw=np.exp(-(t/.206)**2)
    colour=np.array([238.,234.,223.])*l[:,:,None]
    colour-=np.array([65.,43.,114.])*claw[:,:,None]
    return u8(np.dstack((colour*live[:,:,None],live*255)))


def closed():
    y,x=np.mgrid[1:0:256j,-1:1:128j]
    r=((y-.58)/.408)**2+(x/(.751+.20*y))**2
    rng=np.random.default_rng(1987)
    nap=gaussian_filter(rng.normal(size=x.shape),(.86,.74))
    vein=gaussian_filter(rng.normal(size=x.shape),(5.,1.23))
    field=x+.128*(y-.51)**2+.053*np.sin(4.*y+1.08*x)
    cup=.287+.088*np.cos(12*field+2*y)+.205*np.maximum(0.,np.sin(17*field))**4
    live=(r<1.)|((np.abs(x)<.095)&(y<.33))
    # The pointed sepals meet the overlapping white tips on a diagonal.
    # Late buds retain colour where the outer petals meet.
    lip=(3.63*field+.169*np.sin(y*4.21)+.282*np.sin(3.*x+5.3*y))%1.
    fold=np.exp(-(lip/.219)**2)
    blush=np.clip((.35+.48*fold)*(1.-y)+.42*fold*np.sin(pi*y)**2,0,1)
    pigment=np.array([249,241,229])-blush[:,:,None]*[14,102,71]
    shade=.89+.081*x+.069*np.cos(6*x+y)+.044*nap+.081*vein
    shade+=.139*lip-.093*np.exp(-(lip/.047)**2)
    opening=np.clip((y-cup)*69.+.4,0,1)
    green=np.array([134,151,73])*(.891+.137*np.cos(21*field)+.068*nap)[:,:,None]
    colour=green+(pigment-green)*opening[:,:,None]
    shade-=.114*np.exp(-((y-cup)/.048)**2)
    return u8(np.dstack((colour*shade[:,:,None]*live[:,:,None],live*255)))


class Shoot(Twig):
    # Twig composes a premultiplied 2x film and a separate surface map. Only
    # petioles, flower stalks and shoots thinner than 5 mm are drawn here.
    def cluster(self,p,scale,phase,blooms=True):
        q=self.rng
        f=self.height/self.width
        bias=np.sign(phase) if phase else 1.
        s=scale
        for i in range(int(q.integers(3,6))):
            a=phase+(1 if i%2 else -1)*q.uniform(.55,1.77)
            l=q.uniform(.569,1.093)*s
            end=p+np.array([f*sin(a),cos(a)])*l
            if abs(end[0])>.397:end[0]*=.78
            if end[1]>.938:end[1]=.938
            stage='flush' if i%3==1 and p[1]>.39 else 'leaf'
            self.place(stage,p,end,l*q.uniform(.29,.64)*f,
                       q.uniform(.75,1.26),q.uniform(-.37,.37),q.uniform(-1.,1.))
        if not blooms:return
        n=int(q.integers(4,8))
        count=int(q.integers(2,n+1))
        for j in range(n):
            a=phase+1.11*(2*(j+.45)/n-1)+q.uniform(-.23,.23)
            d=np.array([f*sin(a),cos(a)])
            l=s*q.uniform(.32,.89)
            root=p+d*l
            if abs(root[0])>.43:root[0]*=.86
            if root[1]>.933:root[1]=.933
            self.stroke([p,root],(136,147,65),.031*s)
            if j<count:
                w=s*q.uniform(.40,.657)
                a=q.uniform(0,tau)
                axis=np.array([f*cos(a),sin(a)])
                self.place('b'+str(int(q.integers(0,3))),root-axis*w*.5,root+axis*w*.5,
                           w*f*q.uniform(.59,1.02),q.uniform(.78,1.065),
                           q.uniform(-.41,.41),q.uniform(-1.,1.))
            else:
                self.place('bud',root-d*s*.055,root+d*s*.204,s*.146*f,
                           q.uniform(.79,1.08),q.uniform(-.24,.19),-.31)

    def draw_branch(self,index,dense):
        q=self.rng
        phase=q.uniform(-.17,.15)
        length=q.uniform(.752,.861)
        main=stem_path([0.,0.],[phase,length],[q.uniform(-.105,.05),0.])
        main[1:-1,0]+=q.normal(0,.013,len(main)-2)
        colour=(96,75,53)
        self.stroke(main,colour,.009 if dense else .013)
        n=7 if dense else 4
        hotspots=[]
        for i in range(n):
            k=round(1.22+i*(7.6/(n-1)))
            sign=-1 if i%2 else 1
            p=main[k]
            amount=q.uniform(.113,.293)*(1-(i/n)**1.8*.73)
            tip=p+[sign*amount,q.uniform(.048,.28)*(1.-.80*(i/n)**2)]
            tip[0]=np.clip(tip[0],-.311,.311)
            tip[1]=min(.868,tip[1])
            branch=stem_path(p,tip,[sign*.017,-.018])
            self.stroke(branch,colour,.0069 if dense else .0089)
            spots=(4,7,10) if dense and i<6 else (5,10) if i<n-1 else (10,)
            for loc in spots:hotspots.append((branch[loc],sign*q.uniform(.09,.81)))
            if i%2==0:hotspots.append((p,-sign*.24))
        hotspots.append((main[-1],phase))
        s=.108 if dense else .163
        bearing=(.43,.60,.79,.93,.61,.88)[index%6]
        for p,a in hotspots:
            self.cluster(p,q.uniform(.78,1.25)*s,a,q.random()<bearing)

    def bake(self,name):
        if name.startswith('pollen'):
            self.stroke([(0.,0.),(.03,.49),(0.,.881)],(237,224,184),.033)
            centre=tuple(np.rint(self.coord((0.,.861))).astype(int))
            ink={'pollen':(98,45,42),'pollenGold':(181,143,56),'pollenDry':(77,47,33)}[name]
            cv2.ellipse(self.page,centre,(11,22),16.,0.,360.,(*ink,255),-1)
            cv2.ellipse(self.page,(centre[0]+3,centre[1]),(4,15),19.,0.,360.,
                        (*(x+39 for x in ink),255),-1)
        elif name=='leaf':
            self.stroke([(0.,0.),(0.,.33)],(151,129,56),.016)
            self.place('leaf',(0.,-.003),(0.,.991),.969,1.,.06,.12)
        elif name=='bloom':
            self.place('blade',(0.,-.002),(0.,.961),.949,1.)
        elif name=='bud':
            self.place('bud',(0.,-.002),(0.,.996),.974,1.)
        elif name.startswith('tuft'):
            self.stroke([(0.,0.),(-.036,.174),(.02,.331)],(107,88,55),.047)
            self.cluster(np.array([.02,.33]),.369,.13)
            self.cluster(np.array([-.036,.174]),.288,-.59)
        else:
            self.draw_branch(int(name[5:]),name.startswith('crowd'))
        dims=self.width//2,self.height//2
        out=cv2.resize(self.page,dims,interpolation=cv2.INTER_AREA)
        nr=cv2.resize(self.finish,dims,interpolation=cv2.INTER_AREA)
        alpha=out[:,:,3]
        rgb=out[:,:,:3].astype(float)*(255/np.maximum(1,alpha[:,:,None]))
        out[:,:,:3]=bleed(u8(rgb),alpha>=101)
        out[:,:,3]=u8(alpha*1.10)
        lum=out[:,:,1].astype(float)
        y,x=np.gradient(lum-gaussian_filter(lum,1.1))
        nr[:,:,0]-=np.clip(.42*x,-23,23)
        nr[:,:,1]+=np.clip(.42*y,-23,23)
        return out,bleed(u8(nr),alpha>=102)


def bake(cache,out):
    scans=study_scans(cache)
    wood(scans,out)
    leaf=specimen(scans,'GreenLeaf07',(106,132,52),key='BaseColor',cut='Opacity',vein=.26)
    # A few newly opened blades retain bronze pigment along their margins.
    v,u=np.mgrid[1:0:complex(leaf.shape[0]),-1:1:complex(leaf.shape[1])]
    blush=np.clip((.39*v+.65*np.abs(u))**1.69,0.,1.)
    flush=leaf.copy()
    flush[:,:,:3]=u8(leaf[:,:,:3]*(1+blush[:,:,None]*np.array([.61,-.067,-.076])))
    images={'leaf':leaf,'flush':flush,'bud':closed(),'blade':petal(),
            **{'b'+str(i):corolla(500+i) for i in range(3)}}
    rgba=np.zeros((SIDE,SIDE,4),np.uint8)
    finish=np.zeros((SIDE,SIDE,3),np.uint8)
    finish[:]=(128,128,153)
    for i,(name,(x,y,w,h)) in enumerate(TILES.items()):
        shoot=Shoot(images,w-2*PAD,h-2*PAD,i+104)
        pix,nr=shoot.bake(name)
        if name=='bloom':
            # A petal is cut from a curved plate. Reuse the vascular ridges
            # of the nursery flowers, converted into the atlas convention.
            from snyder.silk import vascular
            fibre=cv2.resize(vascular()[::-1],(w-2*PAD,h-2*PAD),interpolation=cv2.INTER_AREA).astype(float)
            nr[:,:,:2]=u8(nr[:,:,:2]+.563*(fibre[:,:,:2]-128.))
            nr[:,:,2]=u8(168.+.176*(fibre[:,:,2]-128.))
            pix[:,:,:3]=u8(pix[:,:,:3].astype(float)*(.74+fibre[:,:,2:3]*.00191))
        assert pix[-1,w//2-PAD-2:w//2-PAD+3,3].max()>173,name
        assert max(pix[0,:,3].max(),pix[:,0,3].max(),pix[:,-1,3].max())<95,name
        rgba[y:y+h,x:x+w]=np.pad(pix,((PAD,PAD),(PAD,PAD),(0,0)),mode='edge')
        rgba[y:y+PAD,x:x+w,3]=0
        rgba[y+h-PAD:y+h,x:x+w,3]=0
        finish[y:y+h,x:x+w]=np.pad(nr,((PAD,PAD),(PAD,PAD),(0,0)),mode='edge')
    for name,colour in ink.items():
        x,y=np.rint(ink_uv[name]*SIDE).astype(int)
        rgba[y-16:y+16,x-16:x+16]=(*colour,255)
        finish[y-16:y+16,x-16:x+16]=(128,128,128)
    Image.fromarray(rgba).save(out/'spurs.webp',quality=87,method=6,exact=True)
    Image.fromarray(finish).resize((SIDE//2,SIDE//2),Image.Resampling.LANCZOS).save(
        out/'spurs-nr.webp',quality=85,method=6)
    rgba[:,:,3].tofile(cache/'sprigs.mask')
