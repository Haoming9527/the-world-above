"""Trace rigid pottery, append its transfer bytes to a room stream."""
from pathlib import Path
import argparse
import gzip
import json
import os
import shutil
import subprocess
import sys

import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from pack import encode,compress


def read(p):
    return json.loads(p.read_text())


def bake(root,exe,output):
    meta=read(root/'meta.json')
    settings=read(root/'settings.json')
    table=read(root/'anchors.json')
    pts=np.fromfile(root/'anchors.bin','<f4').reshape(-1,6)
    visibility=np.fromfile(root/'foliage.bin','<f4')
    assert sum(e['count'] for e in table.values())==len(pts)==len(visibility)
    assert np.isfinite(pts).all() and np.all((visibility>0)&(visibility<=1))
    spp=int(os.getenv('VESSEL_ANCHOR_SPP','4096'))
    args=[str(exe),str(root/'tri.bin'),str(root/'anchors.bin'),str(root/'anchors.lit'),
          '--spp',str(spp),'--bounces',str(settings['bounces']),'--batch','8388608',
          '--portal','-3.85','0.055','3.85','2.692','-3.786']
    gallery=meta.get('section')=='gallery'
    if gallery:args=args[:args.index('--portal')]
    if os.getenv('VESSEL_CPU')=='1':
        args+=['--cpu']
    for sun in meta['suns']:
        args+=['--sun',*map(str,sun)]
    subprocess.run(args,check=True)
    raw=np.fromfile(root/'anchors.lit','<f4').reshape(-1,18)
    assert len(raw)==len(visibility) and np.isfinite(raw).all() and (raw>=0).all()
    transfer=compress(raw)*visibility[:,None]
    entries=encode(transfer)
    error=entries.astype('f')**2/255**2-transfer
    print('RMS after encoding',np.round(np.sqrt(np.mean(error**2,axis=0)),5))
    print('Saturated entries by component',np.sum(transfer>1,axis=0))
    assert np.sqrt(np.mean(error*error))<.005
    base=root/'packed'
    index=read(base/'index.json')
    assert index['hash']==meta['hash']
    if output.resolve()!=base.resolve():
        shutil.copytree(base,output,dirs_exist_ok=True)
    payload=gzip.decompress((base/'details.bin').read_bytes())
    if gallery:
        from gallery import volume
        assert len(payload)==meta['vertexCount']*12
        field,light=volume(root,meta,args,spp)
        payload+=light
        grid=field['count']
    else:
        grid=17*6*21*6
    start=(meta['vertexCount']+grid)*12
    assert len(payload)==start
    index['anchors']=dict(start=start,count=len(entries),samples=spp,table=table)
    if gallery:index['anchors']['field']=field
    (output/'details.bin').write_bytes(gzip.compress(payload+entries.tobytes(),compresslevel=6,mtime=0))
    (output/'index.json').write_text(json.dumps(index,separators=(',',':')))
    for name,item in table.items():
        s=slice(item['offset'],item['offset']+item['count'])
        sky=(raw[s,:3]@np.array([.2126,.7152,.0722]))*visibility[s]
        p=pts[s,:3]
        y=p[:,1]-p[:,1].min()
        print(name,'mean foot',round(sky[y<.008].mean(),6),'mean body',
              round(sky[y>.025].mean(),6),'zero fraction',round(np.mean(sky<1.e-6),4))
    print('Anchored receiver count',len(entries),'append bytes',(output/'details.bin').stat().st_size-(base/'details.bin').stat().st_size)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('directory',type=Path)
    p.add_argument('executable',type=Path)
    p.add_argument('output',type=Path)
    a=p.parse_args()
    bake(a.directory,a.executable.resolve(),a.output)
