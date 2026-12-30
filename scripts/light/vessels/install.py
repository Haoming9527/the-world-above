"""Validate and optionally install only the nominated room plates and records."""
from pathlib import Path
from tempfile import NamedTemporaryFile
from hashlib import sha256
import argparse
import gzip
import json
import os
from PIL import Image


def files(root):
    index=json.loads((root/'index.json').read_text())
    assert index['width']%2==0 and index['height']%2==0 and index['hash']
    spec=index['anchors']
    field=spec['field']
    assert field['kind']=='quadratic'
    nx,ny,nz=field['dims']
    assert len(field['scales'])==len(field['boxes'])==(6 if field['roomGrid'] else 3)
    assert field['samples']==spec['samples']
    assert nx>1 and ny>1 and nz>1
    for lo,hi in field['boxes']:
        assert len(lo)==len(hi)==3 and all(a<b for a,b in zip(lo,hi))
    for row in field['scales']:
        assert len(row)==6 and all(0<x<1 for x in row)
    assert field['bytes']==nx*ny*nz*9*18*len(field['scales'])
    start=(index['vertexCount']+(17*6*21*6 if field['roomGrid'] else 0))*12+field['bytes']
    assert spec['start']==start and spec['samples']>0
    payload=gzip.decompress((root/'details.bin').read_bytes())
    base=start+12*spec['count']
    keys=['sky','sun','lamp','aux']
    if 'linen' in index:
        linen=index['linen']
        assert linen['start']==base and not base%3
        assert len(linen['spectra'])==12
        assert all(len(row)==24 and min(row)>=0 and max(row)<1 for row in linen['spectra'])
        assert len(payload)==base+6*(spec['count']+index['vertexCount'])
        assert linen['samples']>0 and linen['bounces']==index['bounces']
        keys.append('fold')
    else:
        assert len(payload)==base
    row=0
    for entry in sorted(spec['table'].values(),key=lambda e:e['offset']):
        assert entry['offset']==row and entry['count']>0
        row+=entry['count']
    assert row==spec['count'] and any(payload[start:])
    paths=[]
    for scale in [1,2]:
        folder='compact/' if scale==2 else ''
        for key in keys:
            name=folder+key+'.webp'
            with Image.open(root/name) as im:
                width=index['width']*(2 if key=='fold' else 1)
                assert im.size==(width//scale,index['height']//scale)
                im.load()
            paths.append(name)
    paths+=['details.bin','index.json']
    return {p:(root/p).read_bytes() for p in paths}


def install(root,destination):
    blobs=files(root)
    report={k:{'bytes':len(v),'sha256':sha256(v).hexdigest()} for k,v in blobs.items()}
    for tier in ['full','compact']:
        total=sum(len(v) for k,v in blobs.items() if not k.endswith('webp') or
                  k.startswith('compact/')==(tier=='compact'))
        print(tier,total,'bytes')
    if destination:
        for name,data in blobs.items():
            path=destination/name
            path.parent.mkdir(exist_ok=True,parents=True)
            with NamedTemporaryFile(dir=path.parent,delete=False) as tmp:
                tmp.write(data)
            try:
                os.chmod(tmp.name,0o644)
                os.replace(tmp.name,path)
            finally:
                Path(tmp.name).unlink(missing_ok=True)
        assert files(destination)==blobs
        print('Verified',len(blobs),'installed room files')
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('input',type=Path)
    parser.add_argument('destination',type=Path,nargs='?')
    parser.add_argument('--report',type=Path)
    args=parser.parse_args()
    report=install(args.input,args.destination)
    if args.report:
        args.report.write_text(json.dumps(report,indent=2))
