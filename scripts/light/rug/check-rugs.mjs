// Exercise the actual assembled meshes without a browser or a light cache.
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {samples} from './nap.mjs';

function stats(values,scale=1000){
  const a=values.toSorted((x,y)=>x-y);
  return [0,.5,.95,1].map(t=>+(scale*a[Math.floor(t*(a.length-1))]).toFixed(4));
}

function inspect(g,upper=false){
  const {position:p,normal:n,color,uv}=g.attributes;
  const indices=g.index.array;
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),v=a.clone();
  let low=1,high=0,smallest=1,nY=1,err=0;
  for(const attr of [p,n,color,uv])assert.ok(attr.array.every(Number.isFinite));
  for(let i=0;i<p.count;i++){
    low=Math.min(low,p.getY(i));high=Math.max(high,p.getY(i));
    const len=v.fromBufferAttribute(n,i).length();
    assert.ok(Math.abs(len-1)<1.e-5);
  }
  for(let i=0;i<indices.length;i+=3){
    a.fromBufferAttribute(p,indices[i]);
    b.fromBufferAttribute(p,indices[i+1]);
    c.fromBufferAttribute(p,indices[i+2]);
    const d=b.sub(a).cross(c.sub(a));
    smallest=Math.min(smallest,d.length());
    d.normalize();
    nY=Math.min(nY,d.y);
    for(let k=0;k<3;k++)if(v.fromBufferAttribute(n,indices[i+k]).dot(d)<-.75)err++;
  }
  assert.ok(low>=-1.e-7&&high<.026,'surface outside intended elevation');
  assert.ok(smallest>1.e-8,'collapsed triangle');
  if(upper)assert.ok(nY>.76,'one height per chart point');
  return {vertices:p.count,triangles:indices.length/3,minY:low,maxY:high,flipped:err};
}

function ring(g,track){
  const geom=new T.BufferGeometry();
  const {start,ring:n,points,offset}=track;
  const positions=g.attributes.position.array.slice(start*3,(start+n*points.length)*3);
  geom.setAttribute('position',new T.BufferAttribute(positions,3));
  const count=3*(2*n*(points.length-1)+n-2);
  geom.setIndex(Array.from(g.index.array.slice(offset,offset+count),j=>j-start));
  return geom;
}

function ties({edge,cords,tracks}){
  const rim=new MeshBVH(edge.clone());
  const id=new T.Matrix4();
  let neck,knots=0;
  const tip=[],clearance=[],span=[],bend=[];
  for(const item of tracks){
    const g=ring(cords,item);
    if(item.knotted){
      knots++;
      assert.ok(rim.intersectsGeometry(g,id),'knot detached from bound edge');
      neck=new MeshBVH(g);
      continue;
    }
    assert.ok(neck.intersectsGeometry(g,id),'cord detached at tie');
    const p=item.points;
    const end=p.at(-1);
    tip.push(end.y-end.h);
    clearance.push(Math.min(...p.map(q=>q.y-q.h)));
    span.push(Math.hypot(end.x-p[0].x,end.z-p[0].z));
    for(let i=1;i<p.length-1;i++){
      const a=p[i-1],b=p[i],c=p[i+1];
      const d=new T.Vector2(b.x-a.x,b.z-a.z);
      const e=new T.Vector2(c.x-b.x,c.z-b.z);
      bend.push(d.angleTo(e)*180/Math.PI);
    }
  }
  assert.ok(Math.max(...tip)<.0075);
  assert.ok(Math.min(...clearance)>=0&&Math.max(...clearance)<.004);
  assert.ok(clearance.filter(x=>x<.00025).length/clearance.length>.77);
  assert.ok(Math.max(...bend)<50);
  return {knots,cords:tip.length,tipMM:stats(tip),minGapMM:stats(clearance),
          spanMM:stats(span),bendDegrees:stats(bend,1)};
}

function support({config,feet,core,table,chair,rug}){
  const cloth=new MeshBVH(core.clone());
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0));
  function sample(x,z){
    ray.origin.set(x,.12,z);
    const surface=cloth.raycastFirst(ray,T.DoubleSide);
    assert.ok(surface);
    return surface.point.y;
  }
  const rim=[],contact=[],bearing=[],drop=[];
  for(const foot of feet){
    for(let j=0;j<96;j++){
      const u=Math.PI*2*j/96;
      const c=Math.cos(u),s=Math.sin(u);
      for(const t of [0,.5,.9,1]){
        const r=foot.r*t;
        contact.push(sample(foot.x+c*r,foot.z+s*r)-foot.y);
      }
      for(const distance of [.018,.022,.03]){
        const r=foot.r+distance;
        drop.push(sample(foot.x+c*r,foot.z+s*r)-foot.y);
      }
    }
  }
  if(feet.length){
    // Verify contact again at every actual bearing vertex without
    // relying on the fitted circle or the analytical shadow contour.
    assert.equal(feet.length,8);
    const inverse=rug.matrixWorld.clone().invert();
    for(const item of [chair,table])for(const m of item.children){
      if(!m.geometry)continue;
      const mat=inverse.clone().multiply(m.matrixWorld);
      const p=m.geometry.attributes.position,v=new T.Vector3();
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(mat);
        if(Math.abs(v.y-config.t)>.000001)continue;
        assert.ok(feet.some(f=>Math.hypot(f.x-v.x,f.z-v.z)<=f.r+.000001));
        bearing.push(v.y-sample(v.x,v.z));
      }
    }
    assert.ok(bearing.length>=96);
    assert.ok([...bearing,...contact].every(y=>Math.abs(y)<.000005));
    assert.ok(Math.min(...drop)>.0016&&Math.max(...drop)<.008);
  }
  for(let i=0;i<640;i++){
    const q=i/639-.5;
    for(const side of [-1,1]){
      const x=side*(config.w*.5-.012);
      const z=side*(config.h*.5-.012);
      rim.push(sample(x,q*(config.h-.024)));
      rim.push(sample(q*(config.w-.024),z));
    }
  }
  assert.ok(Math.max(...rim)-Math.min(...rim)>.008);
  return {feet:feet.length,supports:bearing.length,rays:contact.length,
          maxGapUm:Math.max(0,...[...contact,...bearing].map(Math.abs))*1.e6,
          shoulderMM:drop.length?stats(drop):[],rimMM:stats(rim)};
}

for(const data of samples()){
  const {config,core,edge,cords}=data;
  const face=inspect(core,true),binding=inspect(edge),cotton=inspect(cords);
  console.log(config.body,{face,binding,cotton});
  assert.equal(face.flipped+binding.flipped+cotton.flipped,0);
  console.log(ties(data),support(data));
}
