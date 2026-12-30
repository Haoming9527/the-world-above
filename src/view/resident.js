import {dormantGeometry} from './dormant.js';
import {StaticDrawUsage} from 'three';

// Only immutable room pages and fixed municipal structures. Visibility and collision use separate data.
// Three calls onUpload while the new buffer is still bound. Keep the
// original array if another uploader owns the callback or the store is
// shared with a larger allocation. Context loss rebuilds the whole scene.
function retire(attribute,gl,binding,afterDraw){
  if(!attribute||attribute.isInterleavedBufferAttribute||attribute.usage!==StaticDrawUsage||
    Object.hasOwn(attribute,'onUploadCallback')||attribute.array.byteLength<65536||
    attribute.array.byteLength!==attribute.array.buffer.byteLength)return;
  attribute.onUpload(function(){
    const handle=gl.getParameter(binding);
    if(!handle||gl.isContextLost())return;
    const {constructor:Type,length}=this.array;
    const restore=value=>Object.defineProperty(this,'array',{
      configurable:true,enumerable:true,writable:true,value
    });
    // A CPU reader, export or geometry disposal first restores the exact
    // typed bytes. Normal draw calls never need a synchronous readback.
    afterDraw(()=>Object.defineProperty(this,'array',{
      configurable:true,enumerable:true,set:restore,
      get(){
        const previous=gl.getParameter(gl.COPY_READ_BUFFER_BINDING);
        const data=new Type(length);
        try{
          gl.bindBuffer(gl.COPY_READ_BUFFER,handle);
          gl.getBufferSubData(gl.COPY_READ_BUFFER,0,data);
        }finally{gl.bindBuffer(gl.COPY_READ_BUFFER,previous)}
        restore(data);
        return data;
      }
    }));
  });
}
export function residentRooms(scene,gl){
  // Collect candidate buffers before setting our upload callback.
  const compress=dormantGeometry(scene);
  if(!gl.getBufferSubData){compress?.();return}
  // Window reflections partition the positions and indices during the
  // first draw. Never read them back just to compute those bounds.
  let queue=[];
  const afterDraw=release=>queue?queue.push(release):release();
  const registered=new Set();
  scene.traverse(mesh=>{
    const g=mesh.geometry;
    if(!g||registered.has(g))return;
    if(!mesh.parent?.userData.fixedPages&&
       (!g.hasAttribute('archDiffuse')||mesh.isInstancedMesh||mesh.matrixAutoUpdate))return;
    registered.add(g);
    const fields=Object.values(g.attributes);
    for(const field of fields)retire(field,gl,gl.ARRAY_BUFFER_BINDING,afterDraw);
    const index=g.index;
    retire(index,gl,gl.ELEMENT_ARRAY_BUFFER_BINDING,afterDraw);
    // Three registers its disposal listener only at first draw.
    g.addEventListener('dispose',()=>{
      for(const a of fields)void a.array;
      if(index)void index.array;
    });
  });
  compress?.();
  return ()=>{
    for(const release of queue)release();
    queue=null;
  };
}
