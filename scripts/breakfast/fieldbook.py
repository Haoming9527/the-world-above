"""Print Lian's field sheet. Requires Pillow, NumPy, SciPy and URW Base 35."""
from pathlib import Path
import os, math
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw, ImageFont

TARGET = Path(__file__).resolve().parents[2] / 'public/breakfast'
FONT_DIR = Path(os.getenv('URW_FONTS','/usr/share/fonts/opentype/urw-base35'))
rng = np.random.default_rng(634122)
INK = '#2d3931'
COPY = '#495656'
LIGHT = '#b6b4a0'
RED = '#934d37'
PEN = '#293950'


def face(size, family='P052-Roman'):
    return ImageFont.truetype(str(FONT_DIR / f'{family}.otf'),size)


def background():
    y,x=np.mgrid[:1792,:1024]
    fiber=rng.normal(size=y.shape)
    dust=gaussian_filter(fiber,(2,10))
    pigment=fiber*4.26+dust*18+gaussian_filter(fiber,28)*71
    outer=np.exp(-((955-x)/72)**2-((1110-y)/192)**2)
    worn=np.exp(-np.minimum(np.abs(991-x),np.abs(1467-y))/18)
    tone=pigment-11*outer-13*worn
    base=np.stack([236+tone,229+1.031*tone,203+1.092*tone],axis=-1)
    return Image.fromarray(np.clip(base,0,255).astype('uint8'))


def rule(p,y,x0=118,x1=917,c=LIGHT,w=1):
    p.line((x0,y,x1,y), c, w)


def manuscript(p, x, y, words, size, col=PEN):
    pen=face(size,'Z003-MediumItalic')
    slope=rng.uniform(-.013,.011)
    start=x
    for word in words.split():
        x+=rng.uniform(-1.1,.84)
        p.text((x,y+slope*(x-start)+rng.uniform(-1.7,1.63)),word,
               font=pen, fill=col, anchor='ls',stroke_width=0)
        x+=pen.getlength(word+' ')


def plot(p):
    # An old survey plate with orchard rows, nursery races and the towpath.
    box=(119,441,917,722)
    p.rectangle(box,outline='#96947d',width=2)
    for x in range(132,912,15):
        p.line((x,451,x,712),'#d5d2b8')
    for y in range(451,715,15):
        rule(p,y,129,909,'#d8d4b7')
    for x in range(130,910):
        t=(x-131)/780
        bank=618+21.7*math.sin(t*5.34+1.6)+82*(.94-t)+6.21*math.sin(t*15.6)
        p.line((x,bank,x,711),'#9baea2')
        if (x//7)%3==0:
            p.point((x,bank-10),COPY)
        p.point((x,bank-22),INK)
        p.point((x,bank-23),INK)
        for k in range(17):
            if x%6==1 and bank+9*k<708:
                p.line((x,bank+9*k,x+4.64,bank+9*k+2.6),'#84998c')
    for x in [134,495,728]:
        p.line((x,454,x,647 if x==134 else 579),COPY,2)
        p.line((x+12,454,x+12,645 if x==134 else 575),COPY,1)
    for j in range(5):
        for i in range(21-j*2):
            x=167+32*i+(27 if i>9 else 0)+(24 if i>16 else 0)
            y=474+j*32
            if i==10 and j==3:
                mark=(x,y)
            if (i+19*j)%23!=2:
                r=rng.uniform(6.89,10.68)
                p.ellipse((x-r,y-r,x+r,y+r),outline='#596a4f',width=2)
                p.line((x-3,y,x+3,y),INK,2)
                p.line((x,y-3,x,y+3),INK,2)
    x,y=mark
    p.ellipse((x-23,y-21,x+22,y+22),outline=RED,width=3)
    p.arc((x-19,y-25,x+18,y+21),27,232,fill=RED,width=2)
    p.line((x+13,y+18,x+46,y+41,x+115,y+41),RED,2)
    manuscript(p,x+42,y+34,'No. 7',32,RED)
    p.text((744,679),'reservoir',font=face(24,'P052-Italic'),fill='#354846')


def field_sheet(p):
    p.text((118,77),'A S T E R   VIII',font=face(23,'NimbusSans-Bold'),fill=INK)
    p.text((916,78),'T A M A R I N D   Q U A Y',font=face(21,'NimbusSans-Regular'),fill=INK,anchor='ra')
    rule(p,118,c=INK,w=2)
    rule(p,124,c=INK)
    p.text((119,154),'Old Seed Garden',font=face(73),fill=INK)
    p.text((917,202),'47',font=face(55,'P052-Italic'),fill=RED,anchor='rs')
    p.text((120,249),'Pyrus communis',font=face(43,'P052-Italic'),fill=COPY)
    p.text((913,252),'‘Snyder’',font=face(39),fill=INK,anchor='ra')
    rule(p,324)
    p.text((120,350),'R E S T O R A T I O N    /    E A S T   B A N K',font=face(20,'NimbusSans-Bold'),fill=COPY)
    p.text((120,387),'Parent tree 07      •      Nursery row D      •      First generation',font=face(29),fill=INK)
    plot(p)
    p.text((120,737),'Plate opposite     D. G. Passmore, Earth, 1900',font=face(23,'P052-Italic'),fill=COPY)
    rule(p,796,c=COPY,w=2)
    for y in range(872,1326,62):
        rule(p,y)
    manuscript(p,131,864,'22 April 6341',46)
    manuscript(p,137,927,'At first light the bud below the brass tag',46)
    manuscript(p,136,989,'opened. Five petals, one curled in like',46)
    manuscript(p,139,1051,'a little hand.',46)
    manuscript(p,136,1113,'No one in our house remembers what',46)
    manuscript(p,129,1175,'this pear tastes like.',46)
    manuscript(p,135,1237,'Keep the first one for Mum.',46)
    manuscript(p,714,1299,'Lian',55)
    rule(p,1360,c=INK,w=2)
    p.text((118,1377),'QUAY HERBARIUM',font=face(19,'NimbusSans-Bold'),fill=COPY)
    p.text((916,1377),'SPRING    6341',font=face(19,'NimbusSans-Regular'),fill=COPY,anchor='ra')


def slip(p):
    p.rectangle((178,1508,846,1752),outline=RED,width=3)
    p.rectangle((185,1515,839,1745),outline=RED,width=1)
    p.text((512,1541),'O L D   S E E D   G A R D E N',font=face(28,'NimbusSans-Regular'),anchor='ma',fill=INK)
    p.text((512,1594),'Pear collection',font=face(64),anchor='ma',fill=INK)
    p.text((512,1689),'Vol.  IV       •       6338–6340',font=face(29,'P052-Italic'),anchor='ma',fill=RED)


def main():
    TARGET.mkdir(parents=True,exist_ok=True)
    sheet=background()
    p=ImageDraw.Draw(sheet)
    field_sheet(p)
    slip(p)
    # Small variations in pressure transfer on laid paper.
    a=np.asarray(sheet).astype('float32')
    ink=(a[...,0]<150)
    a[ink]+=rng.normal(2.1,5.62,(ink.sum(),1))
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(TARGET/'index.webp',quality=95,method=6)


if __name__=='__main__':
    main()
