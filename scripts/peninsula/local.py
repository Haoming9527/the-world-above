"""Separate diffuse environment and object self-occlusion for civic furniture.

The model's vertex cache already integrates local occlusion. The air grid can
otherwise interpolate through probes buried inside a basin or a cart. Revisit
only the nearby air probes using their true surroundings with these objects
removed. The complete scene remains in every contact and paving sample.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import subprocess
import time

import numpy as np
from scipy.spatial import cKDTree


def affected(meta, points, geometry):
    item = meta['groups'].get('Street furnishings')
    if not item or item['count'] == 0:
        return None
    first = item['first']
    end = first+item['count']
    corners = geometry[first:end, :9].reshape(-1,3,3)
    sites = np.vstack([corners.reshape(-1,3), corners.mean(axis=1)])
    tree = cKDTree(sites)
    rows, weights = [], []
    stats = {}
    for c in meta['layout']:
        if not c['levels']:
            continue
        x0,x1,z0,z1 = c['bounds']
        spacing = max((x1-x0)/(c['w']-1),(z1-z0)/(c['h']-1))
        # The six incident lobes share an origin. Include the whole
        # interpolation stencil, then blend to the ordinary field over
        # another half cell. The finest stencil has a 42 cm pitch.
        radius = max(.65,.64*spacing)
        fade = max(.35,.54*spacing)
        grid = np.arange(c['first'], c['first']+c['count'])
        if c.get('axesFirst'):
            grid = grid.reshape(6,len(c['levels']),-1).transpose(1,0,2)
        else:
            grid = grid.reshape(len(c['levels']),6,-1)
        knots = points[grid[:,0],:3]
        distance = tree.query(knots,distance_upper_bound=radius+fade)[0]
        d = np.clip((radius+fade-distance)/fade,0,1)
        weight = d*d*(3.-2.*d)
        k, j = np.where(weight>0.)
        if len(k):
            rows.append(grid[k,:,j].reshape(-1))
            weights.append(np.repeat(weight[k,j],6))
            stats[c['name']] = len(k)
    if not rows:
        return None
    return first,end,np.concatenate(rows),np.concatenate(weights).astype('f'),stats


def correct(root, name, executable, backend=None,sites='receivers.bin'):
    meta_path = root/(name+'.json')
    meta = json.loads(meta_path.read_text())
    if meta.get('accessory'):
        raise ValueError('This solve already includes the furniture pass')
    if meta['stride']!=1 or meta['divisor']!=1:
        return
    start = time.monotonic()
    points = np.memmap(root/sites,'<f4',mode='r').reshape(-1,6)
    if len(points)!=meta['points']:
        return
    geometry = np.memmap(root/'tri.bin','<f4',mode='r').reshape(-1,15)
    selection = affected(meta,points,geometry)
    if selection is None:
        return
    first,end,indices,weights,stats = selection
    field = np.memmap(root/(name+'.lit'),'<f4',mode='r+').reshape(-1,18)
    with TemporaryDirectory(dir=root) as folder:
        tmp=Path(folder)
        with (tmp/'surroundings').open('wb') as f:
            geometry[:first].tofile(f)
            geometry[end:].tofile(f)
        points[indices].tofile(tmp/'near')
        cmd = [str(executable.resolve()),str(tmp/'surroundings'),str(tmp/'near'),str(tmp/'response'),
               '--spp',str(meta['spp']),'--bounces',str(meta['bounces']),'--batch','4194304',
               '--sky','.38','.82','1.12','--epsilon','0.00023','--seed',str(meta['seed'])]
        for sun in meta['suns']:
            cmd += ['--sun', *map(str,sun)]
        if meta['tree']:
            cmd.append('--lamp-tree')
        if backend:
            cmd.append('--'+backend)
        subprocess.run(cmd,check=True)
        local=np.fromfile(tmp/'response','<f4').reshape(len(indices),18)
        if not np.isfinite(local).all() or np.min(local)<0:
            raise ValueError('Invalid local transport')
    original=field[indices]
    def enclosed(data):
        return int((data[:,:3].reshape(-1,6,3).max(axis=(1,2))<.0001).sum())
    result=original+(local-original)*weights[:,None]
    # Every backed surface retains the original 5-bounce trace. In the air
    # cache all six signed directions and all day phases change together.
    field[indices]=result
    field.flush()
    report=dict(rows=len(indices),sites=stats,seconds=time.monotonic()-start,
                darkBefore=enclosed(original),darkAfter=enclosed(result))
    print('Local environment',report,flush=True)
    meta['accessory']=report
    meta_path.write_text(json.dumps(meta,indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('work',type=Path)
    parser.add_argument('executable',type=Path)
    parser.add_argument('--name',default='field')
    parser.add_argument('--backend',choices=['cpu','gpu'])
    opts=parser.parse_args()
    correct(opts.work,opts.name,opts.executable,opts.backend)
