"""Aster Rail shop drawings, cabin fabrics and exterior finishes."""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter
import numpy as np

out=Path(sys.argv[1] if len(sys.argv)>1 else 'public/transit')
out.mkdir(parents=True,exist_ok=True)
font_root=Path('/usr/share/fonts/truetype/dejavu')
seed=np.random.default_rng(6314)

def save(name,img,q):
    dest=out/(name+'.webp')
    img.save(dest,method=6,quality=q)
    print(dest,dest.stat().st_size,hashlib.sha256(dest.read_bytes()).hexdigest())

def legend():
    # The timetable and its signboards share names, including short station
    # names on the displays and the full place names on the river guide.
    cmd="import {boardLegend} from './src/transit/display.js'; console.log(JSON.stringify(boardLegend))"
    board=json.loads(subprocess.check_output(['node','--input-type=module','-e',cmd]))
    assert len(board['stations'])==16 and len(board['prefixes'])==5 and len(board['lines'])==2
    return board

def shop():
    w=2048
    a=Image.new('RGB',(w,2048),(24,53,47))
    d=ImageDraw.Draw(a)
    cream=(243,231,204); frame=(211,175,123);ink=(33,61,55);red=(108,39,65)
    nearwhite=(254,249,225)
    def label(x,y,text,pt,c=cream,tracking=0,font='DejaVuSans'):
        f=ImageFont.truetype(str(font_root/(font+'.ttf')),pt)
        cursor=x-.5*(sum(f.getlength(ch) for ch in text)+(len(text)-1)*tracking)
        for ch in text:
            d.text((round(cursor),y),ch,font=f,fill=c,anchor='lm')
            cursor+=f.getlength(ch)+tracking
    def line(a,b,width,c=cream):d.line([a,b],width=width,fill=c)
    def dot(x,y,r,c):d.ellipse((x-r,y-r,x+r,y+r),fill=c)
    def chrome(x,y,r,edge,base):
        # Concentric tracks and an ascending sun.
        dot(x,y,r,edge);dot(x,y,r-5,base)
        d.arc((x-r+14,y-r+14,x+r-14,y+r-14),186,345,fill=edge,width=4)
        dot(x+r*.21,y-r*.31,r*.18,frame)
        for i in range(3):
            z=y+r*(.03+.19*i)
            b=r*(.73-i*.102)
            d.arc((x-b,z,x+b,z+r*.40),180,360,fill=edge,width=6)
    # Wordmark on the enamel waist.
    d.rectangle((0,0,1049,229),fill=ink)
    chrome(129,116,88,cream,ink)
    label(609,112,'ASTER  RAIL',95,cream,10,'DejaVuSerif')
    # Small paired registers on each side of the observation windscreen.
    d.rectangle((1060,0,2047,229),fill=(30,38,36))
    label(1548,56,'T H E    N A R R O W S',34,frame,4,'DejaVuSans-Bold')
    label(1552,151,'Observation',87,nearwhite,5,'DejaVuSerif')
    # Header, location and line are selected separately per train. A fixed
    # crop for each word keeps the labels crisp at the transition to motion.
    board=legend()
    base=(22,30,28)
    for y in [240,1306]:d.rectangle((0,y,2047,y+211),fill=base)
    d.rectangle((0,1820,1054,2047),fill=base)
    for i,name in enumerate(board['stations']):
        x=6+(i%4)*512
        y=248+106*((i//4)%2)+1066*(i//8)
        width=467
        size=53
        while True:
            font=ImageFont.truetype(str(font_root/'DejaVuSans-Bold.ttf'),size)
            if sum(font.getlength(ch) for ch in name)+len(name)-1<width:break
            size-=1
        label(x+250,y+44,name,size,nearwhite,1,'DejaVuSans-Bold')
    for i,text in enumerate(board['prefixes']+board['lines']):
        x=8+262*(i%4)
        y=1832+108*(i//4)
        if i<5:
            size=25 if len(text)>6 else 29
            label(x+105,y+45,text,size,frame,2,'DejaVuSans-Bold')
            line((x+208,y+21),(x+208,y+69),2,(152,127,87))
        else:
            d.rounded_rectangle((x+5,y+9,x+236,y+81),radius=11,fill=red if i==5 else (29,83,70))
            label(x+120,y+44,text,34,nearwhite,1,'DejaVuSerif')
    # The river guide near the vestibule covers the crossing near East.
    d.rectangle((0,468,1054,1279),fill=cream)
    d.rectangle((0,468,1054,510),fill=red)
    label(531,583,'The Narrows',69,ink,1,'DejaVuSerif')
    label(526,649,'R I V E R    C R O S S I N G',21,red,4,'DejaVuSans-Bold')
    line((64,702),(990,702),3,frame)
    # Curving fine waterlines paired with cross-river alignment.
    for k in range(19):
        p=[]
        for y in range(731,1121,4):
            x=398+12*k+44*np.sin((y-781)*.018+k*.032)+27*np.sin(.007*y)
            p.append((x,y))
        d.line(p,fill=(84,147,148) if k%3 else (71,125,131),width=4 if k%5 else 6)
    for t in [-1,1]:line((181,902+t*8),(870,902+t*8),11,ink)
    for t in [-1,1]:
        x=526+339*t
        dot(x,902,42,ink);dot(x,902,31,cream);dot(x,902,20,red)
    label(207,997,'Tamarind',36,ink,1,'DejaVuSerif-Bold')
    label(207,1048,'Quay',36,ink,1,'DejaVuSerif-Bold')
    label(862,1000,'East',36,ink,1,'DejaVuSerif-Bold')
    label(862,1048,'Station',36,ink,1,'DejaVuSerif-Bold')
    line((64,1142),(990,1142),3,frame)
    label(528,1201,'RIM  LINE    /    WINDOW  GUIDE',27,ink,4,'DejaVuSans-Bold')
    # Fleet records and livery.
    d.rectangle((1066,468,2047,744),fill=(204,164,110))
    d.rectangle((1092,490,2021,723),outline=(68,54,43),width=3)
    label(1557,536,'QUAY   SERIES',34,ink,8,'DejaVuSans-Bold')
    label(1557,611,'Aster car works',61,ink,0,'DejaVuSerif')
    label(1557,681,'BUILT  6314   /   REFIT  6338',28,ink,2,'DejaVuSansMono-Bold')
    d.rectangle((1066,754,2047,973),fill=red)
    label(1553,833,board['lines'][0],88,nearwhite,4,'DejaVuSerif')
    label(1553,913,'E X P R E S S',32,frame,4,'DejaVuSans-Bold')
    d.rectangle((1066,985,2047,1201),fill=ink)
    label(1553,1064,board['lines'][1],88,nearwhite,4,'DejaVuSerif')
    label(1553,1144,'L O C A L',32,frame,4,'DejaVuSans-Bold')
    # Directional stripes on the emergency running edge.
    d.rectangle((1066,1213,2047,1279),fill=(57,46,43))
    for x in range(1070,2008,88):d.polygon([(x,1278),(x+38,1216),(x+80,1216),(x+42,1278)],fill=(231,174,92))
    # Numbered ceramic tablets, one fixed number per physical car.
    for i in range(5):
        x=16+i*208
        d.rectangle((x,1560,x+194,1807),fill=cream)
        d.rectangle((x+10,1570,x+184,1797),outline=ink,width=4)
        label(x+97,1622,'C A R',28,ink,4,'DejaVuSans-Bold')
        label(x+97,1710,str(i+1),131,red,0,'DejaVuSerif')
    # Die-cut marquetry for the small service lobby. The reed dweller's
    # silhouette repeats the turn of the river in the printed window guide.
    x0,y0=1070,1542
    d.rectangle((x0,y0,2047,2047),fill=ink)
    d.rectangle((1086,1558,2031,2031),outline=frame,width=4)
    bend=(89,150,141)
    for i in range(24):
        y=1878+i*5
        for j in range(4):
            x=1133+194*j+np.sin(i*4+j)*31
            length=41+85*(.5+.5*np.sin(i+j*1.35))
            line((x,y),(x+length,y),2,bend)
    for x,f in [(1265,1),(1853,-1)]:
        for i in range(12):
            s=32*np.sin(i*3.74)
            start=x+f*(i*8-51)
            top=1964-(121+i*12)
            p=[]
            for v in np.linspace(0,1,41):
                p.append((start+s*v*v+f*59*v,1964+(top-1964)*v))
            d.line(p,fill=frame,width=4)
            if i%3==0:d.line(p[-11:],fill=frame,width=13)
    # Legs, neck, body and the folded wing. Draw long feather shafts last.
    line((1555,1810),(1497,1932),6,frame)
    line((1544,1817),(1572,1920),6,frame)
    line((1572,1920),(1593,1964),5,frame)
    line((1497,1932),(1488,1970),5,frame)
    line((1488,1970),(1521,1970),5,frame)
    line((1593,1964),(1633,1964),5,frame)
    d.polygon([(1396,1814),(1448,1750),(1516,1711),(1581,1720),(1597,1709),
        (1571,1677),(1588,1631),(1624,1611),(1651,1616),(1666,1632),(1661,1644),
        (1620,1642),(1604,1669),(1640,1718),(1639,1769),(1623,1815),(1582,1841),
        (1520,1843),(1447,1821)],fill=cream)
    d.polygon([(1651,1624),(1764,1647),(1652,1644)],fill=frame)
    d.polygon([(1637,1627),(1616,1621),(1561,1640),(1604,1635)],fill=red)
    dot(1641,1631,6,ink)
    d.polygon([(1375,1836),(1446,1754),(1520,1731),(1572,1743),(1583,1764),
        (1566,1794),(1513,1812),(1471,1813)],fill=bend)
    for i in range(6):
        line((1431+i*18,1815-i*2),(1485+i*17,1757+i*6),4,ink)
    line((1438,1764),(1503,1740),3,cream)
    save('identity',a,94)

def finishes():
    N=320
    P=6
    n=N-2*P
    shape=(n,n)
    base=np.zeros((N*3,N*3,3))
    packed=base.copy()
    def noise(size):
        q=gaussian_filter(seed.standard_normal(shape),size,mode='wrap')
        return (q-q.mean())/q.std()
    def store(i,rgb,rough,height=None,xy=None):
        a,b=divmod(i,3)
        if rgb.ndim==2:rgb=np.repeat(rgb[...,None],3,axis=-1)
        if xy is None:
            dx=(np.roll(height,1,1)-np.roll(height,-1,1))*.5
            dy=(np.roll(height,-1,0)-np.roll(height,1,0))*.5
            xy=np.stack([dx,dy],axis=-1)
        xy/=np.sqrt(1+(xy**2).sum(axis=-1,keepdims=True))
        # Store slopes amplified fourfold against WebP chroma quantization.
        mask=np.concatenate((.5+xy*2,rough[...,None]),axis=-1)
        window=np.s_[a*N:(a+1)*N,b*N:(b+1)*N,:]
        base[window]=np.pad(rgb,((P,P),(P,P),(0,0)),mode='wrap')
        packed[window]=np.pad(mask,((P,P),(P,P),(0,0)),mode='wrap')
    def read(k,s):
        a=Image.open('public/surfaces/'+k+'-'+s+'.webp').convert('RGB').resize(shape,Image.Resampling.LANCZOS)
        return np.array(a,dtype=float)/255
    grain=noise(.48);swell=noise(3);broad=noise(18)
    store(0,.963+.009*swell+.014*grain,.49+.042*grain+.021*broad,.019*grain+.018*swell)
    # The wood and weave are adaptations from the shared architectural set.
    for i,k in [(1,'ash'),(3,'weave')]:
        c=read(k,'c');r=read(k,'r')[:,:,1];xy=read(k,'n')[:,:,:2]*2-1
        if i==3:
            c=c.mean(axis=2);c*=.85/c.mean();r=.78*r+.13
        store(i,c,np.clip(r,.2,.97),xy=xy)
    grain=noise((.38,23))
    polish=noise((4,16))
    store(2,.937+.032*grain+.018*polish,.485+.065*grain+.033*polish,.033*grain+.022*polish)
    mottling=noise(12)
    fleck=np.maximum(0,noise(.64)-1.7)
    chip=np.maximum(0,noise(1)-1.51)
    crumb=noise(.29)
    store(4,.854+.033*mottling+.105*chip-.24*fleck+.051*crumb,.581+.028*crumb+.026*swell-.18*chip,.008*crumb+.024*fleck-.014*chip)
    store(5,.946+.024*crumb-.075*fleck,.749+.062*crumb+.064*mottling,.062*crumb+.05*swell)
    # Grime has a gravity vector. U goes across the sprayed sill and V rises
    # from the running board toward the window.
    streak=noise((29,1.7))
    stain=np.clip(.33+.21*streak+.145*polish+.115*mottling+.056*crumb+fleck*.314,0,1)
    rust=np.array([.308,.224,.136])[None,None,:]
    store(6,(.968+.02*crumb)[...,None]-stain[...,None]*rust,.512+.262*stain+.04*crumb,.022*crumb+.055*fleck)
    yy,xx=np.indices(shape)
    hole=np.minimum(((xx%14)/7-1)**2+((yy%14)/7-1)**2,(((xx+7)%14)/7-1)**2+(((yy+7)%14)/7-1)**2)
    vent=np.clip((hole-.127)*12,0,1)
    store(7,.16+.77*vent,.69-.2*vent,.22*vent)
    wiper=noise((1.6,16))
    bloom=np.clip(.24*wiper+.17*streak+.42*broad+.15*crumb+.3,0,1)
    store(8,.98-.17*bloom,.22+.33*bloom,.009*wiper)
    def compress(k,data,q):save(k,Image.fromarray(np.clip(np.rint(data*255),0,255).astype(np.uint8)),q)
    compress('surface',base,89)
    compress('finish',packed,91)
shop()
finishes()
