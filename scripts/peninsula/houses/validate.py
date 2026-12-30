"""Physical and numerical checks on an exported residential solution.

Run after pack.py. Uses recorded world-space positions and normals, the
instance transforms, the actual compressed plate and the unencoded solve.
"""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

from pack import decode,source,unpack


def digest(file):
    with file.open('rb') as handle:
        return hashlib.file_digest(handle,'sha256').hexdigest()


def geometry(root, tier, solution):
    meta=json.loads((root/'world.json').read_text())
    place=np.memmap(root/'houses.bin','<f4',mode='r').reshape(-1,4,4).astype('d')
    charts=np.fromfile(tier/'charts.bin','<u2').reshape(-1,4)
    faces=np.fromfile(tier/'faces.bin','<u4')
    points=np.memmap(tier/'points.bin','<f4',mode='r').reshape(-1,6)
    location=np.fromfile(tier/'location.bin','<u4')
    buried=np.fromfile(tier/'buried.bin','<u4')
    seam=np.fromfile(tier/'seams.bin','<u4').reshape(-1,2)
    width,height=solution['width'],solution['height']
    assert len(faces)==len(points)==len(location)==solution['samples']
    assert len(place)==len(charts)==solution['count']
    assert len(buried)==solution['buried']
    assert location.max()<width*height and np.bincount(location).max()==1
    assert np.isfinite(points).all() and np.max(abs(np.linalg.norm(points[:,3:],axis=1)-1))<2e-6
    assert np.max(abs(points[seam[:,0]]-points[seam[:,1]]))<2e-6
    assert digest(tier/'points.bin')==solution['points']
    scale=np.linalg.norm(place[:,:3,:3],axis=2)
    direction=place[:,:3,:3]/scale[:,:,None]
    origin=place[:,3,:3]
    shape=np.zeros((len(place),2),'d')
    lamp=np.zeros(len(place),bool)
    sheet=np.zeros(len(place),bool)
    for row in meta['houses']:
        part=slice(row['first'],row['first']+row['count'])
        if row.get('sheet'):
            sheet[part]=True
        if row.get('tube'):
            shape[part]=[row['tube']['sides'],row['tube']['taper']]
        if row['lamp']:
            lamp[part]=True
    curved=shape[:,0]>0
    assert np.all(((charts[:,3]&32768)>0)==(curved|sheet))
    # Compare all sample positions to the actual planes in metres. On
    # tapered cylinders each supporting plane moves with the axial height.
    # The normals stored by Three are smooth between neighbouring chords.
    normal_axis=charts[:,3].astype('i')>>7
    normals=np.stack([normal_axis%3,normal_axis//3,3-normal_axis%3-normal_axis//3],1)
    area=np.zeros((len(place),6),'d')
    for face in range(6):
        i=np.flatnonzero(~(curved|sheet))
        area[i,face]=np.prod(scale[i],axis=1)/scale[i,normals[i,face//2]]
    if np.any(sheet):
        face=place[sheet,:,:3]
        # Twice the polygon area is the length of the cross product
        # of its diagonals for the aligned faces.
        a,b,c,d=face.transpose(1,0,2)
        area[sheet,0]=.5*(np.linalg.norm(np.cross(b-a,c-a),axis=1)+np.linalg.norm(np.cross(c-a,d-a),axis=1))
    k=np.flatnonzero(curved)
    sides=shape[k,0];r=scale[k,0]*.5;t=r*shape[k,1];half=np.pi/sides
    projected=np.sin(half*2)*.5*sides
    length=np.hypot(scale[k,1],(t-r)*np.cos(half))
    area[k,0]=(t+r)*sides*np.sin(half)*length
    area[k,1]=projected*r*r
    area[k,2]=projected*t*t
    multiplicity=np.bincount(faces,minlength=6*len(place))
    # Weights drive the energy correction in pack.py. Each isolated
    # component must integrate to its geometric surface area, regardless of
    # boundary sampling, cylinder taper or seam duplication. Hidden lamps
    # have zero footprint on the faces they occupy.
    footprint=np.fromfile(tier/'area.bin','<f4')
    assert len(footprint)==len(points) and np.isfinite(footprint).all()
    assert np.count_nonzero(footprint==0)==len(buried) and footprint.min()>=0
    assert not np.any(footprint[buried])
    total=np.bincount(faces,weights=footprint,minlength=area.size)
    complete=np.bincount(faces[buried],minlength=area.size)==0
    measurable=complete&(area.ravel()>0)
    discrepancy=float(np.max(abs(total[measurable]/area.ravel()[measurable]-1)))
    assert discrepancy<.00001,('Area discrepancy',discrepancy)
    # Use independent uniform face quadrature for the final energy test,
    # to avoid merely re-checking the normalizer used by the encoder.
    weight=area.ravel()/np.maximum(multiplicity,1)
    sample_area=weight[faces]
    bound=0.
    for start in range(0,len(points),131072):
        end=start+131072
        row=points[start:end].astype('d')
        ids=faces[start:end]
        i=ids//6
        side=ids%6
        world=row[:,:3]-solution['offset']*row[:,3:]
        transformed=np.einsum('nij,nj->ni',direction[i],world-origin[i])
        local=transformed/scale[i]
        n=np.einsum('nij,nj->ni',direction[i],row[:,3:])
        panel=np.flatnonzero(sheet[i])
        if len(panel):
            # Reconstruct the shaded point from the barycentric
            # interpolation of the GPU chart, independent of the exporter.
            j=i[panel]
            pixels=location[start:end][panel].astype('i')
            xy=charts[j,:2].astype('i')
            size=np.column_stack([charts[j,2],charts[j,3]&127])
            p=(np.column_stack([pixels%width,pixels//width])-xy+.25)/(size-.5)
            assert np.all((p>=0)&(p<=1))
            x,y=p.T
            v0,v1,v2,v3=place[j,:,:3].transpose(1,0,2)
            p0=np.where((x>=y)[:,None],v1,v2)
            p1=np.where((x>=y)[:,None],v2,v3)
            sample=v0*(1-np.maximum(x,y))[:,None]+v1*np.maximum(x-y,0)[:,None]+v2*np.minimum(x,y)[:,None]+v3*np.maximum(y-x,0)[:,None]
            n0=np.cross(p0-v0,p1-v0)
            n0/=np.linalg.norm(n0,axis=1)[:,None]
            assert np.min(np.sum(n0*row[panel,3:],axis=1))>.99999
            bound=max(bound,np.max(abs(sample-world[panel])).item())
        box=np.flatnonzero(~(curved[i]|sheet[i]))
        ax=normals[i[box],side[box]//2]
        pos=transformed[box,ax]
        sign=np.where(side[box]%2,1.,-1.)
        err=abs(pos-sign*.5*scale[i[box],ax])
        bound=max(bound,float(err.max(initial=0)))
        assert np.min(sign*n[box,ax],initial=1)>.99999
        assert np.max(abs(transformed[box])-.5*scale[i[box]],initial=0)<.00005
        cap=np.flatnonzero(curved[i]&(side>0))
        if len(cap):
            sign=np.where(side[cap]==2,1.,-1.)
            assert np.min(sign*n[cap,1])>.99999
            bound=max(bound,float(abs(transformed[cap,1]-sign*.5*scale[i[cap],1]).max()))
        belt=np.flatnonzero(curved[i]&(side==0))
        if len(belt):
            u=i[belt]
            samples=local[belt]
            step=2*np.pi/shape[u,0]
            angle=np.arctan2(samples[:,0],samples[:,2])
            centre=(np.floor(angle/step)+.5)*step
            projected=samples[:,0]*np.sin(centre)+samples[:,2]*np.cos(centre)
            radius=.5*(1+(shape[u,1]-1)*(samples[:,1]+.5))
            err=abs(projected-radius*np.cos(step*.5))*scale[u,0]
            bound=max(bound,float(err.max()))
            assert np.min(n[belt,0]*samples[:,0]+n[belt,2]*samples[:,2])>.0001
    assert bound<.00005,('Surface registration',bound)
    # Verify the buried set really coincides with the luminous volume.
    if len(buried):
        inside=np.zeros(len(buried),bool)
        for k in np.flatnonzero(lamp):
            d=points[buried,:3]-origin[k]
            inside|=np.max(abs(d@direction[k].T)-scale[k]*.5,axis=1)<.00011
        assert inside.all()
        sample_area[buried]=0.
    summary=dict(instances=len(place),curved=int(curved.sum()),lamps=int(lamp.sum()),
                 buried=len(buried),seams=len(seam),worstMetres=bound,faceAreaError=discrepancy)
    return summary,sample_area,seam


def validate(root,output,key):
    d=root/key
    bundle=output/key
    m=json.loads((bundle/'sun.json').read_text())
    solution=json.loads((d/'solve.json').read_text())
    for name in ['signature','width','height','count','samples','refine']:
        assert solution[name]==m[name],name
    summary,area,seams=geometry(root,d,solution)
    _,_,positions,valid,reference,angular=source(d)
    layers=unpack((bundle/'sun.bin').read_bytes(),(m['height'],m['width']),positions,m['levels'])
    actual=decode(layers,positions,m,angular)
    assert np.isfinite(actual).all() and actual.min()>=0
    assert np.array_equal(actual[seams[:,0]],actual[seams[:,1]])
    # Compare the actual unpacked bytes in JS separately, including the
    # subset of occupied texels that quantized all the way down to black.
    interleaved=np.stack([channel.ravel()[positions] for channel in layers],axis=1)
    summary['pointBytes']=hashlib.sha256(interleaved.tobytes()).hexdigest()
    delta=np.abs(reference[valid]-actual[valid])
    rms=np.sqrt(np.mean(delta**2,axis=0,dtype='d'))
    absolute=np.quantile(delta,.99,axis=0)
    energy=(area@actual)/(area@reference)
    angular_error=np.sqrt(np.mean((angular@np.array(m['analytic'])-reference[:,2:])**2,axis=0))
    stored_error=np.sqrt(np.mean((actual[:,2:]-reference[:,2:])**2,axis=0))
    visible=np.logical_and(area>0,reference[:,1]>.1)
    lamp_energy=(area[visible]@actual[visible,1])/(area[visible]@reference[visible,1])
    summary.update(rms=rms.tolist(),p99=absolute.tolist(),areaWeighted=energy.tolist(),
        angularImprovement=(1-stored_error/angular_error).tolist(),brightTransfer=float(lamp_energy),
        brightCount=int(visible.sum()))
    print(key,summary,flush=True)
    assert rms[0]<.012 and rms[1]<.006 and rms[2:].max()<.005
    assert absolute[0]<.03 and absolute[1]<.003
    assert np.max(abs(energy-1))<.015
    assert 0.92<lamp_energy<1.08 and np.sum(visible)>100
    assert np.all(stored_error<angular_error)
    return summary


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('directory',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    signature=digest(args.directory/'tri.bin')
    report={}
    for tier in ['full'] if any(p.get('sheet') for p in json.loads((args.directory/'world.json').read_text())['houses']) else ['full','compact']:
        assert json.loads((args.directory/tier/'solve.json').read_text())['scene']==signature
        report[tier]=validate(args.directory,args.output,tier)
    (args.directory/'housing-validation.json').write_text(json.dumps(report,indent=2))
