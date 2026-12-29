"""Directional optical checks, paired contact paths and local air correction."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess

import numpy as np


def read(path):
    return json.loads(path.read_text())


def run(root, exe):
    meta=read(root/'meta.json')
    settings=read(root/'settings.json')
    survey=read(root/'measurement.json')
    assert survey['maxError'] < 5e-7 and len(survey['report']) == 7
    data=np.memmap(root/'tri.bin','<f4','r').reshape(-1,15)
    samples=np.memmap(root/'samples.bin','<f4','r').reshape(-1,6)
    response=np.memmap(root/'response.bin','<f4','r').reshape(-1,18)
    assert len(samples)==len(response) and len(data)==meta['total']
    assert np.isfinite(data).all() and np.isfinite(response).all()
    assert response.min()>=0 and np.min(data[:,9:])>=0 and np.max(data[:,9:12])<=1
    start=meta['fixtures'][0]['start']
    assert sum(e['count'] for e in meta['fixtures'])==len(data)-start
    shell=data[:start]
    shell.tofile(root/'shell.bin')
    old=np.fromfile(root/'old.bin','<f4').reshape(-1,15)
    np.concatenate((shell,old)).tofile(root/'legacy.bin')
    bare=data[start:].copy()
    bare[:,9:]=0
    bare.tofile(root/'black.bin')
    portal=['--portal','-3.85','0.055','3.85','2.692','-3.786']
    for sun in meta['suns']:
        portal+=['--sun',*map(str,sun)]

    def trace(geometry,name,sites,spp,depth,unit=False):
        points=root/(name+'.pts')
        output=root/(name+'.lit')
        np.asarray(sites,dtype='<f4').tofile(points)
        flags=['--sky','1','1','1'] if unit else portal
        if os.getenv('VESSEL_CPU')=='1':
            flags+=['--cpu']
        args=[str(exe),str(root/(geometry+'.bin')),str(points),str(output),
              '--spp',str(spp),'--bounces',str(depth),'--batch','8388608',*flags]
        subprocess.run(args,check=True)
        return np.fromfile(output,'<f4').reshape(len(sites),9 if unit else 18)

    # White radiance from every direction, black fixture geometry and no
    # other surfaces. Missing power is exactly projected angular coverage.
    optical=survey['witnesses']
    measured=1-trace('black','optical',[q['p']+q['n'] for q in optical],65536,0,True)[:,0]
    target=np.array([q['blocked'] for q in optical])
    residual=np.abs(measured-target)
    peak=float(residual.max())
    print('Maximum projected-area error',peak,flush=True)
    assert peak<.0035,(peak,optical[int(residual.argmax())])
    for i,q in enumerate(optical):
        q['measured']=float(measured[i])
        if q['direction']=='towards':
            assert q['measured']>measured[i+1]+.07
        elif q['direction']=='up' and q['near']=='near':
            assert q['measured']>measured[i+3]+.025

    # The moving shader offsets its field query by 15 cm. The plant packer
    # has already measured self-occlusion to 35.5 cm. Solve these grid rows
    # against the same room with just the fixed plant geometry omitted.
    knots=survey['air']
    ids=np.array([row['i']+j for row in knots for j in range(6)])
    blend=np.repeat([row['weight'] for row in knots],6)
    first=meta['totalPixels']+meta['vertexCount']
    assert ids.min()>=first and len(np.unique(ids))==len(ids)
    replacement=trace('shell','knots',samples[ids],settings['samples'],settings['bounces'])
    out=root/'corrected'
    out.mkdir(exist_ok=True)
    for f in ['meta.json','settings.json','response.bin']:
        shutil.copyfile(root/f,out/f)
    result=np.memmap(out/'response.bin','<f4','r+').reshape(-1,18)
    result[ids]=response[ids]+blend[:,None]*(replacement-response[ids])
    result.flush()
    assert np.array_equal(result[:first],response[:first])
    for row in knots:
        i=row['i']
        row['before']=float(response[i:i+6,:3].mean())
        row['after']=float(result[i:i+6,:3].mean())
        if row['enclosed']:
            assert row['after']>row['before']
    print('Air correction',len(knots),'knots',sum(q['enclosed'] for q in knots),'inside',flush=True)

    # Same directional samples for all three rooms. This separates changing
    # the shape of an existing pot from adding previously omitted trays.
    sites=[]
    rings={}
    for name,item in survey['report'].items():
        tray=name in ('herbs','flower')
        shelf=name=='succulent'
        x,_,z=item['anchor']
        half=item['width'] if tray or shelf else item['depth']
        distances=[.004,.013,.022,.036] if tray else ([.004,.013,.034,.064] if shelf else [.004,.013,.024,.038,.065,.090,.148,.25])
        for d in distances:
            begin=len(sites)
            for j in range(32):
                if tray:
                    u=x-np.sign(x)*(half+d)
                    v=z+.54*(j-15.5)/16
                else:
                    angle=2*np.pi*(j+.5)/32
                    u=x+np.sin(angle)*(half+d)
                    v=z+np.cos(angle)*(half+d)
                sites.append([u,item['supportY'],v,0.,1.,0.])
            rings[(name,d)]=slice(begin,len(sites))
    spp=int(os.getenv('CONTACT_SPP','8192'))
    radiance={geo:trace(geo,'contact-'+geo,sites,spp,settings['bounces'])
              for geo in ['shell','legacy','tri']}
    for name,r in survey['report'].items():
        table={}
        for (fixture,d),sl in rings.items():
            if fixture!=name:
                continue
            row={}
            for key,vector in radiance.items():
                y=vector[sl].reshape(-1,6,3)@np.array([.2126,.7152,.0722])
                row[key]=y.mean(0).tolist()
            row['escape']=row['tri'][0]/row['shell'][0]
            row['oldEscape']=row['legacy'][0]/row['shell'][0]
            table[round(1000*d)]=row
        r['rings']=table
        print(name,'sky fraction:',[(k,round(v['oldEscape'],3),round(v['escape'],3)) for k,v in table.items()])
        # A bright shelf cup scatters considerably more sky light than
        # red earthenware. Compare actual falloff from each measured foot.
        assert table[4]['escape']<.85
        assert table[4]['escape']<table[13]['escape']<table[max(table)]['escape']
    report=dict(survey,peak=peak,contactSpp=spp,static=first)
    (root/'contact.json').write_text(json.dumps(report,indent=2))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('directory',type=Path)
    p.add_argument('executable',type=Path)
    a=p.parse_args()
    run(a.directory,a.executable.resolve())
