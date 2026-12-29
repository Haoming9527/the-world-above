#!/usr/bin/env python3
"""Compile small sRGB, tangent and roughness/metalness atlases from project scans."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter as blur
import numpy as np

ROOT=Path(__file__).resolve().parents[2]/'public'
DEST=ROOT/'civic'
FONT=Path('/usr/share/fonts/opentype/urw-base35')
rng=np.random.default_rng(63410422)
rgb=np.zeros((1024,1024,3),'f')
nrm=np.empty_like(rgb)
rm=np.zeros_like(rgb)
flat=(127.5,127.5,255)

def fill(x,y,w,h,c,rough=.55,m=0,n=flat):
    area=np.s_[y:y+h,x:x+w]
    rgb[area]=c
    rm[area][...,1]=np.clip(rough,.035,.99)*255
    rm[area][...,2]=m*255
    nrm[area]=n

def sample(path,res=256,bounds=(0,0,1,1),horizontal=False):
    out=[]
    for k in 'cnr':
        a=Image.open(ROOT/(path+'-'+k+'.webp')).convert('RGB')
        a=a.crop(tuple(round(x*a.width) for x in bounds))
        if horizontal:a=a.transpose(Image.Transpose.ROTATE_90)
        p=np.array(a.resize((res,res) if isinstance(res,int) else res,Image.Resampling.LANCZOS),'f')
        if k=='n' and horizontal:p=np.stack([255-p[...,1],p[...,0],p[...,2]],2)
        out.append(p if k!='r' else p[...,1]/255)
    return out

def normalized(n,strength=1):
    q=n[...,:2]-127.5
    q*=strength
    z=np.sqrt(np.maximum(0,127.5**2-(q*q).sum(-1)))
    return np.dstack((q,z))+127.5

def bump(h,gain):
    v,u=np.gradient(h)
    out=np.stack([-u*gain,v*gain,np.ones_like(u)],-1)
    return 127.5+127.5*out/np.linalg.norm(out,axis=-1,keepdims=True)

def grey(a):
    x=a@np.float32([.2126,.7152,.0722])
    return x-x.mean()

def noise(size,sigma=0):
    a=rng.normal(size=(size,size))
    if sigma:a=blur(a,sigma)
    return a/a.std()

# A row of 1.8 m seat boards, each cut from a different strip of a single log.
c,n,r=sample('surfaces/oak',(1024,256),(.15,0,.40,1),True)
c=c*.96+np.array([-1.,3.,9.])
fill(0,0,1024,256,c,.568+r-r.mean(),0,normalized(n,1.06))
# Uninterrupted limestone. Discard floor tile joints. Salt left by the
# waterline, sheltered areas, and dust on the lower courses are vertex terms.
c,n,r=sample('fieldmats/limestone',512,(.16,.55,.368,.756))
p,pn,pr=sample('surfaces/concrete',512,(.144,.033,.383,.272))
grain=grey(p)
pores=noise(512,.45)
fill(0,256,512,512,c*1.01+((grain*.85+pores*2.2)[...,None]),
    .617+.55*(r-r.mean())+.38*(pr-pr.mean())-.00195*grain,0,normalized(.68*pn+.32*n,1.44))

c,n,r=sample('surfaces/steel',256,(.246,.24,.638,.632))
fill(512,256,256,256,(232+grey(c)*1.9)[...,None],.327+r-r.mean(),.962,normalized(n,1.32))
c,n,r=sample('fieldmats/alloy',256,(.329,.01,.754,.435))
f=grey(c)
# Painted steel is a dielectric other than tiny points of revealed substrate.
fill(768,256,256,256,(233+f*1.52)[...,None],.396+r-r.mean()-.001*f,np.clip((f-41)*.05,0,.7),normalized(n,.78))
c,n,r=sample('surfaces/linen',256,(.12,.12,.62,.62))
fill(512,512,256,256,(221+grey(c)*1.77)[...,None],.735+r-r.mean(),0,normalized(n,1.9))

rub=noise(128,2.3)
flecks=noise(128)
wear=noise(128,.59)
oxide=np.clip(rub-.6+.35*wear,0,1)
fill(768,512,128,128,np.array([248,222,173])+np.array([-46,-21,5])*oxide[...,None]+(wear*6)[...,None],
    .228+.22*oxide+.04*wear,.95-.263*oxide,bump(oxide*.021+flecks*.008,1))
fill(896,512,128,128,(234+rub*4+flecks*7)[...,None],.657+.021*flecks,0,bump(wear,.039))
mottle=noise(128,3.6)*.44+noise(128,8)*.71
fill(768,640,128,128,(213+mottle*21+flecks*6)[...,None],.16+.046*wear,0,bump(mottle,.22))
pulp=wear*6+noise(128)*4+rub*4
fill(896,640,128,128,np.array([203,164,113])+pulp[...,None],.789+.014*wear,0,bump(pulp,.016))

# Growth bands exposed only across a sawn and oiled end, from the
# same white oak. Flatten the rings as they move away from the heart.
v,u=np.mgrid[0:64,0:128]
depth=np.hypot((u+110)*.37,v+16)+.46*blur(pulp[:64],1.7)
ring=2*np.pi*(depth/5.4+.06*blur(flecks[:64],1))
grain=np.cos(ring)*3-28*np.exp(-8*(1+np.sin(ring)))+4*flecks[:64]
fill(896,704,128,64,np.array([173,130,89])+grain[...,None],.66-grain*.002,0,bump(grain,.005))

# Custom print artwork. Rasterise at 4x to retain clean letter edges.
class Print:
    def __init__(self,w,h,bg):
        self.w=w
        self.h=h
        self.a=Image.new('RGB',(w*4,h*4),bg)
        self.d=ImageDraw.Draw(self.a)

    def label(self,x,y,size,text,col,font='NimbusSans-Bold'):
        face=ImageFont.truetype(str(FONT/(font+'.otf')),size*4)
        self.d.text((round(x*4),round(y*4)),text,col,font=face,anchor='mm')

    def box(self,x,y,w,h,col,r=0):
        self.d.rounded_rectangle((x*4,y*4,(x+w)*4,(y+h)*4),r*4,fill=col)

    def line(self,xy,col,width,closed=False):
        if closed:xy=xy+[xy[0]]
        self.d.line([(x*4,y*4) for x,y in xy],fill=col,width=width*4,joint='curve')

    def seed(self,x,y,size,col):
        # Split seed from the rail and waterworks signs in quay/wayfinding.js
        t=np.linspace(0,1,24)[:,None]
        def curve(a,b,c):return (1-t)**2*a+2*(1-t)*t*b+t*t*c
        stem=np.r_[curve([-.112,-.228],[-.082,-.411],[0,-.533]),
                   curve([0,-.533],[.082,-.411],[.112,-.228]),[[0,-.062]]]
        side=np.r_[curve([.04,.42],[.53,.33],[.395,-.31]),
                   curve([.395,-.31],[.025,-.189],[.04,.42])]
        for path in [stem,side,side*[-1,1]]:
            self.d.polygon([(round((x+u*size)*4),round((y+v*size)*4)) for u,v in path],fill=col)

    def finish(self,x,y,rough=.44):
        arr=np.array(self.a.resize((self.w,self.h),Image.Resampling.LANCZOS),'f')
        fill(x,y,self.w,self.h,arr+rng.normal(size=(self.h,self.w,1))*2.3,rough)

ink,paper,copper='#223f3b','#efe5c7','#d59653'
for i,(label,gloss,bg) in enumerate([
    ('Paper','CARDS  /  SHEETS','#824e33'),
    ('Glass','BOTTLES  /  JARS','#1e5045'),
    ('Metal','CANS  /  LIDS','#364e62')]):
    a=Print(192,192,bg)
    c=paper
    if i==0:
        a.line([(70,79),(57,75),(72,22),(89,27)],c,5)
        a.line([(79,30),(116,30),(130,45),(130,89),(79,89)],c,5,True)
        for y,w in [(48,13),(59,27),(70,27)]:a.line([(90,y),(90+w,y)],c,4)
    if i==1:
        a.line([(80,32),(80,53),(68,65),(68,84),(95,84),(95,65),(86,53),(86,32)],c,5,True)
        a.box(75,23,16,5,c,2)
        a.box(105,49,23,35,c,4)
        a.box(109,54,15,25,bg,2)
        a.box(103,39,26,5,c,2)
    if i==2:
        a.box(75,25,42,5,c,2)
        a.box(76,34,40,52,c,6)
        a.box(81,39,30,42,bg,4)
        a.line([(79,66),(113,47)],c,5)
    a.label(96,123,32,label,paper)
    a.label(96,157,12,gloss,paper,'NimbusSans-Regular')
    a.finish(i*192,768)
p=Print(256,192,'#182727')
p.box(13,13,230,166,'#abbaa7',8)
p.label(128,60,23,'COLLECT MAIL',ink)
p.line([(99,95),(128,126),(157,95)],ink,5)
p.line([(85,95),(85,144),(171,144),(171,95)],ink,5)
p.finish(576,768,.26)
p=Print(192,96,ink)
p.seed(96,50,73,paper)
p.finish(832,768)
for i in range(24):
    p=Print(32,24,paper)
    p.label(16,13,14,f'{i+1:02d}',ink)
    p.finish(832+32*(i%6),864+24*(i//6))
p=Print(256,64,paper)
p.label(128,27,21,'QUAY ORCHARD',ink)
p.label(128,46,11,'HANDLE WITH CARE',ink,'NimbusMonoPS-Bold')
p.finish(0,960,.66)
p=Print(256,64,ink)
p.seed(39,34,33,copper)
p.label(148,35,19,'Drinking water',paper)
p.finish(256,960)
p=Print(256,64,'#b49260')
p.seed(35,34,31,ink)
p.label(144,33,22,'ASTER WORKS',ink)
p.finish(512,960)
p=Print(256,64,paper)
p.seed(38,33,34,ink)
p.label(145,35,21,'POST   /   VIII',ink)
p.finish(768,960)

DEST.mkdir(exist_ok=True)
for name,channel,quality in [('c',rgb,89),('rm',rm,85),('n',nrm,85)]:
    path=DEST/(name+'.webp')
    Image.fromarray(np.clip(channel,0,255).astype('uint8')).save(path,quality=quality,method=6)
    print(path.name,path.stat().st_size)

