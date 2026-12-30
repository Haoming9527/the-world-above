"""Limit the contrast loss of fractional chart edges on the compact grid."""
import numpy as np


def box(x,y,source,pad):
    h,w=source.shape[:2]
    assert pad>=3 and x>=pad and y>=pad
    left=(x-pad)&~1
    top=(y-pad)&~1
    right=(x+w+pad+1)&~1
    bottom=(y+h+pad+1)&~1
    region=np.pad(source,((y-top,bottom-h-y),(x-left,right-w-x),(0,0)),'edge')
    scale=(region[0::2,0::2]+region[1::2,0::2]+region[0::2,1::2]+region[1::2,1::2])*.25
    return left,top,scale


def expand(a):
    # Bilinear magnification by two. Output index (2j) lies a quarter of
    # a low-resolution texel to the left of sample j, by construction.
    h,w,c=a.shape
    u=np.empty((h,2*w,c),'f')
    u[:,0::2]=u[:,1::2]=a
    d=.25*(a[:,1:]-a[:,:-1])
    u[:,1:-1:2]+=d
    u[:,2::2]-=d
    v=np.empty((2*h,2*w,c),'f')
    v[0::2]=v[1::2]=u
    d=.25*(u[1:]-u[:-1])
    v[1:-1:2]+=d
    v[2::2]-=d
    return v


def fold(e):
    # Exact transpose of the bilinear gather in expand.
    x=e[::2]+e[1::2]
    d=.25*(e[1:-1:2]-e[2::2])
    x[1:]+=d
    x[:-1]-=d
    y=x[:,::2]+x[:,1::2]
    d=.25*(x[:,1:-1:2]-x[:,2::2])
    y[:,1:]+=d
    y[:,:-1]-=d
    return y


def reduce_tile(destination,x,y,source,pad,steps=5):
    left,top,scale=box(x,y,source,pad)
    h,w=source.shape[:2]
    a,b=y-top,x-left
    view=(slice(a,a+h),slice(b,b+w))
    # Start with area-averaged incident light. Bound the correction by
    # the nonnegative, nonsaturating range of the transfer encoding.
    start=np.sqrt(scale)
    small=start.copy()
    error=np.zeros((2*len(scale),2*scale.shape[1],scale.shape[-1]),'f')
    mass=np.zeros_like(error)
    # Minimise squared error after the actual bilinear lookup and square.
    # Diagonal scaling is the row sum of the Gauss–Newton approximation.
    # A small penalty keeps poorly observed edge values near their start.
    for _ in range(steps):
        pred=expand(small)[view]
        error[view]=(source-pred*pred)*pred
        mass[view]=2.*pred*pred
        change=fold(error)/(fold(mass)+.00001)
        small+=.84*(change+.025*(start-small))
        np.clip(small,0.,1.,out=small)
    pred=expand(small)[view]
    gain=np.sqrt((source.sum(axis=(0,1))+.00001)/((pred*pred).sum(axis=(0,1))+.00001))
    small*=np.clip(gain,.97,1.03)
    sy,sx=top//2,left//2
    block=destination[sy:sy+len(small),sx:sx+small.shape[1]]
    block[:]=np.clip(small*255+.5,0,255).astype(np.uint8)
