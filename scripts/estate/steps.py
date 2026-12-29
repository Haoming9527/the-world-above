"""Choose entrance elevations on surveyed houses and route short access paths.

Uses the packaged street and tree surveys. Run from the application root.
Dimensions are intrinsic metres, with s first and z second.
"""
from pathlib import Path
from scipy.spatial import cKDTree
import argparse, base64, gzip, json, struct, sys

import numpy as np
import shapely as sh

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts'/'network'))
from world import World, PERIOD, LENGTH, RADIUS, ASSETS, read


def streets():
    data=(ASSETS/'streets.bin').read_bytes()
    ab=[]
    i=0
    while i<len(data):
        count,width,kind=struct.unpack_from('<HBB',data,i)
        i+=4
        p=np.frombuffer(data,dtype='<i2',offset=i,count=count*3).reshape((-1,3))[:,:2]/3.
        i+=count*6
        ab.append(np.stack((p[:-1],p[1:]),axis=1))
    assert i==len(data)
    return sh.linestrings(np.vstack(ab))


def hash32(x):
    x=(x^(x>>16))*np.uint32(0x7feb352d)
    x=(x^(x>>15))*np.uint32(0x846ca68b)
    return x^(x>>16)


def stems():
    # Mirror src/forest/plan.js subcell origins without constructing geometry.
    nx,nz=1792,2048
    packed=gzip.decompress((ROOT/'public/forest/plots.bin').read_bytes())
    assert packed[:4]==b'TWA1'
    rows=np.frombuffer(packed,np.uint8,count=nx*nz//8,offset=4)
    bits=np.unpackbits(rows,bitorder='little').reshape(nz//4,nx//4,4,4)
    roots=bits.transpose(0,2,1,3).reshape(nz,nx)
    index=np.flatnonzero(roots).astype(np.uint32)
    key=hash32(index+104729)
    x=(index%nx+.13+.74*(key&1023)/1023-nx*.5)*(PERIOD/nx)
    z=(index//nx+.13+.74*((key>>10)&1023)/1023-nz*.5)*(LENGTH/nz)
    return sh.STRtree(sh.points(np.column_stack((x,z))))


def directions(w):
    a=w.homes['yaw'].astype(float)*(-np.pi/256.)
    theta=a[:,None]+np.arange(4)*np.pi*.5
    normal=np.stack((np.sin(theta),np.cos(theta)),axis=-1)
    depth=np.column_stack([w.homes[k] for k in ('d','w','d','w')])
    elev=w.height(w.centers)
    scale=np.minimum(1.,1-elev/RADIUS)
    p=normal*depth[...,None]*(.5*scale[:,None,None])
    p[:,:,0]=RADIUS*np.arctan2(p[:,:,0],RADIUS-elev[:,None])
    axis=normal.copy()
    axis[:,:,0]/=scale[:,None]
    return w.centers[:,None,:]+p,axis


def selected(w):
    excluded=set()
    for name in ('express','rim'):
        excluded.update(read(ASSETS/(name+'.json'))['exclude'])
    for b in read(ASSETS/'bridges.json'):
        excluded.update(b.get('exclude',()))
    use=np.ones(len(w.homes),dtype=bool)
    use[list(excluded)]=False
    return use


def cuts():
    line=read(ASSETS/'rim.json')
    p=np.asarray(line['points'])[:,:2].copy()
    p[:,0]=(p[:,0]+PERIOD*.5)%PERIOD-PERIOD*.5
    return sh.STRtree([sh.LineString(strip) for t in line['tunnels']
                     for strip in (p[t['start']-1:t['inside'][0]+1],p[t['inside'][1]:t['end']+2])])


def rejects(w,tree,portals,xy,home,width):
    """Protect vegetation, foundations, water margins and excavated portals."""
    n=len(xy)
    valid=np.ones(n,bool)
    seg=sh.linestrings(xy)
    hit,house=w.tree.query(seg,predicate='dwithin',distance=width*.5+.1)
    valid[hit[home[hit]!=house]]=False
    hit,_=portals.query(seg,predicate='dwithin',distance=width*.5+7.2)
    valid[hit]=False
    valid[sh.intersects(seg,sh.box(-224,-132,174,152))]=False
    k=np.flatnonzero(valid)
    # A 60 cm keepout from the path edge exceeds all trunk radii.
    hit,_=tree.query(seg[k],predicate='dwithin',distance=width[k]*.5+.60)
    valid[k[hit]]=False
    k=np.flatnonzero(valid)
    dist=np.linalg.norm(xy[k,1]-xy[k,0],axis=1)
    # Sample at or below one local DEM pixel. Bound worker memory for batches.
    powers=np.maximum(2,np.ceil(np.log2(np.maximum(1.,dist)))).astype(int)
    for exponent in np.unique(powers):
        steps=int(2**exponent)
        u=np.linspace(0,1,steps+1)
        idx=k[powers==exponent]
        for i in range(0,len(idx),16000):
            j=idx[i:i+16000]
            h=w.height(xy[j,:1]*(1-u)[None,:,None]+xy[j,1:]*u[None,:,None])
            d=np.linalg.norm(xy[j,1]-xy[j,0],axis=1)
            slope=np.max(np.abs(np.diff(h,axis=1)),axis=1)*steps/np.maximum(.001,d)
            valid[j[(slope>.237)|(h.min(axis=1)<-.148)]]=False
    return ~valid


def route(w,unlinked,doors,normal,street,tree,portals,reach,private):
    home=np.repeat(np.flatnonzero(unlinked),4)
    side=np.arange(len(home))%4
    src=doors[home,side]
    arrow=normal[home,side]
    # Search from an apron just outside the facade so that a long side of a
    # house fronting a path wins against a possible gate round the corner.
    aim=sh.points(src+arrow*1.24)
    near=sh.STRtree(street).nearest(aim)
    link=sh.shortest_line(aim,street[near])
    target=sh.get_point(link,1)
    dst=np.column_stack((sh.get_x(target),sh.get_y(target)))
    ab=np.round(np.stack([src-arrow*.18,dst],axis=1)*3.)/3.
    dist=np.linalg.norm(ab[:,1]-ab[:,0],axis=1)
    facing=((ab[:,1]-ab[:,0])*arrow).sum(axis=1)/(np.maximum(.001,dist)*np.linalg.norm(arrow,axis=1))
    scale=np.maximum(w.homes['d'][home],w.homes['w'][home])
    gravel=(w.homes['kind'][home]==3)|((dist>26.)&(scale<25))|private
    width=np.where(gravel,1.1,np.where(scale<25,1.4,np.where(scale<41,1.6,2.0)))
    cost=dist*(1.32-.32*facing)+.35*(np.where(side%2==0,.15,1.))
    good=np.flatnonzero((facing>.32)&(dist<reach)&(dist>.06))
    if len(good):
        good=good[~rejects(w,tree,portals,ab[good],home[good],width[good])]
    order=good[np.lexsort((side[good],cost[good],home[good]))]
    k=order[np.unique(home[order],return_index=True)[1]]
    fallback=np.argmin(cost.reshape((-1,4)),axis=1)
    return home[k],side[k],ab[k],np.round(width[k]*10).astype(np.uint8),np.where(gravel[k],6,5),fallback


def distant(w,unlinked,doors,normal,street,tree,portals,reach,nclose):
    """Try other neighbours when the nearest route is behind the back wall."""
    # Place query targets evenly along long public segments. Retain exact
    # end points so that forks can be connected without a dangling corner.
    ends=sh.get_coordinates(street).reshape(-1,2,2)
    n=np.maximum(1,np.ceil(sh.length(street)/7.).astype(int))
    index=np.repeat(np.arange(len(n)),n)
    t=(np.arange(n.sum())-np.repeat(n.cumsum()-n,n))/n[index]
    sites=np.vstack([ends[index,0]+(ends[index,1]-ends[index,0])*t[:,None],ends[:,1]])
    sites=np.unique(np.round(sites*3.)/3.,axis=0)
    home=np.repeat(np.flatnonzero(unlinked),4)
    side=np.arange(len(home))%4
    src=doors[home,side]
    arrow=normal[home,side]
    dist,near=cKDTree(sites).query(src+arrow*1.7,k=nclose,distance_upper_bound=reach)
    row,col=np.where(np.isfinite(dist))
    streetPoint=sites[near[row,col]]
    start=np.round((src[row]-arrow[row]*.18)*3.)/3.
    ab=np.stack((start,streetPoint),axis=1)
    ds=streetPoint-start
    length=np.linalg.norm(ds,axis=1)
    angle=(ds*arrow[row]).sum(axis=-1)/np.maximum(.001,length*np.linalg.norm(arrow[row],axis=1))
    idx=np.flatnonzero((length>.12)&(angle>.19))
    ab=ab[idx]
    home=home[row[idx]]
    side=side[row[idx]]
    cost=(length*(1.32-.32*angle))[idx]
    width=np.full(len(home),1.1)
    good=np.flatnonzero(~rejects(w,tree,portals,ab,home,width))
    order=good[np.lexsort((side[good],cost[good],home[good]))]
    k=order[np.unique(home[order],return_index=True)[1]]
    return home[k],side[k],ab[k],np.full(len(k),11,np.uint8),np.full(len(k),6,np.uint8)


def bend(w,unlinked,doors,normal,street,tree,portals):
    """For difficult plots, try one turn around a boundary or isolated tree."""
    ends=sh.get_coordinates(street).reshape(-1,2,2)
    n=np.maximum(1,np.ceil(sh.length(street)/6.).astype(int))
    i=np.repeat(np.arange(len(n)),n)
    t=(np.arange(n.sum())-np.repeat(n.cumsum()-n,n))/n[i]
    sites=np.vstack([ends[i,0]+(ends[i,1]-ends[i,0])*t[:,None],ends[:,1]])
    sites=np.unique(np.round(sites*3.)/3.,axis=0)
    home=np.repeat(np.flatnonzero(unlinked),4)
    side=np.arange(len(home))%4
    width=1.
    src=doors[home,side]
    arrow=normal[home,side]
    shift=np.stack([arrow[:,1],-arrow[:,0]],axis=1)
    samples=np.array([[2,0],[5,0],[11,0],[22,0],[35,0],[7,-7],[7,7],[17,13],[17,-13],[33,-16],[33,16]])
    candidates=src[:,None,:]+samples[:,0,None]*arrow[:,None,:]+samples[:,1,None]*shift[:,None,:]
    row,k=np.indices(candidates.shape[:2]).reshape(2,-1)
    start=src[row]-arrow[row]*.18
    mid=candidates[row,k]
    ab=np.rint(np.stack([start,mid],axis=1)*3.)/3.
    good=~rejects(w,tree,portals,ab,home[row],np.full(len(row),width))
    ab=ab[good]
    row=row[good]
    _,near=cKDTree(sites).query(ab[:,1],k=36,distance_upper_bound=135.)
    i,j=np.where(near<len(sites))
    bc=np.stack([ab[i,1],sites[near[i,j]]],axis=1)
    u=ab[i,1]-ab[i,0]
    v=bc[:,1]-bc[:,0]
    a=np.linalg.norm(u,axis=1)
    b=np.linalg.norm(v,axis=1)
    corr=(u*v).sum(axis=1)/np.maximum(.01,a*b)
    good=np.flatnonzero((corr>-.64)&(b>1.))
    good=good[~rejects(w,tree,portals,bc[good],np.full(len(good),-1),np.full(len(good),width))]
    cost=(a+b)*(1.+.03*(1.-corr))
    order=good[np.lexsort((j[good],cost[good],home[row[i[good]]]))]
    idx=order[np.unique(home[row[i[order]]],return_index=True)[1]]
    picked=row[i[idx]]
    return home[picked],side[picked],np.vstack([ab[i[idx]],bc[idx]]),np.full(2*len(idx),10,np.uint8),np.full(2*len(idx),6,np.uint8)


def format_records(ab,width,kind):
    code=np.zeros(len(ab),dtype=[('k','u1'),('w','u1'),('ends','<i2',(2,2))])
    code['k']=kind
    code['w']=width
    scaled=np.round(ab*3.)
    assert np.max(abs(scaled))<32768
    code['ends']=scaled
    assert not np.any(np.all(code['ends'][:,0]==code['ends'][:,1],axis=1))
    assert code.itemsize==10
    return code.tobytes()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--output',type=Path,default=ROOT)
    arg=parser.parse_args()
    w=World()
    unlinked=selected(w)
    addresses=np.zeros(len(w.homes),dtype=np.uint8)
    doors,normal=directions(w)
    street=streets()
    tree=stems()
    portals=cuts()
    rows=[]
    ids=[]
    for step,reach in enumerate((58.,33.,27.,19.)):
        t=route(w,unlinked,doors,normal,street,tree,portals,reach,step>0)
        home,side,ab,width,kind,fallback=t
        if step==0:
            addresses[unlinked]=fallback
        addresses[home]=side+4
        unlinked[home]=False
        rows.append(format_records(ab,width,kind))
        ids.extend(home)
        street=np.concatenate([street,sh.linestrings(ab)])
        length=np.linalg.norm(ab[:,1]-ab[:,0],axis=1)
        print('Access depth',step,'added',len(home),'now isolated',unlinked.sum(),
              'length m',np.round(np.percentile(length,[0,5,50,95,100]),3).tolist(),flush=True)
    for reach,n in [(74,17),(130,24),(102,10)]:
        home,side,ab,width,kind=distant(w,unlinked,doors,normal,street,tree,portals,reach,n)
        addresses[home]=side+4
        unlinked[home]=False
        rows.append(format_records(ab,width,kind))
        ids.extend(home)
        street=np.concatenate([street,sh.linestrings(ab)])
        print('Irregular lots',reach,'added',len(home),'now isolated',unlinked.sum(),
            'nearby',np.count_nonzero(unlinked&(np.linalg.norm(w.centers,axis=1)<600)),flush=True)
    for _ in range(2):
        home,side,ab,width,kind=bend(w,unlinked,doors,normal,street,tree,portals)
        if not len(home):
            break
        addresses[home]=side+4
        unlinked[home]=False
        rows.append(format_records(ab,width,kind))
        ids.extend(home)
        street=np.concatenate([street,sh.linestrings(ab)])
        print('Dog leg',len(home),'now isolated',unlinked.sum(),'nearby',np.count_nonzero(unlinked&(np.linalg.norm(w.centers,axis=1)<1200)),flush=True)
    encoded=base64.b64encode(addresses).decode('ascii')
    source=("// Entrance bearings in survey order. Regenerate with scripts/estate/steps.py.\n"
            "// Source survey ©swisstopo. Bits 0–1 index +Z,+X,−Z,−X. Bit 2 indicates a connected path.\n"
            "const rows='"+encoded+"';\n"
            "export const entrances=Uint8Array.from(atob(rows),c=>c.charCodeAt(0));\n").encode()
    for path,body in [(arg.output/'public/estate/steps.bin',b''.join(rows)),
                      (arg.output/'src/land/estate/entrances.js',source)]:
        if arg.check:
            if path.suffix=='.bin':
                # The published file appends separately validated lanes.
                assert path.read_bytes().startswith(body),path
            else:
                assert path.read_bytes()==body,path
        else:
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(body)
        print(path.name,len(body))
    assert len(ids)==len(set(ids))
    print('Connected',len(ids),'of',int(selected(w).sum()),'structures including utility sheds')


if __name__=='__main__':
    main()

