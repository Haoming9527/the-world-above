"""Compare coverage of the same source branches from ground and solar angles.

Run after river.py --cache. Output is a test chart, never a game texture.
"""
import argparse
from math import sin, cos
from pathlib import Path
import sys

import cv2
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts/grove'))
from proxies import raster


def project(points,cells,leaf,yaw,altitude):
    view=points.copy()
    horizontal=points[:,0]*cos(yaw)+points[:,2]*sin(yaw)
    depth=points[:,2]*cos(yaw)-points[:,0]*sin(yaw)
    height=points[:,1]-6.5
    view[:,0]=.5+horizontal/18.
    view[:,1]=.5-(height*cos(altitude)-depth*sin(altitude))/18.
    view[:,2]=depth*cos(altitude)+height*sin(altitude)
    _,z=raster(view,cells,leaf,leaf,768,1.,np.zeros((1,1,1)),np.zeros((1,3,3)),True)
    return cv2.resize((z>-1e5).astype('float32'),(192,192),interpolation=cv2.INTER_AREA)


def inspect(cache,output):
    leaf=cv2.imread(str(ROOT/'public/grove/sprigs.webp'),cv2.IMREAD_UNCHANGED)
    angles=np.deg2rad([(0,0),(46,0),(107,0),(210,9),(265,23),(49,43),(110,66),(45,90)])
    boards=[]
    for variant in (2,3,0,1):
        levels=[]
        for lod in (0,1,2):
            prefix=cache/f'willow{variant}-{lod}'
            points=np.fromfile(prefix.with_suffix('.v'),'<f4').reshape(-1,12)
            cells=np.fromfile(prefix.with_suffix('.i'),'<u4').reshape(-1,3)
            levels.append([project(points,cells,leaf,x,y) for x,y in angles])
        surfaces=np.array(levels)
        areas=surfaces.sum(axis=(-2,-1))
        mask=np.minimum(surfaces[:-1],surfaces[1:]).sum(axis=(-2,-1))
        union=np.maximum(surfaces[:-1],surfaces[1:]).sum(axis=(-2,-1))
        ratio=areas[1:]/areas[:1]
        overlap=mask/union
        print('willow',variant,'area',ratio.min(),ratio.max(),'overlap',overlap.min(),overlap.mean())
        assert ratio.min()>.80 and ratio.max()<1.19
        assert overlap.min()>.50
        boards.append(np.hstack([np.vstack(layer) for layer in levels]))
    output.parent.mkdir(parents=True,exist_ok=True)
    assert cv2.imwrite(str(output),np.round((1-np.hstack(boards))*255).astype('uint8'))


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('cache',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    inspect(args.cache,args.output)
