import {CompressedTexture,TextureLoader,Texture,RGBA_ASTC_6x6_Format,RGBAFormat} from 'three';
import {unpack} from './unpack.js';

// Only continuous surfaces belong here. Keep foliage cutouts, land codes,
// printed detail and solar angles in their original representations.
const paths=new Set([
  '/geography/cover.webp','/civic/c.webp','/civic/n.webp','/civic/rm.webp',
  '/cycles/c.webp','/lido/faience-c.webp','/lido/faience-n.webp',
  '/residents/compact/weave.jpg','/grove/compact/wood-nr.jpg',
  '/pear/compact/orchard-nr.jpg','/botany/compact/garden-nr.jpg'
]);

// Blocks are in final WebGL orientation. Material setup still selects the
// sRGB or linear variant, wrap, transform and anisotropic filtering.
export function mipChain(bytes){
  const head=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const width=head.getUint16(4,true),height=head.getUint16(6,true);
  const block=bytes[8],levels=bytes[9];
  if(head.getUint32(0)!==0x41544331||!width||!height||block!==6||
    levels!==1+Math.floor(Math.log2(Math.max(width,height))))throw Error('Invalid texture packet');
  const mipmaps=[];
  let offset=12;
  for(let i=0;i<levels;i++){
    const w=Math.max(1,width>>i),h=Math.max(1,height>>i);
    const length=16*Math.ceil(w/block)*Math.ceil(h/block);
    mipmaps.push({data:bytes.subarray(offset,offset+length),width:w,height:h});
    offset+=length;
  }
  if(offset!==bytes.length)throw Error('Incomplete texture packet');
  return {mipmaps,image:{width,height}};
}

// The planting system needs a CPU image at its own sampling resolution.
// A lossless copy leaves the high-resolution map compressed on the CPU.
async function habitat(manager){
  const bitmap=new Image();
  bitmap.src=manager.resolveURL('/blocks/habitat.webp');
  await bitmap.decode();
  if(bitmap.width!==768||bitmap.height!==768)throw Error('Invalid planting mask');
  return bitmap;
}

// Keep each selected compressed response once. An Image element is the
// durable Three source, including context restore. Blobs let the browser
// decode off the GL thread, even if its image cache has evicted a surface.
const opening=/^\/(?:residents\/(?:compact\/)?(?:cloth|weave)|geography\/(?:land|cover|horizon)|botany\/(?:compact\/)?(?:garden|garden-nr|sill|sill-nr)|(?:surfaces|fieldmats)\/[a-z0-9]+-c|visitor\/(?:plumage|relief)|archive\/(?:compact\/)?folio|cafe\/signs|workshop\/stock|grove\/(?:compact\/)?sprigs|atelier\/print|estate\/privet|library\/press|plummet\/dial|breakfast\/(?:relief|colour|index)|flowers\/press|scope\/marks-c)\.(webp|jpg)$/;
const delayed=/^\/(?:grafts\/(?:compact\/)?register|archive\/(?:compact\/)?bindings|understory\/(?:compact|herbarium|(?:compact\/)?ears)|cafe\/(?:sand|harvest))\.webp$/;
// A pear illustration and a copper normal map each appear in two
// independently loaded rooms. Let the native image cache share those.
const transfer=/^\/(?:grafts\/(?:boat|bench|bench-n|bark|bark-n|bloom|bloom-n|pot)|cafe\/(?:sand-n|harvest-n|kiln-n)|workshop\/powder|civic\/(?:n|rm|c|paving)|riparian\/(?:stone|mineral))\.webp$/;
const advances=new WeakMap();
class AdvanceLoader extends TextureLoader{
  constructor(manager,compact){super(manager);this.compact=compact}
  early=[];
  district=[];
  async warm(renderer,start,progress){
    if(!this.early)return;
    const items=this.early.filter(t=>{
      if(advances.has(t.source)&&t.image instanceof HTMLImageElement)return true;
      advances.delete(t.source);
    }).sort((a,b)=>b.image.width*b.image.height-a.image.width*a.image.height);
    // The queue has one consumer during boot. Later streamed assets use
    // their normal loader and cannot be retained by a spent queue.
    const count=items.length;
    this.early=null;
    while(items.length){
      const batch=[];
      // Largest active plate is the whole allowance for the first batch.
      let pixels=(this.compact?4:15)*1024*1024;
      while(items.length&&batch.length<3){
        const t=items[0];
        const size=t.image.width*t.image.height;
        if(batch.length&&size>pixels)break;
        items.shift();
        if(renderer.properties.has(t)&&renderer.properties.get(t).__webglTexture){
          advances.delete(t.source);continue;
        }
        batch.push(t);pixels-=size;
      }
      await Promise.all(batch.map(async t=>{
        await ahead(renderer,t);
        await start;
        if(t.image instanceof ImageBitmap)renderer.initTexture(t);
      }));
      progress?.(1-items.length/count);
    }
  }
  load(url,ok,progress,fail){
    const early=opening.test(url),street=delayed.test(url)||(!this.compact&&transfer.test(url));
    if(!this.early||typeof createImageBitmap!=='function'||typeof ImageBitmap!=='function'||(!early&&!street))
      return super.load(url,ok,progress,fail);
    const t=new Texture(),key=this.manager.resolveURL(url);
    if(early)this.early.push(t);
    else if(!this.compact)this.district.push(t);
    const original=async()=>{
      const r=await fetch(key);
      if(!r.ok)throw Error(key);
      const blob=await r.blob(),image=new Image(),link=URL.createObjectURL(blob);
      try{
        await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=link});
      }finally{URL.revokeObjectURL(link)}
      advances.set(t.source,blob);
      return image;
    };
    const publish=image=>{t.image=image;t.needsUpdate=true;ok?.(t)};
    this.manager.itemStart(key);
    original().then(publish,()=>super.load(url,img=>publish(img.image),progress,fail))
      .finally(()=>this.manager.itemEnd(key));
    return t;
  }
}
// Three ignores unpack orientation for ImageBitmap sources. Old engines
// skipping the orientation option must upload their original HTML image.
export async function ahead(renderer,t){
  const blob=advances.get(t.source);
  if(!blob)return;
  advances.delete(t.source);
  const original=t.image,flip=t.flipY;
  // Above the hardware limit Three changes the source to a canvas. Its
  // normal unpack rules must still run, including any required inversion.
  if(Math.max(original.width,original.height)>renderer.capabilities?.maxTextureSize)return;
  let oriented=false,bitmap;
  try{
    bitmap=await createImageBitmap(blob,{
      get imageOrientation(){oriented=true;return flip?'flipY':'none'},
      colorSpaceConversion:'none',premultiplyAlpha:'none'
    });
  }catch{return}
  if(!oriented||bitmap.width!==original.width||bitmap.height!==original.height||
    t.image!==original||t.flipY!==flip||(renderer.properties.has(t)&&renderer.properties.get(t).__webglTexture)){
    bitmap.close();return;
  }
  const previous=t.onUpdate;
  const cleanup=()=>{
    if(t.image===bitmap)t.image=original;
    if(t.onUpdate===done)t.onUpdate=previous;
    clearTimeout(limit);bitmap.close();
  };
  const done=image=>{cleanup();previous?.call(t,image)};
  const limit=setTimeout(cleanup,18000);
  t.onUpdate=done;t.image=bitmap;
}

class BlockLoader extends AdvanceLoader{
  load(url,ok,progress,fail){
    if(!paths.has(url))return super.load(url,ok,progress,fail);
    const texture=new CompressedTexture([],0,0,RGBA_ASTC_6x6_Format);
    texture.name=url;
    const {manager}=this;
    const cover=url==='/geography/cover.webp';
    const key=manager.resolveURL('/blocks'+url.replace(/\.[^.]+$/,'.bin'));
    async function read(){
      const response=await fetch(key);
      if(!response.ok)throw Error('Block packet unavailable');
      return mipChain(await unpack(response));
    }
    manager.itemStart(key);
    Promise.all([read(),cover?habitat(manager):null]).then(([fields,source])=>{
      Object.assign(texture,fields);
      if(source)texture.userData.habitat=source;
      texture.needsUpdate=true;
      ok?.(texture);
    },()=>{
      // Keep the object already held by meshes, and let the normal image
      // loader report an error only if this second source fails as well.
      TextureLoader.prototype.load.call(this,url,img=>{
        texture.isCompressedTexture=false;
        texture.format=RGBAFormat;
        texture.generateMipmaps=true;
        texture.flipY=!cover&&!url.includes('/compact/');
        texture.image=img.image;
        texture.needsUpdate=true;
        ok?.(texture);
      },progress,fail);
    }).finally(()=>manager.itemEnd(key));
    return texture;
  }
}
export function plates(manager,compact,renderer){
  if(compact&&renderer?.extensions?.has('WEBGL_compressed_texture_astc')){
    const ext=renderer.extensions.get('WEBGL_compressed_texture_astc');
    if(ext?.getSupportedProfiles?.().includes('ldr'))return new BlockLoader(manager,compact);
  }
  return typeof createImageBitmap==='function'?new AdvanceLoader(manager,compact):new TextureLoader(manager);
}
