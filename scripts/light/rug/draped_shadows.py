"""Exercise the live shader at measured yarn elevation against real triangles."""
import argparse
import os
from pathlib import Path
import subprocess
import numpy as np
import json
import sys
from drape import Drape

source=Path(__file__).resolve().parent


def disc(axis,n):
    t=np.cross(axis,[0.,1.,0.])
    t/=np.linalg.norm(t)
    b=np.cross(axis,t)
    i=np.arange(n)+.5
    angle=2*np.pi*.61803398875*i[:,None]
    radius=np.tan(np.deg2rad(.265))*np.sqrt(i[:,None]/n)
    return axis+(np.cos(angle)*t+np.sin(angle)*b)*radius


def run(root,out):
    out.mkdir(parents=True,exist_ok=True)
    shell=['node',str(source/'silhouette.mjs'),str(out)]
    env=dict(os.environ,RUG_RISE='0')
    subprocess.run(shell,env=dict(env,RUG_GRID='',RUG_SURVEY='1'),check=True)
    d=json.loads((out/'feet.json').read_text())
    n,step,ss=d['n'],d['step'],64
    ring=np.array(d['rows']).reshape(8,5,4)
    meta=json.loads((root/'meta.json').read_text())
    chart=next(t for t in meta['charts'] if t.get('size')==[2.76,2.678])
    drape=Drape(root,chart)
    origin,u,v,up=np.array(chart['q']).reshape(4,3)
    active=[]
    axes=(np.arange(n)-n//2)*step
    x,z=np.meshgrid(axes,axes)
    packet=out/'probes.bin'
    with packet.open('wb') as target,(out/'height.bin').open('wb') as height:
        np.array([n,len(d['suns']),ss],'<u4').tofile(target)
        np.array([step],'<f4').tofile(target)
        np.array([disc(np.asarray(axis),ss) for axis in d['suns']],'<f4').tofile(target)
        for i,strips in enumerate(d['strips']):
            np.array([len(strips)],'<u4').tofile(target)
            tri=np.zeros((len(strips),15),'<f4')
            tri[:,:9]=np.array(strips).reshape(-1,9)
            tri.tofile(target)
            sites=np.zeros((n,n,6),'<f4')
            sites[:,:,0]=x+ring[i,0,0]
            sites[:,:,2]=z+ring[i,0,1]
            # One rear chair support sits near the irregular selvage.
            # Exclude the outboard square and a 10 mm textile margin.
            local=sites[:,:,:3]-origin
            valid=np.ones((n,n),dtype=bool)
            for axis in (u,v):
                span=np.linalg.norm(axis)
                offset=(local@axis)/span
                valid&=(offset>.01)&(offset<span-.01)
            active.append(valid)
            usable=sites[valid]
            assert drape.place(usable)==0
            sites[~valid,1]=.00957
            sites[~valid,4]=1.
            sites[valid]=usable
            # Undo the small separation used only in indirect transport.
            sites[:,:,1]-=.0095+.00007
            assert abs(sites[n//2,n//2,1])<.00008
            sites[:,:,1].tofile(height)
            sites.tofile(target)
    np.array(active,np.uint8).tofile(out/'valid.bin')
    binary=out/'shadow'
    cmd=[os.environ.get('CXX','c++'),'-std=c++17','-O3','-ffp-contract=off',str(source/'sole-rays.cpp'),'-o',str(binary)]
    if not os.getenv('NO_OPENMP'):cmd.append('-fopenmp')
    subprocess.run(cmd,check=True)
    subprocess.run(shell,env=dict(env,RUG_GRID='1',RUG_SURVEY=''),check=True)
    subprocess.run([str(binary.resolve()),str(packet),str(out/'visibility.bin')],check=True)
    subprocess.run([sys.executable,str(source/'compare.py'),str(out)],check=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('root',type=Path)
    p.add_argument('out',type=Path,nargs='?')
    args=p.parse_args()
    run(args.root,args.out or args.root/'rug-direct')
