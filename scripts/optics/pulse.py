"""Reconstruct a second measurement of moving glitter in sensor coordinates."""
from pathlib import Path
import json
import numpy as np
import sys
from negative import Y, read_json, coords, load16, Plate, transfer, rms, save


def measure(place):
    visual=read_json(place/'status.json')
    clock=read_json(place/'clock.json')
    x,y,w,h=box=visual['refBox']
    shape=np.array([visual['w'],visual['h']])
    grid=coords(w,h,x,y)
    methods=[f.stem.split('-')[1] for f in place.glob('f0-*.f16')
             if f.stem.split('-')[1].isdigit()]
    assert methods
    methods=['live']+(['fresh'] if (place/'f0-fresh.f16').exists() else [])+sorted(methods,key=int)
    track={m:[] for m in methods}
    fits={m:[] for m in methods}
    grade=[]
    for entry in clock:
        k=entry['index']
        key='f%d-'%k
        def read(label):
            return load16(place/(key+label+'.f16'),w,h)[0,:,:,:3].astype(float)
        glow=load16(place/(key+'glow.f16'),*entry['glow'])[0,...,:3]
        def expose(rgb,dither=False):
            return transfer(rgb,entry,grid,shape,glow,dither=dither)
        actual=np.fromfile(place/(key+'screen.rgba'),np.uint8).reshape(h,w,4)[::-1,:,:3]
        estimate=expose(read('live'),True)
        err=rms(estimate-actual)
        grade.append(err)
        if 'reference' in entry:
            aperture=Plate.__new__(Plate)
            aperture.path=place
            aperture.shape=shape
            aperture.box=box.copy()
            aperture.config=visual
            aperture.pos=grid
            aperture.lens=(grid-.5*shape)*2/max(shape)
            target=aperture.reference(prefix=key).exact()
            image=expose(target)
            save(image,place/(key+'reference.png'))
        for method in methods:
            fresh=read(method)
            result=expose(fresh)
            track[method].append(result@Y)
            if 'reference' in entry:
                save(result,place/(key+method+'.png'))
                sel=np.s_[3:-3,3:-3]
                intensity=target[sel]@Y
                q=(fresh[sel]@Y)
                # Relative error for resolved radiance, display error and
                # contrast above white paper. Use every pixel of the swath.
                fits[method].append([rms((result[sel]-image[sel])@Y),
                    rms(np.log2(.1+q)-np.log2(.1+intensity)),
                    np.mean(q)/np.mean(intensity)-1])
    print(place.name,len(clock),'frames',len(fits['live']),'reference grids',
          'measured grade rms',np.round([np.mean(grade),np.max(grade)],4))
    assert np.max(grade)<.38
    report={}
    for method,values in track.items():
        stats=np.mean(fits[method],0)
        movie=np.asarray(values)
        temporal=rms(np.diff(movie,axis=0))
        acceleration=rms(np.diff(movie,axis=0,n=2))
        score=[*stats,temporal,acceleration]
        print('%5s display %.3f stops %.4f energy %+.1f%% first %.3f second %.3f'%(
              method,stats[0],stats[1],100*stats[2],temporal,acceleration))
        report[method]={'fits':fits[method],'mean':score}
    (place/'pulse.json').write_text(json.dumps(report,indent=2))


if __name__=='__main__':
    for folder in sorted(Path(sys.argv[1]).iterdir()):
        if (folder/'clock.json').exists():
            measure(folder)
