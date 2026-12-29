"""Original trident maple leaf. The three lobes and stalk follow a folded mesh."""
from pathlib import Path
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter
from scipy.interpolate import CubicSpline
import numpy as np
import sys

ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'public/archive'
OUT.mkdir(exist_ok=True,parents=True)
r=np.random.default_rng(6258)
size=512
mask=Image.new('L',(size,size))
veins=Image.new('L',(size,size))
def xy(u,v):return ((u+.5)*size,(1-v)*size)

outline=[
    (0,.097),(.105,.112),(.178,.144),(.232,.183),(.309,.272),(.353,.377),
    (.369,.472),(.391,.604),(.398,.696),(.407,.745),(.367,.729),(.285,.681),
    (.198,.669),(.172,.688),(.152,.733),(.092,.839),(.031,.909),(.0,.983)
]
left=[(-x*(.98+r.normal()*.034),y+r.normal()*.006) for x,y in reversed(outline[1:-1])]
edge=np.array(outline+left)
curve=CubicSpline(np.arange(len(edge)),edge)
points=[xy(x+r.normal()*.0018,y+r.normal()*.0019) for x,y in curve(np.linspace(0,len(edge)-1,324))]
draw=ImageDraw.Draw(mask)
draw.polygon(points,255)
draw.line([xy(0,.0),xy(0,.116)],255,8)
draw=ImageDraw.Draw(veins)
def vein(a,b,value,weight):
    u,v=map(np.array,(a,b))
    mid=(u+v)*.5+r.normal(size=2)*.005
    draw.line([xy(*u),xy(*mid),xy(*v)],fill=value,width=weight)
vein((0,0),(0,.975),185,5)
for side in [-1,1]:
    tip=np.array((.388*side,.722))
    start=np.array((0,.112))
    vein(start,tip,178,4)
    for i in range(11):
        h=.139+i*.065+r.random()*.016
        x=side*(.19 if i<7 else .108)*(1.13-r.random()*.27)
        y=h+.148*r.uniform(.62,1.22)
        vein((0,h),(x,y),118,2)
        mid=start+(tip-start)*(i+1)/12
        end=mid+np.array((side*r.uniform(.089,.173),r.uniform(.017,.098)))
        vein(mid,end,126,2)
        for k in range(4):
            a=k*.24+r.uniform(.02,.24)
            c=mid+a*(end-mid)
            vein(c,c+np.array((side*.024,.041)),63,1)
f=gaussian_filter(np.asarray(veins,dtype=float),1.2)*.006
grain=gaussian_filter(r.normal(size=(size,size)),2)
age=gaussian_filter(r.normal(size=(size,size)),17)
base=np.array([206,217,167])
y,x=np.indices((size,size))/size
a=base+(grain*23.+age*462.+12*np.cos(x*40+y*27)+f*54.-y*34)[...,None]
a[:,:,2]+=12*np.sin(19*x+43*y)
alpha=np.asarray(mask)
rgba=Image.fromarray(np.dstack((np.clip(a,0,255).astype(np.uint8),alpha)))
rgba.resize((256,256),Image.Resampling.LANCZOS).save(OUT/'maple.webp',method=6,quality=81)
print((OUT/'maple.webp').stat().st_size,'bytes')
