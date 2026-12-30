"""Measure transfer from the active collector to the scattering volume.

Isolate path integration. Use the same dry potential, wet scale, phase
function and normalization with independently generated quadrature nodes.
Run from the project root with Python, NumPy and Node on the path.
"""
from functools import cache
import json
import subprocess
import numpy as np


def illumination():
    source = """
      import {lightRig} from './src/base/day.js';
      const {set,uniforms:u}=lightRig();
      const cases=[6.3,7.2,8.4,12,14.2,16.8,17.7].map(hour=>{
        set(hour);
        return [hour,...u.uAperture.value.toArray(),u.uExtinction.value,
                u.uMist.value,u.uTwilight.value,...u.uFlux.value.toArray()];
      });
      console.log(JSON.stringify(cases));
    """
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',source]))


@cache
def rule(n):
    t,w=np.polynomial.legendre.leggauss(n)
    return list(zip(.5*(t+1),.5*w))


def radians(s,h,z):
    r=2560-h
    return np.column_stack((np.sin(s)*r,-np.cos(s)*r,z))


def length(v):
    return np.linalg.norm(v,axis=1)


def dot(a,b):
    return (a*b).sum(1)


def rgb(x):
    return x[:,None]


def hg(g,c):
    return (1-g*g)/(4*np.pi*(1+g*g-2*g*c)**1.5)


def measure(state,n=5000):
    hour,x,y,z,extinction,mist,twilight,*radiance=state
    source=np.array([x,y-2560,z])
    rng=np.random.default_rng(int(8100*hour))
    uniform=lambda a,b:rng.uniform(a,b,n)
    def cylinder():
        return radians(uniform(-np.pi,np.pi),1+uniform(0,1)**3*2550,uniform(-10238,10238))
    eye=cylinder()
    eye[:n//4]=[0,55.6-2560,-5]
    # Points throughout the atmosphere and a denser set along the lobe.
    delta=cylinder()-eye
    d=length(source-eye)
    delta[:n//2]=(source-eye+rng.standard_normal((n,3))*rgb(d*10**uniform(-2.8,-.5)))[:n//2]
    delta*=rgb(uniform(.01,1))
    for _ in range(24):
        over=(length((eye+delta)[:,:2])>2560)|(np.abs((eye+delta)[:,2])>10240)
        if not over.any():
            break
        delta[over]*=.5
    # Clipping a near-tangent ray can stop almost at the observer.
    valid=(length((eye+delta)[:,:2])<=2560)&(np.abs((eye+delta)[:,2])<=10240)
    assert valid.all()
    axis=delta/rgb(length(delta))
    span=axis*rgb(np.minimum(length(delta),d))
    dawn=min(1.,twilight*1.223)
    def tau(a,b,count):
        start=a[:,:2]
        end=np.broadcast_to(b,a.shape)[:,:2]
        mean=(dot(start,start)+dot(start,end)+dot(end,end))/3
        dry=np.exp2(-.000166994*(1280-mean/5120))
        water=sum(w*np.exp2(.0064*np.minimum(0,length((1-t)*start+t*end)-2560))
                  for t,w in rule(count))
        return (rgb(dry)*[.584,.751,1.033]+rgb(water)*(.38+.83*mist))*rgb(length(b-a)*extinction)
    optical=tau(eye,eye+delta,6)*rgb(length(span)/length(delta))
    colour=np.array(radiance)*(1-np.array([0,.435,.749])*dawn)
    def volume(stations,count):
        phase=0
        total=0
        for t,w in rule(stations):
            p=eye+t*span
            c=dot(axis,source-p)/length(source-p)
            pdf=(.09+.09*dawn)*hg(.861,c)+(.026+.01*dawn)*hg(.951,c)
            sample=w*np.exp(-t*optical[:,1])
            transmission=np.exp(-tau(p,source,count)) if count else 1.
            phase=phase+rgb(pdf*sample)*transmission
            total+=sample
        return (1-np.exp(-optical))*colour*phase/rgb(total)
    truth=volume(32,12)
    old=volume(3,0)
    full=volume(3,6)
    four=volume(3,4)
    rel=lambda candidate,ref:np.linalg.norm(candidate-ref)/np.linalg.norm(ref)
    print(f'{hour:5.2f} | {rel(old,truth):9.4%} | {rel(full,truth):7.4%} | '
          f'{rel(four,truth):7.4%} | {rel(four,full):7.4%} | {np.abs(four-full).max():.5f}')
    assert rel(four,truth)<.012
    assert rel(four,full)<.002


if __name__=='__main__':
    print(' hour |   no path | six pts | four pts| 4 vs 6  | peak')
    for case in illumination():
        measure(case)
