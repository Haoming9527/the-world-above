"""Plan view for placing metro supports, planting and pavements in the central ward."""
from pathlib import Path
import json, math, struct, argparse
import numpy as np
from PIL import Image,ImageDraw
def plot(folder,center=(0,0),r=410,zoom=2):
    s,z=center
    root=Path('public/geography')
    im=np.asarray(Image.open(root/'quay.png').convert('RGB')).astype(float)
    elevation=(im[:,:,0]*256+im[:,:,1]-128)/10
    c=np.array([np.clip(168+np.minimum(elevation*7,56),135,226),np.clip(171+elevation*1.3,135,220),np.clip(145-elevation,80,189)]).transpose(1,2,0)
    c[elevation<-2.5]=[41,81,99]
    c[(elevation<-1)&(elevation>=-2.5)]=[227,213,174]
    canvas=Image.fromarray(c.astype('uint8')).crop((768+s-r,768+z-r,768+s+r,768+z+r)).resize((r*2*zoom,r*2*zoom))
    g=ImageDraw.Draw(canvas,'RGBA')
    xy=lambda x,y:(round((x-s+r)*zoom),round((y-z+r)*zoom))
    wrap=lambda a:(a+math.pi*2560)%(math.pi*5120)-math.pi*2560
    tracks=[json.loads((root.parent/'network'/(name+'.json')).read_text()) for name in ('express','rim')]
    exclusions=set(i for j in tracks for i in j['exclude'])
    for ix,(X,Z,w,d,b,k) in enumerate(struct.iter_unpack('<hhBBBB',(root/'homes.bin').read_bytes())):
        if ix in exclusions:continue
        X=X*.5;Z=Z*.5;a=-b*math.pi/256
        if abs(X-s)>r+200 or abs(Z-z)>r+200:continue
        pts=[xy(X+u*.5*w*math.cos(a)+v*.5*d*math.sin(a),Z-u*.5*w*math.sin(a)+v*.5*d*math.cos(a)) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        g.polygon(pts,fill='#5d5b4d',outline='#433737')
        if d>22 and w>22:g.text(xy(X,Z),str(ix),fill='#f6e9bc',anchor='mm')
    buf=(root.parent/'network'/'streets.bin').read_bytes();i=0
    while i<len(buf):
        n,w,k=struct.unpack_from('<HBB',buf,i);i+=4
        vertices=list(struct.iter_unpack('<hhh',buf[i:i+6*n]));i+=6*n
        if not any(abs(x/3-s)<r+25 and abs(y/3-z)<r+25 for x,y,h in vertices): continue
        g.line([xy(x/3,y/3) for x,y,h in vertices],fill='#6e796d',width=round(w*zoom*.1))
    for line in tracks:
        p=line['points']
        for j,((x0,z0,h0),(x1,z1,h1)) in enumerate(zip(p,p[1:])):
            a,b=wrap(x0),wrap(x1)
            if abs(a-s)>r+20 or abs(z0-z)>r+20:continue
            g.line([xy(a,z0),xy(b,z1)],fill='#f39547',width=round(8.2*zoom))
            if j%4==0:g.text(xy(a,z0),str(j),fill='#44352c',anchor='mm')
        for info in line['stations']:
            x,y,h=info['point'];ax,ay=info['tangent']
            x=wrap(x)
            g.line([xy(x-57.5*ax,y-57.5*ay),xy(x+57.5*ax,y+57.5*ay)],fill='#db5837',width=round(17*zoom))
    for bridge in json.loads((root.parent/'network'/'bridges.json').read_text()):
        g.line([xy(x,y) for x,y,z0 in bridge['points']],fill='#aa7849',width=max(1,round(bridge['width']*zoom)))
    g.rectangle([xy(-30.835,-6.64),xy(30.835,8.32)],fill='#504b48')
    g.rectangle([xy(-4.405,-6.64),xy(4.405,8.32)],fill='#dfa77e')
    g.rectangle([xy(-18.7,-27.8),xy(-8.8,-16.2)],fill='#55754b')
    every=50 if r>=300 else 20
    for i in range(-750,751):
        if i%every!=0:continue
        for start,end in [((s-r,i),(s+r,i)),((i,z-r),(i,z+r))]:
            g.line([xy(*start),xy(*end)],fill=(253,247,208,69),width=1)
        g.text(xy(s-r+14,i),str(i),fill='#fdf7d0',anchor='mm')
        g.text(xy(i,z-r+10),str(i),fill='#fdf7d0',anchor='mm')
        g.text(xy(i,z+4),str(i),fill='#fdf7d0',anchor='mm')
        if i!=0:g.text(xy(s-2,i),str(i),fill='#fdf7d0',anchor='mm')
    canvas.save(folder)
if __name__=='__main__':
    out=Path('../private/town')
    out.mkdir(exist_ok=True,parents=True)
    plot(out/'sockets.png',(100,-20),480,2)
    plot(out/'near.png',(0,-15),172,4)
    plot(out/'crossing.png',(0,-350),250,3)
