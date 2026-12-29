import * as T from 'three';
import {unpack} from '../base/unpack.js';
import {MeshoptDecoder as codec} from 'three/addons/libs/meshopt_decoder.module.js';

// The cached patch order must match the procedural feather coordinates.
export const RIG_VERSION=0x53504132;

export async function decodeSkin(bytes){
  const [plain]=await Promise.all([unpack(bytes),codec.ready]);
  const data=plain.buffer;
  const header=new Uint32Array(data,0,10);
  const [version,n,numIndices,vertexBytes,numBones]=header;
  if(version!==RIG_VERSION||n>65535||numIndices>300000)throw Error('Invalid sparrow geometry');
  const vertices=new Uint16Array(n*14),signed=new Int16Array(vertices.buffer);
  const indices=new Uint16Array(numIndices);
  codec.decodeVertexBuffer(new Uint8Array(vertices.buffer),n,28,new Uint8Array(data,40,vertexBytes));
  codec.decodeIndexBuffer(new Uint8Array(indices.buffer),numIndices,2,new Uint8Array(data,40+vertexBytes));
  const pos=new Float32Array(3*n),normal=new Int16Array(3*n);
  const color=new Float32Array(3*n),uv=new Uint16Array(2*n);
  const joints=new Uint16Array(4*n),weight=new Float32Array(4*n);
  for(let i=0;i<n;i++){
    const k=14*i;
    for(let j=0;j<3;j++){
      pos[i*3+j]=signed[k+j]/512;
      normal[i*3+j]=signed[k+3+j];
      color[i*3+j]=vertices[k+6+j]/16384;
    }
    uv[i*2]=vertices[k+9];uv[i*2+1]=vertices[k+10];
    joints[i*4]=vertices[k+11];joints[i*4+1]=vertices[k+12];
    weight[i*4+1]=vertices[k+13]/65535;
    weight[i*4]=1-weight[i*4+1];
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
  g.setAttribute('color',new T.BufferAttribute(color,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2,true));
  g.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(weight,4));
  g.setIndex(new T.BufferAttribute(indices,1));
  let start=0;
  for(let i=0;i<5;i++){
    g.addGroup(start,header[i+5],i);
    start+=header[i+5];
  }
  g.userData.bones=numBones;
  return g;
}

export async function cachedSkin(){
  if(typeof document==='undefined'||!codec.supported)return null;
  try{
    const response=await fetch('/visitor/flight.bin');
    if(!response.ok)throw Error('HTTP '+response.status);
    return await decodeSkin(await response.arrayBuffer());
  }catch(error){
    // The same editable construction script runs in the browser if streaming
    // or decoding fails. The two feather textures are loaded independently.
    console.warn('Rebuilding sparrow geometry',error);
    return null;
  }
}
