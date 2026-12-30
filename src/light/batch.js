import * as T from 'three';
import {uniteDepth} from './rigid.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {surfaceSet} from './layout.js';

function raw(a,size){
  if(a instanceof T.BufferAttribute&&a.array instanceof Float32Array&&a.itemSize===size)return a.clone();
  const arr=new Float32Array(a.count*size);
  for(let i=0,k=0;i<a.count;i++){
    arr[k++]=a.getX(i);arr[k++]=a.getY(i);
    if(size>2)arr[k++]=a.getZ(i);
  }
  return new T.BufferAttribute(arr,size);
}
export function geometryFor(rec){
  const {g,local,mat}=rec;
  const dst=new T.BufferGeometry();
  dst.setAttribute('position',raw(g.attributes.position,3));
  dst.setAttribute('normal',raw(g.attributes.normal,3));
  dst.setAttribute('uv',g.attributes.uv?raw(g.attributes.uv,2):new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  if(g.userData.jointBounds){
    const count=g.attributes.position.count,channel=new Float32Array(count*4);
    for(let i=0;i<count;i++)channel.set(g.userData.jointBounds,4*i);
    dst.setAttribute('jointBounds',new T.BufferAttribute(channel,4));
  }
  if(mat.vertexColors&&g.attributes.color)dst.setAttribute('color',raw(g.attributes.color,3));
  if(g.index)dst.index=g.index.clone();
  else {
    const n=g.attributes.position.count;
    const index=n<65536?new Uint16Array(n):new Uint32Array(n);
    for(let i=0;i<n;i++)index[i]=i;
    dst.setIndex(new T.BufferAttribute(index,1));
  }
  dst.applyMatrix4(local);
  if(local.determinant()<0){
    const a=dst.index.array;for(let k=0;k<a.length;k+=3){const first=a[k];a[k]=a[k+1];a[k+1]=first}
  }
  return dst;
}

// The triangle order of every rigid object remains fixed. Normals use the
// inverse transpose even for non-uniformly scaled pieces of turned timber.
export function batchRoom(root,records=surfaceSet(root),gi=null){
  const buckets=new Map();
  for(const rec of records){
    const {m,mat}=rec;
    const geometry=geometryFor(rec);
    if(gi)gi.fill(rec,geometry);
    if(!buckets.has(mat))buckets.set(mat,[]);
    buckets.get(mat).push(geometry);
    m.removeFromParent();
  }
  const group=new T.Group();
  group.name='17D · rigid assemblies';
  root.add(group);
  const copies=new Map(),streams=gi?.compact?new Map():null;
  if(streams)group.userData.fixedPages=true;
  function merged(parts){
    const geo=parts.length===1?parts[0]:mergeGeometries(parts,false);
    geo.computeBoundingSphere();
    return geo;
  }
  for(const [mat,parts] of buckets){
    const geo=streams?new T.BufferGeometry():merged(parts);
    const shade=gi?gi.material(mat):mat;
    copies.set(mat,shade);
    const mesh=new T.Mesh(geo,shade);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.name=(mat.name||'Joinery')+' · '+parts.length;
    mesh.matrixAutoUpdate=false;
    group.add(mesh);
    streams?.set(mesh,parts);
  }
  uniteDepth(group,streams);
  if(streams)for(const [mesh,parts] of streams)mesh.geometry=merged(parts);
  return {group,copies};
}
