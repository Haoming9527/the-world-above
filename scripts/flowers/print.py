"""Print the enamel, a market ledger and working labels at Swift House."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import os,sys,math,json,random
import numpy as np
from scipy.ndimage import gaussian_filter

ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'public'/'flowers'
SRC=OUT if len(sys.argv)>1 else ROOT/'src'/'flowers'
OUT.mkdir(exist_ok=True,parents=True)
fontdir=Path(os.environ.get('URW_FONTS','/usr/share/fonts/opentype/urw-base35'))
names=['P052-Roman','P052-Italic','NimbusSans-Regular','NimbusSans-Bold','NimbusMonoPS-Regular','Z003-MediumItalic','C059-Bold','URWBookman-Light']
green='#14413b'
brass='#d3ad69'
ivory='#f7e7bb'
paper='#e9ddc7'
red='#92371f'
blue='#313b54'
ink='#26322e'
rng=np.random.default_rng(63410422)
rnd=random.Random(63410422)
book=Image.new('RGB',(1536,1536),green)
tiles={}

def begin(name,x,y,w,h,bg):
    global page,d,X,Y,W,H
    X,Y,W,H=x,y,w,h
    for a,b,c,e in tiles.values():
        assert min(x+w+8-a,a+c+8-x,y+h+8-b,b+e+8-y)<=0,name
    assert x>=4 and y>=4 and x+w<=1532 and y+h<=1532,name
    page=Image.new('RGB',(W,H),bg)
    d=ImageDraw.Draw(page)
    tiles[name]=[x,y,w,h]


def end(grain=1.):
    arr=np.array(page,dtype=float)
    grainMap=lambda s:gaussian_filter(rng.normal(0.,1.,(H,W)),s)*s
    y,x=np.indices((H,W))
    dust=np.maximum(0,1-np.minimum.reduce([x,y,W-1-x,H-1-y])/12)
    arr+=(rng.normal(0,1.6,(H,W))+7.3*grainMap(5)+6.2*grainMap(18)-7*dust)[...,None]*grain
    edge=np.minimum.reduce([x,y,W-1-x,H-1-y])
    speck=(rng.random((H,W))<(.053*grain))&(edge<3)
    arr[speck]=.56*arr[speck]+.44*np.array([73,50,33])
    b=np.pad(np.uint8(np.clip(arr,0,255)),((4,4),(4,4),(0,0)),mode='edge')
    book.paste(Image.fromarray(b),(X-4,Y-4))


def text(x,y,msg,size,fn=0,color=ink,anchor='mm',spacing=0):
    f=ImageFont.truetype(str(fontdir/(names[fn]+'.otf')),size)
    if not spacing:
        d.text((x,y),msg,font=f,fill=color,anchor=anchor)
    else:
        w=sum(f.getlength(c)+spacing for c in msg)-spacing
        u=x-w/2
        for c in msg:
            d.text((u,y),c,font=f,fill=color,anchor='lm')
            u+=f.getlength(c)+spacing


def frame(c,margin=8,w=2):
    d.rectangle((margin,margin,W-margin-1,H-margin-1),outline=c,width=w)


def swift(x,y,r,c):
    path=[(-62,-35),(-39,-31),(-18,-20),(-5,-5),(-1,-6),(3,-12),(7,-11),(8,-5),(17,-12),(39,-27),(68,-33),(44,-20),(17,4),(7,7),(12,26),(2,19),(-8,28),(-6,9),(-20,3),(-39,-16)]
    d.polygon([(x+u*r,y+v*r) for u,v in path],fill=c)


begin('front',4,4,1240,191,green)
frame(brass,6,3); frame(brass,14,1)
text(620,89,'SWIFT HOUSE',105,0,ivory,spacing=11)
for x in (112,1128):swift(x,104,.925,brass)
end()

begin('market',4,203,1240,84,'#153933')
text(W*.5,40,'QUAY  FLOWER  EXCHANGE',44,3,ivory,spacing=10)
for s in (-1,1):
    x=W*.5+522*s
    d.line((x-55,41,x+55,41),brass,width=3)
    d.ellipse((x-7,34,x+7,48),fill=brass)
end()

begin('clock',1252,4,280,280,'#efddb2')
for i in range(60):
    t=math.pi*i/30;long=i%5==0
    def position(r):
        return (140+r*math.sin(t),140-r*math.cos(t))
    d.line([position(134),position(119 if long else 127)],ink,4 if long else 2)
    if long:text(*position(101),str(i//5 or 12),28,6)
text(140,97,'QUAY',13,3,red,spacing=2)
swift(140,172,.42,ink)
end(.6)

begin('trading',4,295,341,454,'#ebe0c2')
frame(green,8,3)
swift(W/2,50,.44,green)
text(W/2,93,'SWIFT HOUSE',31,6)
text(W/2,129,'The morning market',29,1,red)
d.line((33,156,W-33,156),green,2)
for i,(l,r) in enumerate([('Delivery gate','04.30'),('First cuts','05.30'),('Last bunch','12.00')]):
    text(38,192+i*42,l,25,0,ink,'lm')
    text(W-38,192+i*42,r,24,4,ink,'rm')
d.line((35,309,W-35,309),green,2)
text(W/2,348,'The hall stays open',25,1,ink)
text(W/2,380,'for the river crossing.',25,1,ink)
text(W/2,417,'FOUNDED    6014',15,3,red,spacing=2)
end()

begin('letter',353,295,682,454,'#e3d9c7')
for i in range(8):d.line((29,91+i*46,W-29,91+i*46),'#aea796',1)
d.line((65,14,65,H-19),'#ae7b67',1)
text(39,35,'VELA  &  DAUGHTERS',20,3,red,'lm')
text(W-28,35,'26 IV 6118',23,4,blue,'rm')
for i,line in enumerate(['My little Rin,','I left this here on the morning','you learned to whistle.','The swifts came in from the river','and you were so sure you had','called them down.','','Ma']):
    x=86+rnd.randint(-4,10)+(389 if i==7 else 0)
    text(x,75+46*i,line,34 if i!=7 else 49,1 if i!=7 else 5,blue,'lm')
# Vertical fold, a tea mark and a crescent left by the old fastening.
for x,shade in ((333,-7),(334,5)):
    for y in range(4,H-4):
        page.putpixel((x,y),tuple(i+shade for i in page.getpixel((x,y))))
for j in range(4):d.arc((31+j,357+j,164-j,484-j),183,326,'#c5af91',1)
end(.635)

begin('herbarium',1043,295,489,454,'#e7debd')
frame('#887451',11,1)
text(244,45,'HOUSE   COLLECTION',21,0,ink,spacing=3)
text(244,370,'Anemone coronaria',31,1,red)
text(244,410,'TAMARIND QUAY    •    6118',16,2,ink,spacing=2)
d.line((64,336,425,336),'#8b795f',1)
end(.81)

products=[('Tulips','Apricot  /  ten','4'),('White Star','ten stems','4'),('Red Queen','ten stems','5'),
 ('Anemones','five stems','3'),('Lemon Ice','six stems','3'),('Narcissi','ten stems','3'),
 ('Bay','rooted','7'),('Eucalyptus','a branch','2'),('Asters','eight stems','6'),
 ('The press','Please open',''),('Wrap','linen or paper',''),('This morning','Last of the bulbs','')]
for i,(name,lot,cost) in enumerate(products):
    begin('price'+str(i),4+(i%6)*256,757+(i//6)*154,248,146,['#e4d7ad','#eee6cf','#eee2ca','#d8c9ad'][i%4])
    col=green if i%3 else blue
    text(124,38,name,35 if len(name)<=10 else 30,1,col)
    d.line((21,64,W-21,63),col,2)
    if cost:
        text(79,104,lot,21,1,col)
        text(188,103,cost,64,1,red)
    else:text(124,101,lot,27,1,red)
    end(1.2)

names2=[('Vela & Daughters','CUT TULIPS  •  ROW 1'),('M. Serra','BULBS  &  SPRING CUTS'),('Night Ferry','ANEMONES    /    ASTERS'),('Nº  6','HERBS  &  GREENS')]
for j,(name,subtitle) in enumerate(names2):
    begin('grower'+str(j),4+(j%2)*566,1065+(j//2)*158,558,150,[green,red,'#284450','#364536'][j])
    frame(brass,5,2)
    text(279,55,name,55,0,ivory)
    text(279,111,subtitle,19,3,ivory,spacing=3)
    end()

begin('year',1136,1065,396,152,'#43524b')
frame(brass,6,2)
text(W/2,40,'GROWING  HOUSE',24,0,brass,spacing=4)
text(W/2,100,'6014',69,6,ivory,spacing=8)
end()
begin('shade',1136,1225,396,148,'#e0c388')
frame(ink,6,2)
text(W/2,42,'CANVAS   No.  2',30,3,green,spacing=2)
text(W/2,96,'Turn to shade the cuts',30,1,ink)
end()
begin('crate',4,1381,520,151,'#9a7952')
frame('#59442c',7,3)
text(260,52,'WEST  CUTS',46,3,'#443322',spacing=3)
text(260,104,'RETURN  TO  RIVER GATE',23,4,'#423528',spacing=2)
end(1.9)
begin('wrap',532,1381,460,151,'#b59269')
for x in [71,229,388]:swift(x,58,.732,'#5e4433')
text(230,112,'Swift House',24,0,'#5e4433',spacing=7)
end()
begin('water',1000,1381,373,151,'#275451')
text(186,46,'GARDEN   WATER',29,3,ivory,spacing=2)
text(186,101,'Quay Works    /    return line  6',21,1,ivory)
end()
begin('scale',1381,1381,151,151,'#e9ddbc')
for i in range(61):
    a=(i/60-.5)*math.pi*1.6
    def mark(r):
        return (75+r*math.sin(a),75-r*math.cos(a))
    d.line([mark(68),mark(57 if i%5==0 else 64)],ink,2 if i%5==0 else 1)
    if i%10==0:text(*mark(46),str(i//10),16,6)
text(75,51,'kg',14,1)
text(75,98,'SERRA',10,3,red,spacing=1)
text(75,111,'100 g',10,2)
end(.711)
book.save(OUT/'press.webp',quality=85,method=6)
(SRC/'tiles.js').write_text('// Generated by scripts/flowers/print.py\nexport const tile='+json.dumps(tiles,indent=None,separators=(', ',':'))+'\n')
print(len(tiles),'plates,',(OUT/'press.webp').stat().st_size,'bytes')
