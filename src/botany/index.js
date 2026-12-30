import {loadBinary} from '../base/binary.js';
import * as T from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {botanicalMaterials} from './leaf.js';

const ROOT='/botany/';

// Keep the two material pairs shareable, but discard one mip of detail
// before GPU upload on memory-constrained devices.
async function halfSize(image) {
  const w=image.width/2, h=image.height/2;
  if (typeof createImageBitmap==='function') {
    try {
      const resized=await createImageBitmap(image,{
        resizeWidth:w,resizeHeight:h,resizeQuality:'high',
        colorSpaceConversion:'none',premultiplyAlpha:'none'
      });
      if(resized.width===w && resized.height===h) return resized;
      resized.close();
    } catch {
      // Older WebKit versions may support bitmaps without resizing options.
    }
  }
  const canvas=document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,0,0,w,h);
  return canvas;
}

async function loadPair(loader,id,compact) {
  const reduced=compact&&id==='garden';
  const path=ROOT+(reduced?'compact/':'')+id;
  const pair=await Promise.all([loader.loadAsync(path+'.webp'),loader.loadAsync(path+'-nr.jpg')]);
  pair[0].colorSpace=T.SRGBColorSpace;
  for (const t of pair) {
    if(compact&&!reduced) t.image=await halfSize(t.image);
    t.flipY=false;
    t.anisotropy=compact?2:4;
  }
  return pair;
}

/** Storage layout is written by scripts/botany/pack.mjs. Dequantize once. */
export function decodePlants(buffer) {
  const header = new DataView(buffer);
  if (header.getUint32(0)!==0x54574131) throw Error('Unsupported botanical geometry');
  const length = header.getUint32(4,true);
  const items = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,length)));
  const models = new Map();
  let ptr = 8+length;
  for (const {name,atlas,vertices:n,indices:m,vBytes,iBytes,skyBytes} of items) {
    const packed=new Uint8Array(n*20), index=new Uint16Array(m);
    MeshoptDecoder.decodeVertexBuffer(packed,n,20,new Uint8Array(buffer,ptr,vBytes));
    ptr+=vBytes;
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer),m,2,new Uint8Array(buffer,ptr,iBytes));
    ptr+=iBytes;
    const pv=new DataView(packed.buffer);
    const position=new Float32Array(3*n), normal=new Int8Array(3*n), color=new Float32Array(3*n);
    const uv=new Uint16Array(2*n), weights=new Uint8Array(4*n);
    for (let i=0;i<n;i++){
      const k=20*i;
      for (let j=0;j<3;j++) {
        position[3*i+j]=pv.getInt16(k+j*2,true)/16384;
        normal[3*i+j]=pv.getInt8(k+6+j);
        color[3*i+j]=packed[k+9+j]*(2/255);
      }
      uv[2*i]=pv.getUint16(k+12,true);
      uv[2*i+1]=pv.getUint16(k+14,true);
      weights[4*i]=packed[k+17]; // main stem
      weights[4*i+1]=packed[k+18]; // blade flutter
      weights[4*i+2]=packed[k+16]; // thin tissue fraction
      weights[4*i+3]=packed[k+19]; // diffuse sky visibility
    }
    const geometry=new T.BufferGeometry();
    if(skyBytes){
      const signals=new Uint8Array(8*n);
      MeshoptDecoder.decodeVertexBuffer(signals,n,8,new Uint8Array(buffer,ptr,skyBytes));
      ptr+=skyBytes;
      const record=new T.InterleavedBuffer(signals,8);
      geometry.setAttribute('gauze',new T.InterleavedBufferAttribute(record,4,0,true));
      geometry.setAttribute('pinna',new T.InterleavedBufferAttribute(record,4,4,true));
    }
    geometry.setAttribute('position',new T.BufferAttribute(position,3));
    geometry.setAttribute('normal',new T.BufferAttribute(normal,3,true));
    geometry.setAttribute('color',new T.BufferAttribute(color,3));
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2,true));
    geometry.setAttribute('garden',new T.BufferAttribute(weights,4,true));
    geometry.setIndex(new T.BufferAttribute(index,1));
    geometry.computeBoundingSphere();
    geometry.boundingSphere.radius+=.024;
    geometry.name=name;
    models.set(name,{geometry,atlas});
  }
  if(ptr!==buffer.byteLength) throw Error('Unexpected botanical payload size');
  return models;
}

export async function createBotany({loader=new T.TextureLoader(),compact=false}={}) {
  const [buffer,room,terrace] = await Promise.all([
    loadBinary(loader.manager,ROOT+'botany.bin'),loadPair(loader,'sill',compact),loadPair(loader,'garden',compact),
    MeshoptDecoder.ready
  ]);
  const models=decodePlants(buffer);
  const uniforms={time:{value:0},sun:{value:new T.Vector3(.17,.19,-1).normalize()}};
  const palette={sill:botanicalMaterials(room,uniforms),garden:botanicalMaterials(terrace,uniforms),
    pachira:botanicalMaterials(room,uniforms,'pachira'), heart:botanicalMaterials(room,uniforms,'heart')};
  return {
    plant(id) {
      const entry=models.get(id);
      if(!entry) throw Error('Unknown plant '+id);
      const {surface,depth}=palette[id]??palette[entry.atlas];
      const mesh=new T.Mesh(entry.geometry,surface);
      mesh.customDepthMaterial=depth;
      mesh.name='Garden • '+id;
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.userData.botanical=true;
      return mesh;
    },
    // Direct radiance is taken from the shadowed Three.js light, rather than
    // re-injecting a duplicate signal from the day controller.
    update(t,sunDirection) {
      uniforms.time.value=t;
      if(sunDirection) uniforms.sun.value.copy(sunDirection).normalize();
    },
    dispose() {
      for (const {geometry} of models.values()) geometry.dispose();
      for (const {surface,depth} of Object.values(palette)) {
        surface.dispose();
        depth.dispose();
      }
      for (const map of [...room,...terrace]) {
        map.dispose();
        if(compact) map.image.close?.();
      }
    }
  };
}

