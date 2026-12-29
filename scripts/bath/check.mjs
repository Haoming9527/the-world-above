import {model} from './model.mjs';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {HOME} from '../../src/base/space.js';
import {homeBarriers,Barriers,Player,BODY,HEAD} from '../../src/controls/physics.js';
import {basinX,basinZ,deckHeight,mirrorCenter} from '../../src/bath/casework.js';
import {wetEdge,drainX,wetHeight} from '../../src/bath/lining.js';
const {room,mirror,barriers,urls}=model();
const soft=process.argv.includes('--inspect');
const check=(ok,message)=>{if(!ok&&soft)console.warn(message);else assert(ok,message)};
const near=(a,b,tol,name='test')=>check(Math.abs(a-b)<=tol,name+' '+a+' vs '+b);
const parts=[],mats=new Set();
function named(name){const o=room.getObjectByName(name);assert(o,name);return o}
function title(o){return o.index+' '+o.parent.name+' • '+o.name}
const bounds=o=>new T.Box3().setFromObject(o,true);
const parent=[];
function root(i){while(parent[i]!==i)i=parent[i];return i}
const merge=(i,j)=>parent[root(j)]=root(i);
let triangles=0;
const bad=new Map();
room.traverse(o=>{
  if(!o.geometry)return;
  const g=o.geometry;
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),o.name);
  if(o.material.vertexColors)assert(g.attributes.color);
  assert(o.material.transparent||o===mirror||o.material.userData.alwaysOn);
  let n=0;
  const normal=g.attributes.normal;
  for(let i=0;i<normal.count;i++){
    const len=(new T.Vector3()).fromBufferAttribute(normal,i).length();
    if(len<.8||len>1.2)n++;
  }
  if(n)bad.set(o.name,(bad.get(o.name)||0)+n);
  const nTri=(g.index||g.attributes.position).count/3;
  const point=(i)=>new T.Vector3().fromBufferAttribute(g.attributes.position,g.index?.getX(i)??i);
  for(let i=0;i<nTri*3;i+=3){
    const a=point(i),b=point(i+1),c=point(i+2);
    check(b.sub(a).cross(c.sub(a)).lengthSq()>1e-20,'Empty facet on '+o.name);
  }
  triangles+=nTri;
  mats.add(o.material);o.index=parts.length;
  parts.push(o);
  o.b=bounds(o);parent.push(o.index);
  assert(o.b.min.x>=-4.201&&o.b.max.x<=-1.1469&&o.b.min.z>2.822&&o.b.max.z<=4.2001,o.name+' out of bounds');
  assert(o.b.min.y>=-.001&&o.b.max.y<=3,o.name+' height');
});
check(!bad.size,'Invalid normals '+JSON.stringify([...bad]));
let bytes=0;
for(const url of urls){
  const size=(await fs.stat(new URL('../../public'+url,import.meta.url))).size;
  assert(size>0);
  if(url.startsWith('/bath/'))bytes+=size;
}
console.log({triangles,materials:mats.size,parts:parts.length,bytes});
check(triangles<=42_000&&mats.size<=14&&bytes<600_000,'Geometry, materials or transfer budget exceeded');

function geo(o){
  if(!o.measured){
    const g=o.geometry.clone().applyMatrix4(o.matrixWorld);
    g.boundsTree=new MeshBVH(g);o.measured=g;
  }
  return o.measured;
}
const none=new T.Matrix4();
let narrow=0;
function distance(a,b,max=Infinity){
  narrow++;
  return geo(a).boundsTree.closestPointToGeometry(geo(b),none,{},null,1e-10,max)?.distance??Infinity;
}
function overlaps(a,b){
  return geo(a).boundsTree.intersectsGeometry(geo(b),none);
}
function at(a,b){
 const gap=distance(a,b);
 check(gap<=.000045,title(a)+' gap of '+(gap*1000).toFixed(4)+' mm to '+title(b));
}
at(named('Bored washbasin'),named('Stone counter'));
at(named('Glazed soap dish'),named('Stone counter'));
at(named('Stoneware tumbler'),named('Stone counter'));
at(named('Brush handle'),named('Stoneware tumbler'));
check(!overlaps(named('Brush handle'),named('Stoneware tumbler')),'Brush enters the ceramic');
const tray=named('Cedar and lye');
const soap=named('Sandal soap');
at(soap,tray.children[1]);at(soap,tray.children[2]);
const rack=named('Refill shelf');
const flasks=parts.filter(o=>o.name==='Returnable flask');
for(const o of flasks)at(o,rack.children[0]);
at(named('Glazed jar'),rack.children[0]);
check(!overlaps(named('Handset grip'),named('Jet surround')),'Handle pierces jet plate');
check(!overlaps(named('Handset grip'),named('Hose crimp')),'Ferrule enters grip');
const towel=named('Ribbed cotton loop');
const towelMount=named('Heated rail').children.at(-2);
near(distance(towel,towelMount),0,.00025,'Towel to rail');
for(const o of parts.filter(o=>o.name==='Nozzle'))at(o,named('Jet surround'));
check(!overlaps(...flasks),'Bottles collide');
check(!overlaps(named('Bored washbasin'),named('Glazed soap dish')),'Wet soap crosses bowl');
const alcove=parts.filter(o=>o.name==='Stacked folds');
for(let i=1;i<alcove.length;i++)if(i!==3)at(alcove[i],alcove[i-1]);

// Determine connected supports with a BVH on every actual rigid part.
// Any separate island gets its nearest pair reported in millimetres.
const tolerance=.00035;
for(const o of parts){
  const test=o.b.clone().expandByScalar(tolerance);
  for(let i=o.index+1;i<parts.length;i++){
    const b=parts[i];
    if(root(i)===root(o.index)||!test.intersectsBox(b.b))continue;
    if(distance(o,b,tolerance*1.5)<tolerance)merge(i,o.index);
  }
}
const sets=new Map();
for(const o of parts){
  const key=root(o.index);if(!sets.has(key))sets.set(key,[]);sets.get(key).push(o);
}
let islands=[...sets.values()].sort((a,b)=>b.length-a.length);
if(islands.length>1){
  const main=islands[0];
  for(const island of islands.slice(1)){
    let shortest=Infinity,pair='';
    for(const a of island){
      const bb=a.b.clone().expandByScalar(.02);
      for(const b of main){
        if(!bb.intersectsBox(b.b))continue;
        const gap=distance(a,b,shortest);
        if(gap<shortest){shortest=gap;pair=title(a)+' / '+title(b)}
      }
    }
    console.warn('Isolated',island.length,shortest*1000,pair||title(island[0]));
  }
}
check(islands.length===1,'Disconnected supports');
const ray=new T.Raycaster();
const under=(x,y,z)=>{
  ray.set(new T.Vector3(x,y,z),new T.Vector3(0,-1,0));
  const hit=ray.intersectObjects(parts,false)[0];
  assert(hit);
  return hit;
};
const drop=under(basinX,.997,basinZ+.005);
check(drop.object.name==='Waste cap','Water misses drain, hits '+title(drop.object));
for(const z of [3.22,3.6,3.913]){
  const a=under(wetEdge-.006,.05,z),b=under(drainX+.006,.05,z);
  near(a.point.y,wetHeight(a.point.x),.00005,'Near tray level');
  near(b.point.y,wetHeight(b.point.x),.00005,'Far tray level');
  const slope=(a.point.y-b.point.y)/(a.point.x-b.point.x);
  check(slope>=.014&&slope<=.018,'Unusable wet tray pitch '+slope);
}
mirror.geometry.computeBoundingSphere();
const center=mirror.geometry.boundingSphere.center.clone().applyMatrix4(mirror.matrixWorld);
near(center.distanceTo(new T.Vector3(...mirrorCenter)),0,.0001,'Mirror position');
near(new T.Vector3(0,0,1).transformDirection(mirror.matrixWorld).z,-1,.0001,'Mirror facing');

// Clip actual triangles to the player's contact band, then compare the swept
// circle with their horizontal projection. Independent of collider geometry.
function clip(poly,h,above){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const ka=(a.y>=h)===above,kb=(b.y>=h)===above;
    if(ka)out.push(a);
    if(ka!==kb)out.push(a.clone().lerp(b,(h-a.y)/(b.y-a.y)));
  }
  return out;
}
const prisms=[];
for(const part of parts){
  if(part.b.min.y>=HEAD||part.b.max.y<.165)continue;
  const g=geo(part),p=g.attributes.position,ii=g.index;
  const tris=[];
  for(let t=0;t<ii.count;t+=3){
    const pts=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,ii.getX(t+k)));
    const trimmed=clip(clip(pts,.165,true),HEAD,false);
    if(trimmed.length)tris.push(trimmed);
  }
  prisms.push({part,bb:part.b.clone().expandByScalar(BODY+.12),tris});
}
let minimum=.5,descriptor='',sweeps=0;
function testBody({x,z}){
  for(const {bb,part,tris} of prisms){
    if(x<bb.min.x||x>bb.max.x||z<bb.min.z||z>bb.max.z)continue;
    for(const points of tris){
      let inside=false,best=1e8;
      for(let k=0;k<points.length;k++){
        const a=points[k],b=points[(k+1)%points.length];
        const dx=b.x-a.x,dz=b.z-a.z;
        let t=0;
        const length=dx*dx+dz*dz;
        if(length>0)t=Math.min(1,Math.max(0,((x-a.x)*dx+(z-a.z)*dz)/length));
        const d=(x-a.x-dx*t)**2+(z-a.z-dz*t)**2;
        best=Math.min(d,best);
        if((a.z>z)!==(b.z>z) && x<a.x+dx*(z-a.z)/dz)inside=!inside;
      }
      if(inside)best=0;
      sweeps++;
      if(best<minimum**2){
        minimum=Math.sqrt(best);
        descriptor=title(part)+' near '+x+' '+z;
      }
    }
  }
}

// Traverse between both jambs, pass the WC and reach the riser. Use the
// production body's vertical and radial limits and actual collision sweep.
const colliders=new Barriers();
homeBarriers(colliders);
for(const o of barriers.items)colliders.box(o.x,o.z,2*o.a,2*o.b,o.low,o.high);
const camera=new T.PerspectiveCamera(58,1.66,.038,40);
const visitor=new Player(camera,colliders);
visitor.pose([-.48,HOME,3.5],Math.PI/2,0);
const support={support(){return true}};
const markers=[[-1.4,3.44],[-1.72,3.32],[-2.508,3.213],[-3.457,3.162],[-3.548,3.595]];
let walk=0;
for(const [x,z] of [...markers,...markers.slice(0,-1).reverse(),[-.48,3.5]]){
  for(let i=0;i<180;i++){
    const deltaX=x-visitor.p.x,deltaZ=z-visitor.p.z;
    const d=Math.hypot(deltaX,deltaZ);
    if(d<.013)break;
    visitor.yaw=Math.atan2(deltaX,-deltaZ)*-1;
    visitor.tick(1/60,{x:0,z:-Math.min(1,d*4.9),run:false},support,true);
    testBody(visitor.p);walk++;
  }
  near(Math.hypot(visitor.p.x-x,visitor.p.z-z),0,.035,'Route '+x+' '+z+' actual '+visitor.p.toArray());
}
console.log({narrow,components:islands.length,walk,travel:visitor.total,sweeps,minimum,descriptor});
check(minimum>=BODY-.0002,'Visitor clips '+descriptor);
