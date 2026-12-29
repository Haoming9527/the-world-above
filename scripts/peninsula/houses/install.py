"""Install only the checked four-channel files for the two device tiers."""
import argparse
import gzip
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile


def install(source,destination):
    files={}
    for tier,limit in [('full',2048),('compact',1536)]:
        folder=source/tier
        desc=(folder/'sun.json').read_bytes()
        meta=json.loads(desc)
        plate=(folder/'sun.bin').read_bytes()
        evaluation=json.loads((folder/'evaluation.json').read_text())['sun']
        assert meta['format']==1 and meta['channels']==4 and meta['width']==limit
        assert evaluation['bytes']==len(plate)
        assert evaluation['gpuBytes']==meta['width']*meta['height']*4
        assert evaluation['rms'][0]<.012 and evaluation['rms'][1]<.006
        raw=gzip.decompress(plate)
        skip=(meta['samples']+7)//8
        assert len(raw)==skip+4*meta['active']
        assert sum(n.bit_count() for n in raw[:skip])==meta['active']
        assert 0<meta['active']<=meta['samples']<=limit*limit
        assert meta['height']<=limit
        files[destination/tier/'sun.bin']=plate
        files[destination/tier/'sun.json']=desc
    for path,data in files.items():
        path.parent.mkdir(exist_ok=True,parents=True)
        with NamedTemporaryFile(dir=path.parent,delete=False) as tmp:
            tmp.write(data)
        try:
            os.chmod(tmp.name,0o644)
            os.replace(tmp.name,path)
        finally:
            Path(tmp.name).unlink(missing_ok=True)
        print('Installed',path,len(data),'bytes')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('source',type=Path)
    parser.add_argument('destination',type=Path)
    options=parser.parse_args()
    install(options.source,options.destination)
