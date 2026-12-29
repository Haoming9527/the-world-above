"""Axisymmetric elastic modes of the salvaged ferry bell in the Moon Room.

Run from any directory after installing the project's Node dependencies.
The visual model owns the cavity, outer profile and clapper kinematics.
"""
from pathlib import Path
import json
import subprocess

import numpy as np
from scipy import sparse, special
from scipy.sparse.linalg import eigsh

from commute import noise, time
from dsp import SR, band, fade, unit


# Copper Development Association C85300, with an assumed Poisson ratio.
DENSITY = .308 * .45359237 / .0254**3
YOUNG = 15000 * 6894757.293
POISSON = .34
SOUND = np.sqrt(1.4 * 287.05 * 295.15)


def shape():
    code = """
import {cavity,shell,angleLimit,pivot,shaft,hammer} from './src/seedgarden/hammer.js'
console.log(JSON.stringify({cavity,shell,angleLimit,pivot,shaft,hammer}))
"""
    raw = subprocess.check_output(['node','--input-type=module','-e',code],
                                  cwd=Path(__file__).resolve().parents[2])
    return json.loads(raw)


def section(model, layers, step):
    """Meridional body-fitted quads extending up to the crown fixing."""
    cavity = np.array(model['cavity'])
    outside = np.array(model['shell'][1:18])
    mount = .0065
    outside[-1,0] = mount
    # Match the light lip, reinforcing bead, bow, throat and closed crown.
    # The abscissa indexes segments in the inner wall from the lip upward.
    stations = np.array([0,.25,.68,1.45,2,2.76,3,3.09,4,5,6,7,8,9,9.26,9.36,
                         10-mount/cavity[-2,0]])
    knots = np.unique(np.r_[np.arange(10),stations])
    def trace(curve,t):
        return np.column_stack([np.interp(knots,t,line) for line in curve.T])
    inside = trace(cavity,np.arange(len(cavity)))
    outer = trace(outside,stations)
    lengths = np.maximum(np.linalg.norm(np.diff(inside,axis=0),axis=1),
                         np.linalg.norm(np.diff(outer,axis=0),axis=1))
    rows = np.r_[0,np.cumsum(np.ceil(lengths/step).astype(int))]
    along = np.arange(rows[-1]+1)
    fractions = np.linspace(0,1,layers+1)[None,:,None]
    def refine(line):
        return np.column_stack([np.interp(along,rows,coord) for coord in line.T])
    points = refine(inside)[:,None,:]*(1-fractions) + refine(outer)[:,None,:]*fractions
    ids = np.arange(points.size//2).reshape(points.shape[:2])
    a = ids[:-1,:-1].ravel()
    faces = np.column_stack((a,a+1,a+layers+2,a+layers+1))
    return points, faces


def contact(model,grid):
    angle = model['angleLimit']
    centre = np.array([model['shaft']*np.sin(angle),
                       model['pivot']-model['shaft']*np.cos(angle)])
    origin = grid[:-1,0]
    side = grid[1:,0]-origin
    alpha = np.clip(np.sum((centre-origin)*side,axis=1)/np.sum(side**2,axis=1),0,1)
    line = origin + side*alpha[:,None] - centre
    index = np.argmin(np.sum(line**2,axis=1))
    vector = line[index]
    radius = np.linalg.norm(vector)
    if abs(radius-model['hammer'])>.000001:
        raise ValueError('Clapper does not touch the profile')
    return index,alpha[index],vector/radius,centre+vector


def matrices(grid,faces):
    nodes = grid.reshape(-1,2)
    corners = nodes[faces]
    data = []
    mass = np.zeros((len(faces),12,12))
    volume = 0
    # Full integration at all four Gauss points. Each circumferential
    # order has a cosine pair and a sine partner of equal energy.
    x=np.array([-1,1,1,-1])
    y=np.array([-1,-1,1,1])
    for u in [-1/np.sqrt(3),1/np.sqrt(3)]:
        for v in [-1/np.sqrt(3),1/np.sqrt(3)]:
            N=(1+x*u)*(1+y*v)/4
            dN=np.vstack([x*(1+y*v),y*(1+x*u)])/4
            jac=dN@corners
            det=np.linalg.det(jac)
            if np.any(det<=0):
                raise ValueError('Inverted bell element')
            dr,dz=np.moveaxis(np.linalg.inv(jac)@dN,1,0)
            radius=corners[:,:,0]@N
            W=np.pi*radius*det
            volume+=2*W.sum()
            mass+=np.kron(np.outer(N,N),np.eye(3))[None,...]*W[:,None,None]*DENSITY
            data.append((W,dr,dz,N/radius[:,None]))
    dof=(faces[:,:,None]*3+np.arange(3)).reshape(-1,12)
    i=np.repeat(dof,12,axis=1).ravel()
    j=np.tile(dof,(1,12)).ravel()
    free=nodes.shape[0]*3-grid.shape[1]*3
    def matrix(A):
        m=sparse.coo_matrix((A.ravel(),(i,j))).tocsr()
        return m[:free,:free]
    mu=YOUNG/(2*(1+POISSON))
    lam=YOUNG*POISSON/((1+POISSON)*(1-2*POISSON))
    C=np.diag([2*mu]*3+[mu]*3)
    C[:3,:3]+=lam
    def stiffness(n):
        # Displacements in cylindrical coordinates are
        # (u cos(n θ), v sin(n θ), w cos(n θ)). Engineering shear strains
        # follow rows three to five of the strain-displacement matrix.
        K=np.zeros_like(mass)
        B=np.zeros((len(faces),6,12))
        for W,dr,dz,hoop in data:
            B[:,0,0::3]=dr
            B[:,1,0::3]=hoop
            B[:,1,1::3]=n*hoop
            B[:,2,2::3]=dz
            B[:,3,0::3]=-n*hoop
            B[:,3,1::3]=dr-hoop
            B[:,4,1::3]=dz
            B[:,4,2::3]=-n*hoop
            B[:,5,0::3]=dz
            B[:,5,2::3]=dr
            K+=(B.transpose(0,2,1)@C@B)*W[:,None,None]
        return matrix(K)
    return stiffness,matrix(mass),volume*DENSITY


def coupling(freq,order,grid,U,hit):
    """Normal impulse coupling times a directional radiation estimate."""
    row,alpha,normal,point=hit
    strength=abs(((1-alpha)*U[row,0]+alpha*U[row+1,0])[[0,2]]@normal)
    # Integrate the outer wall velocity against the far-field phase.
    # The angular integral is the Bessel function of the corresponding
    # azimuthal order. Average over a small range of head elevations.
    face=grid[:,-1]
    dr,dz=np.diff(face,axis=0).T
    r,z=.5*(face[1:]+face[:-1]).T
    u,_,w=.5*(U[:-1,-1]+U[1:,-1]).T
    projected=(u*dz-w*dr)*r
    k=2*np.pi*freq/SOUND
    c=np.linspace(-.71,.61,12)[:,None]
    tilt=special.jv(order,k*r*np.sqrt(1-c*c))*np.exp(1j*k*z*c)
    outward=np.sqrt(np.mean(np.abs(tilt@projected)**2))*k
    return strength,outward


def modes(model,layers=5,step=.0011):
    grid,faces=section(model,layers,step)
    hit=contact(model,grid)
    stiffness,M,mass=matrices(grid,faces)
    rows=[]
    for order in range(1,13):
        K=stiffness(order)
        # A fixed initial vector and rounded results keep the render stable.
        values,vectors=eigsh(K,k=9,M=M,sigma=0.,which='LM',tol=1.e-10,
                             v0=np.sin(np.arange(K.shape[0])*.7231+.7))
        if np.min(values)<=0:
            raise ValueError('Unstable mesh')
        for rank,(value,vec) in enumerate(zip(values,vectors.T)):
            freq=np.sqrt(value)/(2*np.pi)
            if freq>14100:
                continue
            shape=np.zeros(grid.shape[:2]+(3,))
            shape[:-1]=vec.reshape(shape[:-1].shape)
            attack,sound=coupling(freq,order,grid,shape,hit)
            rows.append((round(float(freq),3),order,rank,round(float(attack),6),
                         round(float(sound),6)))
    return sorted(rows),mass,hit[-1]


def impulse(radius,speed=.52):
    # Hertz sphere on a locally flat brass surface. The estimate neglects
    # creep of the support and deformation of the thin wall during contact.
    m=4/3*np.pi*radius**3 * 7860
    modulus=1/((1-POISSON**2)/YOUNG+(1-.29**2)/197e9)
    depth=(15*m*speed*speed/(16*np.sqrt(radius)*modulus))**.4
    duration=2.943*depth/speed
    t=(np.arange(192)+.5)/192
    weight=np.sin(np.pi*t)**1.5
    return lambda f: abs(np.cos(2*np.pi*f*duration*(t-.5))@weight)/weight.sum(),duration


def strike(rows,model,variant):
    """One impulse only. Paired casting modes have unequal radiation loss."""
    pulse,duration=impulse(model['hammer'])
    t=time(3.969)
    rng=np.random.default_rng(524466)
    wave=np.zeros_like(t)
    azimuth=.071 if variant else -.039
    for freq,order,rank,strength,output in rows:
        if freq>12600:
            continue
        # Small pair splitting from circumferential variation in wall
        # thickness, with a fixed orientation relative to the clapper.
        split=rng.uniform(.00091,.00381)
        axis=rng.uniform(.19,1.18)+order*azimuth
        if order==2 and not rank:
            axis+=.103
        delay=rng.uniform(0,duration)
        phase=rng.uniform(-.96,.96)
        # Finite clapper support and a compliant sound bow soften rapid
        # force changes beyond the rigid half-space approximation.
        drive=strength*output*pulse(freq)/(1+(freq/1710)**2)**.933
        # The mount damps the rocking mode. Higher radiating modes lose
        # energy faster. The loss factor for brass is a voicing assumption.
        support=13.21 if order==1 and rank==0 else .367+.063*rank
        loss=np.pi*freq/1860 + support + 1.188*SOUND*np.pi*.25*output**2
        for sign,level in [(-1,np.cos(axis)**2),(1,np.sin(axis)**2)]:
            rate=2*np.pi*freq*(1+sign*split*.5)
            envelope=np.exp(-t*loss*(1+.073*sign))
            wave+=drive*level*envelope*np.sin((t-delay)*rate+phase+sign*.612)
    random=np.random.default_rng(60112+variant)
    # A very short surface rasp shares the attack, then the shell rings
    # freely. The rope and clapper never produce a second hit in this clip.
    voice=unit(band(wave,119,12140))
    voice+=.397*noise(random,len(t)/SR,570,4610)*np.exp(-t/.008)
    return fade(voice,.0057,.295)


def salvage(bank):
    model=shape()
    rows,mass,point=modes(model,layers=11,step=.00052)
    for index in range(2):
        bank.add('brass'+str(index),strike(rows,model,index),attack=.001,release=.118)


def validate():
    model=shape()
    coarse,m0,_=modes(model,layers=8,step=.0007)
    fine,m1,point=modes(model,layers=11,step=.00052)
    assert abs(m0-m1)<1.e-7
    match={(order,k):f for f,order,k,*_ in coarse}
    delta=np.array([abs(match[order,k]/f-1) for f,order,k,*_ in fine if f<5000])
    assert delta.max()<.005
    print('Bell mass kg',round(m1,4),'impact r,z',point)
    print('Maximum fractional frequency change below 5 kHz',float(delta.max()))
    return fine


if __name__=='__main__':
    geometry=shape()
    spectrum=validate()
    pulse,duration=impulse(geometry['hammer'])
    print('Hertz contact duration',duration)
    for hz,n,k,strength,output in spectrum:
        print(f'{hz:10.3f} {n:2d} {k:2d} force {strength:7.4f}  surface {output:8.5f}  total {strength*output*pulse(hz):.5f}')
