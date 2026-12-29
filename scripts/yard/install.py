"""Install only a complete, validated square release from the district solve."""
import argparse
import hashlib
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile


def install(root,dest):
    report=json.loads((root/'yard-validation.json').read_text())
    files={}
    with (root/'tri.bin').open('rb') as scene:
        assert hashlib.file_digest(scene,'sha256').hexdigest()==report['scene']
    for tier,sub in [('full',''),('compact','compact')]:
        source=root/'yard'/sub
        folder=dest/sub
        byte_count=0
        for name in ['space0.webp','space1.webp','stone0.webp','stone1.webp','probe.json']:
            raw=(source/name).read_bytes()
            assert hashlib.sha256(raw).hexdigest()==report[tier]['files'][name]
            files[folder/name]=raw
            byte_count+=len(raw)
        assert byte_count==report[tier]['bytes']
    for path,data in files.items():
        path.parent.mkdir(parents=True,exist_ok=True)
        with NamedTemporaryFile(dir=path.parent,delete=False) as tmp:
            tmp.write(data)
        try:
            os.chmod(tmp.name,0o644)
            os.replace(tmp.name,path)
        finally:
            Path(tmp.name).unlink(missing_ok=True)
    print('Installed',len(files),'validated square files in',dest)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('directory',type=Path)
    p.add_argument('destination',type=Path)
    args=p.parse_args()
    install(args.directory,args.destination)
