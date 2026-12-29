"""Bake the public square's incident lighting. Units are metres, RGB is linear."""
from pathlib import Path
import numpy as np, json, subprocess, argparse


def district_paving(root,desc,pitch):
    # Read the surveyed stone, step edges and ground normals before any
    # optional thinning for preview runs. Sampling in arc coordinates
    # introduces up to 5.2 mm of drift at the outer edge of this 70 m chart.
    if 'yard' not in desc:
        raise ValueError('Export the district with YARD=1 for the square paving grid')
    chart=desc['yard']
    assert chart['bounds']==[-35,35,-64,16] and chart['count']==chart['w']*chart['h']
    sites=np.memmap(root/'yard.bin','<f4',mode='r').reshape(chart['h'],chart['w'],6)
    assert np.isfinite(sites).all() and np.max(abs(np.linalg.norm(sites[...,3:],axis=2)-1))<2e-6
    arc=2560*np.arctan2(sites[...,0],2560-sites[...,1])
    assert np.max(abs(arc-np.linspace(-35,35,chart['w'])))<.002
    assert np.max(abs(sites[...,2]-np.linspace(-64,16,chart['h'])[:,None]))<.002
    stride=round(pitch*(chart['w']-1)/70)
    if stride<1 or (chart['w']-1)%stride or (chart['h']-1)%stride or abs(stride*.1-pitch)>1e-6:
        raise ValueError('District pitch must be a multiple of 0.1 m dividing both 70 m and 80 m')
    return sites[::stride,::stride]


def furniture(root,exe,cpu):
    # The per-object vertex caches already include the basin or seat
    # itself. As for the wider neighbourhood, keep it in the paving solve
    # but do not double-count it in nearby air probes.
    import sys
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
    from peninsula.local import correct
    grid=json.loads((root/'grid.json').read_text())
    desc=json.loads((root/'world.json').read_text())
    extent=grid['width']*grid['length']*grid['height']*6
    chart=dict(name='square',first=0,count=extent,w=grid['width'],h=grid['length'],
               levels=list(range(grid['height'])),axesFirst=True,bounds=grid['bounds'])
    info=dict(layout=[chart],groups=desc['groups'],count=desc['count'],points=extent,
              suns=desc['suns'],stride=1,divisor=1,seed=11861,
              tree=True,spp=grid['spp'],bounces=grid['depth'])
    (root/'cells.json').write_text(json.dumps(info,indent=2))
    correct(root,'cells',exe,'cpu' if cpu else None,sites='cells.bin')


def street(x,z):
    # Higher than sub-millimetre triangle interpolation errors, lower
    # than the lowest exposed edges of the granite and steel.
    def blend(a,b,p):
        u=np.clip((p-a)/(b-a),0,1)
        return 1-u*u*(3-2*u)
    # Use float64 until after the small cylindrical sag correction.
    x=np.float64(x)
    radial=2560-np.sqrt((2560-.119)**2-x*x)
    return radial+(.119-radial)*blend(6.1,12,np.abs(x))*blend(6.5,10,np.abs(z))+.00125

def sample(args):
    root=args.root
    desc=json.loads((root/"world.json").read_text())
    file=root/'tri.bin'
    assert file.stat().st_size==60*desc["count"]
    scene=np.memmap(file,'<f4',mode='r')
    assert all(np.isfinite(scene[i:i+4194304]).all() for i in range(0,len(scene),4194304))
    dx=args.step
    intervals_y=args.height
    width,depth=round(70/dx),round(80/dx)
    x=np.linspace(-35,35,width+1,dtype='f')
    z=np.linspace(-64,16,depth+1,dtype='f')
    t=np.arange(intervals_y,dtype='f')
    y=.192+.60*(np.minimum(t,7)+np.maximum(0,t-7)*2)
    faces=np.concatenate((np.eye(3),-np.eye(3)),axis=0)
    v=np.empty((6,len(y),len(z),len(x),6),dtype='<f4')
    xz=street(x,0)
    v[...,0]=x
    v[...,2]=z[:,None]
    v[...,1]=xz[None,None,:]+y[:,None,None]
    v[...,3:]=faces[:,None,None,None,:]
    v.tofile(root/'cells.bin')
    if args.district:
        g=district_paving(root,desc,args.paving)
    else:
        g=np.zeros((round(80/args.paving)+1,round(70/args.paving)+1,6),dtype='<f4')
        g[...,0]=np.linspace(-35,35,g.shape[1])
        g[...,2]=np.linspace(-64,16,g.shape[0])[:,None]
        g[...,1]=street(g[...,0],g[...,2])
        g[...,3]=-g[...,0]/2560
        g[...,4]=np.sqrt(1-g[...,3]**2)
    g.tofile(root/'walk.bin')
    d={'spp':args.spp,'depth':args.bounces,'width':len(x),'length':len(z),'height':len(y),
       'walkWidth':g.shape[1],'walkLength':g.shape[0],'bounds':[-35,35,-64,16]}
    (root/'grid.json').write_text(json.dumps(d))
    print('Sampling',d,'volume',v.size//6,'paving',g.size//6,flush=True)
    for task in ['walk','cells']:
        if args.only and args.only!=task:continue
        cmd=[str(args.executable.resolve()),str(file),str(root/(task+'.bin')),str(root/(task+'.lit')),
             '--spp',str(args.spp),'--bounces',str(args.bounces),'--batch','8388608',
             '--sky','.38','.82','1.12','--epsilon','0.00023']
        for s in desc["suns"]:cmd+=['--sun',*map(str,s)]
        if args.tree or args.district:cmd.append('--lamp-tree')
        if args.cpu:cmd.append('--cpu')
        subprocess.run(cmd,check=True)
    if args.district and args.only!='walk' and not args.no_furniture_pass:
        furniture(root,args.executable,args.cpu)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('root',type=Path)
    p.add_argument('executable',type=Path)
    p.add_argument('spp',nargs='?',type=int,default=128)
    p.add_argument('--bounces',type=int,default=4)
    p.add_argument('--step',type=float,default=.625)
    p.add_argument('--height',type=int,default=18)
    p.add_argument('--paving',type=float,default=.10)
    p.add_argument('--only',choices=['walk','cells'])
    p.add_argument('--tree',action='store_true',help='Importance sample nearby lamps and residential windows')
    p.add_argument('--district',action='store_true',help='Use the complete YARD=1 peninsula geometry and surveyed paving')
    p.add_argument('--cpu',action='store_true',help='Use the portable transport backend')
    p.add_argument('--no-furniture-pass',action='store_true',help='Diagnostic complete-geometry pass only')
    sample(p.parse_args())

