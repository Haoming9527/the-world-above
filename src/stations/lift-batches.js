import {BufferAttribute,BufferGeometry,Matrix4,Mesh,Vector3} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The guide, landings, cabin and six steel doors share the same axes.
// Each rigid assembly translates in the shaft's frame. Keep the exact
// translation column that Three would upload for the separate draws,
// including CPU subtraction of the camera on the opposite rim.
// The busiest finish spans eleven components. Larger future assemblies
// keep their existing independent draws.
const capacity=12;
const entry=/\bvoid\s+main\s*\(\s*\)\s*\{/;
function finish(source){
  const material=source.clone();
  const world=new Float32Array(capacity*3),view=new Float32Array(capacity*3);
  material.customProgramCacheKey=()=>source.customProgramCacheKey()+'-cabin';
  material.onBeforeCompile=function(shader,renderer){
    source.onBeforeCompile.call(this,shader,renderer);
    shader.uniforms.carOrigin={value:world};
    shader.uniforms.carEye={value:view};
    if(!entry.test(shader.vertexShader))throw Error('Missing lift vertex entry point');
    shader.vertexShader=shader.vertexShader.replace(entry,`
      attribute float carPiece;
      uniform vec3 carOrigin[${capacity}],carEye[${capacity}];
      void main() {
        mat4 carModel=modelMatrix,carView=modelViewMatrix;
        carModel[3].xyz=carOrigin[int(carPiece)];
        carView[3].xyz=carEye[int(carPiece)];
        #define modelMatrix carModel
        #define modelViewMatrix carView
    `);
  };
  return {material,world,view};
}

// Include both mapped and plain finishes in the existing shader preflight.
// Cabins and their sign textures are still built only on approach.
export function prepareCabins(root,m){
  const geometry=new BufferGeometry();
  for(const name of ['position','normal'])geometry.setAttribute(name,new BufferAttribute(new Float32Array(0),3));
  for(const source of [m.steel,m.sable]){
    const sample=new Mesh(geometry,finish(source).material);
    sample.name='Lift finishes • preparation';
    sample.visible=false;sample.matrixAutoUpdate=false;
    sample.userData.peninsulaIgnore=true;
    root.add(sample);
  }
}

// Each shaft has its own drive and can have a different height. Reuse
// only matching immutable buffers from the first casting of a finish.
// Even if two casings differ at a seam, their UVs may still match.
const castings=new WeakMap();
function shared(a,b){
  if(!b||a.itemSize!==b.itemSize||a.normalized!==b.normalized||a.array.constructor!==b.array.constructor||a.count!==b.count)return a;
  const bits=x=>x instanceof Float32Array?new Uint32Array(x.buffer,x.byteOffset,x.length):x;
  const x=bits(a.array),y=bits(b.array);
  for(let i=0;i<x.length;i++)if(x[i]!==y[i])return a;
  return b;
}

function stream(parts){
  const {material,world,view}=finish(parts[0].material);
  const geometry=mergeGeometries(parts.map(o=>o.geometry));
  const prior=castings.get(parts[0].material);
  if(!prior)castings.set(parts[0].material,geometry);
  else{
    geometry.setIndex(shared(geometry.index,prior.index));
    for(const [id,attr] of Object.entries(geometry.attributes)){
      geometry.setAttribute(id,shared(attr,prior.attributes[id]));
    }
  }
  const segment=new Uint8Array(geometry.attributes.position.count);
  const starts=[0];
  let offset=0;
  for(let i=0;i<parts.length;i++){
    const o=parts[i],g=o.geometry;
    const end=offset+g.attributes.position.count;
    segment.fill(i,offset,end);
    starts.push(starts[i]+g.index.count);
    // The offline tracer walks these meshes in authoring order, including
    // hidden parts. Keep their local indices and exact attribute slices
    // without retaining a second set of vertices.
    const slice=new BufferGeometry();
    for(const [id,{array,itemSize,normalized}] of Object.entries(geometry.attributes)){
      slice.setAttribute(id,new BufferAttribute(array.subarray(offset*itemSize,end*itemSize),itemSize,normalized));
    }
    slice.setIndex(g.index);
    slice.boundingSphere=g.boundingSphere;
    o.geometry=slice;
    o.visible=false;
    offset=end;
  }
  geometry.setAttribute('carPiece',new BufferAttribute(segment,1));
  const mesh=new Mesh(geometry,material);
  mesh.name='Lift assembly · '+parts.length;
  mesh.receiveShadow=true;
  mesh.userData.peninsulaIgnore=true;
  mesh.matrixAutoUpdate=false;
  mesh.renderOrder=parts[0].renderOrder;
  // Omit the winding gear or pit if they fall outside this pass.
  mesh.intersectsFrustum=frustum=>{
    let first=0,last=parts.length-1;
    while(first<=last&&!frustum.intersectsObject(parts[first]))first++;
    if(first>last)return false;
    while(last>first&&!frustum.intersectsObject(parts[last]))last--;
    geometry.setDrawRange(starts[first],starts[last+1]-starts[first]);
    return true;
  };
  const tmp=new Vector3(),eye=new Matrix4();
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    for(let i=0;i<parts.length;i++){
      tmp.setFromMatrixPosition(parts[i].matrixWorld).toArray(world,3*i);
      eye.multiplyMatrices(camera.matrixWorldInverse,parts[i].matrixWorld);
      tmp.setFromMatrixPosition(eye).toArray(view,3*i);
    }
  };
  return mesh;
}

export function cabinStreams(root,materials){
  // The shared finishes precede the platform in Three's opaque material
  // order. Keep that sequence where seals, trim and deck meet at equal
  // depth, even though each merged finish gets a new material id.
  // Later additions such as indicators keep their original order.
  const order=new Map(Object.values(materials)
    .filter(m=>m?.isMeshStandardMaterial&&!m.transparent)
    .sort((a,b)=>a.id-b.id)
    .map((m,i,all)=>[m,(i-all.length)/(all.length+1)]));
  const batches=new Map();
  const up=new Vector3().setFromMatrixColumn(root.matrixWorld,1),p=new Vector3(),height=new Map();
  root.traverseVisible(o=>{
    if(!o.isMesh||o.userData.depthOnly||o.renderOrder)return;
    const m=o.material,g=o.geometry;
    if(!order.has(m))return;
    o.renderOrder=order.get(m);
    if(o.castShadow||o.isInstancedMesh||o.isSkinnedMesh||!o.receiveShadow||!g.index)return;
    if(m.emissive.getHex()||m.vertexColors||m.displacementMap||m.alphaTest)return;
    // The hoist cables change scale. They and all depth proxies retain
    // their original draws, as do lamps, call switches and clear glazing.
    for(let i=0;i<12;i++)if(o.matrixWorld.elements[i]!==root.matrixWorld.elements[i])return;
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push(o);
    if(!g.boundingSphere)g.computeBoundingSphere();
    height.set(o,p.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld).dot(up));
  });
  for(const parts of batches.values()){
    if(parts.length>1&&parts.length<=capacity)root.add(stream(parts.sort((a,b)=>height.get(a)-height.get(b))));
  }
}
