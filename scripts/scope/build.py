"""Rebuild the fictional Egret survey instrument finishes. Run from the site root."""
from pathlib import Path
import sys
from hashlib import sha256
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw, ImageFont

out = Path(sys.argv[1] if len(sys.argv) > 1 else 'public/scope')
out.mkdir(parents=True, exist_ok=True)
fonts = Path('/usr/share/fonts/truetype/dejavu')
seed = np.random.default_rng(6287511)

def noise(shape, sigma):
    v = gaussian_filter(seed.standard_normal(shape), sigma, mode='wrap')
    return (v - v.mean()) / v.std()

def save(name, array, quality):
    file = out / (name + '.webp')
    Image.fromarray(np.clip(np.rint(array), 0, 255).astype(np.uint8)).save(file, quality=quality, method=6)
    print(file, file.stat().st_size, sha256(file.read_bytes()).hexdigest())

def brushing():
    # Parallel scouring, then polishing across a 144 mm sample. Reductions
    # in the cut, roughness and the faint residue are spatially registered.
    shape = (384,384)
    grain = noise(shape,(.32,11))
    stroke = noise(shape,(.29,44))
    coarse = noise(shape,(11,22))
    changing = noise(shape,(1.5,1.5))
    film = np.clip(noise(shape,13)*.35+changing*.23+.28,0,1)
    pits = np.clip((noise(shape,.5)-2.4)*.77,0,1)
    high = np.clip(grain+stroke*.57-1.4,0,2)
    height = .84*grain+.55*stroke+.35*changing-3*pits-.97*high
    # OpenGL tangent frame has +V up in the source image.
    du = .012*(np.roll(height,1,1)-np.roll(height,-1,1))
    dv = .012*(np.roll(height,-1,0)-np.roll(height,1,0))
    normals = np.stack([du,dv,np.sqrt(np.maximum(1-du*du-dv*dv,0))],axis=-1)
    save('cut-n',127.5+127.5*normals,94)
    save('cut-c',249-13*film+2.7*stroke+4*grain+2*coarse-44*pits-11*high,84)
    save('cut-r',149+14*film+10*stroke+13*grain+5*changing+9*coarse+40*pits+27*high,90)

def powdercoat():
    # Orange peel, 62.4 mm sample. A 5 μm height fluctuation per 0.26 mm
    # texel is enough to break the mirror reflection on a cured finish.
    shape=(240,240)
    pebbles=noise(shape,.52)
    swell=noise(shape,2.1)
    oil=noise(shape,14)
    relief=5*pebbles+8*swell
    dust=np.clip((noise(shape,.47)-2.81)*1.4,0,1)
    relief-=dust*21
    du=(np.roll(relief,1,1)-np.roll(relief,-1,1))/520
    dv=(np.roll(relief,-1,0)-np.roll(relief,1,0))/520
    normals=np.stack([du,dv,np.sqrt(np.maximum(1-du*du-dv*dv,0))],axis=-1)
    save('peel-n',127.5+127.5*normals,96)
    save('peel-c',244+pebbles*4+swell*2.3+1.8*oil-52*dust,88)
    save('peel-r',163+pebbles*9+swell*6+12*oil-44*dust,91)

def engraving():
    # Artwork coordinates are the physical unwraps in src/scope/machine.js.
    S=2
    w,h=2048,896
    mask=Image.new('L',(w*S,h*S),0)
    d=ImageDraw.Draw(mask)
    def point(x,y):return (round(x*S),round(y*S))
    def line(x,y,u,v,t=2,c=255):d.line([point(x,y),point(u,v)],fill=c,width=round(S*t))
    def circle(x,y,r,t=2,c=255):d.ellipse([point(x-r,y-r),point(x+r,y+r)],outline=c,width=round(S*t))
    def fill(x,y,r,c=255):d.ellipse([point(x-r,y-r),point(x+r,y+r)],fill=c)
    def label(x,y,text,pt,kern=0,face='DejaVuSans-Bold'):
        font=ImageFont.truetype(str(fonts/(face+'.ttf')),round(pt*S))
        cursor=x*S-(sum(font.getlength(ch) for ch in text)+kern*S*(len(text)-1))/2
        for ch in text:
            d.text((cursor,y*S),ch,font=font,fill=255,anchor='lm')
            cursor+=font.getlength(ch)+kern*S
    # Azimuth zero is the lower index tick on the operator's side.
    for deg in range(-180,181):
        X=1024+deg*1984/360
        line(X,24,X,24+(25 if deg%10==0 else (17 if deg%5==0 else 9)),2.35 if deg%5==0 else 1.35)
        if deg%10==0:label(X,70,f'{deg%360:03}',19,-.5,'DejaVuSansMono-Bold')
    # Approximate logarithmic zoom travel, 12× to 36× across 212°.
    def mark(n):return 1024+1984*212/360*np.log(n/20)/np.log(3)
    for n in range(12,37):
        X=mark(n)
        major = n<=24 and n%2==0 or n>24 and n%4==0
        line(X,137,X,184 if major else 156,4 if major else 2)
        if major:
            label(X,220,str(n),43,-1.2,'DejaVuSansCondensed-Bold')
    label(210,194,'ZOOM',29,6)
    label(1842,195,'12–36×',32,1)
    # 106 x 34 mm maker's plate. Original egret with trailing legs.
    X,Y=30,286
    d.rounded_rectangle([point(X+16,Y+14),point(X+1263,Y+396)],radius=16*S,outline=255,width=3*S)
    circle(X+97,Y+204,48,4)
    circle(X+1183,Y+204,48,4)
    cx,cy=X+328,Y+204
    circle(cx,cy,138,4)
    circle(cx,cy,123,2)
    def outline(start,curves,value=255):
        points=[point(cx+start[0],cy+start[1])]
        for curve in curves:
            coords=np.array([start]+[curve[i:i+2] for i in range(0,6,2)])
            for t in np.linspace(0,1,16):
                x,y=np.array([(1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3])@coords
                points.append(point(cx+x,cy+y))
            start=curve[-2:]
        d.polygon(points,value)
    outline((-103,29),[
        (-83,8,-56,3,-35,4),(-59,-13,-95,-28,-91,-68),
        (-68,-48,-38,-53,-12,-34),(-5,-26,1,-11,11,-3),
        (-2,-29,-4,-44,18,-56),(33,-62,43,-58,56,-56),
        (73,-51,89,-41,99,-35),(79,-37,59,-37,46,-38),
        (26,-52,7,-34,30,-12),(44,2,54,30,28,37),
        (1,37,-12,47,-28,58),(-46,74,-54,86,-86,88),
        (-78,79,-71,62,-69,49),(-61,51,-39,37,-37,27),
        (-49,32,-76,35,-103,29)])
    fill(cx+41,cy-49,4,0)
    line(cx-54,cy+21,cx-113,cy+43,4)
    line(cx-59,cy+26,cx-111,cy+48,3)
    line(cx-15,cy+3,cx-64,cy-30,4,0)
    line(cx+12,cy+11,cx-37,cy+39,3,0)
    label(X+785,Y+91,'RIVER  OPTICAL  WORKS',29,6)
    line(X+506,Y+133,X+1066,Y+133,3)
    label(X+785,Y+201,'EGRET 84',99,5,'DejaVuSerif')
    line(X+506,Y+266,X+1066,Y+266,3)
    label(X+785,Y+311,'12–36×   /   f 480 mm   /   6287–511',25,1,'DejaVuSansMono-Bold')
    # Sliding leg, distance from the shoulder in millimetres.
    for i in range(251):
        X=32+i*1984/250
        line(X,769,X,769+(48 if i%10==0 else (29 if i%5==0 else 17)),2 if i%5==0 else 1.4)
        if 0<i<250 and i%10==0:label(X,837,str(i),27,0,'DejaVuSansMono-Bold')
    # Mask at true optical resolution, incised trough in the roughness map.
    a=np.asarray(mask.resize((w,h),Image.Resampling.LANCZOS),dtype=float)/255
    v=noise((h,w),(.35,14))
    age=noise((h,w),(9,24))
    s=(1+.035*v+.026*age)[...,None]
    c=np.array([222,177,106])[None,None,:]*s
    cut=np.array([31,35,32])[None,None,:]*(.91+.1*v)[...,None]
    save('marks-c',c+(cut-c)*a[...,None],88)
    save('marks-i',143+75*gaussian_filter(a,.65)+v*3+age*5,92)

brushing()
powdercoat()
engraving()
