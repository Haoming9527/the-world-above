"""Compare print strokes in two sets of phone captures from compare.mjs."""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image


def compare(folder,name,area,box,limit):
    def load(tier):
        with Image.open(folder/tier/(name+'.png')) as im:
            assert im.size==(499,1080),(name,tier,im.size)
            return np.array(im.convert('RGB').crop(box),dtype=np.float32)
    def contrast(a):
        # Keep edges in their original pixel positions. An extra resize here
        # could disguise poor filtering of the original ink or paper.
        dy,dx=np.gradient(a@np.array([.2126,.7152,.0722],np.float32))
        return np.hypot(dx,dy)
    a,b=load('standard'),load('compact')
    x,y=contrast(a),contrast(b)
    mask=x>8
    assert mask.sum()>300,(name,area,'Insufficient standard edges')
    retained=y[mask].sum()/x[mask].sum()
    correlation=np.corrcoef(x.ravel(),y.ravel())[0,1]
    difference=np.abs(a-b).mean()
    print(f'{name:9s} {area:12s} {difference:6.3f} {retained:8.3f} {correlation:10.3f}')
    assert difference<limit and .74<retained<1.36 and correlation>.81,(name,area)


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--room',choices=['archive','kitchen','both'],default='both')
    args=parser.parse_args()
    print('image     detail       ΔRGB   contrast   edge corr.')
    if args.room!='kitchen':
        compare(args.folder,'wheel','instruction',(68,253,422,317),4)
        compare(args.folder,'script','journal',(0,359,499,721),2)
        for card in ('closer','bridge','orchard','boat'):
            compare(args.folder,card,'observation',(4,475,464,544),8)
            compare(args.folder,card,'readings',(4,583,461,679),8)
    if args.room!='archive':
        compare(args.folder,'oven','setting',(18,507,468,573),4)
        compare(args.folder,'recipe','handwriting',(118,422,359,650),5)
