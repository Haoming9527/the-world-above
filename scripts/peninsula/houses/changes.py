"""Compare a lit district against a later street or tower revision.

Use two snapshots from HOUSES=1. Only the first needs a full optical solve.
The same housing receivers and identical random directions are retraced in
each snapshot. Direct solar light has its own live shadow map in the app.
"""
import argparse
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

from pack import GREY

RADIUS=2560.


def local_frame(s,z):
    t=s/RADIUS
    c,v=np.cos(t),np.sin(t)
    return np.array([RADIUS*v,RADIUS*(1-c),z]),np.array([[c,-v,0],[v,c,0],[0,0,1]])


def inside_beam(position,direction,lo,hi):
    # Clip each outward shadow ray against the tangent box of the tower.
    lower=lo-position
    upper=hi-position
    parallel=np.abs(direction)<1e-12
    valid=~np.any(parallel&((lower>0)|(upper<0)),axis=1)
    reciprocal=1/np.where(parallel,1,direction)
    a=lower*reciprocal
    b=upper*reciprocal
    start=np.max(np.where(parallel,-np.inf,np.minimum(a,b)),axis=1)
    end=np.min(np.where(parallel,np.inf,np.maximum(a,b)),axis=1)
    return valid&(np.minimum(end,1)>=np.maximum(0,start))


def scene(path):
    meta=json.loads((path/'world.json').read_text())
    tri=np.memmap(path/'tri.bin','<f4',mode='r').reshape(meta['count'],15)
    return meta,tri


def tower_bounds(meta,tri,base,frame):
    selected=[g for name,g in meta['groups'].items() if 'The Falling Minute' in name]
    if not selected:
        return None
    clouds=[]
    for g in selected:
        v=tri[g['first']:g['first']+g['count'],:9].reshape(-1,3)
        q=(v-base)@frame
        high=(q[:,1]>1.5)
        if np.any(high):
            # Include the supporting triangles' lower vertices too.
            clouds.append(q[np.repeat(high.reshape(-1,3).any(axis=1),3)])
    if not clouds:
        raise ValueError('Missing exported tower geometry')
    cloud=np.concatenate(clouds)
    return cloud.min(axis=0),cloud.max(axis=0)


def heights(p):
    return RADIUS-np.hypot(p[:,0].astype('d'),RADIUS-p[:,1].astype('d'))


def direct(meta,tri,points,area):
    base,frame=local_frame(-134,118.3)
    bounds=tower_bounds(meta,tri,base,frame)
    result={}
    zones=np.zeros(len(points),bool)
    if bounds is None:
        return result,zones
    assert 'apertures' in meta
    result['boundsMetres']=[p.tolist() for p in bounds]
    for hour,aperture in zip(meta['sunHours'],meta['apertures']):
        mask=np.zeros(len(points),bool)
        for start in range(0,len(points),196608):
            p=points[start:start+196608]
            position=(p[:,:3]-base)@frame
            direction=(aperture-p[:,:3])@frame
            facing=np.sum((p[:,3:]@frame)*direction,axis=1)>0
            mask[start:start+len(p)]=inside_beam(position,direction,*bounds)&facing
        zones|=mask
        result[str(hour)]={'points':int(mask.sum()),'upperBoundM2':float(area[mask].sum())}
    return result,zones


def emitters(tri):
    # Identify additions without relying on scene order. Lighting changes
    # include replacement bulbs at the same coordinates. The tolerance only
    # governs site selection; both physical traces use the original files.
    records={}
    for first in range(0,len(tri),131072):
        rows=tri[first:first+131072]
        live=rows[(rows[:,12:]>.0001).any(axis=1)]
        if not len(live):
            continue
        centroid=live[:,:9].reshape(-1,3,3).mean(axis=1)
        labels=np.rint(np.c_[centroid,live[:,12:]]*1000).astype('<i4')
        for key,pos in zip(labels,centroid):
            records[key.tobytes()]=pos
    return records


def sites(path,old,new,settings):
    from scipy.spatial import cKDTree
    points=np.memmap(path/'points.bin','<f4',mode='r').reshape(-1,6)
    area=np.memmap(path/'area.bin','<f4',mode='r')
    assert len(points)==len(area)
    report,occluded=direct(*new,points,area)
    old_light=emitters(old[1])
    new_light=emitters(new[1])
    extra=[new_light[k] for k in new_light.keys()-old_light.keys()]
    lost=[old_light[k] for k in old_light.keys()-new_light.keys()]
    xyz=points[:,:3]
    height=heights(xyz)
    near_ground=(height>0)&(height<6)
    base,_=local_frame(-134,118.3)
    tower_r=np.hypot(xyz[:,0]-base[0],xyz[:,2]-base[2])
    zones={'district':np.ones(len(points),bool),'street':near_ground,
           'prospect':(tower_r<tower_r.min()+24)&(height<21),
           'projectedTower':occluded}
    if extra or lost:
        lamp=cKDTree(extra+lost)
        nearest=lamp.query(xyz,distance_upper_bound=15,workers=2)[0]
        zones.update(nearLamp=(nearest<8)&near_ground,underLamp=(nearest<4)&near_ground)
    rng=np.random.default_rng(35174)
    samples=[]
    summary={}
    for name,mask in zones.items():
        ids=np.flatnonzero(mask&(area>0))
        if not len(ids):
            continue
        mass=area[ids].astype('d')
        # Strictly stratify by surface area. Repeated IDs resolve a large
        # footprint with independent random paths in the joint ray batch.
        count=min(len(ids),settings.per_zone)
        boundary=np.cumsum(mass)
        u=boundary[-1]*(np.arange(count)+rng.random(count))/count
        select=ids[np.searchsorted(boundary,u)]
        samples.append(points[select])
        summary[name]={'area':float(boundary[-1]),'samples':int(count)}
    all_points=np.concatenate(samples)
    report={'direct':report,'minMetres':float(tower_r.min()),
            'addedLightTriangles':len(extra),'removedLightTriangles':len(lost),
            'regions':summary}
    return report,all_points


def trace(scene_path,settings,root,meta):
    args=[str(settings.tracer.resolve()),str(scene_path/'tri.bin'),str(root/'sites.bin'),
          str(root/'result.bin'),'--cpu' if settings.cpu else '--gpu',
          '--lamp-tree','--spp',str(settings.spp),'--bounces','5','--batch','4194304',
          '--sky','.38','.82','1.12','--epsilon','0.00023','--seed','32161']
    for sun in meta['suns']:
        args+=['--sun',*map(str,sun)]
    subprocess.run(args,check=True)
    field=np.fromfile(root/'result.bin','<f4').reshape(-1,6,3)
    assert np.isfinite(field).all() and np.min(field)>=0
    # The transport stream stores sky, first sun, lamps, then the other
    # three suns. Present the diagnostics in the same order as validate.py.
    return field[:,[0,2,1,3,4,5]].astype('d')


def metrics(a,b):
    # Include the constant night sky, as in base/day.js, when assessing
    # lamp spill in stops. Measure sky and solar transfer separately.
    tint=np.array([.019,.028,.052])
    x=(a[:,0]*tint+a[:,1])@GREY
    y=(b[:,0]*tint+b[:,1])@GREY
    valid=np.maximum(x,y)>.0001
    stops=np.log2((y[valid]+1e-6)/(x[valid]+1e-6))
    change=(b-a)@GREY
    rmse=np.sqrt(np.mean(change**2,axis=0))
    return {'rms':rmse.tolist(),'meanDelta':change.mean(axis=0).tolist(),
        'nightSumRatio':float(y.sum()/max(x.sum(),1e-9)) if x.sum()>0 else None,
        'litSamples':int(len(stops)),
        'nightStops':np.quantile(stops,[.05,.5,.95,.99]).tolist() if len(stops) else []}


def without(path,group,source):
    meta,tri=source
    rows=[r for k,r in meta['groups'].items() if group in k]
    if len(rows)!=1:
        raise ValueError('Pick exactly one exported source group to isolate')
    first=rows[0]['first']
    stop=first+rows[0]['count']
    with (path/'tri.bin').open('wb') as out:
        tri[:first].tofile(out)
        tri[stop:].tofile(out)
    subset=dict(meta,count=len(tri)-(stop-first))
    return subset,np.memmap(path/'tri.bin','<f4',mode='r').reshape(-1,15)


def compare(args):
    if (args.previous/'houses.bin').read_bytes()!=(args.candidate/'houses.bin').read_bytes():
        raise ValueError('Residential geometry changed. Rebuild it before comparing spill.')
    with TemporaryDirectory(dir=args.candidate) as folder:
        root=Path(folder)
        new=scene(args.candidate)
        isolate=getattr(args,'isolate',None)
        old=without(root,isolate,new) if isolate else scene(args.previous)
        assert old[0]['suns']==new[0]['suns']
        result,points=sites(args.previous/'full',old,new,args)
        if isolate:
            result['isolatedGroup']=isolate
        if not args.geometry:
            points.tofile(root/'sites.bin')
            a=trace(root if isolate else args.previous,args,root,old[0])
            b=trace(args.candidate,args,root,new[0])
            assert len(a)==len(b)==len(points)
            offset=0
            for info in result['regions'].values():
                end=offset+info['samples']
                info.update(metrics(a[offset:end],b[offset:end]))
                offset=end
    report=json.dumps(result,indent=2)
    print(report)
    (args.candidate/'housing-changes.json').write_text(report)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('previous',type=Path)
    p.add_argument('candidate',type=Path)
    p.add_argument('tracer',type=Path)
    p.add_argument('--per-zone',type=int,default=12288)
    p.add_argument('--spp',type=int,default=1024)
    p.add_argument('--cpu',action='store_true')
    p.add_argument('--isolate',help='Compare the candidate with and without this unique source group')
    p.add_argument('--geometry',action='store_true')
    compare(p.parse_args())
