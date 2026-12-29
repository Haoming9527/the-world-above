"""CPU calibration for the lamp and tower revision check."""
from argparse import Namespace
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import sys

import numpy as np

from changes import compare,inside_beam,local_frame


def test(executable):
    p=np.array([[0,0,0],[0,0,0],[.8,0,.3],[0,0,0],[0,0,0]])
    ray=np.array([[0,4,0],[0,2,0],[0,4,0],[0,-4,0],[.15,3,.1]])
    crossed=inside_beam(p,ray,[-.5,3,-.5],[.5,3,.5])
    assert np.array_equal(crossed,[True,False,False,False,True])
    base,frame=local_frame(-134,118.3)
    centre=base+frame[:,1]*3
    sun=frame[:,1]
    aperture=centre+sun*300
    world=dict(count=2,groups={'01 The Falling Minute':{'first':0,'count':2}},
        suns=[sun.tolist()]*4,apertures=[aperture.tolist()]*4,sunHours=[6.3,7.93,11.8,17.7])
    a,b,c,d=np.array([[-.5,0,-.5],[.5,0,-.5],[.5,0,.5],[-.5,0,.5]])@frame.T+centre
    with TemporaryDirectory() as temporary:
        root=Path(temporary)
        for power,name in [(1,'first'),(2,'next')]:
            path=root/name
            (path/'full').mkdir(parents=True)
            (path/'world.json').write_text(json.dumps(world))
            np.array([np.r_[a,b,c,[0,0,0],[power]*3],
                      np.r_[a,c,d,[0,0,0],[power]*3]],'<f4').tofile(path/'tri.bin')
            np.eye(4,dtype='<f4').tofile(path/'houses.bin')
            point=base+sun*.1
            outside=point+frame[:,0]*1.7
            points=np.array([np.r_[point,sun],np.r_[outside,sun]],'<f4')
            points.tofile(path/'full'/'points.bin')
            np.array([1,1],'<f4').tofile(path/'full'/'area.bin')
        config=Namespace(previous=root/'first',candidate=root/'next',tracer=executable,
                         per_zone=64,spp=16384,geometry=False,cpu=True)
        compare(config)
        result=json.loads((config.candidate/'housing-changes.json').read_text())
        assert result['direct']['6.3']['points']==1
        assert result['addedLightTriangles']==result['removedLightTriangles']==2
        assert result['regions']['street']['samples']==2
        assert result['regions']['underLamp']['samples']==2
        # In a non-reflecting scene only emission responds to doubling power.
        delta=np.array(result['regions']['projectedTower']['meanDelta'])
        assert .036<delta[1]<.037 and not np.any(np.delete(delta,1))
        assert 1<result['regions']['district']['nightSumRatio']<2


if __name__=='__main__':
    test(Path(sys.argv[1]))
