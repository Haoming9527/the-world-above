"""Build two scalar voxel fields in metres. No photographed or licensed pixels.
Run from any working directory with Python 3.11, numpy and scipy.
"""
from pathlib import Path
import argparse
import gzip
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates

PUB = Path(__file__).resolve().parents[2] / 'public/clouds'
# Polar reference layer circumference near 930 m elevation; the texture spans 2 pi.
CIRC, LENGTH = 10240, 20480
U, V, H = 256, 512, 32
LOW, HIGH = 640, 1344
D = CIRC/U
DH = (HIGH-LOW)/H
N = 96

def normal(x):
    return (x - x.mean())/x.std()

def coarse(rng, shape, sigmas):
    return normal(gaussian_filter(rng.standard_normal(shape,dtype=np.float32),sigmas,mode='wrap'))

def plume(field,x,z,base,height,rx,rz,angle,shear):
    """Envelope clipped where vapour condenses. x,z in unwrapped metres."""
    reach = 1.6*max(rx,rz)+65
    xs = np.arange(int((x-reach)//D), int((x+reach)//D)+1)
    zs = np.arange(int((z-reach)//D), int((z+reach)//D)+1)
    hs = np.arange(H)
    alt = (LOW+(hs[:,None,None]+.5)*DH).astype(np.float32)-base
    dx = ((xs[None,None,:]+.5)*D-x).astype(np.float32)-alt*shear[0]
    dz = ((zs[None,:,None]+.5)*D-z).astype(np.float32)-alt*shear[1]
    c,s = np.float32(np.cos(angle)),np.float32(np.sin(angle))
    d0 = (c*dx+s*dz)/rx
    d1 = (s*dx-c*dz)/rz
    d2 = (alt-height*.22)/(height*.78)
    dome = (1-np.sqrt(d0*d0+d1*d1+d2*d2))*min(rx,rz,height*.78)
    # A rounded join between the underside and the cap
    floor = alt*.88
    blend = (.5/24)*np.maximum(0,24-np.abs(dome-floor))**2
    idx = np.ix_(hs,zs%V,xs%U)
    field[idx] = np.maximum(field[idx], np.minimum(floor,dome)-blend)

def formations():
    rng = np.random.default_rng(634122)
    f = rng.uniform
    # A separate stream shapes caps without moving the later weather stations.
    growth = np.random.default_rng(631723).uniform
    field = np.full((H,V,U), -450, dtype=np.float32)
    # Weather stations steering morning airflow in the unwrapped layer.
    # Leave gaps over the axial line of sight. Each is a loose train of thermals.
    fronts = [
      (-920,-2820,5,1.22,820), (-1665,-2200,3,.78,958),
      (1370,-2570,4,1.10,842), (2040,-4680,2,.84,992),
      (530,-6540,3,.64,965), (-160,-7350,4,1.04,920),
      (-2810,-6150,5,1.09,879), (4350,-4920,3,.87,906),
      (3230,-7560,4,.84,920), (-520,520,3,.77,780),
      (690,2050,4,1.10,817), (1280,8150,3,.83,790)
    ]
    for _ in range(58):
        x,z = f(-CIRC/2,CIRC/2),f(-LENGTH/2,LENGTH/2)
        if -8100<z<1300 and abs(x)<2350: continue
        fronts.append((x,z,int(rng.integers(2,8)),f(.52,1.285),f(748,1014)))
    # Local cloud survey. Preserve dry and wet gaps between maturing cells,
    # particularly near the first two endcap louver paths.
    # Each entry offsets a thermal in metres along the rim and axis
    # before scaling its initial size. Later growth uses another stream.
    cells={
        0:[(-44,-95,0.79),(-143,23,0.61),(-74,-132,0.64),(-255,-293,0.94),(-974,-256,0.59)],
        1:[(-285,300,1.07),(-54,-229,0.88),(-7,416,1.34)],
        2:[(511,-242,0.53),(-88,-114,0.69),(25,-66,0.44),(23,509,0.81)],
        3:[(1300,-635,1.0),(1572,-818,1.0)],
        4:[(118,-523,0.68),(46,318,1.15),(103,35,0.83)],
        5:[(80,32,0.85),(-640,-300,1.15),(-360,-740,1.19),(5,214,0.7)],
        6:[(-61,-172,0.7),(-650,245,0.66),(45,-62,0.88),(100,-35,0.56),(-191,45,0.78)],
        10:[(122,31,0.81),(184,-153,0.78),(109,296,0.72),(82,109,0.78)],
        12:[(271,-124,0.71),(153,121,0.54),(-496,350,0.51)],
        27:[(-645,-240,0.76),(-570,-210,0.75),(-514,66,0.6),(-412,211,0.44),(-360,107,0.6),(-240,52,0.67),(-186,36,0.54)],
        29:[(-461,-809,1.0),(-474,-729,1.0),(-463,-1194,1.0),(-517,-1301,1.0)],
        30:[(-350,990,1.0),(-310,714,1.0),(-807,865,1.0),(-877,988,1.0),(-1263,668,1.0),(-1032,289,1.0),(-848,304,1.0)],
        40:[(245,209,1.0),(242,159,1.0),(-92,376,1.0),(-61,-46,1.0),(-223,-51,1.0)],
        42:[(30,42,0.91),(102,-62,0.78),(135,-182,0.74),(-39,-74,0.84),(343,159,0.93),(429,160,0.93)],
    }
    # Entrainment of dry air narrows the maturing cells over the
    # leeward shoulder. Updrafts over the wettest parcel retain more lift.
    breadth={
        0:[0.76, 0.87, 0.81, 0.8, 0.66],
        2:[0.69, 0.79, 0.54, 1.03],
        3:[0.77, 0.58],
        29:[0.73, 0.69, 0.9, 0.82],
        30:[0.82, 0.78, 0.66, 0.66, 0.6, 0.51, 0.43],
        40:[0.9, 0.72, 0.84, 0.76, 0.93],
    }
    valley_lift=[.97, .89, 1.28, 1.14, 1.04]
    for index,(x0,z0,count,scale,h0) in enumerate(fronts):
        bearing=f(-.64,.74)
        drift=np.cos(bearing),np.sin(bearing)
        shear=f(-.28,.23),f(.17,.56)
        humidity=growth(.65,1.23)
        step=f(188,394)*scale
        for k in range(count):
            path=step*(k-(count-1)*.5)
            x=x0+path*drift[1]+rng.normal()*115*scale+CIRC*.5
            z=z0+path*drift[0]+rng.normal()*98*scale+LENGTH*.5
            alt=h0+f(-15,15)
            sz=f(89,240)*scale
            ht=min(f(.65,1.36)*sz+24,1240-alt)
            rx=sz*f(.76,1.34)
            rz=sz*f(.84,1.63)
            ang=bearing+f(-.7,.7)
            if index in cells:
                sx,szm,factor=cells[index][k]
                x+=sx
                z+=szm
                ht=min(ht*factor,1240-alt)
                rx*=factor
                rz*=factor
                sz*=factor
            # Sparse shallow fields and the taller cells over wetter ground.
            ht=min(1257-alt,ht*humidity)
            lobes=[(x,z,alt,ht,rx,rz,ang)]
            if ht>150:
                # Younger air can carry condensed droplets up through a
                # lower dome and make a smaller, sharply illuminated cap.
                for frac in (.22,.44,.57):
                    bearing=growth(0,2*np.pi)
                    width=sz*growth(.19,.48)
                    h=alt+ht*frac
                    hh=min(ht*growth(.57,.84),1261-h)
                    if hh<60:continue
                    ox=.56*rx*np.cos(bearing)+(h-alt)*shear[0]
                    oz=.56*rz*np.sin(bearing)+(h-alt)*shear[1]
                    lobes.append((x+ox,z+oz,h,hh,width,growth(.88,1.25)*width,ang))
            for _ in range(int(rng.integers(3,8))):
                # Younger lateral lobes ascend from the same condensation level.
                a=f(0,2*np.pi)
                radius=f(.72,1.36)
                dx=rx*np.cos(a)*radius
                dz=rz*np.sin(a)*radius
                ca,sa=np.cos(ang),np.sin(ang)
                ox=ca*dx+sa*dz
                oz=ca*dz-sa*dx
                child=sz*f(.26,.69)
                lobes.append((x+ox,z+oz,alt+f(-10,22),min(f(.60,1.18)*child+21,1240-alt),
                              child*f(.8,1.2),child*f(.91,1.31),ang+f(-.4,.4)))
            # Keep the lobes together even where mixing limits vertical
            # development. Both the base and the cap follow local gravity.
            spread=breadth[index][k] if index in breadth else 1.
            lift=valley_lift[k] if index==0 else min(1.,spread**.72)
            for cx,cz,level,rise,size_x,size_z,angle in lobes:
                base=alt+(level-alt)*lift
                height=min(rise*lift,1268-base)
                if height>20:
                    plume(field,x+(cx-x)*spread,z+(cz-z)*spread,base,height,
                          size_x*spread,size_z*spread,angle,shear)
    # Young cells over the evapotranspiration fronts. The shallower
    # predecessors and off-axis crowns mark separate bursts of rising air.
    for x,z,h,ht,rx,rz in [
        (-1127, -3220, 821, 153, 151, 138),
        (-972, -3284, 823, 111, 134, 106),
        (-1271, -2919, 824, 148, 116, 133),
        (794, -3838, 890, 116, 132, 112),
        (996, -3726, 878, 69, 112, 113),
        (1396, -1632, 890, 122, 151, 106),
        (1236, -1520, 888, 97, 109, 128),
        (1481, -1592, 863, 177, 102, 145),
        (-1125, -2840, 818, 329, 209, 214),
        (-1110, -2844, 1058, 154, 132, 139),
        (-1261, -2537, 971, 212, 124, 133),
        (-1040, -2609, 909, 163, 126, 134),
        (-1760, -1971, 911, 155, 119, 161),
        (327, -2355, 884, 103, 121, 137),
        (198, -2291, 890, 58, 84, 88),
        (533, -2239, 867, 68, 117, 115),
        (-1232, -1735, 919, 94, 132, 126),
        (-768, -2887, 849, 155, 126, 131),
        (-1196, -3089, 925, 208, 122, 163),
        (-553, -1827, 844, 93, 105, 117),
        (-402, -1882, 837, 74, 97, 104),
        (-649, -1828, 861, 96, 121, 159),
        (-1088, -2650, 1030, 128, 116, 121),
        (-863, -2951, 833, 176, 146, 151),
        (-1280, -3010, 907, 132, 95, 111),
        (-1107, -2974, 957, 171, 121, 142),
        (-628, -1496, 861, 72, 116, 116),
        (-1222, -2576, 825, 133, 117, 108),
        (1476, -2850, 941, 168, 122, 104),
        (1221, -2654, 843, 97, 94, 106),
        (556, -1512, 938, 86, 91, 113),
        (442, -1481, 937, 83, 117, 102),
    ]:
        plume(field,x+CIRC*.5,z+LENGTH*.5,h,ht,rx,rz,-.14,(-.04,.17))
    # Detached fragments close to the condensation height.
    wisps=np.random.default_rng(342086)
    for x,z,count,scale,h0 in fronts:
        for k in range(count+1):
            ang=wisps.uniform(-np.pi,np.pi)
            offset=wisps.uniform(180,600)*scale
            size=wisps.uniform(35,94)*scale
            plume(field,x+CIRC*.5+np.cos(ang)*offset,z+LENGTH*.5+np.sin(ang)*offset*1.4,
                  h0+wisps.uniform(-40,32),size*wisps.uniform(.55,1.03),size,size*wisps.uniform(1.05,1.91),ang,(.1,.3))
    # Rolling eddies perturb the large domes and base. Shorter waves are advected live.
    coords=np.indices(field.shape,dtype=np.float32)
    for axis,amp in enumerate([10/DH,44/D,34/D]):
        coords[axis]+=amp*coarse(rng,field.shape,(4.8,4.1,4.1))
    field=map_coordinates(field,coords,order=1,mode='grid-wrap')
    field+=coarse(rng,field.shape,(1.55,1.6,1.6))*8.1
    # Outside the domes, build an approximate distance transform for empty-space skipping.
    # Pad both periodic dimensions to keep steps continuous near the wrap.
    padded=np.pad(field < -14, ((0,0),(12,12),(12,12)), mode='wrap')
    d=distance_transform_edt(padded, sampling=[DH,D,D])[:,12:-12,12:-12]
    blend=np.clip((-field-22)/48,0,1)
    sdf=field*(1-blend)-d*blend
    # Even a small, isolated patch can condense when rolling and fine
    # displacements reinforce one another. Keep the clear-air step from
    # skipping directly over it.
    near=np.pad(sdf < -67,((0,0),(12,12),(12,12)),mode='wrap')
    safe=distance_transform_edt(near,sampling=[DH,D,D])[:,12:-12,12:-12]
    sdf=np.maximum(sdf,-67-safe)
    alt=LOW+(np.arange(H)+.5)*DH
    sdf=np.minimum(sdf,(alt[:,None,None]-699)*2)
    sdf=np.minimum(sdf,(1290-alt[:,None,None])*2)
    # Keep two-metre precision around the boundary. Coarser far from cells.
    data=np.rint((sdf+336)*.5)
    data=np.where(data<133,np.rint(data/16)*16,np.where(data<201,data,np.rint(data/4)*4))
    return np.clip(data,0,255).astype('u1')

def eddies():
    rng=np.random.default_rng(340638)
    shape=(N,N,N)
    idx=np.moveaxis(np.indices(shape,dtype='f4')+.5,0,-1)/N
    # Cellular noise develops overlapping lobes. Smooth, lower-frequency advection
    # displaces cell boundaries before the remaining octave is added.
    disp=idx.copy()
    for i in range(3):
        disp[...,i]+=coarse(rng,shape,6)*.027+coarse(rng,shape,2)*.0055
    def bubbles(freq):
        points=(np.moveaxis(np.indices((freq,)*3),0,-1)+rng.uniform(size=(freq,)*3+(3,)))/freq
        tree=cKDTree(points.reshape(-1,3),boxsize=1)
        ds=tree.query(disp,workers=4)[0]
        return normal(-ds).astype('f4')
    n=normal(.62*bubbles(6)+.37*bubbles(13)+.19*bubbles(26)+.24*coarse(rng,shape,4)+.083*coarse(rng,shape,1))
    # Linear interpolation and the second octave fill in between five-bit samples.
    return np.clip(8*np.rint((n*45+128)/8),0,255).astype('u1')

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out',type=Path,default=PUB)
    ap.add_argument('--only',choices=['banks','eddies'])
    args=ap.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    for name,fn in [('banks',formations),('eddies',eddies)]:
        if args.only and args.only!=name: continue
        a=fn()
        data=gzip.compress(a.tobytes(),compresslevel=7,mtime=0)
        (args.out/(name+'.bin')).write_bytes(data)
        print(name, a.shape, 'stored bytes',len(data))
        if name=='banks':
            print('footprint fraction',np.mean(a.max(axis=0)>168))
if __name__=='__main__':
    main()
