"""Second Bloom ceramic, canvas, copper and food. Lengths in millimetres."""
from pathlib import Path
from PIL import Image
import sys,math
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
import numpy as np
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/'public/cafe'
OUT.mkdir(exist_ok=True,parents=True)
rand=np.random.default_rng(630407)
def coordinates(size):
    global y,x,shape
    shape=(size,size)
    y,x=(np.indices(shape)+.5)/size
def field(s):
    a=gaussian_filter(rand.normal(size=shape),s,mode='wrap')
    return a/a.std()
def write(a,name,q):
    im=Image.fromarray(np.clip(a+.5,0,255).astype('uint8'))
    im.save(OUT/(name+'.webp'),method=6,quality=q)
def normal(h,size):
    dx=(np.roll(h,1,1)-np.roll(h,-1,1))*shape[1]/(2*size)
    dy=(np.roll(h,-1,0)-np.roll(h,1,0))*shape[0]/(2*size)
    n=np.dstack((dx,dy,np.ones_like(dx)))
    return (n/np.linalg.norm(n,axis=-1,keepdims=True)+1)*127.5
def mix(a,b,t):
    t=np.clip(t,0,1)[...,None]
    return a*(1-t)+b*t
def ease(t):
    n=np.clip(t,0,1)
    return n*n*(3-2*n)
def cellular(n):
    seeds=rand.random((n,2))
    tree=cKDTree(seeds,boxsize=1)
    return tree.query(np.dstack((x,y)),k=2)[0]*math.sqrt(n)

def kiln():
    coordinates(768)
    # Tall hand-moulded slips. Slightly rounded, pooling at the dipped ends.
    tiles=rand.normal(size=(4,8))
    a=x*8+.0033*field(10)
    b=y*4+.0012*field(8)
    index=tiles[np.floor(b).astype(int)%4,np.floor(a).astype(int)%8]
    u=(a%1-.5)*91
    v=(b%1-.5)*182
    radius=3.
    du=abs(u)-(45.5-radius)
    dv=abs(v)-(91-radius)
    gap=radius-(np.minimum(np.maximum(du,dv),0)+np.hypot(du.clip(0),dv.clip(0)))
    glaze=ease((gap-.85)*.91)
    roll=ease((gap-.8)/4.55)
    pool=ease((gap-.4)/10)
    grain=field(.55)
    flows=field((17.,2.3))
    crystal=field(4.4)
    pin=gaussian_filter((grain<-3.1).astype(float),.56)*2
    color=np.stack([index*4.2+63+2.3*flows,index*6.4+104+4.7*flows,index*5.7+96+3.5*flows],axis=-1)
    color+=(.6*grain+crystal*2.3-15*(1-pool)-v*.061-21*pin)[...,None]
    grout=np.array([156,150,126])+grain[...,None]*5
    h=roll*1.71+glaze*(index*.16-.000021*(u*u+v*v)+.024*crystal+.032*flows+.002*grain-.064*pin)+.009*grain
    write(mix(grout,color,glaze),'kiln',83)
    write(normal(h,728),'kiln-n',98)

def copper():
    coordinates(448)
    broad=field(19.)
    valley=field(5.)
    speck=field(.8)
    patina=ease((.75*broad+.38*valley+.15*speck-1.20)*1.4)
    brushed=field((.65,14.))
    clean=np.array([192.,111.,74.])+(.7*speck+brushed*3.-broad*10.-valley*5.)[...,None]
    oxide=np.array([88.,127.,109.])+(speck*5+valley*9)[...,None]
    wear=mix(clean,oxide,patina)
    hammer=cellular(678)[...,0]
    relief=gaussian_filter(np.minimum(hammer,.76)**2,1.7,mode='wrap')*.346
    h=relief+.011*valley+.0018*speck+.005*brushed+patina*.036
    r=(.321+.045*valley+.051*broad+patina*.253+.01*speck).clip(.22,.84)
    m=(.88-.76*patina-.037*broad).clip(.13,.967)
    write(wear,'copper',83)
    write(normal(h,541),'copper-n',100)
    write(np.dstack([r,r,m])*255,'copper-rm', 79)

def duck():
    coordinates(768)
    # Warp lines run downhill. A narrow double stripe conceals each join.
    u=x+.00048*field((19,4))
    t=np.abs((u*2+.5)%1-.5)
    stitch=np.abs(t-.031)
    grit=field(.45)
    stain=field((18,3.2))
    salt=field(14)
    base=np.array([202,130,76])
    band=np.array([230,208,164])
    line=np.array([111,76,53])
    cloth=mix(base,band,ease((t-.292)*218))
    cloth=mix(cloth,line,ease((.010-abs(t-.255))*260))
    cloth=mix(cloth,band,ease((.008-abs(t-.049))*193))
    cloth=mix(cloth,line,ease((.006-abs(t-.458))*219))
    seam=5*ease((.006-stitch)*220)-11*ease((.004-t)*411)
    # Water collects around the front roller and leaves streaks in the hem.
    hem=np.exp(-((y-.842-.002*stain)/.018)**2)*.9+np.exp(-((y-.994)/.007)**2)
    weather=(.52+.14*stain+.11*salt)
    cloth+=(seam+grit*1.75+stain*1.87+salt*1.98-weather*(41*hem+9*y**3))[...,None]
    write(cloth,'awning',85)

def harvest():
    coordinates(288)
    atlas=np.zeros((896,896,3))
    bumps=np.full_like(atlas,[128.,128.,255.])
    def place(a,b,f,h=None,d=120.):
        j,i=a*298,b*298
        atlas[i:i+298,j:j+298]=np.pad(f,((5,5),(5,5),(0,0)),mode='wrap')
        if h is not None:
            bumps[i:i+298,j:j+298]=np.pad(normal(h,d),((5,5),(5,5),(0,0)),mode='wrap')
    def skin():
        return field(12),field(3),field(.4)
    # Bosc russet skin breaks around the neck and lenticels.
    broad,middle,grit=skin()
    rust=ease((broad*.7+middle*.38+grit*.22-.47)*2.)
    fruit=mix(np.array([187,147,80]),np.array([171,122,66]),rust)
    fruit=mix(fruit,np.array([137,144,67]),ease((middle*.32+grit*.15-broad*.515-1.12)*2.4))
    dots=gaussian_filter((grit<-2.64).astype(float),.73,mode='wrap')
    place(0,0,fruit+(1.56*grit+middle*3.7+dots*183)[...,None],rust*.022-dots*.062+.011*middle,155)
    broad,middle,grit=skin()
    peel=field(.92)
    place(1,0,np.array([237,136,34])+(broad*6+middle*3.2+grit*2.5+peel*5+np.minimum(peel+2,0)*31)[...,None],peel*.024+middle*.012,168)
    # Crust over the ridge, pulled pale dough on the cut lines.
    b,m,f=skin()
    slit=(np.abs(np.sin(x*math.pi*3+np.sin(y*math.tau)*.173+.071*m+.064*f)))
    risen=ease((.215-slit)*8)*ease((np.abs(y-.5)-.156)*-17)
    bread=mix(np.array([142,72,24]),np.array([241,197,125]),risen)
    seeds=gaussian_filter((f>2.83).astype(float),(.6,1.77),mode='wrap')
    place(2,0,bread+(b*12.+m*9.1+f*4.3+seeds*560)[...,None],.103*m-.38*risen+.017*f+seeds*.47,132)
    b,m,f=skin()
    pores=gaussian_filter(np.minimum(field(1.25)+1,0),.72,mode='wrap')
    place(0,1,np.array([231,193,136])+(pores*44+b*13+m*10+f*8)[...,None],.084*pores+.043*m+.014*f,122.)
    b,m,f=skin()
    wings=np.sin(np.abs(x-.5)*14+y*23+f*.047)
    stripe=np.exp(-((x-.5)/.027)**2)
    place(1,1,np.array([75,97,48])+(b*6+stripe*51+f*3+wings*5+m*3)[...,None])
    b,m,f=skin()
    place(2,1,np.array([161,61,22])+(b*16+m*9+f*2+np.maximum(f-1.5,0)*17)[...,None],m*.018+b*.083,65.)
    b,m,f=skin()
    grains=gaussian_filter((f<-2.47).astype(float),.61,mode='wrap')
    place(0,2,np.array([217,206,181])+(b*3.2+m*1.45-grains*272)[...,None])
    b,m,f=skin()
    place(1,2,np.array([249,219,128])+(b*6+m*4+f*2.2)[...,None])
    b,m,f=skin()
    place(2,2,np.array([152,87,46])+(b*13+m*3+f*5)[...,None])
    write(atlas,'harvest',85)
    write(bumps,'harvest-n',89)

kiln()
copper()
duck()
harvest()

def stone():
    # A single honed casting with sand and small inclusions of bottle glass.
    coordinates(960)
    base=field(13.)*1.6+field(41.)*2.1+field(3.6)*1.6
    grit=field(.53)
    colour=np.array([201.,191.,168.])+(base+grit*2.8)[...,None]
    relief=np.zeros(shape)
    for count,scale in [(2700,3.8),(16500,1.32)]:
        # Periodic aggregates. Thin slivers follow the flow of the pour.
        a=rand.uniform(0,math.tau,count)
        cx=rand.uniform(0,shape[1],count)
        cy=rand.uniform(0,shape[0],count)
        radius=rand.uniform(.54,1.15,count)*scale
        tint=rand.choice([-65.,-32.,23.,34.,-92.],size=count)
        flat=rand.uniform(.29,.91,count)
        for i in range(-int(2*scale),int(2*scale)+1):
            for j in range(-int(2*scale),int(2*scale)+1):
                x0=np.int32(cx)+i
                y0=np.int32(cy)+j
                dx,dy=x0-cx,y0-cy
                xx=(np.cos(a)*dx-np.sin(a)*dy)/radius
                yy=(np.sin(a)*dx+np.cos(a)*dy)/(radius*flat)
                d=(abs(xx)**2.3+abs(yy)**2.3)**.435
                here=[y0%shape[0],x0%shape[1]]
                amount=ease((1.-d)*2.86)
                colour[tuple(here)]+=(amount*tint)[...,None]
                relief[tuple(here)]-=.047*amount
    h=relief+field(.7)*.006+field(7.2)*.008
    write(colour,'sand',84)
    write(normal(h,1100),'sand-n',98)
stone()
