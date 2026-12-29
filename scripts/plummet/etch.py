"""Draw the brass and vitreous enamel inlays of The Falling Minute.

Run from the project root with Pillow, NumPy, SciPy and URW Base35
installed. Every path and line of lettering is authored here. Texture
coordinates for the machine shop are emitted in local points.
"""
from pathlib import Path
from functools import lru_cache
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter as blur

font_dir=Path(os.environ.get("URW_BASE35","/usr/share/fonts/opentype/urw-base35"))
title="P052-Roman"
italic="P052-Italic"
reg="NimbusSans-Regular"
black="NimbusSans-Bold"
typewriter="NimbusMonoPS-Bold"
k=2
W,H=2048,1536
atlas=Image.new("RGB",(W,H),(70,54,35))
plates={}
rng=np.random.default_rng(6029)
engraving=(32,32,25)
mint=(211,215,191)
ivory=(232,220,184)
white=(247,238,202)
red=(174,62,36)
green=(26,54,52)
ink=(29,42,40)
pi=math.pi

@lru_cache(None)
def face(style,size):
    return ImageFont.truetype(str(font_dir/(style+".otf")),int(size*k+.5))

def line(path,t=1,c=engraving):
    draw.line([(round(x*k),round(y*k)) for x,y in path],fill=c,width=round(t*k),joint="curve")
def arc(x,y,r,a=0,b=360,t=1,c=engraving):
    draw.arc(((x-r)*k,(y-r)*k,(x+r)*k,(y+r)*k),a,b,fill=c,width=round(t*k))
def circ(x,y,r,c=engraving):
    draw.ellipse(((x-r)*k,(y-r)*k,(x+r)*k,(y+r)*k),fill=c)
def text(x,y,s,style=title,size=29,c=engraving,a="mm",tracking=0):
    f=face(style,size)
    if not tracking:
        draw.text((x*k,y*k),s,fill=c,font=f,anchor=a)
        return
    L=sum(f.getlength(q) for q in s)+(len(s)-1)*tracking*k
    xp=x*k-L*{"m":.5,"l":0,"r":1}[a[0]]
    for q in s:
        draw.text((xp,y*k),q,fill=c,font=f,anchor="l"+a[1])
        xp+=f.getlength(q)+tracking*k
def edge(inset,t,c):
    draw.rectangle((k*inset,k*inset,k*(w-inset),k*(h-inset)),outline=c,width=round(t*k))

def start(key,x,y,width,height,c):
    global w,h,tile,draw,offset,name,base
    w,h=width,height
    offset=(x,y)
    name=key
    base=c
    plates[key]=[*offset,w,h]
    tile=Image.new("RGB",(k*w,k*h),c)
    draw=ImageDraw.Draw(tile)

def finish(brass=False,nails=0):
    # Milling across the sheet leaves horizontal lay. A thin protective
    # lip keeps water off the field but runoff marks the lower fixings.
    im=tile.resize((w,h),Image.Resampling.LANCZOS)
    v=np.asarray(im,dtype=np.float32)/255
    y,x=np.indices((h,w),dtype=np.float32)
    edge=np.minimum(np.minimum(x,w-x),np.minimum(y,h-y))
    salts=np.zeros((h,w),dtype=np.float32)
    if nails:
        for px in [nails,w-nails]:
            for py in [nails,h-nails]:
                d=np.hypot(x-px,y-py)
                salts+=np.exp(-d/(w*.026))
                salts+=.50*np.exp(-np.abs(x-px)/(w*.014)-np.abs(y-py)/(w*.32))*(y>py)
    def noise(scale,scale_y=1):
        a=blur(rng.standard_normal((h,w)).astype("f"),(scale*scale_y,scale))
        return a/max(a.std(),1e-6)
    raw=noise(0)
    light=raw*.009+noise(5,.05)*.009+noise(15,.75)*.013
    if brass:
        bevel=.23*np.roll(np.gradient(blur(v[:,:,1],.67),axis=0),1,axis=0)
        light+=bevel+.016*noise(8,.08)+.016*noise(25)+.009*noise(1.3)+.018*noise(65)
        # The recessed dark strokes collect less of the oxide.
        etched=np.clip((v[:,:,1]-.11)*1.7,0,1)
        salts+=.48*np.exp(-edge/(w*.034))
        salts+=np.maximum(.0,(noise(7)+.40*noise(1.4)-1.65)*.29)
        salts=np.clip(salts,0,1)*etched
        v+=light[:,:,None]*np.minimum(1,etched+.36)[:,:,None]
        v+=(np.array([.24,.34,.27],dtype=np.float32)-v)*salts[:,:,None]*.76
    else:
        v+=light[:,:,None]*.74
    v*=1-.076*np.clip(salts[:,:,None],0,1)
    v*=1-.19*np.exp(-edge[:,:,None]/5)
    # Extrude an eight-pixel gutter around opaque signage.
    out=Image.fromarray(np.clip(np.pad(v,((8,8),(8,8),(0,0)),mode="edge")*255+.5,0,255).astype("uint8"))
    atlas.paste(out,(offset[0]-8,offset[1]-8))

start('story',8,8,1170,720,(191,153,102))
edge(31,1,engraving)
for x in (90,w-90):
    for y in (64,h-64):
        line([(x-6,y),(x+6,y)],1.4)
        circ(x,y,2)
text(585,85,"PINE PROSPECT    /    QUAY WORKS",black,21,tracking=3)
text(585,173,"The Falling Minute",title,81,tracking=.35)
line([(129,240),(526,240)],1.25)
line([(644,240),(1041,240)],1.25)
# Survey mark of the old surge tank. One suspended thread, one arc.
line([(569,211),(569,249),(563,260),(575,260),(569,249)],2)
line([(563,211),(575,211)],2)
arc(568,265,54,270,324,2.25)
circ(613,235,4.25)
text(585,305,"Before the pines took root, a surveyor dropped her key",title,38)
text(585,359,"from the tank tower. It fell a pace behind the plumb line.",title,38)
text(585,413,"The turning rim had carried her feet ahead of it.",title,38)
text(585,467,"Our first proof that we had made gravity.",italic,39)
line([(132,525),(1038,525)],1.35)
text(186,580,"RIM TURNS",black,24,tracking=1.35,a="lm")
line([(159,580),(109,580)],3)
line([(126,570),(109,580),(126,590)],3)
text(615,580,"14 m fall     /     1.704 s",reg,28,tracking=.29)
text(955,580,"98 cm  drift",black,25,tracking=.42)
text(585,644,"I. MORI    &    THE FITTERS OF No. 6     •     6284",black,19,tracking=2.1)
finish(True,57)

start("minute",1194,8,682,682,green)
a=341
circ(a,a,332,ink)
circ(a,a,309,ivory)
arc(a,a,298,t=2.5,c=green)
arc(a,a,205,t=1,c=green)
arc(a,a,279,-90,-90+33.12*6,6,red)
arc(a,a,279,-90+33.12*6,270-1.42*6,6,green)
for i in range(300):
    u=2*pi*i/300
    dx=math.sin(u);dy=-math.cos(u)
    def tick(r):
        return (a+r*dx,a+r*dy)
    radius=240 if i%25==0 else 248 if i%5==0 else 259
    line([tick(radius),tick(270)],4.6 if i%25==0 else 2.6 if i%5==0 else 1.25,green)
    if i%25==0:
        text(*tick(222),str(i//5 or 60),reg,24,green)
    if i%50==0:
        text(*tick(161),str(i//5 or 60),title,58,green)
text(a,244,"QUAY",black,21,green,tracking=2.4)
text(a,267,"WORKS",reg,16,green,tracking=2)
text(a,425,"MINUTE",black,19,green,tracking=1.6)
text(a,449,"No.  16",italic,16,red,tracking=.56)
circ(a,a,32,green)
circ(a,a,30,ivory)
circ(a,a,19,ink)
for angle in [0,90,180,270]:
    v=angle*pi/180
    circ(a+math.sin(v)*289,a+math.cos(v)*289,3.5,ink)
finish()

start("call",8,744,980,414,(43,66,63))
edge(17,2,ivory)
text(83,72,"PINE PROSPECT",black,21,mint,a="lm",tracking=3.2)
text(886,72,"No. 16",reg,24,mint,a="rm")
text(81,145,"The Falling Minute",title,74,white,a="lm",tracking=.3)
line([(86,197),(885,197)],1.6,ivory)
text(86,241,"One drop each minute.",reg,44,white,a="lm")
text(86,301,"Pull once on green.",black,51,white,a="lm")
text(86,361,"Look up to the crown.",reg,44,white,a="lm")
finish(False,42)

start("track",8,1174,2032,211,(211,204,177))
edge(11,1.6,green)
# Tangent-plane stations are directly under the two centres. The brass
# witness dashes on the frame touch the end points of this rule.
origin=164
L=1704
for i in range(99):
    x=origin+L*i/98.28483423
    if not i%10:
        text(x,132,str(i*10),reg,32,green)
    y=96 if not i%10 else 78 if not i%5 else 63
    line([(x,34),(x,y)],4.7 if not i%10 else 2,green)
line([(origin+L,34),(origin+L,111)],5,red)
text(origin,179,"PLUMB",black,24,red,tracking=2.1)
text(origin+L,150,"983",black,37,red)
text(origin+L,181,"IMPACT",black,21,red,tracking=1.8)
text(958,176,"STRAIGHT RULE     /     MILLIMETRES",black,22,green,tracking=2.9)
finish(False,51)

start("service",1004,744,664,414,(185,151,103))
edge(19,2,engraving)
text(332,69,"THE FITTERS OF No. 6",black,26,tracking=2.7)
line([(51,103),(612,103)],2)
for i,(label,entry) in enumerate([
        ("SUPPORTS","125.4 / 434.6  mm"),
        ("TONGUE","BRONZE   560 × 72"),
        ("STRIKER","MAPLE    90 g"),
        ("RE-FACED","19 MAY  6338")]):
    y=156+60*i
    text(65,y,label,black,23,a="lm",tracking=1.2)
    text(599,y,entry,typewriter,28,a="rm")
text(332,376,"P I N E    P R O S P E C T",reg,17)
finish(True,34)

start("tag",1684,744,356,414,(196,158,105))
edge(17,2,engraving)
text(178,99,"Q W",black,33,tracking=1)
text(178,173,"16",title,104)
text(178,268,"ARMATURE",black,24,tracking=1)
text(178,317,"12.0   kg",reg,35)
finish(True,35)

start("meter",8,1401,2032,126,(22,43,39))
for i in range(15):
    x=68+135*i
    line([(x-60,62),(x-34,62)],3,ivory)
    line([(x+34,62),(x+60,62)],3,ivory)
    text(x,64,str(i),reg,47,ivory)
finish()
start("reset",1892,8,148,682,(163,56,34))
edge(9,1.5,ivory)
for i in range(8):
    y=55+i*75
    line([(33,y),(74,y+28),(115,y)],9,ivory)
finish(False,32)

dest=Path("public/plummet")
dest.mkdir(exist_ok=True)
atlas.save(dest/'dial.webp',quality=93,method=6)
# Area filter in linear light for fine text and thin witness marks.
srgb=np.asarray(atlas,dtype=np.float32)/255.
linear=np.where(srgb<=.04045,srgb/12.92,((srgb+.055)/1.055)**2.4)
lo=np.stack([np.asarray(Image.fromarray(linear[:,:,i]).resize((1344,1008),Image.Resampling.LANCZOS)) for i in range(3)],axis=-1)
lo=np.clip(lo,0.,1.)
result=np.where(lo<=.0031308,12.92*lo,1.055*lo**(1/2.4)-.055)
Image.fromarray((255*result+.5).astype(np.uint8)).save(dest/'compact.webp',quality=94,method=6)
source=Path('src/plummet/tiles.js')
table='// Generated by scripts/plummet/etch.py\nexport const plates='+json.dumps(plates,indent=2)+'\n'
if not source.exists() or source.read_text()!=table:
    source.write_text(table,encoding='utf-8')
print({p.name:p.stat().st_size for p in dest.glob("*.webp")})
