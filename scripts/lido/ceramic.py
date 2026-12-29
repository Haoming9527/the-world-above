"""Immersed mosaic + larger crackle-glazed relief tile. Distances in mm."""
from pathlib import Path
import cv2 as cv, numpy as np
from PIL import Image
root = Path(__file__).resolve().parents[2] / 'public'
dest = root / 'lido'
dest.mkdir(exist_ok=True)
rng = np.random.default_rng(6118)
n, dim = 16, 1024
side, period = dim // n, 108
scale = period / side
def noise(g):
    v = rng.standard_normal((g, g))
    a = np.arange(dim, dtype=np.float32) * g / dim
    x, y = np.meshgrid(a, a)
    b = cv.remap(v, x, y, cv.INTER_CUBIC, borderMode=cv.BORDER_WRAP)
    return b / b.std()
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)
def save(array,suffix,q):
    path = dest / ('faience-'+suffix+'.webp')
    im = Image.fromarray(np.clip(array*255+.5,0,255).astype('uint8'))
    im.save(path, quality=q, method=6)
    print(path,path.stat().st_size)
    return np.asarray(Image.open(path))/255
y,x = (np.indices((dim, dim))+.5)
dx = (x%side-side*.5)*scale
dy = (y%side-side*.5)*scale
ix,iy=x.astype(int)//side,y.astype(int)//side
def stamp():
    return rng.standard_normal((n,n))[iy,ix]
# Firing warp, displaced clay arris and chipped inclusions
salt = noise(433)
old = smooth(1.54,3.4,.83*noise(87)+.41*noise(241)+.21*salt)
border = .5*period-np.maximum(abs(dx)+.35*noise(58),abs(dy)+.32*noise(68))
border -= .19*salt+1.34*old
grout = 1-smooth(.51,2.72,border)
chamfer = smooth(.87,5.58,border)
rounding = (1-(dx/54)**2)*(1-(dy/54)**2)
grain = np.array(Image.open(root/'surfaces/plaster-c.webp').resize((dim,dim)).convert('L'))/255
grain = (grain-grain.mean())/grain.std()
tilt = (dx*stamp()+dy*stamp())*.0075
height = ((2.19+tilt+.4*stamp()+.16*noise(33)+.58*rounding)*chamfer +
          .037*grain+.036*noise(106)+.009*salt-.233*old)
hx,hy=[(np.roll(height,-1,a)-np.roll(height,1,a))/(2*scale) for a in (1,0)]
normal = np.stack([-hx,hy,np.ones_like(hx)],axis=-1)
normal = normal/np.linalg.norm(normal,axis=2, keepdims=True)
alb = (.874 + .039*stamp()+.012*grain+.013*noise(41)+.013*noise(131)-.048*old
       -.048*(1-chamfer))*(1-.21*grout)
roughness = .317+.044*stamp()+.029*grain+.022*salt+.087*(1-chamfer)+.166*old+.54*grout
c=save(alb,'c',79)
save(.5+.5*normal,'n',76)
save(roughness,'r',68)
print('mean dry tile',np.mean(((c+.055)/1.055)**2.4))
