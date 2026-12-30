"""Independent checks of the apartment's compact solar fit."""
import numpy as np

from reduction import expand,fold,reduce_tile
from proof import pull


def transpose():
    rng=np.random.default_rng(131)
    for h,w in [(2,1),(1,1),(30,46),(17,13)]:
        a=rng.random((h,w,12),dtype='f')
        x=expand(a)
        e=rng.normal(size=x.shape).astype('f')
        exact=np.sum(x*e,dtype='f8')
        reverse=np.sum(a*fold(e),dtype='f8')
        np.testing.assert_allclose(exact,reverse,atol=2e-5,rtol=1e-6)
        y=np.pad(a,((1,1),(1,1),(0,0)),'edge')
        np.testing.assert_allclose(x,pull(y,2,2,2*w,2*h,True),rtol=1e-6,atol=1e-7)


def protection():
    rng=np.random.default_rng(4178)
    for w in [1,2,3,4,9,18]:
        for h in [1,2,6,13]:
            for x in [11,12]:
                for y in [11,12]:
                    dest=np.zeros((24,24,12),np.uint8)
                    a=rng.random((h,w,12),dtype='f')
                    reduce_tile(dest,x,y,a,3)
                    reference=pull(dest,x,y,w,h,True)
                    for dx,dy in [(0,-7),(0,h+6),(-7,0),(w+6,0)]:
                        reduce_tile(dest,x+dx,y+dy,np.ones((1,1,12),'f'),3)
                    np.testing.assert_array_equal(reference,pull(dest,x,y,w,h,True))
                    for signal in [0.,.01,.3,1.]:
                        a[:]=signal
                        reduce_tile(dest,x,y,a,3)
                        expected=round(np.sqrt(signal)*255)
                        np.testing.assert_allclose(pull(dest,x,y,w,h,True),expected,atol=1.)
    print('Bilinear filter, adjoint, borders, constant fields and all four alignments passed')


if __name__=='__main__':
    transpose()
    protection()
