"""Generate compressed animation, skinning and texture data for the street."""
import argparse
from pathlib import Path
import json
import subprocess
from tempfile import TemporaryDirectory
import numpy as np
import cv2
from library import ROOT,Library
from wardrobe import PEOPLE,assemble
from anatomy import BONES,unit,normals,Part,HAIR,BROW,EYES,SKIN,SPECTACLES
from stride import Resident,clips,STEPS,HOLD,RISE,REST,transform
from atlas import atlas
from gestures import supplement,gesture
from apron import service_cloth
from transmission import thickness
from garden import orchard
from complexion import face_response
from cycling import Rider,profile

def ambient_occlusion(parts,palette,baker):
    geometry=[]
    samples=[]
    for f in parts:
        p=transform(f.p,f.weights,palette)
        n=unit(transform(f.p+f.n,f.weights,palette)-p)
        n[np.linalg.norm(n,axis=-1)<.1]=[0,1,0]
        samples.append(np.column_stack((p+n*.00025,n)))
        if f.mode[0] in (4,5,7,8,9):continue
        if f.style in (HAIR,BROW,SPECTACLES) and not getattr(f,'solid',False):continue
        ix=f.ix[f.cover] if hasattr(f,'cover') else f.ix
        scene=np.zeros((len(ix),15))
        scene[:,:9]=p[ix].reshape(-1,9)
        scene[:,9:12]=.35
        geometry.append(scene)
    with TemporaryDirectory() as scratch:
        tri,pts,out=[Path(scratch)/(name+'.bin') for name in ['garments','samples','bounces']]
        np.concatenate(geometry).astype('<f4').tofile(tri)
        np.concatenate(samples).astype('<f4').tofile(pts)
        subprocess.run([str(Path(baker).resolve()),tri,pts,out,'--spp','256','--bounces','1',
            '--sky','1','1','1','--quiet'],check=True)
        occ=np.fromfile(out,dtype='<f4').reshape(-1,9)[:,0]
    assert len(occ)==sum(len(f.p) for f in parts)
    for f in parts:
        ao,occ=occ[:len(f.p)],occ[len(f.p):]
        floor=.49 if f.style==EYES else .24
        f.ao=np.clip(ao+.10*(1-ao),floor,1)

def hand_shape(f,palette,baker,bar=None):
    # Fingers rotate far enough to change the silhouette, the normals
    # and how much sky reaches the spaces between them. Refit all three.
    amount=np.where(f.mode==6,2.,np.where(f.mode==12,4.,0.))
    p=f.p+(amount[:,None]*f.blink if bar is None else bar)
    vertices,labels=np.unique(np.round(p,7),axis=0,return_inverse=True)
    labels=labels.reshape(-1)
    n=normals(vertices,labels[f.ix])[labels]
    target=Part('Raised',p,n,f.uv,f.ix,f.weights,f.style)
    ambient_occlusion([target],palette,baker)
    return np.column_stack([target.n,target.ao])

def build(cache,model,out,baker,count,only):
    cv2.setNumThreads(1)
    work=Path(model)
    work.mkdir(exist_ok=True,parents=True)
    directory=Path(out)
    directory.mkdir(exist_ok=True,parents=True)
    models=[]
    actors=[]
    lib=Library(cache)
    selected=[PEOPLE[k] for k in only] if only else PEOPLE[:count]
    for i,spec in enumerate(selected):
        print('Fitting',spec['name'],flush=True)
        bones,parts=assemble(lib,spec)
        occupant=Resident(bones,parts,spec)
        poses,cues=supplement(occupant,clips(occupant),parts)
        rider=Rider(occupant,parts)
        cycle={}
        poses,ride=rider.generate(poses,cycle)
        ride['motion']=cycle
        if spec['name']=='Leena':parts.append(service_cloth(parts,gesture(occupant,0.,'counter')))
        if spec['name']=='Yara':parts+=orchard(bones,parts)
        poses.astype('<f4').tofile(work/f'pose{i}')
        neutral=occupant.idle(0).palette()
        ambient_occlusion(parts,neutral,baker)
        thickness(parts,bones)
        for f in parts:
            if f.style==HAIR and f.detail is None:
                # The bob and rolled fringe span coarser UVs. Equalise
                # texel size for the final, sub-millimetre detail pass.
                spacing={'bob02':13,'bob02 fringe':14,'braid01':13,'braid01 fringe':13}
                f.mode[:]=spacing.get(f.label,11)
            if f.label=='Face':f.face=face_response(f)
            if f.label=='Hands':
                f.morph=hand_shape(f,neutral,baker)
                grip=rider.handle(f)
                f.bar=np.column_stack((grip,hand_shape(f,neutral,baker,grip)))
        height=max(transform(f.p,f.weights,neutral)[:,1].max() for f in parts if f.mode[0]!=5)
        actors.append(parts)
        models.append(dict(stride=occupant.stride,height=round(float(height),4),style=spec['name'],
            speed=round(occupant.stride*spec.get('cadence',.966),3),coat=spec['coat'],
            pants=spec['pants'],cues=cues,ride=ride,parts=[],
            joints=np.round([bones[name] for name in BONES],5).tolist()))
        if 'lens' in bones:models[-1].update(lenses=bones['lens'].round(5).tolist())
        if hasattr(occupant,'touch'):
            p=occupant.touch[0]
            at=bones['hand_l' if spec['name']=='Yara' else 'hand_r']
            reach=np.linalg.norm(p-at,axis=1)
            points=np.array([p[reach>np.quantile(reach,q)].mean(0) for q in [.25,.94]])
            models[-1].update(printPoints=points.round(5).tolist())
        print('  triangles',sum(len(f.ix) for f in parts),'clips',poses.shape,flush=True)
    sheet=atlas(lib,actors,directory)
    for i,(parts,model) in enumerate(zip(actors,models)):
        for j,f in enumerate(parts):
            name=f'chart{i}-{j}'
            # Collapse all but the strongest four joint influences, then
            # renormalize. The integer serializer preserves the exact sum.
            slots=np.argsort(-f.weights,axis=1,kind='stable')[:,:4]
            weights=np.take_along_axis(f.weights,slots,axis=1)
            assert np.min(weights.sum(1))>.67, f.label
            weights/=np.sum(weights,axis=1,keepdims=True)
            data=np.column_stack((f.p,f.n,f.uv,slots,weights,f.ao,f.blink,f.mode))
            assert data.shape[1]==21 and np.isfinite(data).all()
            data.astype('<f4').tofile(work/(name+'.raw'))
            f.ix.astype('<u4').tofile(work/(name+'.ix'))
            if hasattr(f,'face'):f.face.astype('<f4').tofile(work/(name+'.face'))
            if hasattr(f,'morph'):
                f.morph.astype('<f4').tofile(work/(name+'.morph'))
                f.bar.astype('<f4').tofile(work/(name+'.bar'))
            model['parts'].append(dict(file=name,name=f.label,style=f.style,morph=hasattr(f,'morph'),face=hasattr(f,'face')))
    counter=json.loads(Path(__file__).with_name('counter.json').read_text())
    meta=dict(models=models,saddle=profile(),walk=STEPS,idle=HOLD,rise=RISE,rest=REST,bones=len(BONES),
              counter=counter['values'],stations=counter['stations'],paper=counter['paper'],arms=counter['arms'],sheet=sheet)
    (work/'layout.json').write_text(json.dumps(meta,indent=2))
    (work/'credits.json').write_text(json.dumps(lib.credit,indent=2,ensure_ascii=False))
    subprocess.run(['node',ROOT/'scripts/residents/encode.mjs',work,directory],check=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--cache',default='../private/residents/cache')
    parser.add_argument('--work',default='../private/residents/data')
    parser.add_argument('--baker',default='../private/transport/bake')
    parser.add_argument('--out',default=ROOT/'public/residents')
    parser.add_argument('--count',type=int,default=len(PEOPLE))
    parser.add_argument('--only',type=int,nargs='+')
    a=parser.parse_args()
    build(a.cache,a.work,a.out,a.baker,a.count,a.only)

