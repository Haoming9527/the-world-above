"""Run the diffuse transport solver with the assembled room's visibility and albedos."""
from pathlib import Path
import numpy as np, json, subprocess, argparse

def generate_points(root,d):
    n=0
    with (root/"samples.bin").open('wb') as dest:
        for chart in d['charts']:
            w,h=chart['w'],chart['h']
            origin,u,v,norm=np.array(chart['q']).reshape(4,3)
            # Corners inset by a fraction of one millimetre avoid exact wall joins.
            fx=min(.018,.001/np.linalg.norm(u))
            fy=min(.018,.001/np.linalg.norm(v))
            # Projected textile UVs reach both endpoints. Their real edge
            # is solved below, so an extra inset would displace contacts.
            if chart.get('drape'):fx=fy=0.
            uu=np.linspace(fx,1-fx,w);vv=np.linspace(fy,1-fy,h)
            out=np.empty((h,w,6),dtype='<f4')
            out[:,:,:3]=origin+uu[None,:,None]*u+vv[:,None,None]*v
            out[:,:,3:]=norm
            if chart.get('drape'):
                from rug.drape import Drape
                drape=Drape(root,chart)
                drape.place(out)
            out.tofile(dest);n+=w*h
        assert n==d['totalPixels']
        vp=np.fromfile(root/'pts.bin',dtype='<f4').reshape(-1,6)
        assert len(vp)==d['vertexCount']
        vp.tofile(dest);n+=len(vp)
        if d.get("section"):
            print(n, 'static receivers',flush=True)
            return
        # A cosine irradiance cube at every unoccupied grid knot samples the light
        # falling on moving fittings, cupboard doors and leaves in the studio.
        grid=np.stack(np.meshgrid(np.arange(-4.,4.01,.5),np.arange(.17,2.98,.5),np.arange(-6.25,4.07,.5),indexing='ij'),axis=-1)
        directions=np.r_[np.eye(3),-np.eye(3)]
        sample=np.empty((*grid.shape[:3],6,6),np.float32)
        sample[...,:3]=grid[...,None,:]
        sample[...,3:]=directions
        sample.tofile(dest)
        n+=sample.size//6
    print(n, 'total receivers',flush=True)
    assert (root/'samples.bin').stat().st_size==n*24

def refine(root,d,args,spp):
    """Resample selected vertex records in place, leaving charts and air alone."""
    selections=d.get('refinements',[])
    if not selections:return []
    points=np.memmap(root/'pts.bin','<f4','r').reshape(-1,6)
    width=6+3*len(d['suns'])
    data=np.memmap(root/'response.bin','<f4','r+').reshape(-1,width)
    vertices=data[d['totalPixels']:d['totalPixels']+len(points)]
    assert len(vertices)==len(points)==d['vertexCount']
    end=0
    applied=[]
    for i,item in enumerate(selections):
        start,count,paths=(item[key] for key in ('start','count','samples'))
        assert start>=end and count>0 and start+count<=len(points) and paths>0
        end=start+count
        if paths<=spp:continue
        # Retain a matched control before replacement for convergence tests.
        name=root/f'focus-{i}'
        vertices[start:end].tofile(name.with_suffix('.base'))
        local=name.with_suffix('.pts')
        result=name.with_suffix('.lit')
        points[start:end].tofile(local)
        command=[*args[:2],str(local),str(result),*args[4:]]
        command[command.index('--spp')+1]=str(paths)
        subprocess.run(command,check=True)
        light=np.fromfile(result,dtype='<f4').reshape(count,width)
        assert np.isfinite(light).all() and light.min()>=0
        vertices[start:end]=light
        applied.append(item)
    data.flush()
    return applied

def solve(root,executable,spp,bounces):
    d=json.loads((root/'meta.json').read_text())
    generate_points(root,d)
    args=[str(executable),str(root/'tri.bin'),str(root/'samples.bin'),str(root/'response.bin'),'--spp',str(spp),'--bounces',str(bounces),'--batch','8388608','--portal','-3.85','0.055','3.85','2.692','-3.786']
    if d.get("section"):args=args[:args.index("--portal")]
    for sun in d['suns']: args+=['--sun',*map(str,sun)]
    for path in ['tri.bin','samples.bin']:
        assert np.isfinite(np.fromfile(root/path,dtype='<f4')).all(),path
    subprocess.run(args,check=True)
    settings=dict(samples=spp,bounces=bounces)
    targets=refine(root,d,args,spp)
    if targets:settings['refinements']=targets
    (root/'settings.json').write_text(json.dumps(settings))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('executable',type=Path)
    p.add_argument('spp',type=int,nargs='?',default=256)
    p.add_argument('bounces',type=int,nargs='?',default=4)
    args=p.parse_args()
    solve(args.folder,args.executable.resolve(),args.spp,args.bounces)
