"""Check and optionally install one coherent, previously solved light set."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import NamedTemporaryFile


def read(path):
    return json.loads(path.read_text())


def verify(root):
    tools=Path(__file__).resolve().parent
    subprocess.run([sys.executable,str(tools/'validate.py'),str(root),str(root/'packed')],check=True)
    subprocess.run(['node',str(tools/'houses/verify-stream.mjs'),str(root),str(root/'housing')],check=True)
    scene=read(root/'packed/field.json')['geometry']
    square=read(root/'yard-validation.json')
    assert square['scene']==scene
    charts=read(root/'housing-validation.json')
    files={}
    for name in ['field.webp','compact/field.webp','field.json']:
        files['peninsula/'+name]=(root/'packed'/name).read_bytes()
    for tier,folder in [('full',''),('compact','compact/')]:
        house=read(root/tier/'solve.json')
        meta=read(root/'housing'/tier/'sun.json')
        assert house['scene']==scene
        for key in ['signature','samples','height','width','count','refine']:
            assert house[key]==meta[key]
        assert house['count']==charts[tier]['instances']
        assert read(root/'yard'/folder/'probe.json')['sha']==scene
        for name in ['sun.bin','sun.json']:
            files['peninsula/houses/'+tier+'/'+name]=(root/'housing'/tier/name).read_bytes()
        for name in ['space0.webp','space1.webp','stone0.webp','stone1.webp','probe.json']:
            blob=(root/'yard'/folder/name).read_bytes()
            assert sha256(blob).hexdigest()==square[tier]['files'][name]
            files['light/square/'+folder+name]=blob
    assert len(files)==17
    records={name:{'bytes':len(body),'sha256':sha256(body).hexdigest()} for name,body in files.items()}
    report={'scene':scene,'files':records}
    for tier in ['full','compact']:
        report[tier]=sum(entry['bytes'] for name,entry in records.items()
            if name=='peninsula/field.json' or ('/compact/' in name)==(tier=='compact'))
    (root/'release.json').write_text(json.dumps(report,indent=2))
    print('One geometry digest for all three solves',scene)
    print('Full',report['full'],'bytes, compact',report['compact'],'bytes')
    return files


def install(files,public):
    # Replacement uses a temporary file on the destination filesystem.
    # Binary planes go first and their metadata is replaced last.
    for name in sorted(files,key=lambda f:f.endswith('.json')):
        path=public/name
        path.parent.mkdir(parents=True,exist_ok=True)
        with NamedTemporaryFile(dir=path.parent,delete=False) as stream:
            stream.write(files[name])
        try:
            os.chmod(stream.name,0o644)
            os.replace(stream.name,path)
        finally:
            Path(stream.name).unlink(missing_ok=True)
    for name,data in files.items():
        assert (public/name).read_bytes()==data
    print('Installed and verified',len(files),'files in',public)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('directory',type=Path)
    p.add_argument('--install',type=Path,help='Optional destination, usually public')
    args=p.parse_args()
    ready=verify(args.directory)
    if args.install:
        install(ready,args.install)
