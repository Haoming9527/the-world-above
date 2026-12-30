// A support check on the detailed geometry. Each procedural primitive is
// a part. Join parts whose triangle surfaces touch to within 3.2 mm, the
// mounting tolerance for the painted decals. This detects detached trim,
// control housings, rails, instruments and ladder rungs. Contact does not
// demonstrate structural strength or watertightness.
import assert from 'node:assert/strict';
import {MeshBVH,ExtendedTriangle} from 'three-mesh-bvh';
import {Box3,BufferGeometry,BufferAttribute} from 'three';
import {Yard,m} from '../../src/flotilla/yard.js';
import {heron} from '../../src/flotilla/heron.js';
import {gannet} from '../../src/flotilla/gannet.js';
import {oriole} from '../../src/flotilla/oriole.js';
import {doorwayTravel} from '../../src/flotilla/navigation.js';

function trace(create){
  const parts=[],prototype=Yard.prototype,restore={};
  let depth=0;
  // In this Node process only, record the triangle spans written by the
  // drawing methods. A ring or decal can call grid internally.
  for(const method of ['grid','box','rod','wire','ring','sign']){
    const original=restore[method]=prototype[method];
    prototype[method]=function(mat,...args){
      const b=this.batch(mat),start=b.index.length/3;
      depth++;
      const result=original.call(this,mat,...args);
      depth--;
      if(!depth)parts.push({glass:b===this.glass,start,end:b.index.length/3,
        label:method+' '+Object.keys(m).find(key=>m[key]===mat),
        source:new Error().stack.split('\n')[2].split('/').at(-1)});
      return result;
    };
  }
  try{
    const {solid,glass}=create(0,true);
    return {solid,glass,parts};
  }finally{Object.assign(prototype,restore)}
}

function check(create,open=false){
  const {solid,glass,parts}=trace(create);
  const g=new BufferGeometry(),a=solid.attributes.position,b=glass.attributes.position;
  if(open)for(const {attributes:{position:p,leaf}} of [solid,glass]){
    for(let i=0;i<p.count;i++){
      const k=leaf.getX(i);
      if(Math.abs(k)===1)p.setXYZ(i,p.getX(i)+doorwayTravel.along*k,p.getY(i),p.getZ(i)+doorwayTravel.out);
    }
  }
  g.setAttribute('position',new BufferAttribute(new Float32Array([...a.array,...b.array]),3));
  g.setIndex([...solid.index.array,...Array.from(glass.index.array,i=>i+a.count)]);
  const count=g.index.count/3,owner=new Uint32Array(count),parents=new Uint32Array(parts.length);
  for(const [i,part] of parts.entries()){
    parents[i]=i;
    const base=part.glass?solid.index.count/3:0;
    owner.fill(i,part.start+base,part.end+base);
  }
  function root(i){
    while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i]}
    return i;
  }
  const tree=new MeshBVH(g,{indirect:true});
  const p=g.attributes.position,ix=g.index.array,tolerance=.0032;
  const tri=new ExtendedTriangle(),bounds=new Box3();
  for(let k=0;k<count;k++){
    tri.a.fromBufferAttribute(p,ix[3*k]);
    tri.b.fromBufferAttribute(p,ix[3*k+1]);
    tri.c.fromBufferAttribute(p,ix[3*k+2]);
    tri.needsUpdate=true;
    bounds.setFromPoints([tri.a,tri.b,tri.c]).expandByScalar(tolerance);
    const i=root(owner[k]);
    tree.shapecast({
      intersectsBounds:b=>bounds.intersectsBox(b),
      intersectsTriangle:(other,l)=>{
        if(l<=k)return false;
        const j=root(owner[l]);
        if(i!==j&&tri.distanceToTriangle(other)<=tolerance)parents[j]=i;
        return false;
      }
    });
  }
  const groups=new Map();
  for(const [i,part] of parts.entries()){
    const key=root(i);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(part);
  }
  console.log(create.name,open?'open':'closed',parts.length,'parts',groups.size,'connected component(s)');
  for(const [part] of [...groups.values()].sort((a,b)=>b.length-a.length).slice(1)){
    console.warn('Unsupported',part.label,part.source);
  }
  assert.equal(groups.size,1);
}
check(gannet);
check(gannet,true);
check(oriole);
check(heron);
check(heron,true);
