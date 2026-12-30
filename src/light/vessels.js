import * as T from 'three';

// The same check is used by the offline export and the room installer.
// A zero in all three motion/tissue weights identifies a rigid vertex.
export function vesselBinding(g,matrix){
  const {garden,position,normal}=g.attributes;
  const ids=[],a=garden.array;
  let signature=2166136261;
  function fold(x){signature=Math.imul(signature^x,16777619)}
  for(const x of matrix.elements)fold(Math.round(x*1e4));
  fold(garden.count);
  for(let i=0;i<garden.count;i++){
    if(a[4*i]|a[4*i+1]|a[4*i+2])continue;
    ids.push(i);
    fold(i);fold(a[4*i+3]);
    for(let j=3*i;j<3*i+3;j++){
      fold(Math.round(position.array[j]*16384));fold(normal.array[j]);
    }
  }
  return {ids,signature:signature>>>0};
}


// Moving leaves and fixed ceramic share a draw. A zero motion and tissue
// mask selects the light records for the rigid vertices only.
// The gallery can still use the same source geometry with its own material.
export function anchorGardens(room,values,meta,gallery=false,fold){
  const spec=meta.anchors;
  if(!spec)return null;
  const grids=gallery?0:17*6*21*6;
  const begin=(meta.vertexCount+grids)*12+(spec.field?.bytes??0);
  const pending=[],seen=new Set();
  const fallback=()=>{
    console.warn('Using general light for the garden. Check the anchored light data.');
    return null;
  };
  if(spec.start!==begin||spec.count*12+begin+(fold?.length??0)!==values.length||!spec.table)return fallback();
  // Refuse overlapping or incomplete rows even if the vertices still match.
  const spans=Object.values(spec.table);
  if(spans.some(e=>!e||!Number.isSafeInteger(e.offset)||!Number.isSafeInteger(e.count)||e.count<=0))return fallback();
  let row=0;
  for(const e of spans.sort((a,b)=>a.offset-b.offset)){
    if(e.offset!==row)return fallback();
    row+=e.count;
  }
  if(row!==spec.count)return fallback();
  room.updateWorldMatrix(true,true);
  const inverse=room.matrixWorld.clone().invert();
  let count=0,bytes=0;
  room.traverse(m=>{
    if(!m.userData.botanical)return;
    const g=m.geometry;
    if(!g?.attributes.garden||!g.attributes.normal||!m.material?.defines?.LEAF_SHEET)return;
    const local=inverse.clone().multiply(m.matrixWorld);
    const {ids,signature}=vesselBinding(g,local);
    const key=gallery?g.name+'-'+signature:g.name;
    pending.push({m,g,key,ids,signature});
  });
  for(const {key,ids,signature} of pending){
    const e=spec.table[key];
    if(!e||seen.has(key)||e.count!==ids.length||e.signature!==signature)return fallback();
    seen.add(key);count+=ids.length;
  }
  if(count!==spec.count||seen.size!==Object.keys(spec.table).length)return fallback();
  for(const {m,g,key,ids} of pending){
    const storage=new Uint8Array(g.attributes.position.count*12);
    bytes+=storage.length;
    let src=begin+spec.table[key].offset*12;
    const extra=fold?new Uint8Array(g.attributes.position.count*6):null;
    let srcFold=6*(meta.vertexCount+spec.table[key].offset);
    for(const id of ids){
      const dst=12*id;
      for(let j=0;j<12;j++)storage[dst+j]=values[src++];
      if(extra)for(let j=0;j<6;j++)extra[6*id+j]=fold[srcFold++];
    }
    const stream=new T.InterleavedBuffer(storage,12);
    // Gallery copies share the mesh buffers with 17D. Keep the transfer
    // attributes separate so that repeated species can face different light.
    if(gallery){
      const local=new T.BufferGeometry();
      local.attributes={...g.attributes};
      local.index=g.index;local.name=g.name;
      local.boundingSphere=g.boundingSphere;
      m.geometry=local;
    }
    for(let j=0;j<3;j++)
      m.geometry.setAttribute('gardenGI'+j,new T.InterleavedBufferAttribute(stream,4,4*j,true));
    if(extra){
      const aux=new T.InterleavedBuffer(extra,6);
      m.geometry.setAttribute('gardenFold',new T.InterleavedBufferAttribute(aux,3,0,true));
      m.geometry.setAttribute('gardenHinge',new T.InterleavedBufferAttribute(aux,3,3,true));
      bytes+=extra.length;
    }
    m.material.defines[gallery?'GALLERY_LIGHTS':'ANCHOR_LIGHTS']=1;
  }
  return {count,bytes};
}
