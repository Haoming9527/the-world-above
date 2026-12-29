"""Pigments, plate, archive and cutting bench. All drawings in this file are original."""
from pathlib import Path
import os, json
from math import pi, sin, cos, atan2, hypot
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
from scipy.ndimage import gaussian_filter

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'public/grafts'
FONT=Path(os.getenv('URW_FONTS','/usr/share/fonts/opentype/urw-base35'))
prng=np.random.default_rng(471904)
rand=prng.uniform
INK='#2a3933'; FADE='#554d38'; RED='#904630'; RULE='#bdb299'; PEN='#283a50'
BOLD='NimbusSans-Bold'; ROM='P052-Roman'; IT='P052-Italic'
HAND='Z003-MediumItalic'; SANS='NimbusSans-Regular'
dims=(2048,2048)
atlas=Image.new('RGB',dims,'#cec0a6')
rects={}


def image(a):
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))


def publish(key,img,x,y):
    w,h=img.size
    assert x>=5 and y>=5 and x+w<=dims[0]-5 and y+h<=dims[1]-5
    for other,(a,b,u,v) in rects.items():
        assert x>=a+u+9 or a>=x+w+9 or y>=b+v+9 or b>=y+h+9,(key,other)
    atlas.paste(image(np.pad(np.asarray(img),((5,5),(5,5),(0,0)),mode='edge')),(x-5,y-5))
    rects[key]=[x,y,w,h]


def paper(w,h,color=(236,227,201)):
    y,x=np.ogrid[:h,:w]
    fibers=prng.normal(0,1.65,(h,w))
    wash=fibers+gaussian_filter(fibers,(2,6))*12+gaussian_filter(fibers,17)*51
    edge=np.minimum(np.minimum(y,h-1-y),np.minimum(x,w-1-x))
    worn=np.exp(-edge/21)
    tint=wash-14*worn-6.5*np.exp(-edge/4)
    return image(np.array(color)+tint[...,None]*[.84,.94,1.13])


def font(sz,f=ROM):
    return ImageFont.truetype(str(FONT/(f+'.otf')),sz)


def txt(g,x,y,words,size=31,fill=INK,face=ROM,align='ls'):
    g.text((x,y),words,fill,font(size,face),align)


def note(g,x,y,line,size,fill=PEN):
    slope=rand(-.014,.017);x0=x
    for word in line.split():
        f=font(round(size+rand(-1.1,1.4)),HAND)
        g.text((x,y+slope*(x-x0)+rand(-1.8,1.41)),word,fill,f,'ls')
        x+=f.getlength(word+' ')+rand(-1.43,1.04)
    return x


def arc(p,q,r,n=21):
    return [(a*(1-t)**2+2*b*(1-t)*t+c*t*t,d*(1-t)**2+2*e*(1-t)*t+f*t*t)
            for t in np.linspace(0,1,n) for (a,d),(b,e),(c,f) in [(p,q,r)]]


def branch(g,points,r):
    for i,(dx,color) in enumerate([(1,'#523424'),(.71,'#855e36'),(.38,'#aa814d')]):
        g.line([(x-i*r*.081,y) for x,y in points],color,round(dx*r),joint='curve')
    for k,(x,y) in enumerate(points[1:-1]):
        g.line([(x-5,y+2),(x+2,y-1)],'#705135' if k%3 else '#dcc18a',2)


def watercolor(g):
    # Three waxy leaves and five open flowers on a short fruiting spur.
    branch(g,[(434,588),(463,571),(530,554),(580,488)],7)
    branch(g,[(383,707),(362,610),(309,471)],8)
    branch(g,[(386,640),(406,583),(389,441),(382,358)],7)
    branch(g,[(433,597),(480,550),(583,497)],7)
    branch(g,[(389,692),(406,661),(433,643)],9)
    wood=[(288,933),(343,802),(368,755),(417,665),(429,620),(494,472),(519,418),(531,357)]
    branch(g,wood,24)
    branch(g,[(393,708),(376,626),(346,551),(316,509)],15)
    branch(g,[(473,521),(531,527),(584,506),(651,443)],11)
    branch(g,[(446,573),(434,534),(404,481),(388,442)],12)
    branch(g,[(434,594),(479,567),(505,569),(534,550)],11)
    for x,y,a,L,W in [(408,660,-.24,339,72),(388,685,-2.80,262,56),(338,552,-2.22,238,49),
                        (530,516,-.95,268,61),(425,533,-1.42,234,46),(529,360,-1.00,175,35)]:
        def pos(t,w=0):
            u=t*L;v=sin(pi*t)*W*.22+W*w
            return x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a)
        edge=lambda t: (sin(max(0,(t-.11)/.89*pi))**.81 if .11<t<1 else 0)
        for sign,col in ((1,'#85893d'),(-1,'#6a7838')):
            pts=[pos(t,sign*edge(t)*(1+.028*(j%2))) for j,t in enumerate(np.linspace(.11,1,60))]
            g.polygon(pts+[pos(t) for t in np.linspace(1,.11,30)],col,'#586032')
            for j,t0 in enumerate(np.linspace(.12,.78,9)):
                t1=t0+.19
                g.line(arc(pos(t0),pos((t0+t1)/2,sign*edge(t1)*.73),pos(t1,sign*edge(t1))), '#b3af69',2)
                for d in np.linspace(.12,.94,9):
                    t=t0+d*.17
                    g.line([pos(t,sign*d*edge(t)),pos(t+.065,sign*d*edge(t+.065))],
                           '#647036' if j%2 else '#8c923c',1)
        g.line([pos(t) for t in np.linspace(0,.982,40)],'#bbb361',3)
        g.line([pos(t,-.039) for t in np.linspace(0,.87,33)],'#596330',2)
    for x,y,r in [(311,466,67),(517,331,74),(448,473,91),(577,456,72),(386,360,79)]:
        a0=rand(0,pi/2)
        for j in range(5):
            a=a0+j*2*pi/5
            def petal(t,k):
                u,v=r*t,r*k
                return x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a)
            pts=[petal(u,v) for u,v in [(0,0),(.36,-.22),(.61,-.4),(.84,-.386),
                (.96,-.265),(1,-.13),(.964,-.08),(1.027,.06),(.954,.28),(.83,.36),(.54,.375),(.22,.18)]]
            g.polygon(pts,'#f7f0da' if j%2 else '#faf7e9','#8c7b5c',2)
            for v in np.linspace(-.28,.28,12):
                g.line([petal(.15,.05*v),petal(.39,1.1*v),petal(rand(.44,.92),v)],
                       '#d9ccb5' if v<0 else '#e5dbc5',1)
        g.ellipse((x-13,y-12,x+13,y+12),'#959548')
        for a in np.linspace(0,2*pi,15,endpoint=False):
            w=rand(.19,.34)*r
            u,v=x+w*cos(a),y+w*sin(a)
            g.line((x,y,u,v),'#85844c',1)
            g.ellipse((u-2.3,v-3,u+2.3,v+3),'#902f31')
    g.line((240,835,315,813),'#74664e',2)
    note(g,112,859,'No. 07',33,FADE)


def ledger():
    for side in range(2):
        p=paper(976,1238)
        g=ImageDraw.Draw(p)
        txt(g,77,76,'A S T E R    V I I I     /     G A R D E N    C O M M I T T E E',19,INK,BOLD)
        txt(g,897,76,str(94+side),24,INK,IT,'rs')
        g.line((77,101,897,101),INK,2)
        g.line((77,107,897,107),INK)
        if side==0:
            txt(g,76,192,'Pyrus communis',66,INK,IT)
            txt(g,893,186,'‘Snyder’',43,INK,ROM,'rs')
            watercolor(g)
            txt(g,88,1025,'East bank    /    parent tree 07',40,INK,ROM)
            note(g,89,1088,'A flower from the old quay,  6211.',44,FADE)
        else:
            txt(g,76,192,'Roll of trees',73)
            txt(g,891,190,'47',67,RED,ROM,'rs')
            txt(g,81,253,'OLD SEED GARDEN',23,INK,BOLD)
            txt(g,894,253,'East Bank     •     Nursery row D',29,INK,IT,'rs')
            g.line((77,279,897,279),INK,2)
            g.line((226,302,226,1097),'#b88973',1)
            for j in range(14):
                g.line((78,351+j*56,897,351+j*56),RULE,2)
            rows=[
                ('5938','The boatman’s pear.  The children',FADE),
                ('','used to bring it down to the ferry.',FADE),
                ('6031','From the old sluice to the new bank.',FADE),
                ('6211','Four fruit.  The flesh is pale, with',FADE),
                ('','the scent of cut grass.   Mei',FADE),
                ('6212','No fruit this year.',FADE),
                ('6293','Last tree by the landing.',INK),
                ('6339','One branch still green.   A. Lau',INK),
                ('6340','First generation in the garden.',PEN),
                ('','Row D, with the school pears.',PEN),
                ('6341','21 April    A white tip below the tag.',PEN),
                ('','Come back in the morning.   Lian',PEN)]
            for j,(year,words,color) in enumerate(rows):
                y=343+j*56
                if year:note(g,102,y,year,47,color)
                assert note(g,250,y,words,45,color)<906,words
            # Faint embossed library seal crossing the unused corner.
            for r in [51,46,32]:
                g.ellipse((815-r,1035-r,815+r,1035+r),outline='#b38b68',width=2)
            txt(g,815,1046,'VIII',23,'#b38b68',BOLD,'ms')
        g.line((78,1126,898,1126),INK,2)
        txt(g,77,1167,'Q U A Y   H E R B A R I U M',19,INK,BOLD)
        txt(g,898,1167,'PEAR COLLECTION     •     IV',19,INK,BOLD,'rs')
        publish('history' if side else 'plate',p,12+side*998,12)


def slips():
    for i,(n,name,place) in enumerate([(47,'Snyder','East bank  /  D'),(38,'Amberfall','School orchard'),
            (26,'Shinseiki','Upper walk'),(29,'Vicar','Tamarind Quay'),(17,'Clairgeau','Mill landing')]):
        p=paper(390,142,(240,228,197) if i<3 else (202,211,188))
        g=ImageDraw.Draw(p)
        txt(g,22,32,'OLD SEED GARDEN',20,INK,BOLD)
        g.line((20,46,368,46),RED,2)
        txt(g,366,111,str(n),55,RED,ROM,'rs')
        note(g,19,95,name,50)
        txt(g,21,124,place,24,FADE,IT)
        publish('slip'+str(i),p,16+i*405,1265)
    p=paper(596,315)
    g=ImageDraw.Draw(p)
    txt(g,37,46,'TAMARIND QUAY     /     FIELD RECEIPT',19,INK,BOLD)
    for y in [65,130,190,249]:
        g.line((36,y,552,y),RULE,2)
    note(g,39,118,'47    Snyder   ·   East bank',43)
    note(g,40,178,'The children want a name',43)
    note(g,36,238,'for the first pear.',43)
    txt(g,36,288,'22  APR  6341',18,RED,BOLD)
    note(g,414,292,'Miro',51)
    publish('receipt',p,14,1425)
    for i,word in enumerate(['Pears  I','Pears  II','Pears  III','Pears  IV','Apples','Plums','Medlars','Quince',
        'Cherries','Apricots','East bank','Mill walk','Scions','Garden','Maps','Letters']):
        p=paper(164,53)
        txt(ImageDraw.Draw(p),82,37,word,29,INK,IT,'ms')
        publish('drawer'+str(i),p,624+176*(i%8),1426+67*(i//8))
    for i,(w,text,sub) in enumerate([(498,'Shinseiki','26     /     PALMETTE VERRIER     /     6318'),
                (456,'Old Seed Garden','T A M A R I N D    Q U A Y'),
                (390,'Scion wood','G A R D E N    C O M M I T T E E')]):
        p=paper(w,145,(213,206,175))
        g=ImageDraw.Draw(p)
        g.rectangle((6,5,w-7,139),outline=INK,width=2)
        txt(g,w/2,77,text,51,INK,ROM,'ms')
        txt(g,w/2,117,sub,16,FADE,BOLD,'ms')
        publish(['trellis','cases','cold'][i],p,[624,1133,1603][i],1564)
    p=paper(568,261)
    g=ImageDraw.Draw(p)
    txt(g,37,69,'Flowers for the ferry',46)
    g.line((36,94,530,94),INK,2)
    note(g,35,153,'Saturday   ·   26 April',43)
    note(g,32,210,'The boat leaves at nine.',46)
    publish('ferry',p,14,1759)
    for i,num in enumerate(['47','38','26','07']):
        p=paper(182,94,(205,163,100))
        g=ImageDraw.Draw(p)
        txt(g,110,71,num,68,'#63401d',ROM,'ms')
        publish('tag'+str(i),p,605+i*198,1753)
    # End-grain on a raw stem. The longer axis comes from the angled cut in 3D.
    y,x=np.mgrid[-1:1:268j,-1:1:268j]
    a=np.arctan2(y,x);r=np.hypot(x,y)+.024*np.sin(a*4)+.016*np.cos(a*7)
    grain=prng.normal(0,7,r.shape)+np.cos(2*pi*r*4)**8*37
    c=np.where((r>.81)[...,None],[174,164,95],[232,198,143])-grain[...,None]
    c[r<.178]=[147,91,46]-grain[r<.178,None]
    c[r>.945]=[114,64,32]-grain[r>.945,None]
    publish('pith',image(c),1403,1747)
    p=paper(280,272,(235,225,192))
    g=ImageDraw.Draw(p)
    g.ellipse((7,7,273,273),outline=INK,width=5)
    for j in range(-18,19):
        t=j/8; r=77 if j%6==0 else 90
        g.line((140+sin(t)*r,140-cos(t)*r,140+sin(t)*110,140-cos(t)*110),RED if j>14 else INK,3)
    txt(g,140,111,'0',24,INK,BOLD,'ms');txt(g,140,189,'°C',33,INK,BOLD,'ms')
    publish('dial',p,1707,1746)
    for i,s in enumerate(['EAST', 'LOWER MILL','ORCHARD']):
        p=paper(246,98,(201,170,122))
        g=ImageDraw.Draw(p)
        txt(g,123,64,s,31,INK,BOLD,'ms')
        publish('box'+str(i),p,605+260*i,1870)


if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    ledger()
    slips()
    atlas.save(OUT/'register.webp',quality=88,method=5)
    (ROOT/'src/grafts/register.js').write_text('// Generated by scripts/grafts/press.py\n'
        'export const rects='+json.dumps(rects,indent=None,separators=(',',':')).replace('],','],\n')+';\n')
