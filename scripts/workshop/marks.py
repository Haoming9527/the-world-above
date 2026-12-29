#!/usr/bin/env python3
"""Make LOOP Wheel Works' printed stock, indicator faces and local PBR finishes."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
from functools import lru_cache
from argparse import ArgumentParser
import json

APP = Path(__file__).resolve().parents[2]
N = 2048
paper = '#ece6d2'
bleach = '#faf5de'
haze = '#babdab'
ink = '#183434'
blue = '#193744'
teal = '#31756d'
rust = '#b25333'
glaze = '#eba547'
sage = '#93ad90'
foil = '#e0cc9d'
tan = '#bc8f58'
slate = '#62746f'
VOID = '#263032'
atlas = Image.new('RGB', (N,N), paper)
rects = {}
rng = np.random.default_rng(27344)

@lru_cache(maxsize=96)
def font(size):
    return ImageFont.load_default(size=size)

class Card:
    def __init__(self,key,x,y,w,h,base=paper):
        self.key=key
        self.rect=[x,y,w,h]
        self.image=Image.new('RGB',(w,h),base)
        self.d=ImageDraw.Draw(self.image)
    def box(self,*p,c=ink,edge=None,width=1):
        self.d.rectangle(p,c,edge,width)
    def line(self,*p,c=ink,w=2):
        self.d.line(p,c,w,joint='curve')
    def label(self,x,y,t,size,c=ink,anchor='lm',weight=0):
        self.d.text((x,y),t,font=font(size),anchor=anchor,fill=c,stroke_width=weight,stroke_fill=c)
    def ring(self,x,y,r,edge=ink,w=2,fill=None,xscale=1):
        self.d.ellipse((x-r*xscale,y-r,x+r*xscale,y+r),fill,edge,w)
    def save(self):
        x,y,w,h=self.rect
        rects[self.key]=self.rect
        # A gutter of the same stock keeps minified labels independent.
        im=self.image
        atlas.paste(im,(x,y))
        for i in range(1,4):
            atlas.paste(im.crop((0,0,1,h)),(x-i,y));atlas.paste(im.crop((w-1,0,w,h)),(x+w-1+i,y))
            atlas.paste(im.crop((0,0,w,1)),(x,y-i));atlas.paste(im.crop((0,h-1,w,h)),(x,y+h-1+i))

def logo(d,x,y,r,c=ink,b=rust):
    d.ring(x-r*.77,y,r,c,max(2,round(r*.27)))
    d.ring(x+r*.77,y,r,c,max(2,round(r*.27)))
    d.line(x-r*.75,y+r*.9,x+r*.75,y-r*.9,c=b,w=max(2,round(r*.2)))

def diagram():
    d=Card('shell',10,10,780,1020,bleach)
    d.label(35,47,'LOOP',38,weight=1)
    d.label(742,47,'WHEEL WORKS      /      CUTAWAY SERIES',21,anchor='rm')
    d.line(36,79,744,79,w=4)
    d.label(34,138,'THE QUIET HUB',72,weight=2)
    d.label(37,197,'NO. 03       INTERNAL DRIVE       /       32 SPOKES',23,teal)
    d.line(37,229,742,229,w=1)
    # Exploded construction. Parallel axes and true coaxial ellipses keep the
    # bearing races, shroud and lock collar in the same axonometric projection.
    xy=lambda t:(63+t,609-.305*t)
    d.line(*xy(-24),*xy(680),c=slate,w=2)
    def part(t,thick,r,c,s=.45,bore=.52,flange=0):
        x,y=xy(t)
        xp,yp=xy(t+thick)
        d.ring(x,y,r,ink,2,c,s)
        d.d.polygon([(x,y-r),(xp,yp-r),(xp,yp+r),(x,y+r)],c)
        for q in [-1,1]:d.line(x,y+q*r,xp,yp+q*r,c=ink,w=3)
        for q in [.48,.53,.58,.63,.68,.73,.78]:
            d.line(x,y+r*q,xp,yp+r*q,c=slate,w=1)
        d.ring(xp,yp,r,ink,3,bleach,s)
        d.ring(xp,yp,r*.9,ink,2,None,s)
        d.ring(xp,yp,r*bore,ink,3,c,s)
        d.ring(xp,yp,r*bore*.73,ink,2,bleach,s)
        for i in range(flange):
            angle=i*math.tau/flange
            d.ring(xp+math.cos(angle)*r*s*.78,yp+math.sin(angle)*r*.78,4,ink,1,ink,s)
    part(0,47,19,slate)
    part(54,9,39,foil)
    part(94,31,61,teal,flange=9)
    part(163,15,83,glaze,flange=12)
    part(220,12,134,slate,flange=16)
    part(223,145,88,teal)
    part(364,14,134,slate,flange=16)
    part(455,15,85,glaze,flange=12)
    part(500,53,58,teal)
    part(594,14,47,slate)
    part(635,29,21,rust)
    keys=[
        (97,584,93,351,'Axle'),(176,613,179,755,'Seal'),
        (289,411,246,299,'Flange'),(396,615,393,751,'Drum'),
        (532,404,526,295,'Bearing'),(619,469,609,684,'Driver')]
    for i,(x,y,ex,ey,name) in enumerate(keys):
        d.line(x,y,ex,ey,c=rust,w=2)
        d.ring(x,y,4,rust,1,rust)
        d.ring(ex,ey,18,rust,2,rust)
        d.label(ex,ey,str(i+1),21,bleach,'mm')
        d.label(ex,ey+(36 if ey>450 else -36),name,19,ink,'mm')
    d.line(34,834,745,834,w=4)
    d.label(35,872,'A CLEAN, CLOSED DRIVE',24,ink,weight=1)
    d.label(35,916,'Service drawing by M. Ko, reissued at the Quay Works.',21,slate)
    d.line(34,953,745,953,w=1)
    d.label(36,980,'ASTER     /     TAMARIND QUAY',19,ink)
    d.label(744,980,'6340     /     SERVICE PLATE',19,ink,'rm')
    d.save()

def indicator():
    d=Card('metric',805,10,492,492,bleach)
    for r,c in [(236,ink),(227,slate),(112,haze)]:d.ring(246,246,r,c,2)
    for i in range(50):
        angle=i/50*math.tau
        x,y=math.sin(angle),-math.cos(angle)
        r=182 if i%5==0 else 200
        d.line(246+r*x,246+r*y,246+221*x,246+221*y,c=rust if i in [10,40] else ink,w=5 if i%5==0 else 3)
        if i%5==0:
            d.label(246+153*x,246+153*y,str(min(i,50-i)),36,rust if i in [10,40] else ink,'mm')
    d.label(246,180,'LOOP',29,ink,'mm',1)
    d.label(246,297,'0.01 mm',23,ink,'mm')
    d.label(246,325,'M  /  17',16,teal,'mm')
    d.ring(246,246,29,teal,2,foil)
    d.save()

def orders():
    d=Card('job',1310,10,342,498,foil)
    for y in [26,46]:d.ring(171,y,5,slate,1)
    d.label(22,76,'LOOP',42,ink,weight=1)
    d.label(317,76,'0263',34,rust,'rm',1)
    d.line(20,112,319,112,w=4)
    for row,(k,v) in enumerate([('IN','22 APR   6341'),('OWNER','M. CHAN'),('CYCLE','QUAY   /   C'),('TYRE','42 - 622'),('CHECK','FRONT RIM')]):
        y=144+row*53
        d.label(23,y,k,17,slate)
        d.label(132,y,v,23,blue)
        d.line(22,y+24,319,y+24,c=slate,w=1)
    d.box(23,399,318,466,c=blue)
    d.label(170,431,'KEEP THIS STUB',24,paper,'mm',1)
    d.save()
    d=Card('loop',1666,10,368,498,blue)
    logo(d,184,128,68,bleach,glaze)
    d.label(184,268,'LOOP',94,bleach,'mm',2)
    d.label(184,346,'WHEEL WORKS',32,glaze,'mm')
    d.line(39,400,330,400,c=glaze)
    d.label(184,446,'TAMARIND QUAY',23,bleach,'mm')
    d.save()
    d=Card('log',806,518,714,516,bleach)
    d.label(37,51,'DAY BOOK',36,blue,weight=1)
    d.label(675,52,'22 APRIL   /   6341',23,ink,'rm')
    for y in [93,135,178,221,264,307,350,393,436,479]:d.line(30,y,682,y,c=slate,w=2)
    for x in [32,102,327,539,682]:d.line(x,93,x,479,c=slate,w=1)
    for x,title in [(45,'JOB'),(119,'OWNER'),(343,'FAULT'),(551,'DUE')]:d.label(x,114,title,19,ink)
    lines=[('261','K. Ono','Rear light','08.20'),('262','B. Patel','Shift cable','09.00'),
           ('263','M. Chan','Front rim','09.45'),('264','A. Lin','Grip tape','10.10'),
           ('265','S. Wolf','Puncture','10.40')]
    for j,line in enumerate(lines):
        for x,text in zip([46,119,342,552],line):
            d.label(x,155+j*43+int(rng.integers(-3,4)),text,23,blue if j!=2 else rust)
    d.save()
    # Pigeonholes and reusable cartons have distinct destination slips.
    stock=['BEARING KITS','HUB SHELLS','RIM TAPE','BRAKE PADS',
           'FORK SEALS','DRIVE BELTS','TUBE VALVES','RETURNS']
    for i,name in enumerate(stock):
        c=rust if i==7 else ink
        d=Card('parcel'+str(i),1534+(i%2)*256,518+(i//2)*130,242,116,foil if i==7 else paper)
        d.label(13,25,name,23,c,weight=1)
        d.line(13,46,228,46,c=c,w=3)
        d.label(13,64,'TO   QUAY   /   12',17,c)
        d.label(223,80,str(i+1).zfill(2),38,c,'rm',1)
        x=14
        for j in range(25):
            w=int(rng.integers(1,6))
            d.box(x,82,x+w,101,c=c)
            x+=w+int(rng.integers(2,4))
        d.save()

def stationery():
    d=Card('service',10,1048,500,700,teal)
    d.label(35,59,'SERVICE',56,bleach,weight=1)
    d.label(36,123,'TODAY AT THE BENCH',24,foil)
    d.line(36,170,461,170,c=bleach,w=3)
    for j,(job,n) in enumerate([('Tube patch','15 min'),('Wheel check','20 min'),('Belt change','30 min'),('Brake service','45 min')]):
        y=226+j*84
        d.label(38,y,job,31,bleach)
        d.label(458,y,n,27,bleach,'rm')
        d.line(36,y+37,461,y+37,c=foil,w=1)
    d.label(36,585,'Leave your key and take a stub.',24,foil)
    d.label(36,648,'LOOP   /   QUAY WORKS',26,bleach,weight=1)
    d.save()
    d=Card('stencil',522,1048,687,204,blue)
    logo(d,110,100,43,paper,glaze)
    d.label(205,87,'LOOP',94,paper,'lm',2)
    d.label(208,158,'TAMARIND   /   WHEEL WORKS',26,foil)
    d.label(642,101,'12',86,glaze,'rm',1)
    d.save()
    d=Card('tolerance',522,1265,687,175,paper)
    d.label(24,42,'LATERAL RUNOUT',32,ink,weight=1)
    d.label(648,42,'BAY 02',28,rust,'rm')
    d.line(24,76,649,76,c=ink,w=2)
    d.label(24,119,'FRONT     /     LIMIT    0.10 mm',35,blue)
    d.save()
    names=['FERRULES','WASHERS','VALVES','PINS','SPACERS','PATCHES','SHIMS','CABLES','SPRINGS','CLIPS','NIPPLES','SEALS']
    for j,name in enumerate(names):
        d=Card('bin'+str(j),522+j%3*233,1452+j//3*72,220,60,bleach)
        d.label(109,31,name,29,ink,'mm',1)
        d.save()
    for j,(name,c) in enumerate([('WAX',blue),('LUBE',rust),('SEAL',teal),('CLEAN',slate)]):
        d=Card('tin'+str(j),1222+410*(j%2),1048+350*(j//2),400,338,c)
        d.box(21,19,379,315,c=None,edge=paper,width=3)
        logo(d,200,87,37,bleach,glaze)
        d.label(199,185,name,68,paper,'mm',1)
        d.label(199,267,'QUAY   /   250 ml',22,bleach,'mm')
        d.save()
    d=Card('track',10,1762,1199,272,blue)
    d.label(42,96,'WHEEL ROOM',104,bleach,weight=2)
    d.label(48,211,'LOOP    /    CYCLE REPAIR     +     WHEEL BUILDING',33,foil)
    logo(d,993,136,82,paper,glaze)
    d.save()
    d=Card('tube',1222,1762,806,272,rust)
    d.label(42,86,'TOUR',80,paper,weight=2)
    d.label(765,87,'38 - 47',71,paper,'rm')
    d.line(43,148,758,148,c=paper,w=3)
    d.label(42,212,'INNER TUBE     /     622     /     40 mm',35,bleach)
    d.save()

def webp(dest, name, pixels, q=90, size=None,lossless=False):
    if isinstance(pixels,Image.Image):im=pixels
    else:im=Image.fromarray(np.clip(np.rint(pixels),0,255).astype(np.uint8))
    if size is not None:im=im.resize((size,size),Image.Resampling.LANCZOS)
    p=dest/(name+'.webp')
    im.save(p,'WEBP',quality=q,method=6,lossless=lossless)
    print(p.name,p.stat().st_size)

def enamel(dest):
    def sample(channel,size=768):
        im=Image.open(APP/'public/fieldmats'/('alloy-'+channel+'.webp')).convert('RGB')
        w,h=im.size
        im=im.crop((round(.16*w),round(.17*h),round(.67*w),round(.68*h)))
        return np.asarray(im.resize((size,size),Image.Resampling.LANCZOS),np.float32)
    source=sample('c')
    signal=source@np.float32([.213,.715,.072])
    signal-=np.mean(signal)
    # Suppress edges of the scan on the 1.275 m repeat without making a
    # mirrored scratch. The source coating remains visible at normal incidence.
    u=np.sin((np.arange(768)+.5)*np.pi/768)
    mask=np.minimum(1,np.sqrt(np.outer(u,u))*3.5)
    webp(dest,'powder',237+signal*1.35*mask,q=88)
    r=sample('r')[:,:,1]
    webp(dest,'powder-r',103+(r-r.mean())*mask*.82,q=86,size=512)
    n=sample('n')[:,:,:2]
    xy=(n-127.5)*mask[:,:,None]*.38
    nz=np.sqrt(np.maximum(0,127.5**2-np.sum(xy**2,axis=2)))
    normal=np.dstack((xy,nz))+127.5
    webp(dest,'powder-n',normal,100,384,True)

def fittings(dest):
    n=256
    y,x=(np.mgrid[0:n,0:n]+.5)/n-.5
    def bump(h,scale):
        dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5
        dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5
        v=np.stack([-dx*scale,dy*scale,np.ones_like(dx)],axis=2)
        return 127.5+127.5*v/np.linalg.norm(v,axis=2)[:,:,None]
    edge=np.hypot((x*4+.5)%1-.5,(y*4+.5)%1-.5)
    shoulder=np.clip((edge-.096)/.031,0,1)
    webp(dest,'holes',48+175*shoulder+6*np.cos(edge*9),q=96)
    webp(dest,'holes-n',bump(shoulder,3.3),100,lossless=True)
    rib=np.cos(x*np.pi*32)
    height=np.clip((rib+.62)*1.5,0.,1.)
    webp(dest,'tread',181+height*65+rng.normal(0,3,rib.shape),q=84)
    webp(dest,'tread-n',bump(height,1.7),100,lossless=True)

if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=APP/'public/workshop')
    parser.add_argument('--layout',type=Path,default=APP/'src/workshop/press.js')
    args=parser.parse_args()
    dest=args.out;dest.mkdir(exist_ok=True,parents=True)
    diagram();indicator();orders();stationery()
    webp(dest,'stock',atlas,96)
    webp(dest,'stock-small',atlas,94,1024)
    args.layout.write_text('// Printed rectangles, pixels from upper left. Regenerate with scripts/workshop/marks.py.\nexport const rects='+json.dumps(rects,indent=1)+';\n')
    enamel(dest);fittings(dest)
