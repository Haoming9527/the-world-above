"""Quay Works. Make four weather cards, an engineering plate and letterpress ephemera."""
from pathlib import Path
import os,sys,math,random,json
from PIL import Image, ImageDraw, ImageFont, ImageColor
from scipy.ndimage import gaussian_filter
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'public/archive'
CODE=OUT if len(sys.argv)>1 else ROOT/'src/archive'
OUT.mkdir(exist_ok=True,parents=True)
FONT=Path(os.environ.get('URW_FONTS','/usr/share/fonts/opentype/urw-base35'))
families=['P052-Roman','P052-Italic','NimbusSans-Regular','NimbusSans-Bold','NimbusMonoPS-Regular','Z003-MediumItalic','C059-Bold','URWBookman-Light']
ink='#232c2a'
green='#254537'
rust='#8b402e'
buff='#e8ddbe'
sepia='#5a392c'
rng=np.random.default_rng(60910714)
r=random.Random(618931)
canvas=Image.new('RGB',(2048,2048),green)
keys={}

def begin(name,x,y,width,height,bg):
    global page,draw,W,H,X,Y
    X,Y,W,H=x,y,width,height
    page=Image.new('RGB',(W,H),bg)
    draw=ImageDraw.Draw(page)
    keys[name]=(x,y,width,height)

def glyph(x,y,s,size,face=0,color=ink,anchor='mm',limit=None):
    path=str(FONT/(families[face]+'.otf'))
    f=ImageFont.truetype(path,size)
    if limit and f.getlength(s)>limit:f=ImageFont.truetype(path,int(size*limit/f.getlength(s)))
    draw.text((x,y),s,font=f,fill=color,anchor=anchor)

def line(points,fill=ink,width=1):
    draw.line(points,fill,width)
def disc(x,y,rx,c,ry=None):
    ry=ry or rx
    draw.ellipse((x-rx,y-ry,x+rx,y+ry),c)
def paper(noise=1,fold=.0,margins=6):
    a=np.asarray(page).astype(float)
    def grain(s):
        m=gaussian_filter(rng.normal(size=(H,W)),s)
        return m/m.std()
    y,x=np.indices((H,W))
    d=np.minimum.reduce([x,y,W-x-1,H-y-1])
    fuzz=grain(.44)
    stain=grain(9.5)
    rub=np.clip((3.65+fuzz*2.4+stain-d)/12,0,.38)
    web=np.clip(-grain(1.91)-1.6,0,.71)
    a=a+(fuzz*1.55+.90*grain((.35,3.45))+stain*1.87)[...,None]*noise
    a+=fold*(-4*web+8*np.exp(-((x-W*.52-.01*y)/2.0)**2))[...,None]
    a+=(np.array([145,109,64])-a)*rub[...,None]*noise
    output=Image.fromarray(np.pad(np.clip(a,7,247).astype(np.uint8),((margins,margins),(margins,margins),(0,0)),mode='edge'))
    canvas.paste(output,(X-margins,Y-margins))

def cut(n,w,h):
    """Relief print of a local observation, cut in coats of three inks."""
    global draw
    old=draw
    pal=[
        ('#ebe1bf','#bdbb93','#698677','#983f2c','#283e3b'),
        ('#e9e3d6','#9dbdca','#62849a','#be613a','#283d5c'),
        ('#eadcba','#c1b798','#858864','#a54c38','#41452c'),
        ('#f2d8aa','#dc9d6b','#995f58','#b84131','#364344')
    ][n]
    white,sky,light,red,dark=pal
    sheet=Image.new('RGB',(w,h),sky)
    draw=ImageDraw.Draw(sheet)
    def hill(v,rad,seed,c):
        pts=[]
        for x in range(-2,w+5,3):
            y=v+rad*(.6*math.sin(x*.018+seed)+.4*math.cos(.057*x+seed)+.1*math.cos(.21*x-3*seed))
            pts.append((x,y))
        draw.polygon(pts+[(w,h),(0,h)],fill=c)
    # Distant land grows closer overhead. Settlement lines recede with it.
    for i in range(500):
        x=r.randrange(w)
        y=r.randrange(0,174)
        if y<12+19*math.sin(.018*x)+27*math.cos(.008*x+1):continue
        if n in (1,2) and y>76:continue
        pts=[x,y,x+r.randrange(2,21),y-1]
        line(pts,r.choice((white,white,light)),1)
    if n in (0,3):disc(318,90,40,white)
    hill(177,42,23,white)
    hill(205,35,4,light)
    for i in range(45):
        x=r.randrange(0,w)
        y=r.randrange(215,249)
        ht=r.randrange(23,52)
        draw.rectangle((x,y-ht,x+r.randrange(2,10),y),light)
    hill(242,14,3,dark)
    draw.rectangle((0,250,w,h),white)
    for i in range(310):
        x=r.randrange(0,w)
        y=r.randrange(250,h)
        line([x,y,x+r.randrange(3,39),y],r.choice([sky,sky,light,dark]))
    if n==0:
        # New gauge house and lamps on a wharf
        draw.rectangle((30,131,253,252),red)
        for j in range(5):
            x=46+j*40
            disc(x+13,183,13,white)
            draw.rectangle((x,182,x+26,238),white)
            disc(x+13,184,10,dark)
            draw.rectangle((x+3,184,x+23,238),dark)
            line([x+13,176,x+13,238],sky,1)
            line([x+4,201,x+22,201],sky,1)
            line([x,244,x+26,244],white,2)
        for y in [129,135,156,251]:line([24,y,260,y],dark,4)
        draw.rectangle((84,78,134,130),dark)
        draw.rectangle((96,84,122,124),white)
        line([81,72,138,72],dark,4)
        line([81,75,138,75],white,2)
        disc(109,103,10,red)
        draw.rectangle((252,157,310,254),dark)
        for x in [310,335,360,385]:
            line([x,286,x,225],dark,4)
            line([x+1,223,x+1,215],red,7)
        line([0,262,414,262],dark,13)
        line([0,270,380,270],red,3)
        for i in range(99):
            x=r.randrange(8,253)
            y=r.randrange(278,h)
            line([x,y,x+r.randrange(2,13),y],r.choice([red,dark]))
    if n==1:
        # Rain on the old footbridge
        for x in (71,368):
            draw.rectangle((x-8,81,x+8,301),dark)
            draw.rectangle((x-6,81,x-3,254),white)
            draw.rectangle((x-12,264,x+12,301),red)
            line([x-12,81,x+12,81],white,5)
            line([x-8,73,x+8,73],dark,5)
        def catenary(x):return 75+124*(1-((x-219.5)/150)**2)
        pts=[(x,catenary(x)) for x in range(68,370,3)]
        line(pts,dark,5)
        for x in range(83,363,10):line([x,catenary(x),x,229],dark,2)
        line([-55,254,70,79],dark,4)
        line([368,79,500,254],dark,4)
        line([0,221,w,221],dark,2)
        line([0,231,w,231],red,11)
        for x in (18,122,202,286,332):
            disc(x,212,3,white)
            line([x,213,x,225],dark,3)
    if n==2:
        hill(238,22,32,sky)
        for j in range(83):
            x=r.uniform(-20,w-5)
            y=r.uniform(245,340)
            line([x,y,x+r.uniform(3,34),y-2],r.choice((light,dark,white)))
        for x,y,rad in [(230,242,.67),(154,265,.82),(44,309,1.13),(312,336,1.23)]:
            for i in range(9):
                top=(x+r.uniform(-59,64)*rad,y-r.uniform(90,136)*rad)
                line([(x,y),(x-6,y-65*rad),top],dark,4)
                disc(*top,r.uniform(9,21)*rad,light)
                for j in range(15):
                    a,b=(top[0]+r.uniform(-20,20)*rad,top[1]+r.uniform(-19,19)*rad)
                    disc(a,b,r.uniform(1,4)*rad,r.choice((white,white,red,light)))
            line([(x,y),(x-6,y-62*rad)],dark,9)
        hill(317,26,4,dark)
    if n in (0,1,3):
        dx=[0,-7,0,-17][n]
        for x,y,t in [(171,331,1),(351,284,.74)]:
            if n==0 and t==.74:continue
            def pt(a,b):return x+a*t,y+b*t
            draw.polygon([pt(-70,-13),pt(60,-13),pt(41,1),pt(-54,1)],dark)
            draw.polygon([pt(-28,-16),pt(-28,-38),pt(34,-38),pt(34,-16)],red)
            line([pt(-35,-40),pt(42,-40)],white,3)
            for i in range(4):disc(*pt(-17+i*13,-27),4*t,white)
            if n==3:
                line([pt(36,-16),pt(36,-163)],dark,3)
                draw.polygon([pt(30,-150),pt(30,-60),pt(-24,-60)],white)
        if dx:
            for i in range(200):
                x,y=r.randrange(w),r.randrange(h)
                line([x,y,x+dx,y+r.uniform(15,42)],r.choice((sky,white)))
    draw.rectangle((1,1,w-2,h-2),outline=dark,width=3)
    draw=old
    return sheet

cards=[
    ('14 MAY 5936','The first watch','At the new gauge house','We stood in our good clothes for the opening.','At the first drop six of us held out our hands.','A. Neri', [0,.7,2.8,1.6,0,0]),
    ('28 OCT 6044','Across the Narrows','A wet day for the footbridge','The first party came across at the midday bell.', 'We could hear them singing before we saw them.','I. Serra',[1.3,1.8,6.3,4.4,.4,0]),
    ('03 APR 6192','Rain at the orchard','First bloom, Old Seed Garden','Every flower held its little cup of water.', 'I shook the twigs before the bees came back.','Mei Tan',[0,0,.8,1.3,0,0]),
    ('19 SEP 6339','The night boat','The final crossing before the squall','Our lamps made a second line in the water.', 'Father tied our skiff beside the reading room.','Sam Jor',[.4,0,0,0,2.6,7.3])
]
for n,(date,title,caption,row1,row2,sig,nums) in enumerate(cards):
    begin('rain'+str(n),6+1024*(n%2),6+498*(n//2),1012,486,['#ebdeb9','#e6e5d5','#eddec1','#efdfc6'][n])
    draw.rectangle((9,8,W-10,H-9),outline=ink,width=2)
    glyph(23,33,'QUAY WORKS     /     OBSERVATIONS',23,3,ink,'lm')
    glyph(977,33,'RAIN CARD    Nº  0'+str(n+1),23,3,rust,'rm')
    line([24,56,990,56],ink,2)
    page.paste(cut(n,407,349),(25,77))
    glyph(229,449,caption,22,1,ink,limit=398)
    glyph(458,91,date,24,4,rust,'lm')
    glyph(980,91,'G A U G E   6',19,2,ink,'rm')
    glyph(456,142,title,48,0,green,'lm',526)
    for i,t in enumerate((row1,row2)):glyph(457,197+32*i,t,23,0,ink,'lm',523)
    glyph(459,275,'Observed fall in mm',23,1,ink,'lm')
    glyph(978,275,'Six watches',22,1,ink,'rm')
    for j in range(8):line([457+75*j,299,457+75*j,384],ink)
    for k in (0,42,85):line([457,299+k,982,299+k],ink)
    for j in range(7):
        glyph(495+75*j,321,['04','08','12','16','20','24','Day'][j],20,4)
        glyph(495+75*j+r.uniform(-3,3),362+r.uniform(-4,4),f'{(nums+[sum(nums)])[j]:.1f}',31,5,'#233c5b')
    glyph(457,427,'Observer',22,0,ink,'lm')
    line([565,452,980,452],ink)
    glyph(755,425,sig,42,5,'#233c5b')
    paper(1,.84)
# An early section plate shows an archived, retired waterworks district.
# Keep the diagram a section, since the local canal route is surveyed today.
begin('works',7,1004,1209,616,'#e2d7bc')
for i in (11,15):draw.rectangle((i,i,W-i-1,H-i-1),outline=sepia)
glyph(602,59,'THE   TAMARIND   WATERWORKS',44,0)
glyph(601,101,'Plate VI.     Section through the intake, strainer gallery and measuring house.',24,1)
glyph(45,59,'5936',23,4,rust,'lm')
glyph(1161,59,'Q. W.',23,4,rust,'rm')
def flue(a,b,c,d):
    draw.rectangle((a,b,c,d),fill='#c7b599',outline=ink,width=2)
    for i in range(a,c,6):line([i,d,min(c,i+d-b),max(b,d-(c-i))],sepia)
    if d-b>8:
        for i in range(b,d-3,6):line([a,i,min(c,a+i-b),max(b,i+a-c)],sepia)
def shell(a,b,c,d):
    draw.rectangle((a,b,c,d),fill='#efe0bb',outline=ink,width=2)
    for y in [b+5,b+8,d-6]:line([a,y,c,y],rust)
water='#5b8793'
for j in range(64):
    y=301+j*3
    line([30,y,375,y],water)
    for i in range(9):
        x=r.uniform(31,371)
        line([x,y,min(x+12,375),y],buff,2)
line([32,286,375,286],ink)
glyph(132,268,'THE   NARROWS',22,0)
for a,b,c,d in [(354,224,380,508),(380,354,689,379),(462,461,1110,488),(556,246,1101,262),(555,152,572,238),(1085,152,1103,238),(808,262,826,462),(1086,262,1104,462),(383,275,465,296),(475,296,493,456)]:flue(a,b,c,d)
for x in [580,707,862,998]:
    shell(x,153,x+64,238)
    draw.arc((x+10,170,x+54,217),180,360,ink,2)
    for xx in [x+10,x+32,x+54]:line([xx,194,xx,238],ink,2)
for x in (748,925):
    for rr in (74,68,64,18,13):
        draw.ellipse((x-rr,366-rr,x+rr,366+rr),outline=sepia,width=3)
    for j in range(12):
        a=j*math.pi/6
        line([x+math.cos(a)*16,366+math.sin(a)*16,x+math.cos(a)*64,366+math.sin(a)*64],ink,2)
    line([x,366,x+58,318],rust,8)
for y in [399,417,435]:
    line([(289,y),(533,y),(533,302+y-398),(646,302+y-398)],water,7)
    line([(289,y),(533,y),(533,302+y-398),(646,302+y-398)],ink,1)
# Roof section, glass ventilators and the side gallery stair.
for y in (135,139,145):line([542,y,1113,y],ink,2)
for x in range(556,1103,37):
    line([x,145,x+16,152,x+32,145],rust)
for x in [556,1085]:line([x,152,x,142],ink,4)
for i in range(15):
    x,y=379+i*12,286-i*9
    line([x,y,x+12,y,x+12,y-9],ink,2)
    if i%3==0:line([x,y,x,y-29],ink)
line([379,257,559,122],ink,2)
line([378,298,559,163],rust,2)
# Legs, beam housings, piston and pipe couplings.
for x in (748,925):
    for dx in [-1,1]:
        line([x+dx*18,409,x+dx*24,459],sepia,4)
        line([x+dx*8,402,x+dx*14,459],ink)
        line([x+dx*4,458,x+dx*26,458],ink,4)
    shell(x+40,270,x+76,296)
    line([x+58,296,x+58,318],ink,4)
for y in (284,350):line([626,y,698,y],sepia,3)
shell(648,291,677,343)
line([677,316,703,316,748,366],ink,3)
for x in (358,386,478,526):
    for y in (399,417,435):
        line([x,y-7,x,y+7],ink,2)
for x,y,t in [(368,156,'01'),(476,207,'02'),(619,374,'03'),(832,198,'04'),(1045,324,'05')]:
    disc(x,y,16,rust)
    glyph(x,y,t,16,2,buff)
for i,text in enumerate(['Intake','Strainers','Delivery lines','Gauge house','Flywheel']):
    glyph(65+i*229,549,f'0{i+1}',23,4,rust,'lm')
    glyph(105+i*229,549,text,22,0,ink,'lm',153)
line([37,514,1174,514],ink,2)
glyph(599,583,'DEPARTMENT OF WATER   •   NEIGHBOURHOOD RECORDS   •   GAUGE   6',15,3)
paper(.87,.67)

begin('guide',1228,1004,408,542,'#e5d7ae')
draw.rectangle((12,12,W-12,H-12),outline=rust,width=2)
glyph(204,48,'THE  READING  ROOM',24,3,rust)
glyph(204,103,'Rain cards',52,0,green)
line([34,142,374,142],ink,2)
paragraph=[
   'Each shift, someone came down', 'to read the gauge. They wrote the', 'day’s rain on a little card and', 'sometimes added a few words.', '',
   'Four of those days, with pictures', 'cut by the Quay Print School, are', 'on the drum. Turn the brass wheel', 'to see them one by one.'
]
for j,t in enumerate(paragraph):glyph(34,175+j*30,t,23,0,ink,'lm',343)
line([34,450,375,450],ink)
glyph(204,484,'One turn • one day',30,1,rust)
paper(.87,.6)
begin('poster',1650,1004,391,542,'#244239')
glyph(195,56,'Night boats',54,1,buff)
page.paste(cut(3,407,349).resize((342,285), Image.Resampling.LANCZOS),(25,102))
glyph(194,427,'READINGS  BY  THE  QUAY',23,3,buff)
glyph(195,470,'25 April     •     Last light',26,0,buff)
glyph(195,505,'Children welcome',22,1,'#e4aa79')
paper(1.2,.31)

begin('dial',7,1633,408,408,'#ede4c8')
cx=204
for rad in [187,183,127]:draw.ellipse((cx-rad,cx-rad,cx+rad,cx+rad),outline=ink,width=2)
def tick(i,l):
    a=(135+i*2.75)*math.pi/180
    return [cx+l*math.cos(a),cx+l*math.sin(a)]
for i in range(101):
    line(tick(i,177)+tick(i,152 if i%10==0 else 165),rust if i>=80 else ink,3 if i%10==0 else 1)
    if i%10==0:glyph(*tick(i,137),str(i*2),23,3,rust if i>=80 else ink)
glyph(204,142,'Q. W.',31,0)
glyph(204,184,'kPa',27,1,green)
glyph(204,282,'5936',25,0,sepia)
glyph(204,315,'Nº 312',19,4)
paper(.85)

begin('fieldbook',428,1633,542,402,'#ebe1c8')
for i in range(2):
    x=13+i*266
    glyph(x+124,24,['FLOW   STUDY','OBSERVATIONS'][i],15,3,sepia)
    for j in range(17):line([x,43+20*j,x+249,43+20*j],'#9e9b8b')
    line([x+18,44,x+18,364],'#ba7262')
    glyph(x+124,382,str(84+i),16,4)
for i,t in enumerate(['The bank at low light','22  April   6341','','Three swifts under','the old crossing.','I counted them twice','before the boat came.','','The gauge at the steps','still needs a new seal.','','Try brass this time.']):
    glyph(34,56+i*20,t,21,5,'#27364a','lm',218)
for y in [102,160,247]:
    x=r.randrange(338,418)
    line([x-34,y+15,x+11,y-19,x+34,y-26,x+4,y-7,x+34,y+5,x+8,y,x-17,y+16],ink,2)
    disc(x-7,y+2,7,ink,4)
    for i in range(16):line([x+34-i*3,y-26+i,x+25-i*2,y-20+i],ink)
glyph(408,316,'Over the handrail',25,5,'#28374b')
paper(1,.2)
begin('river',982,1633,233,347,'#dab967')
glyph(116,43,'GAUGE  HOUSE',23,6,ink)
page.paste(cut(0,407,349).resize((191,173), Image.Resampling.LANCZOS),(21,71))
glyph(116,274,'Quay Prints',26,0,green)
glyph(116,314,'6 3 3 8',17,4,green)
paper(.88)

def tag(n,x,y,w,h,s,font=2,fg=ink,bg=buff,sz=.46):
    begin(n,x,y,w,h,bg)
    glyph(w/2,h/2,s,int(h*sz),font,fg,limit=w*.919)
    paper(.58)
tag('maple',984,1992,227,48,'Trident maple  /  6258',0,ink,buff,.53)
tag('facade',1228,1559,813,133,'Q U A Y    A R C H I V E',3,buff,green,.66)
tag('gauge',1228,1705,814,96,'QUAY   WORKS     •     Nº   6     •     5936',0,sepia,buff,.52)
tag('label',1228,1813,812,76,'T H E    R A I N    C A R D S',0,buff,green,.69)
tag('wheel',1228,1901,376,59,'Turn for the next day',1)
tag('reserve',1616,1901,425,59,'CARD   INDEX     /     5936 – 6340',3,green,buff,.46)
for i,t in enumerate(['Botany','Local history','Printed arts','Water records']):
    tag('topic'+str(i),1228+i*206,1972,194,65,t,0,ink,buff,.61)

def check():
    for n,(x,y,w,h) in keys.items():
        assert min(x,y)>=6 and x+w+6<=2048 and y+h+6<=2048,n
        for m,(u,v,a,b) in keys.items():
            if n==m:continue
            assert min(u+a+12-x,x+w+12-u,v+b+12-y,y+h+12-v)<=0,(n,m)
check()
canvas.save(OUT/'folio.webp',quality=82,method=6)
print('Folio bytes', (OUT/'folio.webp').stat().st_size)
(CODE/'folio.js').write_text('// Printed by scripts/archive/print.py\nexport const folio='+json.dumps(keys,indent=2)+'\n')


# Green enamel on the public notice and the maker's plate across the portal.
# A separate small sheet keeps the close view sharp at a light oblique angle.
canvas=Image.new('RGB',(384,704),green)
keys={}
gold='#dfb775'
begin('welcome',6,6,372,510,'#23433d')
draw.rectangle((10,10,361,499),outline=gold,width=2)
glyph(186,48,'R E A D I N G   R O O M',21,2,buff)
glyph(186,103,'Open to all',50,1,buff)
line([33,143,339,143],gold)
# Three bays of the old pumping house, as cut into a brass press die.
for x,y,rad in [(102,232,38),(186,225,43),(270,232,38)]:
    for dx in [0,6]:
        draw.arc((x-rad+dx,y-rad+dx,x+rad-dx,y+rad-dx),180,360,buff,3)
        for side in [-1,1]:
            xx=x+side*(rad-dx)
            line([xx,y,xx,259],buff,3)
    if x==186:
        disc(x,227,14,gold)
        line([x,242,x,259],gold,3)
    else:
        for side in [-1,1]:line([x+side*9,225,x+side*9,258],gold,3)
for j in range(3):
    for i in range(3+j):
        w=73-6*j
        x=186+(i-(2+j)*.5)*w
        line([x-w*.48,272+j*8,x+w*.47,272+j*8],gold,2)
glyph(186,326,'ON DISPLAY',19,3,gold)
glyph(186,378,'Rain cards',54,0,buff)
glyph(186,428,'Notes of the gauge keepers',25,1,buff)
glyph(186,466,'5936  –  6339',19,4,buff)
paper(.53)
begin('plate',6,528,372,170,'#bf995e')
for edge in [5,9]:draw.rectangle((edge,edge,371-edge,169-edge),outline=sepia,width=1)
glyph(186,40,'Q U A Y   W O R K S',22,0,sepia)
glyph(186,88,'Pump House  Nº 6',34,6,ink,limit=291)
glyph(186,135,'5 9 3 6',23,0,sepia)
paper(1.02)
canvas.save(OUT/'notices.webp',quality=88,method=6)
print('Door plates bytes', (OUT/'notices.webp').stat().st_size)
with (CODE/'folio.js').open('a') as f:f.write('export const notices='+json.dumps(keys,indent=2)+'\n')
