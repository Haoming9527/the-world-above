"""A shelf of local publications, including the water office’s annual reports."""
from pathlib import Path
import os,sys,random,json
from PIL import Image,ImageDraw,ImageFont
import numpy as np
from scipy.ndimage import gaussian_filter

ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'public/archive'
CODE=OUT if len(sys.argv)>1 else ROOT/'src/archive'
OUT.mkdir(exist_ok=True,parents=True)
dir=Path(os.environ.get('URW_FONTS','/usr/share/fonts/opentype/urw-base35'))
r=random.Random(619209)
rng=np.random.default_rng(6142)
# Each row of catalogue ranges belongs to a single subject area.
titles=[
 ['Grafting on a slope','NURSERY STOCK','Windfalls','THE OLD SEED GARDEN','Pollen under glass','Quince','Summer pruning','Four early pears','Bee hotels','Pips and stones','Nursery records','Hedges','Kinship in the orchard','Watering the pear','The hand lens','Dormant buds','Bark and age','Seed houses'],
 ['A history of pumps','CLOCKS OF THE QUAY','The old bridge','Gates & ferries','Mosquito season','In blue light','The second quay','Summer on the line','A first builder','ENGINE HOUSE VI','The Narrows','Fishers of the canal','The last castings','The gables','Archives in exile','An account of the opening','Locks & stewards','The way to the steps'],
 ['Three red blocks','The art of the card','WASH & INK','River Editions','Lead type','Along the fold','Cyanotypes','Woodcut and grain','Plant portraits','QUAY PRINTS','Relief','Letters in the rain','Publishing a journal','Paper Gardens','Shelving by hand','Papers after Sato','The transfer press','Paris blue'],
 ['The irrigation atlas','Notes on the rains','WATER REGISTER','First runoff','Dew','Contours in the dark','Lift tests','The night shift','Small changes in flow','VERTICAL DATUM','Long watches','A drainage ledger','Clouds by district','Bank maintenance','Outlets','Purge lines','Low water','Pressure and loss']
]
series=[('Tree survey',6130),('Quay annals',6020),('The press',6270),('Rainfall',6140)]
colours=[0x643a31,0x82422a,0x8c6942,0x4e5a49,0x333e3b,0xb58d5c,0xccc1a5,0x39515c,
         0x334253,0x533643,0xa64c2c,0xb0813e,0x697565,0x9a8770,0xdcd3c3,0x6b4736]
faces=['P052-Roman','P052-Italic','NimbusSans-Bold','NimbusMonoPS-Regular','C059-Bold']
ivory='#ebdbbc'
dark='#232119'
paper='#c5a074'
CW,CH=284,39
width,height=6*CW,2048
s=Image.new('RGB',(width,height),'#453630')
items=[]

def write(x,y,string,size,f,colour,limit,anchor='mm'):
    path=dir/(faces[f]+'.otf')
    font=ImageFont.truetype(str(path),size)
    if font.getlength(string)>limit:
        font=ImageFont.truetype(str(path),int(size*limit/font.getlength(string)))
    d.text((x,y),string,font=font,fill=colour,anchor=anchor)

def finish(i,scale):
    x,y=i%6*CW,i//6*CH
    a=np.asarray(p,dtype=float)
    rng2=rng.normal(size=a.shape[:2])
    age=gaussian_filter(rng2,(1,4))
    b,a1=np.indices(a.shape[:2])
    f=np.abs((b-16)/16)**4
    albedo=a*(1.-f[...,None]*.219)
    grime=(a1<3)|(a1>272)
    hair=np.clip(np.abs(rng2)+grime*1.15+f-3.27,0,.65)*scale
    albedo=albedo*(1-hair[...,None])+np.array((163,133,87))*hair[...,None]
    albedo+=(age*18+rng2*2.3)[...,None]*scale
    s.paste(Image.fromarray(np.pad(np.uint8(np.clip(albedo,8,245)),((3,3),(4,4),(0,0)),mode='edge')),(x,y))

for i in range(216):
    section,j=divmod(i,54)
    c=r.choice(colours)
    title=series[section][0]
    year=series[section][1]
    f=r.randrange(5)
    w=r.randint(17,48)
    h=r.randint(212,302)
    depth=int(h*r.uniform(.62,.742))
    if j<18:title=titles[section][j]
    elif j<32:
        title=title+'   •   '+str(year+j-18)
        c=[0x445342,0x714137,0x465664,0x42392e][section]
        w,h,depth=37+section,263+section*5,187+section*4
        f=0
    elif j<44:
        title=['Orchard propagation','Minutes of council','Print school','Gauge reports'][section]+'   '+str(year+18+j-32)
        c=[0xb4a178,0x805334,0xcac3b0,0x4b5e54][section]
        w,h,depth=39+section,277,193
        f=2
    else:
        title=['Tree register','Works journal','Serial prints','Tamarind Canal'][section]+'   '+str(j-42)
        c=[0x864b29,0x525446,0x986944,0x8a3e36][section]
        w,h,depth=46,290,189
        f=1
    p=Image.new('RGB',(CW-8,CH-6),f'#{c:06x}')
    d=ImageDraw.Draw(p)
    contrast=(c>>16)+((c>>8)&255)+(c&255)
    light=contrast<395
    dye=ivory if light else dark
    gold=paper if light else '#734f31'
    fine=gold if r.random()<.61 else dye
    if 18<=j<32 or j>=44:
        for a in [5,10,231,235,265]:d.line((a,2,a,30),gold)
        if j>=44:
            d.rectangle((34,3,211,29),'#3e2924',outline=paper)
            dye=ivory
    if j<18 and r.random()<.5:
        d.line((20,1,20,31),gold,2)
        d.line((242,1,242,31),gold)
    if j<18:
        size=24 if w<33 else 18
        if i%3==0: title=title.upper()
        if i%7==0:
            d.rectangle((0,0,42,32),dye)
            d.ellipse((15,9,28,22),outline=f'#{c:06x}',width=2)
            write(146,16,title,size,f,dye,182)
        else:write(129,16,title,size,f,dye,211)
    elif 32<=j<44:
        d.rectangle((17,5,207,28),'#dcd2b7')
        write(111,17,title,17,f,dark,181)
    else:write(123,17,title,19,f,dye,164)
    if j>=18 or i%3!=1:
        d.rectangle((243,1,266,31),'#e4dfca')
        write(254,10,'Q'+str(section+1),12,3,dark,21)
        write(254,22,'%02d'%(j+1),13,3,dark,20)
    else:
        d.ellipse((250,10,261,22),outline=fine,width=2)
    finish(i,1.)
    items.append([title,w,h,depth,c])

tags=['QUAY ARCHIVE','28 APRIL    /    DUE','FIELD KIT','GAUGE  6     •     5936','Q. W.   /   6','West bank','KEEP DRY','WATER OFFICE']
for i in range(168):
    p=Image.new('RGB',(205,24),'#e5ddc5')
    d=ImageDraw.Draw(p)
    if i>=160:
        write(102,12,tags[i-160],19,2,'#41352b',197)
    else:
        if i<24:code='Q';number=i;base=5936+17*i;last=base+16
        else:
            category,number=divmod(i-24,34)
            code='BHPR'[category];base=5936+12*number;last=base+11
        write(7,12,code+'.%02d'%(number+1),15,3,dark,48,'lm')
        write(133,12,'%d  –  %d'%(base,min(last,6340)),17,0,dark,125)
        d.line((65,2,65,22),'#8d3d30',1)
    a=np.pad(np.array(p),((3,3),(4,4),(0,0)),mode='edge')
    s.paste(Image.fromarray(a),((i%8)*213,1404+i//8*30))
s.save(OUT/'bindings.webp',quality=77,method=6)
with (CODE/'catalogue.js').open('w') as f:
    f.write('// Printed by scripts/archive/bindery.py. Title, three dimensions in mm, cloth colour.\nexport const catalogue=[\n')
    for a,b,c,d,e in items:
        f.write(f'  [{json.dumps(a,ensure_ascii=False)},{b},{c},{d},0x{e:06x}],\n')
    f.write(']\n')
print('Bindings bytes',(OUT/'bindings.webp').stat().st_size)
