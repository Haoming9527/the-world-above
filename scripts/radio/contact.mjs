import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {finishes} from '../../src/home/shell.js';
import {createNightstand} from '../../src/radio/index.js';
import {TOP} from '../../src/radio/stand.js';

// Trace a sub-mm visibility field for the items on the nightstand. The room
// lightmap records longer-range transport on a coarser, metre-scale atlas.
export function traceContacts(){
  const loader={load:()=>new T.Texture()},surface=createSurfaces(loader);
  const {room,assemblies}=createNightstand({surface,loader},finishes(surface));
  const {spectacles,lamp,books,tuner}=assemblies;
  room.updateMatrixWorld(true);
  const parts=[];
  const range=.038;
  const zones=[];
  for(const obj of [books.sleeve,lamp.g,spectacles.g,tuner.g]){
    const zone=new T.Box3();
    obj.traverse(m=>{
      if(!m.isMesh||m.material.transparent)return;
      const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry;
      const g=new T.BufferGeometry();
      g.setAttribute('position',geo.attributes.position.clone());
      g.applyMatrix4(m.matrixWorld);g.computeBoundingBox();
      if(g.boundingBox.min.y>=TOP+range)return;
      zone.union(g.boundingBox);parts.push(g);
    });
    zones.push(zone.expandByScalar(range));
  }
  const mesh=mergeGeometries(parts);
  const tree=new MeshBVH(mesh);
  const w=720,h=556,count=96;
  const image=new Uint8Array(w*h).fill(255);
  const origin=new T.Vector3(),dir=new T.Vector3(),ray=new T.Ray(origin,dir);
  const unit=[];
  for(let i=0;i<count;i++){
    const f=(i+.5)/count,r=Math.sqrt(f),a=i*Math.PI*(3-Math.sqrt(5));
    unit.push([r*Math.cos(a),Math.sqrt(1-f),r*Math.sin(a)]);
  }
  let hits=0,rays=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    origin.set(-.321+.642*(x+.5)/w,TOP+.00002,.005+.496*(y+.5)/h);
    if(!zones.some(z=>z.containsPoint(origin)))continue;
    let occlusion=0;
    for(const u of unit){
      dir.fromArray(u);
      const hit=tree.raycastFirst(ray,T.DoubleSide,0,range);
      if(hit){
        const q=hit.distance/range;
        occlusion+=(1-q)*(1-q);
        hits++;
      }
    }
    image[x+y*w]=Math.round(255*(1-occlusion/count));
    rays+=count;
  }
  if(hits<1e4||rays===0)throw Error('No contacts reached');
  console.info('local visibility',{w,h,rays,hits});
  return {data:Buffer.from(image).toString('base64'),w,h};
}
