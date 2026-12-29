"""Generate the two pressings using URW Base 35, Pillow, numpy and scipy.

The first map is sRGB. The second stores die height, perceptual roughness
and metal fraction in linear channels. All dimensions are in mm.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
from scipy.ndimage import gaussian_filter as blur, zoom
import os

folder=Path(__file__).resolve().parents[2]/'public/school'
folder.mkdir(exist_ok=True,parents=True)
fonts=Path(os.getenv('URW_FONTS','/usr/share/fonts/opentype/urw-base35'))
rand=np.random.default_rng(22103847)
def noise(scale,size):
    grid=rand.normal(size=(max(3,int(size[0]/scale)),max(3,int(size[1]/scale))))
    return zoom(grid,np.divide(size,grid.shape),order=3)
def mix(a,b,t):
    return a*(1-t[...,None])+np.array(b)*t[...,None]
def sat(x):
    return np.clip(x,0,1)
def save(a,path,quality):
    Image.fromarray(np.clip(a+.5,0,255).astype('uint8')).save(folder/(path+'.webp'),quality=quality,method=6)
class Print:
    def __init__(self,name,w,h,density):
        self.name=name
        self.d=density
        self.s=(round(h*density),round(w*density))
        self.h=h
        self.w=w
        i=Image.new('L',self.s[::-1])
        self.p=ImageDraw.Draw(i)
        self.i=i
    def text(self,s,x,y,size,font='NimbusSans-Bold',a='ms',val=255):
        # Baseline coordinates are always expressed on the face of the die.
        face=ImageFont.truetype(str(fonts/(font+'.otf')),int(round(size*self.d)))
        self.p.text((round(x*self.d),round(y*self.d)),s,val,font=face,anchor=a)
    def line(self,x,y,a,b,w,v=255):
        self.p.line([e*self.d for e in (x,y,a,b)],fill=v,width=round(w*self.d))
    def write(self,metal):
        y,x=np.mgrid[:self.s[0],:self.s[1]]/self.d
        margin=np.minimum(np.minimum(x,self.w-x),np.minimum(y,self.h-y))
        n0=rand.normal(size=self.s)
        n1=noise(5,self.s)
        n2=noise(18,self.s)
        n3=noise(139,self.s)
        grain=blur(n0,(.28,11))*6
        marks=.166*n0+.333*n1+.209*n2+.215*n3
        base=blur(np.array(self.i)/255.,.59)
        if metal:
            # Etched characters oxidise first. The edge is burnished where
            # fingers have gripped the tag to read it.
            ring=np.abs(np.hypot(x-self.w*.5,y-9.0)-5.)
            pinch=np.exp(-((x-12)/14.)**2-((y-57)/14.)**2)
            rub=np.maximum(np.exp(-margin/2.15),pinch*.876)
            oxide=sat(.347-.477*rub+.889*np.exp(-ring/2.6)+.491*marks)
            scratch=blur(n0,(.297,4.1))
            metal_base=np.dstack((192+grain*7,149+grain*6,81+grain*5))
            bronze=mix(metal_base,[79,62,39],sat(.791*oxide+.236*scratch))
            die=blur(base,self.d*.16)
            color=mix(bronze,[25,28,22],sat(base*.924))
            height=.51-.366*die+grain*.014+marks*.027+scratch*.024
            rough=.43+.24*oxide-.152*rub-.034*grain+.24*die
            metalness=.783-.245*oxide-.319*die
        else:
            # Iron shows at the rolled edges and at the countersinks first.
            screw=np.minimum(np.hypot(x-22,y-self.h*.5),np.hypot(x-self.w+22,y-self.h*.5))
            chips=sat(np.exp(-margin/3.05)*1.65+np.exp(-np.abs(screw-8)/2.4)*1.27+.711*marks-.794)
            bloom=sat(blur(chips,4)*2.37+.053*n2-.01)
            grime=np.maximum(np.exp(-margin/12.34),np.exp(-screw/12.087))
            stain=sat(.18*marks+grime*.41)
            iron=mix(np.array([147.,55.,39.]),[93,39,35],stain)
            rail=sat(base*3.4)
            paint=mix(iron,[198,149,87],rail)
            finish=mix(paint,[235,222,183],sat((base-.54)*2.18))
            color=mix(mix(finish,[112,46,19],bloom*.664),[62,54,47],chips*.941)
            height=.385+.383*blur(rail,1.31)+.039*marks-.336*chips
            rough=.391+.151*bloom+.12*grime+.12*marks+.053*rail
            metalness=.051+.43*chips
        save(color+(2.296*n0+1.701*n1+3*n2+5.3*n3)[...,None],self.name,90)
        save(255*np.stack([sat(height),sat(rough),sat(metalness)],axis=2),self.name+'-form',84)

a=Print('amber',483,230,2.5)
d=a.d
a.p.rounded_rectangle([11*d,11*d,472*d,219*d],radius=7*d,outline=105,width=6)
a.text('Nº 38',42,62,33,a='ls')
a.text('SCHOOL',441,61,24,a='rs')
a.text('Amberfall',242,151,76,'P052-Roman')
a.text('O L D    Q U A Y',241.5,193,18)
a.write(False)

b=Print('boatman',118,72,9)
b.text('R O W   D',9.35,12.6,4.9,a='ls')
b.text('6 3 4 0',108.7,12.6,4.9,a='rs')
b.line(9.5,19,108.5,19,.46)
b.text('Snyder',44,43,22,'P052-Italic')
b.line(78.8,26.3,78.8,43.7,.38)
b.text('47',94.5,43,18.2)
b.line(9.5,51,108.5,51,.43)
b.text('E A S T   B A N K',9.5,62.3,5,a='ls')
b.text('P A R E N T    0 7',108.7,62.3,5,a='rs')
b.write(True)
