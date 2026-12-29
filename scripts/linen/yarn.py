"""The long flax bundles occasionally widen into slubs along warp and weft.

The shared fine linen weave supplies the individual crossing threads. This
lower-frequency tile controls the variation in fibre content and openness.
"""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

def fibre(path):
    n=640
    rng=np.random.default_rng(72467101)
    def streaks(sigma):
        a=rng.standard_normal((n,n)).astype(np.float32)
        y=gaussian_filter(a,sigma,mode='wrap')
        return y/y.std()
    def knots(length,count):
        start=rng.integers(n,size=(2,count))
        w=rng.uniform(.2,.96,size=count)
        densities=np.zeros((n,n),np.float32)
        densities[start[0],start[1]]=w
        d=gaussian_filter(densities,(length,.5),mode='wrap')
        return (d-d.mean())/d.std()
    # Slightly coarser warp yarns and longer, narrow tufts. Keep most
    # crosswise picks finer and avoid coherent bands in the backlight.
    a=streaks((26,.49))*.48+streaks((.37,8.4))*.23
    a+=streaks((8,.82))*.23+streaks((.48,4.6))*.12
    a+=streaks((24,4.7))*.17+streaks((2.4,17))*.084
    a+=.52*knots(6.7,2487)+.28*knots(5.2,1121).T
    a+=.26*knots(17,455)+.16*knots(12.1,647).T
    a+=.25*streaks((.22,.2))
    # Keep the swatch mean close to middle grey, even under low-pass filtering.
    w=126.+np.clip(52.*a,-118.,125.)
    Image.fromarray(np.rint(w).astype(np.uint8)).save(path/'slubs.webp',quality=91,method=6)

