import {nativeTextures} from '../base/images.js';
import {assetBlob} from '../base/transfer.js';
import * as T from 'three';
import {smooth} from '../base/space.js';

// Each terrain quadrant owns a single detailed texture. All of them can
// fall back to the same overview, which stays resident for field headings.
export function terrainPlates(parts,base,albedo,compact,level){
  const order=[parts[1],parts[0],parts[2],parts[3]];
  const loader=nativeTextures();
  const source=new Map();
  let renderer,immediate,blocks,worker,pending=null,queued=false;
  const mode=()=>level===0?0:blocks&&level<3?1:2;
  function format(u){
    const map=u.uTile.value;
    return map===base?0:map.isCompressedTexture?1:2;
  }
  async function original(url,blob){
    // Decode the source Blob without holding the animation thread. Keep
    // an image for WebGL context recovery after the bitmap is released.
    let texture,bitmap;
    if(blob){
      let temp;
      try{
        temp=URL.createObjectURL(blob);
        texture=albedo(await loader.loadAsync(temp));
        bitmap=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
      }catch{
        // A policy may disallow Blob URLs. Verify the bytes before
        // falling back to the direct URL, and reject a corrupt plate.
        if(!texture)(await createImageBitmap(blob)).close();
      }finally{if(temp)URL.revokeObjectURL(temp)}
    }
    if(!texture)texture=albedo(await loader.loadAsync(url));
    return {texture,bitmap};
  }
  async function prepare(url,kind){
    // Retain only the small original WebPs between tier changes. There
    // is never a second set of decoded plates waiting for the next tier.
    let blob=source.get(url);
    if(!blob&&typeof createImageBitmap==='function'){
      blob=await assetBlob(url);
      source.set(url,blob);
    }
    if(kind!==mode())return null;
    if(kind===2)return original(url,blob);
    try{
      worker??=new Worker(new URL('./codec.worker.js',import.meta.url),{type:'module'});
      const maps=await new Promise((resolve,reject)=>{
        worker.onmessage=e=>e.data.maps?resolve(e.data.maps):reject(Error(e.data.message));
        worker.onerror=e=>{e.preventDefault();reject(Error(e.message))};
        worker.onmessageerror=()=>reject(Error('Could not read compressed terrain'));
        worker.postMessage(blob);
      });
      const texture=albedo(new T.CompressedTexture(maps,4096,4096,T.RGBA_BPTC_Format,T.UnsignedByteType));
      texture.minFilter=T.LinearMipmapLinearFilter;
      texture.needsUpdate=true;
      return {texture};
    }catch{
      blocks=false;
      worker?.terminate();worker=null;
      return null;
    }
  }
  function install(u,texture,bitmap){
    const saved=texture.image,previous=u.uTile.value;
    try{
      if(bitmap)texture.image=bitmap;
      renderer.initTexture(texture);
    }finally{texture.image=saved}
    u.uTile.value=texture;
    if(previous!==base)previous.dispose();
    if(previous!==base||immediate)u.uOpacity.value=1;
    else{
      const when=performance.now();
      function blend(t){
        if(u.uTile.value!==texture)return;
        u.uOpacity.value=smooth(when,when+625,t);
        if(u.uOpacity.value<1)requestAnimationFrame(blend);
      }
      requestAnimationFrame(blend);
    }
  }
  async function stream(){
    try{
      for(;;){
        queued=false;
        const kind=mode(),next=order.find(p=>format(p.u)!==kind);
        if(!next)break;
        const {i,j,u}=next;
        if(kind===0){
          u.uTile.value.dispose();
          u.uTile.value=base;u.uOpacity.value=0;
          continue;
        }
        const url='/geography/land-'+i+j+'.webp';
        const result=await prepare(url,kind);
        if(!result)continue;
        const {texture,bitmap}=result;
        texture.name=url;
        try{
          if(!immediate)await new Promise(requestAnimationFrame);
          // A tier change can arrive while the previous tile is decoding.
          if(mode()===kind)install(u,texture,bitmap);
          else texture.dispose();
        }finally{bitmap?.close()}
      }
    }finally{
      worker?.terminate();worker=null;
    }
  }
  function schedule(){
    queued=true;
    pending??=Promise.resolve().then(async()=>{
      try{while(queued)await stream()}
      finally{pending=null}
    });
    return pending;
  }
  function detail(device,now=false){
    if(compact||device.capabilities.maxTextureSize<4096)return Promise.resolve();
    renderer=device;immediate=now;
    blocks??=typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&
      typeof createImageBitmap==='function'&&device.extensions.has('EXT_texture_compression_bptc');
    return schedule();
  }
  function setQuality(n){
    const prior=mode();
    level=n;
    if(renderer&&mode()!==prior)schedule().catch(e=>console.warn('Keeping available terrain detail',e));
  }
  return {detail,setQuality,get pending(){return pending}};
}

