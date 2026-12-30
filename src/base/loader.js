import {CompressedTexture,Texture,RGBA_ASTC_6x6_Format,RGBAFormat} from 'three';
import {assetGzip} from './unpack.js';
import {assetBlob} from './transfer.js';
import {LocalTextureLoader,fillImage,imageSource,nativeTextures} from './images.js';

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
async function habitat(loader,signal){
  const key=loader.manager.resolveURL('/blocks/habitat.webp');
  const bitmap=await imageSource(loader,key,signal);
  await bitmap.decode();
  if(bitmap.width!==768||bitmap.height!==768)throw Error('Invalid planting mask');
  return bitmap;
}

// Keep each selected compressed response once. An Image element is the
// durable Three source, including context restore. Blobs let the browser
// decode off the GL thread, even if its image cache has evicted a surface.
const opening=/^\/(?:residents\/(?:compact\/)?(?:cloth|weave)|geography\/(?:land|cover|horizon)|botany\/(?:compact\/)?(?:garden|garden-nr|sill|sill-nr)|(?:surfaces|fieldmats)\/[a-z0-9]+-c|visitor\/(?:plumage|relief)|archive\/(?:compact\/)?folio|cafe\/signs|workshop\/stock|grove\/(?:compact\/)?sprigs|atelier\/print|estate\/privet|library\/press|plummet\/dial|breakfast\/(?:relief|colour|index)|flowers\/press|scope\/marks-c)\.(webp|jpg)$/;
const delayed=/^\/(?:grafts\/(?:compact\/)?register|archive\/(?:compact\/)?bindings|understory\/(?:compact|herbarium|ears)|cafe\/(?:sand|harvest))\.webp$/;
// A pear illustration and a copper normal map each appear in two
// independently loaded rooms. Let the native image cache share those.
const transfer=/^\/(?:grafts\/(?:boat|bench|bench-n|bark|bark-n|bloom|bloom-n|pot)|cafe\/(?:sand-n|harvest-n|kiln-n)|workshop\/powder|civic\/(?:n|rm|c|paving)|riparian\/(?:stone|mineral))\.webp$/;
// The reflection and first street view can arrive together. Prepare
// these smaller, already requested surfaces for a normal first draw.
const relief=/^\/(?:grafts\/pot-n|cafe\/(?:copper|copper-rm)|archive\/notices|workshop\/powder-[nr])\.webp$/;
const compactRelief=/^\/cafe\/(?:sand-n|harvest-n|kiln-n)\.webp$/;
const advances=new WeakMap();
// Keep the original encoded blobs for two large prints on compact. Their
// full mips can return from the same asynchronous path on a second visit.
const prints=new WeakMap();
// The four compact shop finishes cover 3,276,800 pixels in total.
// Initially they can be absent from the room probe but only a single
// camera turn from a visible street. Prepare their bitmaps without yet
// allocating their GL stores. Less exposed finishes can follow on demand.
const shopFace=/^\/(?:workshop\/stock-small|cafe\/(?:signs-small|kiln|awning))\.webp$/;
const courtFinish=/^\/(?:lido\/(?:pebbles(?:-n)?|faience-[cnr]|vine-n)|plummet\/pine1c)\.webp$/;
class AdvanceLoader extends LocalTextureLoader{
  constructor(manager,compact){super(manager);this.compact=compact}
  early=[];
  district=[];
  nearby=[];
  stageShops=false;
  waiting=[];
  active=0;
  async pacedSource(key,progress){
    if(this.active>=this.parallel)await new Promise(start=>this.waiting.push(start));
    else this.active++;
    try{
      return await imageSource(this,key,this.manager.abortController.signal,progress);
    }finally{
      const next=this.waiting.shift();
      if(next)next();
      else this.active--;
    }
  }
  storefront=[];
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
    if(!this.storefront.length)return;
    const prepared=await Promise.all(this.storefront.map(t=>{
      // A long pause can expire the prepared bitmap before the door
      // opens. Retain only the encoded response for another attempt.
      const blob=advances.get(t.source);
      return ahead(renderer,t,18000,()=>{
        if(blob&&!(renderer.properties.has(t)&&renderer.properties.get(t).__webglTexture))
          advances.set(t.source,blob);
      });
    }));
    this.storefrontReady=prepared.length>0&&prepared.every(Boolean);
    this.storefront.length=0;
  }
  load(url,ok,progress,fail){
    // The constrained path lets the browser own one decoded source,
    // without a second ImageBitmap queue competing with scene assembly.
    if(this.parallel){
      const key=this.manager.resolveURL(this.path+url);
      return fillImage(this.manager,key,new Texture(),()=>this.pacedSource(key,progress),ok,fail);
    }
    const early=opening.test(url),extra=(this.compact?compactRelief:relief).test(url);
    const street=extra||delayed.test(url)||(!this.compact&&transfer.test(url));
    const shop=this.stageShops&&shopFace.test(url);
    const later=shop||this.stageShops&&courtFinish.test(url);
    if(!this.early||typeof createImageBitmap!=='function'||typeof ImageBitmap!=='function'||(!early&&!street&&!later))
      return super.load(url,ok,progress,fail);
    const t=new Texture(),key=this.manager.resolveURL(url);
    if(later){
      if(shop)this.storefront.push(t);
    }else if(early)this.early.push(t);
    else if(extra)this.nearby.unshift(t);
    else if(!this.compact)this.district.push(t);
    else this.nearby.push(t);
    return buffered(this,t,key,ok,progress,fail);
  }
}
function buffered(loader,t,key,ok,progress,fail){
  const signal=loader.manager.abortController.signal;
  const native=()=>imageSource(loader,key,signal,progress);
  const original=async()=>{
    let blob;
    try{blob=await assetBlob(key,{signal,priority:loader.priority})}
    catch(error){
      // Keep the older image path if fetch itself is unavailable.
      if(signal.aborted||error.name!=='Error'||error.status!==undefined)throw error;
      return native();
    }
    const image=new Image();
    let link;
    try{
      link=URL.createObjectURL(blob);
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=link});
    }catch{
      // A restrictive page may block object URLs. Only try the direct
      // image path if we can actually decode the downloaded bytes.
      const bitmap=await createImageBitmap(blob);
      bitmap.close();
      if(signal.aborted)throw signal.reason;
      return native();
    }finally{if(link)URL.revokeObjectURL(link)}
    advances.set(t.source,blob);
    if(loader.compact&&/^\/(?:atelier\/print|scope\/marks-c)\.webp$/.test(key))prints.set(t.source,blob);
    return image;
  };
  return fillImage(loader.manager,key,t,original,ok,fail);
}

// The maintenance finish streams on approach. Its shader can link in
// parallel with the bitmap decode, outside the one-shot startup queue.
export async function streamedPlate(renderer,url,flipY){
  const loader=nativeTextures();
  const texture=typeof createImageBitmap==='function'&&typeof ImageBitmap==='function'
    ?await new Promise((ok,fail)=>buffered(loader,new Texture(),loader.manager.resolveURL(url),ok,undefined,fail))
    :await loader.loadAsync(url);
  texture.flipY=flipY;
  await ahead(renderer,texture);
  return texture;
}

export function returnPrint(renderer,t){
  const blob=prints.get(t.source);
  if(!blob||!(t.image instanceof HTMLImageElement))return;
  advances.set(t.source,blob);
  return ahead(renderer,t);
}

// Three ignores unpack orientation for ImageBitmap sources. Old engines
// skipping the orientation option must upload their original HTML image.
export async function ahead(renderer,t,keep=18000,release){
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
    clearTimeout(limit);bitmap.close();release?.();
  };
  const done=image=>{cleanup();previous?.call(t,image)};
  const limit=setTimeout(cleanup,keep);
  t.onUpdate=done;t.image=bitmap;
  return true;
}

class BlockLoader extends AdvanceLoader{
  load(url,ok,progress,fail){
    if(!paths.has(url)&&!this.nativeBlocks?.has(url))return super.load(url,ok,progress,fail);
    const texture=new CompressedTexture([],0,0,RGBA_ASTC_6x6_Format);
    texture.name=url;
    const {manager}=this;
    const cover=url==='/geography/cover.webp';
    const key=manager.resolveURL('/blocks'+url.replace(/\.[^.]+$/,'.bin'));
    const signal=manager.abortController.signal;
    const read=()=>assetGzip(key,{signal}).then(mipChain);
    manager.itemStart(key);
    Promise.all([read(),cover?habitat(this,signal):null]).then(([fields,source])=>{
      Object.assign(texture,fields);
      if(source)texture.userData.habitat=source;
      texture.needsUpdate=true;
      ok?.(texture);
    },error=>{
      if(signal.aborted){manager.itemError(key);fail?.(error);return}
      // Keep the object already held by meshes, and let the normal image
      // loader report an error only if this second source fails as well.
      LocalTextureLoader.prototype.load.call(this,url,img=>{
        texture.isCompressedTexture=false;
        texture.format=RGBAFormat;
        texture.generateMipmaps=true;
        texture.flipY=this.nativeBlocks?.get(url)??(!cover&&!url.includes('/compact/'));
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
  return typeof createImageBitmap==='function'?new AdvanceLoader(manager,compact):nativeTextures(manager);
}
