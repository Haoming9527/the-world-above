"""Tabulate one periodic travelling capillary-gravity packet and its derivatives.

Keep only integer wavevectors satisfying omega(k) ~= v dot k on the measured
184 mm flat. This makes it possible to evolve every mode by advecting one
periodic chart in the shader, including the analytic surface Hessian.
"""
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[2] / 'public' / 'lido'
n = 256
size = 2.614
v = .381
rng = np.random.default_rng(6159)
x,z = np.meshgrid(*(2*[np.fft.fftfreq(n,size/n)*2*np.pi]))
k=np.hypot(x,z)
dispersion=np.sqrt((9.80665*k+.000072*k**3)*np.tanh(k*.184))
band=(k>56)&(k<165)&(np.abs(dispersion-v*x)<.436)
weights=np.exp(-.5*((k-101)/29)**2)/np.maximum(k,1)
basis=np.fft.fft2(rng.standard_normal((n,n)))*band*weights
h=np.fft.ifft2(basis).real
basis*=.000239/h.std()
def derive(kernel):
    return np.fft.ifft2(kernel*basis).real
h,x1,z1,xx,zz,xz=[derive(kernel) for kernel in (1,1j*x,1j*z,-x*x,-z*z,-x*z)]
# Keep derivatives in independent bytes. Chroma subsampling here would
# filter the mixed partials of the optical transfer matrix.
charts = [
    ('crest', [x1,z1,0*h], [.148,.084,1.]),
    ('lens', [xx,xz,zz], [12.8,7.8,5.5])
]
if __name__ == '__main__':
    print('modes',band.sum(),'RMS mm',h.std()*1000,'slope',np.hypot(x1.std(),z1.std()),'curvature',xx.std(),xz.std(),zz.std())
    for name,fields,scales in charts:
        img=Image.fromarray(np.clip((np.stack(fields,axis=-1)/scales+.5)*255+.5,0,255).astype('uint8'))
        output=root/(name+'.webp')
        img.save(output,quality=96,method=6,lossless=True)
        print(output.name,output.stat().st_size)
