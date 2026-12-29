"""Depth in pixels is calibrated to the physical pitch in each material map."""
from press import rand, prng, image, OUT, font, BOLD, Image, ImageDraw, np, gaussian_filter, cos, sin, pi


def field(shape,y,x):
    z=gaussian_filter(prng.normal(size=shape),(y,x),mode='wrap')
    return z/z.std()


def normals(height):
    y,x=np.gradient(height)
    n=np.stack([-x,y,np.ones_like(x)],axis=2)
    return image(127.5*(1+n/np.linalg.norm(n,axis=-1,keepdims=True)))


def write(name,col,height,qc=86,qn=78):
    image(col).save(OUT/(name+'.webp'),quality=qc,method=5)
    normals(height).save(OUT/(name+'-n.webp'),quality=qn,method=5)


def bench():
    # Green cutting rubber. Scale of paint ticks is 1 mm at 2.5 texels per mm.
    s=720,1280
    y,x=np.mgrid[0:s[0],0:s[1]]
    ground=field(s,19,49)*2.9+field(s,1.7,1.4)*2.18
    scratches=Image.new('L',s[::-1])
    pen=ImageDraw.Draw(scratches)
    for cx,cy,bearing,n in [(400,381,.09,137),(722,270,-1.22,126),(629,403,.82,87),(871,411,.16,158),(305,268,.3,45)]:
        for j in range(n):
            a=prng.normal(bearing,.48)
            w,h=prng.normal(cx,115),prng.normal(cy,75)
            l=rand(2,116)
            pen.line((w,h,w+l*cos(a),h+l*sin(a)),int(rand(30,254)),1 if j%12 else 2)
    cut=gaussian_filter(np.asarray(scratches)/255.,.55)
    ring=np.hypot(x-289,y-201)
    water=np.exp(-((ring-99)/4)**2)*np.clip(.62+field(s,15,17)*.47,0,1)
    edge=np.exp(-np.minimum(np.minimum(x,1279-x),np.minimum(y,719-y))/10)
    dust=field(s,.3,.3)
    wear=np.exp(-((x-677)/375)**2-((y-357)/211)**2)
    overlay=Image.new('L',s[::-1])
    g=ImageDraw.Draw(overlay)
    for j in range(451):
        a=74+2.5*j
        t=19 if j%10==0 else 13 if j%5==0 else 7
        g.line((a,682-t,a,682),200,1 if t!=19 else 2)
        if j%50==0:g.text((a,657),str(j),font=font(16,BOLD),anchor='ms',fill=215)
    g.line((73,682,1199,682),215,2)
    g.text((1200,55),'TAMARIND    •    6B',font=font(17,BOLD),anchor='rs',fill=205)
    pigment=np.clip((np.asarray(overlay)/255.)*(1-ground*.068-dust*.061),0,1)
    color=[56,93,82]+(ground+2*dust)[...,None]+wear[...,None]*[16,12,7]
    color+=water[...,None]*[-15,-21,-18]+edge[...,None]*[-14,-14,-12]
    color+=cut[...,None]*[49,46,39]+pigment[...,None]*[137,121,92]
    height=.088*field(s,2.1,1.7)+.02*dust-.33*cut+.034*pigment-.66*edge
    write('bench',color,height)


def twigs():
    # Young bark gloss broken by raised lenticels and lengthwise colour streaks.
    s=848,432
    cloud=field(s,56,34)
    elongated=field(s,9,2)
    pigment=field(s,2.5,.95)
    vein=field(s,13,.72)
    p=Image.new('L',s[::-1])
    g=ImageDraw.Draw(p)
    for k in range(1150):
        w,h=rand(.27,1.38),rand(.54,2.8)
        x,y=rand(0,432),rand(0,848)
        g.ellipse((x-w,y-h,x+w,y+h),int(rand(97,254)))
    pores=gaussian_filter(np.asarray(p)/255.,.45)
    fold=gaussian_filter(pores,1.54)*1.97
    rough=np.maximum(0,-2-vein)
    tone=7.7*elongated+3.74*pigment+4*vein+63*pores-44*fold-29*rough
    color=[132,79,49]+tone[...,None]+cloud[...,None]*[4,10,8]
    color+=pores[...,None]*[19,37,41]
    height=.117*elongated+.058*vein+.049*pigment+.41*pores+.21*fold-.23*rough
    write('bark',color,height,88,80)


def blossom():
    # Pigment on curved leaves and petals. A separate disc for the base
    # of the flower, with painted anthers between the projecting ones.
    s=384,384
    y,x=np.mgrid[0:s[0],0:s[1]]
    u=(x+.5)/s[1]-.5;t=1-(y+.5)/s[0]
    dust=field(s,2.32,.73)
    blade=field(s,24,7)
    edge=np.maximum(0,np.abs(u)-.26)
    rib=np.maximum(np.exp(-((u+.007*np.sin(t*7))/.016)**2)*.93,
        .63*np.maximum(0,np.cos((t-.175*np.sqrt(abs(u))+.021*np.sin(t*6))*pi*17))**19)
    green=[109,137,53]+(dust*3+blade*6+t*24+edge*45+rib*45)[...,None]
    green-=(np.exp(-(t/.15)**2)*43)[...,None]
    g_height=dust*.046+rib*.78
    fold=np.sin(u*(7+9*t)*pi+t)*np.sin(t*pi)
    petal=[233,229,218]+(t*10+dust*1.24+fold*3+blade*1.85)[...,None]
    petal-=np.exp(-((u/.29)**2+(t/.29)**2))[...,None]*[18,26,54]
    p_height=fold*3.42+dust*.053
    r=np.hypot(u,t-.5)
    square=image([166,152,59]+np.clip((r/.32)**2,0,1)[...,None]*[73,81,164]+dust[...,None]*5)
    draw=ImageDraw.Draw(square)
    for i in range(18):
        a=pi*2*(i+rand(-.18,.22))/18
        x,y=192+cos(a)*rand(85,157),192+sin(a)*rand(89,158)
        draw.line((192,192,x,y),'#bda763',5)
        draw.ellipse((x-11,y-14,x+11,y+14),'#7e2333' if i%3 else '#8e5233')
    texture=np.concatenate([np.concatenate([np.asarray(square),np.full(s+(3,),254)],1),
                            np.concatenate([green,petal],1)],0)
    bump=np.concatenate([np.zeros((384,768)),np.concatenate([g_height,p_height],1)],0)
    write('bloom',texture,bump,82,72)


def clay():
    # The rim collects deposits from evaporating water above darker wet clay.
    s=368,640
    y,x=np.mgrid[0:s[0],0:s[1]]
    t=1-y/s[0]
    dust=field(s,.28,.38);sand=field(s,1.3,1.4);mottled=field(s,8,13)
    pores=np.clip(-dust-1.65,0,1)
    wheeling=field(s,2.2,79)
    salt=np.clip(mottled*.117+sand*.103+np.exp(-((t-.683)/.109)**2)*.38,.0,.58)
    lines=(np.sin(t*246+wheeling*.123)+np.sin(t*341)*.43)
    grain=dust*4+sand*3.61+wheeling*3+lines*1.41-pores*42-14*np.exp(-(t/.24)**2)
    tone=[183,95,62]+salt[...,None]*[49,64,69]+mottled[...,None]*[5,5,3]+grain[...,None]
    h=dust*.056+sand*.102+wheeling*.111+lines*.044-.17*pores
    write('pot',tone,h,84,77)


if __name__=='__main__':
    bench()
    twigs()
    blossom()
    clay()
