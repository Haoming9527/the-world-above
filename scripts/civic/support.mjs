/** Disjoint triangle islands whose actual surfaces meet within 0.55 mm. */
import * as T from 'three';
import {pathToFileURL} from 'node:url';
import {forms,levels,construct} from '../../src/civic/models.js';
import {distance} from './clearance.mjs';

function sets(n){
  const parent=Uint32Array.from({length:n},(_,i)=>i);
  function root(i){
    let p=i;
    while(p!==parent[p])p=parent[p];
    while(parent[i]!==p){const j=parent[i];parent[i]=p;i=j;}
    return p;
  }
  function link(a,b){parent[root(a)]=root(b);}
  return {root,link};
}
function islands(g){
  const {position:p}=g.attributes;
  const {array:ix}=g.index;
  const links=sets(p.count);
  for(let i=0;i<ix.length;i+=3){
    links.link(ix[i],ix[i+1]);links.link(ix[i],ix[i+2]);
  }
  const batches=new Map();
  for(const i of ix){
    const key=links.root(i);
    if(!batches.has(key))batches.set(key,{refs:new Map(),vertices:[],faces:[]});
    const {refs,vertices,faces}=batches.get(key);
    if(!refs.has(i)){
      refs.set(i,vertices.length/3);
      vertices.push(p.getX(i),p.getY(i),p.getZ(i));
    }
    faces.push(refs.get(i));
  }
  const parts=[];
  for(const {vertices,faces} of batches.values()){
    const part=new T.BufferGeometry();
    part.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    part.setIndex(faces);part.computeBoundingBox();
    parts.push(part);
  }
  return parts.sort((a,b)=>a.boundingBox.min.x-b.boundingBox.min.x);
}

export function support(geometry,tolerance=.00055){
  const parts=islands(geometry),touch=sets(parts.length);
  for(const [i,first] of parts.entries()){
    const box=first.boundingBox.clone().expandByScalar(tolerance);
    for(let j=i+1;j<parts.length;j++){
      const next=parts[j];
      if(next.boundingBox.min.x>box.max.x)break;
      if(!box.intersectsBox(next.boundingBox)||touch.root(i)===touch.root(j))continue;
      if(distance(first,next)<=tolerance||distance(next,first)<=tolerance)touch.link(i,j);
    }
  }
  const groups=new Map();
  for(const [i,part] of parts.entries()){
    const id=touch.root(i);
    if(!groups.has(id))groups.set(id,{box:new T.Box3(),pieces:0});
    const group=groups.get(id);
    group.box.union(part.boundingBox);
    group.pieces++;
  }
  return [...groups.values()].sort((a,b)=>b.pieces-a.pieces);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const names=process.argv.slice(2);
  for(const name of (names.length?names:Object.keys(forms)))for(const level of levels(name)){
    const pieces=support(construct(name,level).geometry);
    const floating=pieces.filter(p=>p.box.min.y>.0001);
    const coords=box=>[...box.min,...box.max].map(v=>Math.round(v*1000)).join('/');
    console.log(name,level,pieces.length,'groups',floating.length,'floating',floating.slice(0,9).map(p=>coords(p.box)).join(' '));
  }
}
