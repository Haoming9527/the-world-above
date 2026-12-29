// Reconstruct contiguous shells from the indexed draw batches. Shared edges
// at a UV seam have equal positions but may have separate normals or colours.
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {createLibrary,placeCar} from '../../src/transit/library.js';
import {m} from '../../src/transit/form.js';
import assert from 'node:assert/strict';

const {levels}=createLibrary();
const cache=new WeakMap();
const p=new T.Vector3();
function components(geo){
  if(cache.has(geo))return cache.get(geo);
  const {position,dye}=geo.attributes;
  const parent=Array.from({length:position.count},(_,i)=>i);
  function root(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
    return i;
  }
  const index=geo.index.array,coincident=new Map();
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i);
    const key=[Math.round(1e6*p.x),Math.round(1e6*p.y),Math.round(1e6*p.z)].join('/');
    if(coincident.has(key))parent[i]=coincident.get(key);
    else coincident.set(key,i);
  }
  for(let j=0;j<index.length;j+=3){
    const a=root(index[j]),b=root(index[j+1]),c=root(index[j+2]);
    parent[b]=a;parent[c]=a;
  }
  const list=new Map();
  for(let j=0;j<index.length;j++){
    const k=root(index[j]);
    if(!list.has(k)){
      const name=Object.keys(m).find(key=>m[key].rgb.every((n,i)=>dye.array[index[j]*4+i]===n));
      list.set(k,{name,indices:[]});
    }
    list.get(k).indices.push(index[j]);
  }
  const result=[...list.values()];
  cache.set(geo,result);
  return result;
}
const matrix=new T.Matrix4(),check=new T.Box3();
// Decal faces include the thickness of the ink, carrier and backing
// sheet. Rigid parts have a much smaller join tolerance.
const tolerance=.00155,solid=.00015;
function distance(a,b,lim=tolerance){
  if(a.g.boundsTree.intersectsGeometry(b.g,matrix))return 0;
  const near=(a,b)=>a.g.boundsTree.closestPointToGeometry(b.g,matrix,{},null,0,lim)?.distance??Infinity;
  return Math.min(near(a,b),near(b,a));
}
function fit(line,aperture,radius=0){
  const pieces=[];
  const emit=(level,key,M)=>{
    for(const {geo} of levels[level][key]){
      const pos=geo.attributes.position;
      for(const component of components(geo)){
        const xyz=new Float32Array(component.indices.length*3);
        let tread=false;
        for(let i=0;i<component.indices.length;i++){
          p.fromBufferAttribute(pos,component.indices[i]);
          if(key==='wheel'&&Math.abs(p.x)>.7175&&p.y<-.3549)tread=true;
          p.applyMatrix4(M);
          p.toArray(xyz,i*3);
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.BufferAttribute(xyz,3));
        g.computeBoundingBox();g.boundsTree=new MeshBVH(g);
        const node={print:component.name==='print',name:key+'/'+component.name+' #'+pieces.length,g,tread,box:g.boundingBox};
        node.parent=node;pieces.push(node);
      }
    }
  };
  const car={matrix,end:-1,lead:-1,line,doors:[aperture,aperture]};
  const following={matrix:new T.Matrix4().makeTranslation(0,0,18),end:0};
  if(radius){
    const bend=18/radius;
    following.matrix.makeRotationY(bend).setPosition(radius*(1-Math.cos(bend)),0,radius*Math.sin(bend));
    car.bogies=[-5.8,5.8].map(z=>new T.Matrix4().makeRotationY(Math.asin(z/radius)).setPosition(0,0,z));
    car.meters=1.883;
  }
  placeCar(car,following,0,emit);
  function root(n){
    while(n!==n.parent){n.parent=n.parent.parent;n=n.parent}
    return n;
  }
  const ordered=[...pieces].sort((a,b)=>a.box.min.z-b.box.min.z);
  let pairs=0;
  for(let i=0;i<ordered.length;i++){
    const a=ordered[i];
    check.copy(a.box).expandByScalar(tolerance);
    for(let j=i+1;j<ordered.length;j++){
      const b=ordered[j];
      if(b.box.min.z>check.max.z)break;
      if(!check.intersectsBox(b.box)||root(a)===root(b))continue;
      pairs++;
      if(a.print||b.print)continue;
      if(distance(a,b,solid)<solid)root(b).parent=root(a);
    }
  }
  // A decal can be supported by the body but cannot carry another part.
  for(const a of pieces)if(a.print){
    check.copy(a.box).expandByScalar(tolerance);
    for(const b of pieces){
      if(b.print||!check.intersectsBox(b.box))continue;
      if(distance(a,b,tolerance)<tolerance){a.parent=root(b);break}
    }
  }
  const ground=pieces.filter(n=>n.tread);
  const primary=new Set(ground.map(root));
  const floating=new Map();
  for(const n of pieces){
    const k=root(n);
    if(primary.has(k))continue;
    if(!floating.has(k))floating.set(k,[]);
    floating.get(k).push(n);
  }
  console.log(line,'door',aperture,'radius',radius||'straight',pieces.length,'pieces',ground.length,'rail contacts',primary.size,'assemblies',pairs,'pair tests',floating.size,'unsupported groups');
  const point=v=>v.getCenter(p).toArray().map(n=>n.toFixed(3)).join(' ');
  for(const group of floating.values()){
    let nearest=.14,match='unknown';
    for(const a of group){
      check.copy(a.box).expandByScalar(nearest);
      for(const b of pieces){
        if(!check.intersectsBox(b.box)||root(a)===root(b))continue;
        const d=distance(a,b,nearest);
        if(d<nearest){nearest=d;match=a.name+' to '+b.name}
      }
    }
    console.log('Detached',group.length,group[0].name,point(group[0].box),match,'gap in mm',(1000*nearest).toFixed(3));
  }
  assert(ground.length===8&&primary.size===1&&floating.size===0);
}
fit('express',0);
fit('local',1);
fit('express',.53);
fit('local',0,130);
