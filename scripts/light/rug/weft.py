"""A periodic plain weave. Colours and shadows are evaluated separately.

The map stores two components of the exposed yarn normal and the relative
undyed pigment and cavity factor. Units inside this generator are millimetres.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter

TILE = np.array([307.2, 284.16])
ENDS, PICKS = 80, 96


def weave(resolution=768):
    rng = np.random.default_rng(31427)
    n = resolution*2
    y, x = np.mgrid[:n,:n].astype('f4')
    x = (x+.5)/n
    y = (y+.5)/n

    def fibre(cols, rows):
        grid = rng.standard_normal((rows,cols)).astype('f4')
        return map_coordinates(grid,[rows*y,cols*x],mode='grid-wrap',order=3)

    # A single cell contains one end and one pass of the shuttle.
    u = x*ENDS + .374*fibre(5,7) + .081*fibre(34,13) + .044*fibre(102,18)
    v = y*PICKS + .325*fibre(5,5) + .094*fibre(16,42) + .045*fibre(23,91)
    r, t = np.rint(u), np.rint(v)
    a, b = u-r, v-t
    warp = rng.standard_normal(ENDS).astype('f4')[r.astype(int)%ENDS]
    weft = rng.standard_normal(PICKS).astype('f4')[t.astype(int)%PICKS]
    warp_bulk = warp*.038 + .093*fibre(98,33)
    weft_bulk = weft*.048 + .097*fibre(36,165)
    # Squashed elliptical sections, slightly plumper where the weft
    # emerges between neighbouring cotton warps.
    def arch(d):
        return np.sqrt(np.maximum(.0,1.-np.abs(d)**1.7))

    first = np.cos(np.pi*(u+t))
    second = -np.cos(np.pi*(v+r))
    top = .531*first + (.923+weft_bulk)*arch(b/np.clip(.567+weft_bulk*.38,.42,.69))
    bottom = .625*second + (.613+warp_bulk)*arch(a/np.clip(.344+warp_bulk*.32,.23,.46))
    # Interstice between adjacent strands, then the loose cover of fibres.
    across = np.clip(.5+(top-bottom)/.128,0,1)
    bridge = np.maximum(top,bottom)
    slub = across*fibre(55,303)+(1-across)*fibre(246,41)
    hair = rng.standard_normal(x.shape).astype('f4')
    roll = across*np.cos(22.16*u+29.29*b)+(.999-across)*np.cos(19.31*v-34.806*a)
    cover = .109*slub+.059*hair+.047*roll
    height = gaussian_filter(bridge+cover,.97,mode='wrap')
    # Central differences in the texture frame, with +v pointing toward
    # the top of the stored image. The web texture uses the same convention.
    dx = (np.roll(height,1,1)-np.roll(height,-1,1))*(.5*n/TILE[0])
    dy = (np.roll(height,-1,0)-np.roll(height,1,0))*(.5*n/TILE[1])
    inv = 1/np.sqrt(1+dx*dx+dy*dy)
    # The interstice receives less of the surrounding hemisphere. There
    # is no preferred light direction or specular flash in the colour.
    visible = np.clip(.74+.321*bridge,.47,1.)
    pigment = 1+.068*fibre(17,16)+.116*slub+.074*roll+.077*hair
    pigment += across*.067*weft+(1-across)*(.127*warp-.235)
    pigment = np.maximum(.31,pigment)*visible
    packed = np.stack([.5+.5*dx*inv,.5+.5*dy*inv,.537*pigment/pigment.mean()],2)
    low = packed.reshape(resolution,2,resolution,2,3).mean(axis=(1,3))
    p8 = np.uint8(np.clip(np.rint(low*255),0,255))
    return Image.fromarray(p8)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    root = Path(__file__).resolve().parents[3]
    parser.add_argument('--out',type=Path,default=root/'public/loom')
    out=parser.parse_args().out
    out.mkdir(exist_ok=True,parents=True)
    path=out/'oat.jpg'
    image = weave()
    image.save(path,quality=78,subsampling=0,optimize=True)
    pixels=np.asarray(Image.open(path))/255.
    print(path,path.stat().st_size,'bytes')
    print('Stored means',pixels.mean(axis=(0,1)).round(5))
    print('Stored variation',pixels.std(axis=(0,1)).round(5))
