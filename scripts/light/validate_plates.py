"""Check compact interior atlas alignment, storage and optional browser capture differences."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

from pack import compact_tile, encode, pack
from tempfile import TemporaryDirectory


def check_apartment():
    # An existing curtain basis cannot share regular solar plates, even
    # when the incoming chart footprint comes from the very same room.
    with TemporaryDirectory() as name:
        root=Path(name)
        index=root/'index.json'
        before=b'{"linen": {}}'
        index.write_bytes(before)
        for compact in [False,True]:
            try:
                pack(root/'absent',root,1,96,compact)
            except ValueError as err:
                assert 'linen/transfer.py' in str(err)
            else:
                raise AssertionError('Would replace curtain coefficients')
        assert index.read_bytes()==before and list(root.iterdir())==[index]


def check_footprints():
    # Every valid UV addresses two columns and rows on the compact plate.
    # Single-pixel charts exercise the maximum possible border usage.
    rng=np.random.default_rng(71)
    for w in range(1,18):
        for h in range(1,16):
            for x in [11,12]:
                for y in [11,12]:
                    source=rng.random((h,w,3),dtype=np.float32)
                    atlas=np.zeros((22,22,3),dtype=np.uint8)
                    compact_tile(atlas,x,y,source,3)
                    # Surround the chart with conflicting neighbours, including
                    # the odd shared border case, to detect leaking reads.
                    for dx,dy in [(0,-7),(0,h+6),(-7,0),(w+6,0)]:
                        compact_tile(atlas,x+dx,y+dy,np.ones((1,1,3),dtype='f'),3)
                    q=lambda origin,length:np.arange(int(np.floor((origin+.5)*.5-.5)),
                        int(np.floor((origin+length-.5)*.5-.5))+2)
                    u,v=q(x,w),q(y,h)
                    a,b=v[:,None],u[None,:]
                    target=.25*sum(source[np.clip(2*a+j-y,0,h-1),np.clip(2*b+i-x,0,w-1)]
                                     for i in range(2) for j in range(2))
                    np.testing.assert_array_equal(atlas[a,b],encode(target))
    print('Compact chart borders and all odd/even alignments passed')


def check_sizes(root):
    files=0
    totals=np.zeros((2,2),dtype='i8')
    for index in sorted(root.glob('**/index.json')):
        d=json.loads(index.read_text())
        for key in ['sky','sun','lamp','aux']+(['fold'] if 'linen' in d else []):
            for i in [0,1]:
                path=index.parent/('compact' if i else '')/(key+'.webp')
                with Image.open(path) as image:
                    width=d['width']*(2 if key=='fold' else 1)
                    assert image.size==(width>>i,d['height']>>i), path
                    image.load()
                    totals[i]+=path.stat().st_size, image.width*image.height*4
            files+=1
    assert files>0 and totals[1,1]*4==totals[0,1]
    print(files,'plates, full and compact bytes (download, RGBA8)',totals.tolist())


def compare(root):
    meta=[json.loads((root/(key+'.json')).read_text()) for key in ['control','compact']]
    assert meta[0]['draw']==meta[1]['draw'] and meta[0]['names']==meta[1]['names']
    for key in meta[1]['names']:
        buffers=[np.asarray(Image.open(root/(prefix+'-'+key+'.png')).convert('RGB'),dtype='f')
                 for prefix in ['control','compact']]
        b,a=buffers
        assert a.std()>5 and b.std()>5
        diff=np.abs(a-b)
        print(key,'RGB8 mean %.4f, RMS %.4f, p99 %.1f'%(diff.mean(),np.sqrt((diff**2).mean()),np.quantile(diff,.99)))
        assert diff.mean()<5.,'Investigate mismatched static captures'


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--root',type=Path,default=Path('public/light'))
    p.add_argument('--shots',type=Path)
    opts=p.parse_args()
    check_apartment()
    check_footprints()
    check_sizes(opts.root)
    if opts.shots:compare(opts.shots)
