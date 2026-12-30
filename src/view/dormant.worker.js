import {deflateSync} from 'three/addons/libs/fflate.module.js';

// The main thread keeps the live original until this result is ready.
// Transfer only compressed stores worth keeping.
self.onmessage=({data})=>{
  const keep=[],buffers=[];
  for(const src of data){
    const packet=deflateSync(src,{level:1,mem:5});
    if(packet.byteLength*1.15<src.byteLength){
      keep.push(packet);
      buffers.push(packet.buffer);
    }else keep.push(null);
  }
  self.postMessage(keep,buffers);
};
