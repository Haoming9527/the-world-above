"""Check the maps the browser consumes and the refracted-bed approximation."""
from pathlib import Path
import runpy
import numpy as np
from PIL import Image

folder=Path(__file__).resolve().parent
root=folder.parents[1]/'public/lido'
packet=runpy.run_path(str(folder/'wave.py'))
def chart(name,mode='RGB'):
    with Image.open(root/(name+'.webp')) as im:
        return np.array(im.convert(mode),dtype=np.float64)/255
size=sum(f.stat().st_size for f in root.glob('*.webp'))
assert size<=1_650_000, size
print(size,'bytes')
# Compare pigment reflectance in the packing used by MeshStandardMaterial.
colors=chart('faience-c','L')
r=chart('faience-r','L')
factor=((colors+.055)/1.055)**2.4
normal=2*chart('faience-n')-1
nlen=np.linalg.norm(normal,axis=2)
v,u=np.indices(r.shape)
edge=np.minimum.reduce([u%64,v%64,63-u%64,63-v%64])
joint=np.median(r[edge<1])
glaze=np.median(r[edge>=8])
assert abs(factor.mean()-.714)<.004
assert joint>glaze+.29
assert np.quantile(nlen,.995)<1.17 and np.quantile(nlen,.005)>.81
assert normal[:,:,2].min()>.31
print('tile reflectance %.6f, joint %.4f, glaze %.4f'%(factor.mean(),joint,glaze))
# A derivative must remain correlated to the same displacement packet
# after conversion. This catches WebP chroma subsampling or swizzles.
for name,fields,scales in packet['charts']:
    reference=np.stack(fields,axis=-1)
    decoded=(chart(name)-.5)*scales
    sigma=reference.std((0,1))
    sigma[sigma==0]=np.inf
    relative=np.sqrt(np.mean((decoded-reference)**2,(0,1)))/sigma
    print(name,'relative RMS per derivative',relative)
    assert relative.max()<.01
band=packet['band']
residual=np.abs(packet['dispersion']-packet['v']*packet['x'])[band]
assert band.sum()==164 and residual.max()<.436
print(band.sum(),'modes, worst angular frequency deviation %.5f rad/s'%residual.max())
# Check the same two Newton updates as traceBed in bath.js, including the
# toe and the last 54 mm tessera. Reference is a bracketed root independent
# of the slope function used by the shader.
rng=np.random.default_rng(6317)
N=125_000
radii=np.array([10.8,14.4])
wet=1-.033*.326/.217
ramp=.217/.326
theta=rng.random(N)*2*np.pi
rho=wet*np.sqrt(rng.random(N))
rho[:N//3]=.674+rng.uniform(-.026,.026,N//3)
rho[-N//3:]=wet-rng.uniform(.0,.007,len(rho[-N//3:]))
p=np.stack([np.sin(theta),np.cos(theta)],1)*radii*rho[:,None]
aim=rng.random(N)*2*np.pi
incidence=rng.uniform(0.,np.deg2rad(89.999),N)
sine=np.sin(incidence)/1.333
travel=np.stack([np.cos(aim),np.sin(aim)],1)*sine[:,None]
down=np.sqrt(1-sine*sine)
def norm(x): return np.sqrt((x*x).sum(1))
def bed(q): return .184-ramp*np.maximum(0,norm(q/radii)-.674)
a=np.zeros(N);b=np.full(N,.39)
for j in range(34):
    x=(a+b)*.5
    up=bed(p+travel*x[:,None])>x*down
    a=np.where(up,x,a)
    b=np.where(up,b,x)
t=np.maximum(0,bed(p)/down)
for i in range(2):
    q=p+t[:,None]*travel
    r=norm(q/radii)
    grad=q*ramp/(radii**2*r[:,None])
    grad[r<.674]=0.
    t+=(bed(q)-t*down)/(down+(grad*travel).sum(1))
error=abs(np.maximum(0,t)-(a+b)*.5)
assert np.isfinite(error).all() and error.max()<.000001
assert abs(((1.333-1)/(1.333+1))**2-.0204)<.0001
print(N,'refracted-bed distances, peak error %.9f mm'%(1000*error.max()))
