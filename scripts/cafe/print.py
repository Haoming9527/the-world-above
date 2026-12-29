"""Second Bloom’s screen-printed shop fittings, weekly menu and paper goods."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageColor
from scipy.ndimage import gaussian_filter
import os,sys,math,json
import numpy as np
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'public/cafe'
OUT.mkdir(exist_ok=True,parents=True)
fonts=Path(os.environ.get('URW_FONTS','/usr/share/fonts/opentype/urw-base35'))
rng=np.random.default_rng(17406341)
fontnames=['P052-Roman','URWBookman-Light','P052-Italic','NimbusSans-Regular',
           'NimbusSans-Bold','NimbusMonoPS-Regular','Z003-MediumItalic','URWBookman-Demi']
ink='#23372f'
jade='#21504a'
paper='#ece2bc'
ivory='#eee7cf'
peach='#d27a47'
gold='#eba857'
clay='#a4482e'
atlas=Image.new('RGB',(2048,2048),ink)
rects={}

def sheet(name,x,y,w,h,c):
    global im,d,W,H,place
    im=Image.new('RGB',(w,h),c)
    d=ImageDraw.Draw(im)
    W,H=w,h
    place=(x,y)
    rects[name]=[x,y,w,h]

def settype(x,y,text,size,face=0,c=ink,anchor='mm',limit=None):
    f=ImageFont.truetype(str(fonts/(fontnames[face]+'.otf')),size)
    if limit and f.getlength(text)>limit:
        f=ImageFont.truetype(str(fonts/(fontnames[face]+'.otf')),round(size*limit/f.getlength(text)))
    d.text((x,y),text,font=f,fill=c,anchor=anchor)

def field(sigma):
    f=gaussian_filter(rng.normal(size=(H,W)),sigma,mode='reflect')
    return f/f.std()

def dry(wear=1,scuffed=False):
    # Weather and rubbed edges. Crazing and stock grain remain in object space.
    y,x=np.indices((H,W))
    gap=np.minimum.reduce((x,y,W-x-1,H-y-1))
    a=np.asarray(im,dtype=float)
    scratches=np.abs(field((.5,4.2)))
    grit=field(.45)
    f=field((5.,2.8))
    fading=field((18.,7.))
    abrasions=(gap<np.abs(1.1*f+2.5*grit))*np.clip(np.abs(f)-.58,0,.65)
    if scuffed:
        abrasions+=np.clip(scratches+grit*.8+fading*.3-3.6,0,.45)
    speck=np.clip(wear*abrasions,0,.65)[...,None]
    a=a*(1-speck)+np.array([152,118,76])*speck
    a+=(grit*1.7+f*1.9+fading*2.2+np.clip(scratches-2.7,0,1)*13)[...,None]*wear
    a=np.clip(a,7,249).astype(np.uint8)
    edge=Image.fromarray(np.pad(a,((4,4),(4,4),(0,0)),mode='edge'))
    atlas.paste(edge,(place[0]-4,place[1]-4))

def bloom(x,y,r,c):
    for i in range(5):
        t=math.tau*i/5-math.pi/2
        X=x+math.cos(t)*r*.593
        Y=y+math.sin(t)*r*.593
        d.ellipse((X-.37*r,Y-.37*r,X+.37*r,Y+.37*r),c)
    d.ellipse((x-r*.221,y-r*.221,x+r*.221,y+r*.221),c)

def fruit(x,y,r,c,leaf,flower):
    def p(a,b):return x+r*a,y+r*b
    # Uneven, curved neck of the old storage pear.
    path=[]
    for side in [1,-1]:
        for i in (range(81) if side>0 else range(80,-1,-1)):
            v=i/80
            w=math.sin(math.pi*v)**.435*(.58+.199*math.cos(math.pi*2*v-4.64))
            path.append(p(side*w+.144*(v-.52)**2-.056*v,(v-.5)*1.79+.056))
    d.polygon(path,c)
    d.line([p(.025,-.738),p(.093,-.946),p(.22,-1.049)],leaf,max(2,int(.055*r)))
    d.polygon([p(.134,-.975),p(.29,-1.13),p(.558,-1.17),p(.689,-1.126),p(.538,-.996),p(.259,-.947)],leaf)
    bloom(*p(-.272,-.924),r*.218,flower)
    for i in range(6):
        a=i*math.tau/6
        d.ellipse((*p(-.28+.044*math.cos(a),-.931+.044*math.sin(a)),*p(-.266+.044*math.cos(a),-.917+.044*math.sin(a))),c)
    for i in range(round(1.5*r)):
        a=rng.uniform(-.52,.02)
        b=rng.uniform(.04,.80)
        if a>-.45+1.4*(b-.42)**2:
            d.ellipse((*p(a,b),*p(a+.011,b+.012)),leaf)
    d.line([p(.184,-.07),p(.28,.059),p(.337,.23)],flower,max(1,int(.013*r)))

sheet('name',8,8,2032,246,ink)
d.line((19,11,2013,11),gold,2)
d.line((19,234,2013,234),gold,2)
fruit(172,130,94,gold,paper,peach)
settype(1021,137,'Second Bloom',215,1,paper,limit=1398)
settype(1853,89,'S I N C E',31,4,gold)
settype(1853,156,'6217',72,0,paper)
dry(1.3,True)

sheet('menu',8,270,748,972,paper)
d.rectangle((14,14,W-15,H-15),outline=clay,width=2)
settype(374,65,'T A M A R I N D     Q U A Y',27,4,clay)
settype(374,147,'Breakfast',109,1)
settype(375,211,'From first light to the second bell',36,2)
d.line((59,245,689,245),ink,2)
for j,(name,cost,detail) in enumerate([
    ('House tray','6','Rye bun, pear butter, egg and morning tea'),
    ('Family board','14','Hot rolls, curds, soft eggs and three teas'),
    ('Garden toast','4','Toasted barley, quince and cultured butter'),
    ('Orchard tea','2','Roasted pear leaf or young ginger'),
    ('Fresh press','3','Late citrus with a pinch of quay salt'),
]):
    y=297+j*116
    settype(57,y,name,52,0,ink,'lm')
    settype(687,y,cost,49,1,clay,'rm')
    settype(58,y+49,detail,31,3,ink,'lm',627)
d.line((59,842,689,842),ink,2)
settype(374,886,'Children under six eat with the family.',34,2)
settype(374,932,'O L D    S E E D    G A R D E N     •     N º    6',20,4,clay)
dry(1.05,True)

sheet('board',772,270,539,716,'#29463f')
d.rectangle((12,12,W-14,H-14),outline='#bac3a6',width=2)
settype(267,75,'This morning',72,6,paper)
fruit(270,258,124,'#dba867','#d9d3a7','#d77041')
settype(267,453,'Pear butter',65,1,ivory)
settype(267,514,'on warm rye',52,2,ivory)
d.line((80,563,459,563),gold,2)
settype(267,611,'Toast & tea      4',49,0,ivory)
settype(267,675,'22   A P R I L     •     6341',23,4,paper)
dry(1.86,True)

sheet('blade',1327,270,704,704,'#d9cfa4')
d.ellipse((17,17,W-17,H-17),outline=ink,width=8)
d.ellipse((33,33,W-33,H-33),outline=ink,width=2)
fruit(356,303,191,clay,ink,jade)
settype(351,544,'Second Bloom',59,7,ink)
settype(352,606,'T E A    &    F R U I T',24,4,clay)
dry(1.12,True)

for i,(label,die) in enumerate([('Ginger pear',clay),('Damson','#623d49'),('Quince',jade)]):
    sheet('label'+str(i),772+424*i,1004,407,209,'#ebdbad')
    d.rectangle((0,0,406,34),die)
    settype(204,18,'S E C O N D    B L O O M',18,4,ivory)
    fruit(59,122,44,die,ink,gold)
    settype(247,93,label,46,1,ink,limit=274)
    settype(247,139,'OLD SEED GARDEN',21,4,die)
    settype(247,176,f'6340 . 0{7+i}   180 g',20,5,ink)
    dry(.84)

sheet('notice',8,1262,495,774,'#edd9af')
settype(248,50,'Q U A Y    W O R K S',24,4,clay)
settype(247,119,'Jar library',69,1)
d.line((44,165,451,165),ink,2)
d.rounded_rectangle((156,244,335,451),34,outline=clay,width=6)
d.rounded_rectangle((166,222,325,256),8,fill=clay)
fruit(250,353,72,clay,ink,gold)
for i,txt in enumerate(['Leave a clean jar here.', 'We fill it on pressing day', 'and send it home on', 'the morning boat.']):
    settype(247,518+42*i,txt,33,2)
d.line((49,693,441,693),ink,1)
settype(247,729,'NEXT RUN    /    26 APR',22,4,clay)
dry(1.11,True)

sheet('station',520,1252,702,299,'#222d2b')
d.rounded_rectangle((8,8,693,290),17,outline='#8f9482',width=2)
settype(36,45,'QUAY   /   HEAT RECOVERY     06',26,4,'#9aa794','lm')
settype(36,145,'92°C',104,5,'#efb168','lm')
settype(666,126,'BREW LOOP',32,4,'#d8cc9f','rm')
settype(666,168,'RETURN OPEN',30,5,'#9ec9aa','rm')
for i in range(25):
    x=36+i*25
    d.rounded_rectangle((x,222,x+18,251),3,fill=('#d8a363' if i<17 else '#525f54'))
dry(.30)

sheet('tag',1241,1248,405,191,ink)
settype(201,51,'Old Seed',45,2,paper)
settype(201,108,'Table pears',49,0,ivory)
settype(201,160,'ONE     /     1',24,4,gold)
dry(1.28,True)
sheet('press',1663,1248,369,191,ink)
settype(182,53,'Sun peel',51,2,paper)
settype(182,111,'Citrus',47,0,ivory)
settype(182,158,'THREE     /     2',24,4,gold)
dry(1.36,True)

sheet('dial',520,1561,469,469,'#dfd6b4')
for i in range(61):
    a=math.radians(145+i*249/60)
    r=163 if i%5==0 else 182
    color=clay if i>=54 else ink
    x,y=math.cos(a),math.sin(a)
    d.line((235+r*x,235+r*y,235+202*x,235+202*y),fill=color,width=5 if i%5==0 else 2)
    if i%10==0:settype(235+136*x,235+136*y,str(i*2),23 if color==ink else 22,4,color)
settype(235,175,'°C',38,0,ink)
settype(235,291,'T A M A R I N D',17,4,ink)
settype(235,335,'B – 06',23,2,ink)
dry(.66)

sheet('till',1008,1574,211,461,'#1e302e')
settype(104,39,'T A B',24,4,paper)
for i in range(4):
    r=13+i*18
    d.arc((40-r,159-r,40+r,159+r),-48,48,fill='#bbcfb5',width=6)
d.line((57,227,155,227),paper,1)
settype(105,279,'Tray',32,3,ivory)
settype(106,349,'06',77,5,gold)
settype(105,421,'READY',21,5,'#bbcfb5')
dry(.36)
sheet('ticket',1241,1454,373,582,'#ebdcb9')
settype(181,54,'Second Bloom',36,7,ink)
for i,t in enumerate(['QUAY 06   06:16','22.04.6341','-----------------',' 1   FAMILY BOARD','     + 3 TEA','     + 3 EGGS',' 1   EXTRA JAR','-----------------',' BOAT  /  04','    SEND EMPTY']):
    settype(39,126+45*i,t,28,5,ink,'lm')
dry(.64)
sheet('service',1630,1454,402,164,paper)
settype(201,58,'KITCHEN',53,4)
settype(201,121,'Delivery at the back',28,2)
dry(.88)
sheet('return',1630,1634,402,190,'#96aa91')
settype(201,57,'RETURNS',53,4)
settype(201,131,'Cups & trays',39,2)
dry(.87)
sheet('maker',1630,1840,402,190,'#bd945d')
d.rectangle((9,9,W-9,H-9),outline=ink,width=2)
settype(201,47,'C O P P E R W O R K S',21,4)
settype(201,100,'No. 6',65,2)
settype(201,153,'A S T E R    V I I I',20,4)
dry(.82)
for n,rect in rects.items():
    x,y,w,h=rect
    assert x+w<=2044 and y+h<=2044,(n,rect)
    for s,(X,Y,W,H) in rects.items():
        if n!=s:assert min(x+w-X+8,X+W-x+8,y+h-Y+8,Y+H-y+8)<=0,(n,s)
atlas.save(OUT/'signs.webp',quality=85,method=6)
atlas.resize((1024,1024),Image.Resampling.LANCZOS).save(OUT/'signs-small.webp',quality=82,method=6)
js=OUT/'press.js' if len(sys.argv)>1 else ROOT/'src/cafe/press.js'
js.write_text('// Generated by scripts/cafe/print.py. Rectangles in 2048² master pixels.\nexport const rects='+json.dumps(rects,indent=2)+'\n')
