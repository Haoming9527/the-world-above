import {StaticDrawUsage} from 'three';
import {inflateSync} from 'three/addons/libs/fflate.module.js';

// Static meshes outside the apartment can sit idle for a whole visit.
// Keep their exact bytes in DEFLATE form until the first use. No render,
// export or query ever waits for a worker. An intervening read or write
// claims the live array and cancels the pending substitution.
const store=(field,value)=>Object.defineProperty(field,'array',{
  configurable:true,enumerable:true,writable:true,value
});
export function stageField(field){
  let source=field.array;
  function read(){
    const value=source;
    source=null;
    store(field,value);
    return value;
  }
  const set=value=>store(field,value);
  Object.defineProperty(field,'array',{get:read,set,enumerable:true,configurable:true});
  return packet=>{
    if(Object.getOwnPropertyDescriptor(field,'array')?.get!==read)return;
    if(!packet){read();return}
    const {constructor:Type,byteLength}=source;
    Object.defineProperty(field,'array',{set,enumerable:true,configurable:true,
      get(){
        const bytes=inflateSync(packet,{out:new Uint8Array(byteLength)});
        const value=new Type(bytes.buffer);
        store(field,value);
        return value;
      }
    });
    source=null;
  };
}

export function dormantGeometry(scene){
  if(typeof Worker==='undefined')return;
  const fields=new Set();
  const collect=field=>{
    if(!field||field.isInterleavedBufferAttribute||field.isInstancedBufferAttribute||
       field.usage!==StaticDrawUsage||Object.hasOwn(field,'onUploadCallback'))return;
    const data=Object.getOwnPropertyDescriptor(field,'array')?.value;
    if(data?.byteLength>=16384&&data.byteLength===data.buffer.byteLength)fields.add(field);
  };
  scene.traverse(o=>{
    if(!o.isMesh||o.isSkinnedMesh||o.isBatchedMesh||o.parent?.name==='17D · rigid assemblies')return;
    const g=o.geometry;
    if(o.matrixAutoUpdate&&!o.isInstancedMesh&&!g.hasAttribute('archDiffuse')&&!g.hasAttribute('chartUV'))return;
    // Bare positional geometry can be a procedural simulation or skin.
    if(!g.hasAttribute('normal'))return;
    collect(g.index);
    if(o.matrixAutoUpdate&&o.isInstancedMesh){
      for(const name of ['position','normal','uv'])collect(g.getAttribute(name));
    }else for(const field of Object.values(g.attributes))collect(field);
  });
  if(!fields.size)return;
  let worker;
  try{worker=new Worker(new URL('./dormant.worker.js',import.meta.url),{type:'module'})}
  catch{return}
  let pending=[];
  function stop(){
    for(const finish of pending)finish(null);
    pending=[];
    fields.clear();
    worker.terminate();
  }
  function send(){
    const batch=[],transfer=[];
    let bytes=0;
    for(const field of fields){
      fields.delete(field);
      const source=Object.getOwnPropertyDescriptor(field,'array')?.value;
      if(!source||source.buffer.byteLength!==source.byteLength)continue;
      const copy=new Uint8Array(source.buffer.slice(0));
      batch.push(copy);transfer.push(copy.buffer);
      pending.push(stageField(field));
      bytes+=copy.byteLength;
      if(bytes>=2*1024*1024)break;
    }
    if(batch.length){
      try{worker.postMessage(batch,transfer)}catch{stop()}
    }else stop();
  }
  worker.onmessage=({data})=>{
    pending.forEach((finish,i)=>finish(data[i]));
    pending=[];
    send();
  };
  worker.onerror=stop;
  return send;
}
