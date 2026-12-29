import * as T from 'three';
import {groundQuat,toXYZ,toSHZ,upAt,Y,X,WATER} from '../../src/base/space.js';
import {streetAt} from '../../src/ways/survey.js';
import {shelfRoom} from '../../src/land/riverpark.js';
import {ladders} from '../../src/riparian/deposits.js';

function present(value,msg,detail){
  if(!value)throw Error(msg+' '+JSON.stringify(detail));
}

// Intersect a radial line with the visible surface triangles. The curved
// coordinate map is only used to build a conservative broad phase.
function surface(geometry){
  const lookup=new Map();
  const vertices=[],p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const world=new T.Vector3().fromBufferAttribute(p,i);
    const {x:s,z}=toSHZ(world);
    vertices.push({world,s,z});
  }
  const index=geometry.index.array;
  for(let i=0;i<index.length;i+=3){
    const at=[0,1,2].map(k=>vertices[index[i+k]]);
    const [a,b,c]=at.map(q=>q.world);
    const triangle=new T.Triangle(a,b,c);
    const normal=triangle.getNormal(new T.Vector3());
    const spec={triangle,normal};
    const x=at.map(q=>q.s),y=at.map(q=>q.z);
    const right=Math.floor(Math.max(...x)+.001),bottom=Math.floor(Math.max(...y)+.001);
    for(let u=Math.floor(Math.min(...x)-.001);u<=right;u++)
      for(let v=Math.floor(Math.min(...y)-.001);v<=bottom;v++){
        const k=u*16384+v;
        if(!lookup.has(k))lookup.set(k,[]);
        lookup.get(k).push(spec);
      }
  }
  const origin=new T.Vector3(),ray=new T.Vector3(),test=new T.Vector3(),bary=new T.Vector3();
  return (s,z)=>{
    const list=lookup.get(Math.floor(s)*16384+Math.floor(z));
    if(!list)return -Infinity;
    toXYZ(s,0,z,origin);
    upAt(s,ray);
    let best=-Infinity;
    for(const {triangle:t,normal:n} of list){
      const d=ray.dot(n);
      if(d<.1)continue;
      const h=test.subVectors(t.a,origin).dot(n)/d;
      test.copy(origin).addScaledVector(ray,h);
      if(!t.getBarycoord(test,bary))continue;
      if(Math.min(bary.x,bary.y,bary.z)>-1.e-5)best=Math.max(best,h);
    }
    return best;
  };
}

export function channelAudit(app,strict=true){
  const {channel,plan,group}=app.riverside;
  const {reeds,margin,vines,grasses,shrubs,beds}=plan.gardens;
  const surfaceAt=surface(channel.shell.geometry);
  const floor=app.land.height;
  const v=new T.Vector3(),q=new T.Vector3(),m=new T.Matrix4();
  const counts={base:0,roots:0,woody:0,grasses:0,vines:0,fixtures:0,ladderStones:0,packing:0,collisions:0};
  const worst={};
  function record(key,d,p){
    if(!(key in worst)||worst[key].gap<d)
      worst[key]={gap:d,at:[p.s,p.z],bed:p.bed};
    if(d>.002)counts.collisions++;
  }
  for(const bed of beds){
    for(const row of bed.rows){
      for(const {s,z,h} of row.data){
        counts.base++;
        if(shelfRoom(s,z)<.1||streetAt(app.ways.roads.map,s,z,.13)>=0||
            app.ward.access.floor(s,z,Infinity,true)!=null)counts.collisions++;
      }
    }
  }
  for(const p of [...reeds,...margin]){
    for(let level=0;level<3;level++){
      const g=group.children[p.id*3+level].geometry;
      m.fromArray(p.matrix);
      let highest=-Infinity,lowest=Infinity;
      for(let k=0;k<g.attributes.position.count;k++){
        if(p.id>=8&&g.attributes.uv.getY(k)>0)continue;
        v.fromBufferAttribute(g.attributes.position,k).applyMatrix4(m);
        toSHZ(v,q);
        const height=surfaceAt(q.x,q.z);
        const gap=q.y-height;
        lowest=Math.min(lowest,gap);
        highest=Math.max(highest,gap);
        counts.roots++;
      }
      record(p.id<8?'stone':'grass',p.id<8?lowest:highest,p);
    }
  }
  const orientation=new T.Quaternion(),turn=new T.Quaternion(),scale=new T.Vector3();
  const models=app.woods.grove.group.children;
  for(const species of ['shrub','ivy','grass']){
    // Test the actual woody ends of both decoded variants and both
    // physical stem resolutions, including those culled at this pose.
    for(const obj of models){
      if(!obj.name.startsWith('Grove '+species)||!/-[01]$/.test(obj.name))continue;
      const {position,twig}=obj.geometry.attributes;
      const category=species==='ivy'?'vines':species==='shrub'?'woody':'grasses';
      const rows=species==='ivy'?vines:species==='shrub'?shrubs:grasses;
      const roots=[];
      for(let i=0;i<position.count;i++){
        const leaf=(twig.array[4*i+2]&7)>=4;
        if(species==='ivy'&&(leaf||position.getZ(i)>-.012||position.getY(i)>=0))continue;
        if(species==='shrub'&&(leaf||position.getY(i)>-.041))continue;
        if(species==='grass'&&position.getY(i)>-.01)continue;
        roots.push(i);
      }
      for(const plant of rows){
        const {s,z=-332}=plant;
        groundQuat(s,orientation);
        if(species==='ivy')orientation.multiply(turn.setFromAxisAngle(X,-Math.atan(1/5.5)));
        else orientation.multiply(turn.setFromAxisAngle(Y,plant.theta));
        m.compose(toXYZ(s,plant.seat??-.047,z),orientation,plant.scale??scale.setScalar(plant.size));
        let highest=-Infinity;
        for(const i of roots){
          v.fromBufferAttribute(position,i).applyMatrix4(m);toSHZ(v,q);
          const h=species==='shrub'?surfaceAt(q.x,q.z):floor(q.x,q.z);
          highest=Math.max(highest,q.y-h);counts[category]++;
        }
        record(category,highest,{s,z,bed:plant.bed});
      }
    }
  }
  // Finite miter cuts and pile cylinders at their exact on-screen
  // positions. At least one end of each sill must enter the pile.
  const stock=channel.logs.geometry.attributes.position;
  const timber=[];
  for(let j=0;j<stock.count;j++){
    toSHZ(v.fromBufferAttribute(stock,j),q);
    if(q.y>WATER-.04)timber.push([q.x,q.z]);
  }
  for(const p of channel.fixtures){
    const {s,z,base,r}=p;
    counts.fixtures++;
    if(!p.fender){
      record('foundations',base-floor(s,z),p);
      let d=Infinity;
      for(const [x,y] of timber){
        if(Math.abs(x-s)>.5)continue;
        d=Math.min(d,Math.hypot(x-s,y-z)-r);
      }
      record('timber',d,p);
    }
    if(streetAt(app.ways.roads.map,s,z,r)>=0||app.ward.access.floor(s,z,Infinity,true)!=null)counts.collisions++;
  }
  // Packing blocks must reach both the measured wall and a fender.
  // Transform their contact points with the actual uploaded matrices.
  const fittings=channel.k.parts.filter(p=>p.level===1&&p.mesh.name.includes(' · box '));
  const wood=fittings.find(p=>p.mesh.material.name.endsWith('oak')).mesh;
  const steel=fittings.find(p=>p.mesh.material.name.endsWith('steel')).mesh;
  const blocks=[];
  for(let i=0;i<wood.count;i++){
    wood.getMatrixAt(i,m);
    blocks.push({scale:new T.Vector3().setFromMatrixScale(m),inverse:m.clone().invert()});
  }
  for(let i=0;i<steel.count;i++){
    steel.getMatrixAt(i,m);
    v.set(0,0,-.5).applyMatrix4(m);
    toSHZ(v,q);
    const loc={s:q.x,z:q.z};
    record('masonry',q.y-floor(q.x,q.z),loc);
    v.set(0,0,.5).applyMatrix4(m);
    let gap=Infinity;
    for(const {scale,inverse} of blocks){
      q.copy(v).applyMatrix4(inverse);
      const dx=(Math.abs(q.x)-.5)*scale.x,dy=(Math.abs(q.y)-.5)*scale.y,dz=(Math.abs(q.z)-.5)*scale.z;
      gap=Math.min(gap,Math.max(dx,dy,dz));
    }
    record('packing',gap,loc);
    counts.packing++;
  }
  for(const s of ladders){
    for(const stone of plan.stones){
      const d=Math.abs(stone.s-s);
      if(d>3||stone.z> -325)continue;
      counts.ladderStones++;
      record('rung',.56+stone.size*.81-d,{s,z:-332});
    }
  }
  const result={counts,worst};
  if(strict){
    present(!counts.collisions,'Canal garden envelope',result);
    for(const k of ['base','roots','woody','grasses','vines','fixtures','packing'])present(counts[k]>0,'No '+k+' probes',result);
  }
  return result;
}
