// CPU equivalent of the residents' dual-quaternion skinning. The full
// triangle meshes are checked in hull space at several seated phases.
import * as T from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import {readFileSync} from 'node:fs';
import {decodeResidents} from '../../src/residents/load.js';
import {gannet} from '../../src/flotilla/gannet.js';

const packed=readFileSync(new URL('../../public/residents/quay.bin',import.meta.url));
const h=await decodeResidents(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength));
const rowWidth=h.bones*8+8;
function skin(m,frame){
  const {position,ids,blend}=m.attributes;
  const o=(h.walk+h.idle+h.rise+1+frame)*rowWidth;
  const v=new Float32Array(position.count*3);
  for(let i=0;i<position.count;i++){
    let x=0,y=0,z=0,w=0,a=0,b=0,c=0,d=0;
    for(let j=0;j<4;j++){
      const scale=blend.getComponent(i,j);
      if(scale<=0)continue;
      const k=o+ids.getComponent(i,j)*8;
      x+=scale*m.motion[k];y+=scale*m.motion[k+1];z+=scale*m.motion[k+2];w+=scale*m.motion[k+3];
      a+=scale*m.motion[k+4];b+=scale*m.motion[k+5];c+=scale*m.motion[k+6];d+=scale*m.motion[k+7];
    }
    const magnitude=2/(x*x+y*y+z*z+w*w);
    const px=position.getX(i),py=position.getY(i),pz=position.getZ(i);
    const tx=y*pz-z*py+w*px;
    const ty=z*px-x*pz+w*py;
    const tz=x*py-y*px+w*pz;
    v[i*3]=px+magnitude*(y*tz-z*ty+w*a-d*x+y*c-z*b);
    v[i*3+1]=py+magnitude*(z*tx-x*tz+w*b-d*y+z*a-x*c);
    v[i*3+2]=pz+magnitude*(x*ty-y*tx+w*c-d*z+x*b-y*a);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(v,3));g.setIndex(m.indices[0].clone());
  return g;
}

function describe(){
  for(const m of h.models){
    const extents=[0,.40,.46,.57,.75,.98,1.19].map(min=>({min,x:9,X:-9,z:9,Z:-9}));
    let floor=1,contact=1,top=0;
    for(let f=0;f<h.rest;f+=4){
      const pos=skin(m,f).attributes.position;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        floor=Math.min(floor,y);top=Math.max(top,y);
        if(z<.14)contact=Math.min(contact,y);
        for(let j=0;j<extents.length;j++){
          const e=extents[j];
          if(y>=e.min&&(j===extents.length-1||y<extents[j+1].min)){
            e.x=Math.min(e.x,x);e.X=Math.max(e.X,x);
            e.z=Math.min(e.z,z);e.Z=Math.max(e.Z,z);
          }
        }
      }
    }
    console.log(m.style,[floor,contact,top].map(x=>x.toFixed(3)),extents.map(e=>[e.min,e.x,e.X,e.z,e.Z].map(a=>a.toFixed(2)).join(' ')));
  }
}
if(process.argv.includes('--describe'))describe();

import assert from 'node:assert/strict';
import {manifest,seatMatrix,rowX,carpet,cushion} from '../../src/flotilla/cabin.js';
const contact=new T.Line3();
const occupancy=new Set();
for(const [ship,id,row,side] of manifest){
  assert(id>=3000&&id<3100&&Math.abs(rowX(row))>1.15);
  assert(!occupancy.has([ship,row,side].join()));
  occupancy.add([ship,row,side].join());
}
const map=new Map();
for(const [,id,row,side] of manifest){
  const k=id%h.models.length;
  if(!map.has(k))map.set(k,[]);
  map.get(k).push(seatMatrix(row,side).scale(new T.Vector3(1.04,1,1)));
}
const vessels=[0,1].map(lod=>Object.values(gannet(lod,true)).map(g=>new MeshBVH(g)));
const phases=Number(process.argv.find(a=>a.match(/^\d+$/))||8);
let failures=0,maxSole=0,maxSeat=0,walk=0;
for(const [index,seats] of map){
  const m=h.models[index];
  let overlaps=0;
  for(let f=0;f<h.rest;f+=Math.max(1,Math.floor(h.rest/phases))){
    const g=skin(m,f),tree=new MeshBVH(g);
    const p=g.attributes.position;
    let sole=1,patch=1;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),z=p.getZ(i);
      sole=Math.min(sole,y);
      if(z<.14)patch=Math.min(patch,y);
    }
    maxSole=Math.max(maxSole,Math.abs(sole));
    maxSeat=Math.max(maxSeat,Math.abs(patch+carpet-cushion));
    for(const [lod,boat] of vessels.entries())for(const bvh of boat)for(const root of seats){
      bvh.bvhcast(tree,root,{intersectsTriangles(a,b){
        if(!a.intersectsTriangle(b,contact))return false;
        for(const v of [contact.start,contact.end]){
          if(v.y<=carpet+.006||Math.abs(v.y-cushion)<.012)continue;
          if(overlaps++<1)console.log('Unexpected contact',m.style,'LOD',lod,root.elements[12],v.toArray());
        }
        return false;
      }});
      walk++;
    }
    g.dispose();
  }
  failures+=overlaps;
}
console.log('BVH comparisons',walk,'max sole / seat error in mm',Math.round(maxSole*1e4)/10,Math.round(maxSeat*1e4)/10,'unexpected contacts',failures);
assert(maxSole<.005&&maxSeat<.012&&failures===0);
