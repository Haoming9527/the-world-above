"""Check the installed chart against high-density paths around each felt pad."""
from pathlib import Path
import argparse, json, sys, subprocess
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'vessels'))
from verify import bilinear

p=argparse.ArgumentParser()
p.add_argument('root',type=Path,help='room scratch from scripts/light/vessels/bake.sh')
p.add_argument('solver',type=Path)
p.add_argument('--plates',type=Path,help='optional matching installed light folder')
p.add_argument('--spp',type=int,default=8192)
args=p.parse_args()
base=args.root
root=base/'rug'
root.mkdir(exist_ok=True)
exe=args.solver.resolve()
meta=json.loads((base/'meta.json').read_text())
chart=next(t for t in meta['charts'] if t.get('size')==[2.76,2.678])
o,u,v,n=np.array(chart['q']).reshape(4,3)
assert np.allclose(n,[0.,1.,0.]) and abs(o[1]-.00957)<1e-5
print(chart)
a=-.255
c,s=np.cos(a),np.sin(a)
centers=np.array([[1.32+c*x+s*z,o[1],-1.11-s*x+c*z] for x in [-.361,.361] for z in [-.202,.202]])
print(centers)
r=np.array([0,6,11,13,14,15,16,17,18,19,20,21,22,23,24,25,27,29,31,34,37,40,44,48,52,56,60,65,70,75,80,95])*1e-3
ang=np.arange(96)*2*np.pi/96
vec=np.stack([np.cos(ang),0*ang,np.sin(ang)],axis=-1)
points=centers[:,None,None,:]+r[None,:,None,None]*vec[None,None,:,:]
def sample(points,stem,paths):
    target=root/(stem+'.lit')
    xyz=root/(stem+'.pts')

    sites=np.concatenate([points,np.broadcast_to(n,points.shape)],axis=-1).astype('<f4')
    if chart.get('drape'):
        from drape import Drape
        assert Drape(base,chart).place(sites)==0
    sites.tofile(xyz)
    args=[str(exe),str(base/'tri.bin'),str(xyz),str(target),'--spp',str(paths),'--seed','7541','--bounces','5','--batch','4194304','--portal','-3.85','0.055','3.85','2.692','-3.786']
    for sun in meta['suns']:args+=['--sun',*map(str,sun)]
    subprocess.run(args,check=True)
    return np.fromfile(target,dtype='<f4').reshape(*points.shape[:-1],18)
def verify():
    tri=np.memmap(base/'tri.bin',mode='r',dtype='<f4').reshape(-1,15)[:,:9].reshape(-1,3,3)
    bottom=tri[np.abs(tri[...,1]-.0095)<.00001]
    for center in centers:
        r0=np.linalg.norm((bottom-center)[:,[0,2]],axis=-1)
        foot=np.unique(bottom[(r0>.01448)&(r0<.01452)],axis=0)
        print('Measured',len(foot),np.round(1e3*(foot.mean(axis=0)-center),3),'mm')
        assert len(foot)==12
def texture(points,which):
    folder=args.plates or base/'finished'
    assert json.loads((folder/'index.json').read_text())['hash']==meta['hash']
    d=1 if which=='full' else 2
    if d==2:folder=folder/'compact'
    x=(chart['x']+.5+(points-o)@u/(u@u)*(chart['w']-1))/d-.5
    y=(chart['y']+.5+(points-o)@v/(v@v)*(chart['h']-1))/d-.5
    assert not chart['swap']
    out=[]
    uv=np.stack([x.ravel()+.5,y.ravel()+.5],axis=1)
    for name,scale in [('sky',1),('sun',.2),('lamp',.4)]:
        out.append(scale*bilinear(folder/(name+'.webp'),uv))
    return np.concatenate(out,axis=1).reshape((*points.shape[:-1],9))
def lum(q):return q[...,:9].reshape((*q.shape[:-1],3,3))@np.array([.2126,.7152,.0722])
def rel(ref,act,show=True):
    # Compare near and mid-annulus contact to local reference luminance at 52–80mm
    y=lum(ref);z=lum(act);delta=z-y
    norm=y[:,(r>=.052)&(r<=.080)].mean(axis=(1,2))
    d=delta/np.maximum(norm[:,None,None],1e-7)
    rows=[]
    for lo,hi in [(15,16),(17,25),(27,40),(52,80)]:
        ix=(r*1e3>=lo-.01)&(r*1e3<=hi+.01)
        actual=z[:,ix].mean(axis=(1,2))/norm
        expected=y[:,ix].mean(axis=(1,2))/norm
        w=d[:,ix]
        row=np.stack([expected.mean(axis=0),actual.mean(axis=0),np.abs(w).mean(axis=(0,1,2)),np.quantile(np.abs(w),.95,axis=(0,1,2))],axis=1)
        rows.append(row)
        if show:print(lo,hi,'mm expected/observed/mae/p95 x100',np.round(100*row,2).tolist())
    return np.stack(rows)
if __name__=='__main__':
    verify()
    ref=sample(points,'rug',args.spp)
    results={}
    for quality in ['full','compact']:
        print(quality)
        q=texture(points,quality)
        ratios=rel(ref,q)
        results[quality]=ratios.tolist()
        assert np.isfinite(ratios).all() and ratios[1,0,1]<.875
        assert abs(ratios[2,0,1]-ratios[2,0,0])<.08
        assert abs(ratios[3,0,1]-1)<.05
    (root/'metrics.json').write_text(json.dumps(results,indent=2))
