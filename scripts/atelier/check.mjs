import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import assert from 'node:assert/strict';
import {createSurfaces} from '../../src/surfaces/index.js';
import {createAtelier} from '../../src/atelier/index.js';
import {finishes} from '../../src/home/shell.js';
import {surfaceSet,layout} from '../../src/light/layout.js';
import {batchRoom} from '../../src/light/batch.js';
import {access,stat} from 'node:fs/promises';
import {layouts,atelierPrintSize} from '../../src/atelier/plates.js';

const maps=[];
const loader={load:(url)=>{maps.push(url);return new T.Texture()}};
const surface=createSurfaces(loader);
const m=finishes(surface);
const desk=await createAtelier({surface,loader},m);
for(const path of maps)await access('public'+path);
assert((await stat('public/atelier/print.webp')).size<600000);
const envelope=new T.Box3().setFromObject(desk,true);
const eps=4e-7;
assert(envelope.min.x>=-.985-eps&&envelope.max.x<=.985+eps);
assert(envelope.min.y>=-eps&&envelope.max.y<=2.64+eps);
assert(envelope.min.z>=.001-eps&&envelope.max.z<=.60+eps);
const all=[],M=new T.Matrix4(),mats=new Set();
const p1=new T.Vector3(),p2=new T.Vector3(),p3=new T.Vector3();
let tris=0,inverted=0,degenerate=0;
let collisions=0,prints=0;
for(const assembly of desk.children)assembly.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);
  g.computeBoundingBox();g.boundsTree=new MeshBVH(g);
  const bbox=g.boundingBox;
  assert(!(bbox.min.z<.03&&bbox.min.y<.1),'Skirting board clash');
  const name=o.parent.name+' • '+o.name+' #'+all.length;
  const n={name,o,assembly,g,bbox,links:[],wall:bbox.min.z<.001+eps||bbox.min.y<eps};
  all.push(n);mats.add(o.material);
  const {position,normal,uv,color}=g.attributes;
  assert.equal(uv.count,position.count);
  if(o.material.map?.name==='The South Orchard · plate book'){
    // Check all four limits to catch a UV seam sampling a different label.
    const trim=Object.values(layouts).find(([x,y,w,h])=>{
      const ll=new T.Box2();const v=new T.Vector2();
      for(let j=0;j<uv.count;j++)ll.expandByPoint(v.set(uv.getX(j)*atelierPrintSize,(1-uv.getY(j))*atelierPrintSize));
      return Math.max(Math.abs(ll.min.x-x),Math.abs(ll.min.y-y),Math.abs(ll.max.x-x-w),Math.abs(ll.max.y-y-h))<.001;
    });
    assert(trim,'Invalid print crop on '+name);prints++;
    if(o.name==='tray'||o.name==='pad'){
      const d=p1.fromBufferAttribute(position,0).distanceTo(p2.fromBufferAttribute(position,1));
      const sample=d*800/trim[2];
      const expected=o.name==='tray'?.1:.32;
      assert(Math.abs(sample-expected)<.00025,'Ruled scale differs from metric units');
    }
  }
  if(o.material.vertexColors)assert.equal(color.count,position.count,name);
  for(const a of [position,uv,normal,color].filter(Boolean))assert(a.array.every(Number.isFinite),name);
  const len=g.index.count;
  tris+=len/3;
  for(let j=0;j<len;j+=3){
    const a=g.index.getX(j),b=g.index.getX(j+1),c=g.index.getX(j+2);
    p1.fromBufferAttribute(position,a);p2.fromBufferAttribute(position,b);p3.fromBufferAttribute(position,c);
    p2.sub(p1).cross(p3.sub(p1));
    if(p2.lengthSq()<1e-22){degenerate++;continue}
    const avg=p1.fromBufferAttribute(normal,a);
    avg.add(p3.fromBufferAttribute(normal,b)).add(p3.fromBufferAttribute(normal,c));
    if(avg.dot(p2)<-1e-14){inverted++;if(inverted<16)console.log('Reversed',name,j)}
  }
});
const pad=.00019;
const debug=process.argv.includes('--diagnostic');
function sequence(i,j,d){return [i.name,'and',j.name,'⟶',(1000*d).toFixed(3),'mm'].join(' ')}
const expanded=new T.Box3();
for(let i=0;i<all.length;i++){
  const a=all[i];expanded.copy(a.bbox).expandByScalar(.0012);
  for(let j=0;j<i;j++){
    const b=all[j];
    if(!expanded.intersectsBox(b.bbox))continue;
    const hit=a.g.boundsTree.closestPointToGeometry(b.g,M,{},null,0,.00135);
    const d=hit?.distance??Infinity;
    if(d>pad)continue;
    a.links.push(b);b.links.push(a);
    if(a.assembly!==b.assembly&&b.o.name!=='Worktop'&&a.o.name!=='Worktop'){
      console.log('Unexpected assembly contact',sequence(a,b,d));
      collisions++;
    }
  }
}
const supported=new Set(all.filter(p=>p.wall));
for(const p of supported)for(const link of p.links)supported.add(link);
const absent=all.filter(p=>!supported.has(p));
const accounted=new Set();
for(const p of absent){
  if(accounted.has(p))continue;
  const graph=new Set([p]);for(const q of graph)for(const l of q.links)graph.add(l);
  let between=null,nearest=.012;
  for(const q of graph){
    accounted.add(q);expanded.copy(q.bbox).expandByScalar(nearest);
    for(const l of all){
      if(graph.has(l)||!expanded.intersectsBox(l.bbox))continue;
      const hit=q.g.boundsTree.closestPointToGeometry(l.g,M,{},null,0,nearest);
      if(hit&&hit.distance<nearest){nearest=hit.distance;between=sequence(q,l,nearest)}
    }
  }
  console.log('Detached',graph.size,p.name,between);
}
assert.equal(prints,Object.keys(layouts).length);
const floor=all.filter(n=>n.bbox.min.y<eps);
assert.equal(floor.length,4);
const worktop=all.find(n=>n.o.name==='Worktop'),top=worktop.bbox.max.y;
assert(Math.abs(top-.898)<eps);
let bearing=0,maxGap=0;
for(const object of desk.children){
  if(object===worktop.assembly||object.position.y>1.45)continue;
  // We know each of these tabletop pieces sits on the planar portion of
  // the top. Use the nearest actual mesh vertex and verify lateral overlap.
  const b=new T.Box3().setFromObject(object,true);
  assert(b.min.x>=worktop.bbox.min.x+.0048&&b.max.x<=worktop.bbox.max.x-.0048,object.name);
  assert(b.min.z>=worktop.bbox.min.z+.0048&&b.max.z<=worktop.bbox.max.z-.0048,object.name);
  const gap=Math.abs(b.min.y-top);
  maxGap=Math.max(maxGap,gap);assert(gap<.00001,object.name+' base gap '+gap);
  bearing++;
}
assert.equal(bearing,desk.children.length-3);
const rec=layout(surfaceSet(desk),56);
const shared=new Set(Object.values(m)),custom=[...mats].filter(x=>!shared.has(x));
const before=tris;
const {group}=batchRoom(desk,rec.records);
const after=group.children.reduce((n,x)=>n+x.geometry.index.count/3,0);
assert.equal(before,after);
const status={parts:all.length,prints,bearing,maxBaseGapMicrons:Math.round(maxGap*1e7)*.1,supported:supported.size,triangles:tris,rigidBatches:group.children.length,newMaterials:custom.length,inverted,degenerate,collisions,hash:rec.hash,probes:rec.vertexCount};
console.log(status);
if(!debug){
  assert.equal(supported.size,all.length);
  assert.equal(inverted+degenerate+collisions,0);
  assert(tris<=40000&&custom.length<=18);
}
