"""Print local editions, a marsh bird cover plate and the old water gauge dial."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageColor, ImageFilter
import numpy as np
import os, math, sys, json

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'public/library'
OUT.mkdir(exist_ok=True,parents=True)
SERIES = [
    # Title, spine thickness in millimetres, height, depth, cloth dye, type.
    ('CIDER PEARS',34,241,167,0,0),('Pollen under glass',20,217,135,2,1),
    ('Indigo',45,273,201,4,3),('Dormant buds',24,218,140,7,2),
    ('Annual I',30,242,169,3,4),('Annual II',30,242,169,3,4),
    ('Annual III',30,242,169,3,4),('Annual IV',30,242,169,3,4),
    ('SOUTH SLOPE',16,206,137,10,3),('Soil',38,235,148,1,2),
    ('Late fruit',23,218,141,8,5),('Early pears',27,222,136,9,1),
    # Four volumes lying flat
    ('THE IRRIGATION ATLAS',32,287,205,6,0),('Seed beds',19,255,173,9,3),
    ('Growth rings',28,250,187,5,1),('Paper gardens',23,235,163,3,2),
    # Frequent-use shelf
    ('The long summer',25,215,140,3,1),('GRAFTS',36,243,165,7,3),
    ('A history of pumps',34,260,185,6,0),('The quay',17,210,146,10,2),
    ('Cuttings',27,241,179,9,1),('The plum tree',22,241,179,9,1),
    ('APRIL',34,217,144,4,5),('Flowering days',29,196,125,1,2),
    ('A pocket flora',21,165,112,8,0),('NURSERY STOCK',28,202,140,3,5),
    ('Wind and water',23,195,130,11,1),('Softwood',23,209,145,6,3),
    ('The dyer’s art',38,255,176,0,2),('Seed exchange',20,254,179,5,4),
    ('The lily pond',35,277,197,2,2),
    # Upper shelf, left
    ('GENEALOGY',27,232,155,8,5),('Rains',18,247,176,11,1),
    ('Tamarind Valley',32,262,173,6,0),('Distant towns',28,263,185,9,2),
    ('PLATES   01',43,306,212,10,4),('PLATES   02',43,306,212,10,4),
    ('PLATES   03',43,306,212,10,4),('Blue hills',21,224,146,4,2),
    ('Clay',25,211,138,7,3),('The old shore',19,220,151,0,2),
    ('Pearwood',33,229,163,3,1),
    # Upper shelf, right
    ('ALMANAC',24,224,148,10,0),('Gold leaf',22,217,143,5,2),
    ('Lacquer',30,264,173,1,1),('The house',39,273,185,7,1),
    ('Early works',35,276,181,2,4),('River prints',35,276,181,2,4),
    ('Botanical arts',35,276,181,2,4),('On light',22,223,141,6,2),
    ('A trace of green',16,202,144,8,5),('COLOUR',33,216,152,10,3),
    ('Bird census',24,237,164,11,0),('River birds',32,244,168,4,1),
    ('Swallows',18,211,147,7,2),('The rookery',22,215,152,6,4),
    # Upper stack
    ('The terraces',37,294,208,6,3),('Tidal gardens',21,271,192,9,1),
    ('THE FOUR RIVERS',23,262,177,8,0),('Twelve trees',18,219,151,4,1),
    # Bird folio, and the two books on the side of the bench
    ('Low water',29,326,228,2,2),('Sluice houses',23,265,178,6,1),
    ('The night garden',21,228,156,4,2),
]
DYES = ['#a36343','#4b433d','#9ba894','#516453','#384854','#c19a64','#ded1b5',
        '#984f3e','#a89d81','#ddd8c9','#e7deca','#667878']
fonts = Path(os.environ.get('URW_FONTS','/usr/share/fonts/opentype/urw-base35'))
files = ['NimbusSans-Bold','P052-Roman','Z003-MediumItalic','URWBookman-Light',
         'C059-Roman','NimbusSans-Regular','P052-Italic','NimbusMonoPS-Regular']
def font(i,size): return ImageFont.truetype(str(fonts/(files[i]+'.otf')),size)
def word(draw,xy,s,c,n,i=0,anchor='mm',width=1000):
    f=font(i,n)
    if f.getlength(s) > width:
        f=font(i,max(6,int(n*width/f.getlength(s))))
    draw.text(xy,s,fill=c,font=f,anchor=anchor)
rnd=np.random.default_rng(105493)
rgb=lambda c: np.array(ImageColor.getrgb(c),dtype='float32')
def to_im(a): return Image.fromarray(np.uint8(np.clip(a,0,255)))
def mix(c1,c2,w): return tuple(np.rint(rgb(c1)*(1-w)+rgb(c2)*w).astype(int))
def gray(size,band):
    w,h=size
    sample=rnd.normal(0,1,(max(1,h//band),max(1,w//band))).astype('float32')
    return np.array(Image.fromarray(sample).resize(size,Image.Resampling.BICUBIC))
def stock(size,col,age,spine=False):
    w,h=size
    y,x=np.indices((h,w))
    grain=gray(size,1)
    weave=.82*np.cos(y*2.43)+1.16*np.cos(x*1.7)
    dust=gray(size,9)
    diff=grain*2.1+weave+dust*2+gray(size,36)*2.2
    edge=np.minimum.reduce([x,w-x-1,y,h-y-1])
    a=rgb(col)+diff[...,None]
    # Repeated pulling wears the square of the spine and the rounded shoulders.
    if spine:
        rolled=np.minimum(y,h-y-1)
        touch=np.minimum(x,w-x-1)
        rubbed=np.clip((.84*age + .16*dust + .17*grain - .19*touch - .043*rolled),0,1)
        rubbed+=np.clip((.42*age+.18*dust+.12*grain-.145*rolled),0,.67)
        rubbed=np.clip(rubbed,0,.82)
        a=a*(1-rubbed[...,None])+rgb('#e6d5ad')*rubbed[...,None]
    a-=np.clip(1-edge/3,0,1)[...,None]*12
    return to_im(a)
atlas=Image.new('RGB',(2048,2048),'#978673')
def paste(im,x,y):
    pad=4
    atlas.paste(Image.fromarray(np.pad(np.asarray(im),((pad,pad),(pad,pad),(0,0)),mode='edge')),(x-pad,y-pad))
def press_book(idx,record):
    name,w,h,d,dye,style=record
    paper=DYES[dye]
    dark=rgb(paper).mean()<137
    ink='#ede1c2' if dark else '#323830'
    accent='#d6c390' if dark else ('#965738' if idx%2 else '#536556')
    im=stock((504,70),paper,rnd.uniform(.33,1.1),True)
    g=ImageDraw.Draw(im)
    group=idx in (4,5,6,7,35,36,37,46,47,48)
    if style==0:
        word(g,(25,36),name,ink,30,style,'lm',355)
        g.line((396,14,396,56),fill=accent,width=1)
        word(g,(448,36),'QUAY',accent,15,0)
    elif style==1:
        word(g,(40,13),'R I V E R    E D I T I O N S',accent,10,5,'lm')
        word(g,(39,42),name,ink,35,1,'lm',350)
        g.line((432,17,432,55),fill=accent,width=2)
        word(g,(457,37),str(70+idx),ink,16,7)
    elif style==2:
        word(g,(243,40),name,ink,55,2,'mm',350)
        for x in (25,475): g.line((x,11,x,58),fill=accent,width=2)
    elif style==3:
        word(g,(24,35),name,ink,43,0,'lm',354)
        g.ellipse((430,18,464,52),outline=ink,width=2)
        for x in range(434,464,5): g.line((x,28,x,42),ink,1)
    elif style==4:
        g.line((16,10,488,10),accent,1)
        g.line((16,59,488,59),accent,1)
        word(g,(38,35),name,ink,31,4,'lm',295)
        word(g,(459,36),str(6281+idx),accent,20,7,'rm')
    else:
        g.rectangle((24,8,480,60),outline=accent,width=1)
        word(g,(252,35),name,ink,25,6)
    if idx in (4,7,19,25,30,42,54):
        x=int(rnd.integers(385,422))
        g.rectangle((x,1,x+59,69),fill=('#d5c5a2' if idx!=30 else '#b88b61'))
        g.line((x+4,13,x+56,13),fill='#827057',width=1)
        word(g,(x+30,37),'J'+str(idx+1),'#393932',22,7)
    if idx in (0,5,6,17,20,21,48):
        g.line((20,5,19,65),fill=mix(paper,'#d8caae',.56),width=3)
        g.line((24,5,22,65),fill=mix(paper,'#282622',.2),width=1)
    paste(im,4+512*(idx%4),4+78*(idx//4))

def marsh(pos):
    # A hand-cut plate of a heron. Feather edges are pulled toward the tail.
    im=stock((488,714),'#a3ae98',.84)
    g=ImageDraw.Draw(im)
    g.rectangle((19,21,469,691),outline='#d2cdb4',width=2)
    g.rectangle((30,170,457,616),fill='#64807a')
    g.ellipse((261,203,400,342),fill='#d19b68')
    for i in range(45):
        y=int(rnd.integers(369,610))
        x=int(rnd.integers(31,391))
        g.line((x,y,min(455,x+int(rnd.integers(14,136))),y-1),fill='#9aa693',width=int(rnd.integers(1,4)))
    for i in range(33):
        x=int(rnd.integers(335,456) if i%2 else rnd.integers(30,152))
        h=int(rnd.integers(29,139))
        g.line((x,616,min(456,x+19),616-h),fill='#354e4b',width=3)
        g.ellipse((min(449,x+15),601-h,min(455,x+20),622-h),fill='#394d44')
    g.line((216,462,222,505,212,561),fill='#303931',width=5)
    g.line((249,460,247,501,274,554),fill='#303931',width=4)
    cream='#e8dcc0'
    g.polygon([(98,481),(151,420),(223,383),(271,388),(268,347),(210,327),
               (198,308),(208,280),(252,271),(282,284),(269,305),(234,307),
               (287,339),(311,387),(296,421),(256,465),(197,473)],fill=cream)
    g.polygon([(220,281),(259,272),(283,284),(257,282),(235,289),(184,286)],fill='#273f3f')
    g.polygon([(274,286),(379,303),(267,299)],fill='#daa14f')
    g.ellipse((257,285,263,291),fill='#293d33')
    g.polygon([(89,483),(176,407),(232,393),(264,412),(237,446),(209,462)],fill='#334e50')
    for i in range(12):
        c='#b3bfaa' if i%3==0 else '#65807b'
        g.line((102+int(i*7.4),477-i,209+i*4,412+i*2),c,width=3)
    for i in range(4): g.line((190+i*3,312+i*2,205+i*4,289+i*2),'#273f3f',1)
    word(g,(240,98),'Low water','#253d36',83,6)
    word(g,(245,655),'M E I    /    M A R S H    S T U D I E S','#243c35',16,0)
    # Small breaks and areas of uneven pressure in two-colour printing.
    a=np.array(im,dtype='float32')
    fade=np.clip(gray(im.size,3)*.046+gray(im.size,17)*.039,0,.22)
    a=a*(1-fade[...,None])+rgb('#eadcbb')*fade[...,None]
    paste(to_im(a+gray(im.size,1)[...,None]*3.6),*pos)

def woodcut(pos,blue):
    col='#394a55' if blue else '#d5c9a6'
    ink='#e0d0af' if blue else '#485653'
    alt='#b78b63' if blue else '#ad6846'
    im=stock((488,714),col,.86)
    g=ImageDraw.Draw(im)
    g.line((15,0,15,714),fill=mix(col,'#31271e',.26),width=3)
    g.line((20,0,20,714),fill=mix(col,'#ccc3a3',.13),width=2)
    if blue:
        word(g,(246,89),'The night garden',ink,49,6)
        g.ellipse((121,252,385,516),outline=alt,width=3)
        g.ellipse((300,207,365,272),fill=ink)
        g.ellipse((291,184,352,258),fill=col)
        for i in range(32):
            x,y=tuple(int(k) for k in rnd.uniform([97,166],[387,483]))
            g.ellipse((x,y,x+2,y+2),fill=ink)
        for j in range(4):
            x0=187+j*40
            pts=[(x0+int(30*math.sin(4*u+j)),int(586-u*(245-24*j))) for u in np.arange(0,1,.008)]
            g.line(pts,fill=ink,width=3)
            for k in (20,48,69,91,113):
                x,y=pts[k]
                s=(-1)**(j+k)
                g.polygon([(x,y),(x+17*s,y-11),(x+31*s,y-42),(x+10*s,y-33)],fill=ink)
        word(g,(243,651),'E A S T    B A N K',ink,17,5)
    else:
        word(g,(251,107),'Sluice houses',ink,48,0)
        for i in range(11):
            x=104+i*29
            g.line((x,228,x,435),fill=alt,width=4)
            g.line((x,428,x-35,495),fill=ink,width=3)
        g.rectangle((79,264,419,303),fill=ink)
        g.line((55,527,438,527),ink,3)
        word(g,(243,647),'W A T E R    W O R K S',ink,17,5)
    paste(im,*pos)

def gauge(pos):
    im=stock((442,442),'#e2d9ba',.4)
    g=ImageDraw.Draw(im)
    ink='#36372d'
    for i in range(61):
        ang=math.radians(135+i*4.5)
        r=159 if i%5==0 else 171
        c='#a14d38' if i>=52 else ink
        x,y=math.cos(ang),math.sin(ang)
        g.line((221+x*r,221+y*r,221+x*189,221+y*189),fill=c,width=5 if i%5==0 else 2)
        if i%10==0: word(g,(221+x*135,221+y*135),str(i*2),c,27,3)
    word(g,(221,166),'HEAD',ink,16,0)
    word(g,(221,257),'m',ink,25,3)
    word(g,(221,330),'QUAY  WORKS',ink,17,0)
    word(g,(221,358),'G . 6     5 9 2 0',ink,13,5)
    paste(im,*pos)

for i,entry in enumerate(SERIES): press_book(i,entry)
marsh((8,1257))
woodcut((512,1257),False)
woodcut((1016,1257),True)
gauge((1544,1257))
# Deckled signatures. Long striations run parallel to the page edge.
paper=stock((472,260),'#e3d7bb',.1)
a=np.asarray(paper,dtype='float32')
a+=rnd.normal(0,7,(260,1,1))
a[::17]-=17
paste(to_im(a),1544,1739)
atlas.save(OUT/'press.webp',quality=86,method=6)
atlas.resize((1024,1024),Image.Resampling.LANCZOS).save(OUT/'pocket.webp',quality=83,method=6)
print('Spines',len(SERIES),'atlas bytes',sum((OUT/f).stat().st_size for f in ('press.webp','pocket.webp')))
data='// Generated by scripts/library/press.py. Title, width, height, depth in mm, cloth color.\nexport const books = [\n'
for record in SERIES:
    name,w,h,d,c,_=record
    data+=f'  [{json.dumps(name,ensure_ascii=False)}, {w}, {h}, {d}, 0x{DYES[c][1:]}],\n'
data+=']\n'
cat=OUT/'books.js' if len(sys.argv)>1 else ROOT/'src/library/books.js'
cat.write_text(data,encoding='utf8')
