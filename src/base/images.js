import {ImageLoader,LoadingManager,Texture,TextureLoader} from 'three';
import {localAsset,retryAsset,transientStatus} from './transfer.js';

// An image element gives exactly the same error event for a lost
// connection, a 404 and a bad WebP. Keep native loading and its shared
// cache. Retry only when the browser gives positive transport evidence.
// A normal launch exceeds the default resource timing buffer, so watch
// in-flight loads without changing the page's buffer or retaining images.
const pending=new Map();
function record(entries){
  for(const item of entries){
    if(item.initiatorType!=='img'&&item.initiatorType!=='link')continue;
    const state=pending.get(item.name);
    if(state)state.failed=item.responseStatus===0||transientStatus(item.responseStatus)?item.startTime:null;
  }
}
const observer=typeof document!=='undefined'&&typeof PerformanceObserver==='function'&&typeof PerformanceResourceTiming==='function'&&
  'responseStatus' in PerformanceResourceTiming.prototype&&
  PerformanceObserver.supportedEntryTypes?.includes('resource')?
  new PerformanceObserver(entries=>record(entries.getEntries())):null;
const images=new LoadingManager();

// A failed preload may be delivered directly to the first image without
// a second timing record. Start watching when the hint is attached.
export function watchImage(href){
  if(!observer||!localAsset(href))return;
  if(!pending.size)observer.observe({type:'resource'});
  if(!pending.has(href))pending.set(href,{users:0,failed:null});
  return pending.get(href);
}

export async function imageSource(loader,key,signal,progress){
  if(!observer){
    const native=new TextureLoader(images).setPriority(loader.priority).setCrossOrigin(loader.crossOrigin);
    return (await native.loadAsync(key,progress)).image;
  }
  const reader=new ImageLoader(images).setPriority(loader.priority).setCrossOrigin(loader.crossOrigin);
  const href=new URL(key,document.baseURI).href,state=watchImage(href);
  if(!state)return reader.loadAsync(key,progress);
  state.users++;
  try{
    for(let attempt=0;;attempt++){
      if(signal.aborted)throw signal.reason;
      const start=attempt?performance.now():0;
      try{return await reader.loadAsync(key,progress)}
      catch(error){
        record(observer.takeRecords());
        if(state.failed===null||state.failed<start||!await retryAsset(key,attempt,signal))throw error;
      }
    }
  }finally{
    if(--state.users===0)pending.delete(href);
    if(!pending.size)observer.disconnect();
  }
}

export function fillImage(manager,key,texture,read,ok,fail){
  manager.itemStart(key);
  read().then(image=>{
    texture.image=image;texture.needsUpdate=true;
    ok?.(texture);
  }).catch(error=>{
    manager.itemError(key);
    fail?.(error);
  }).finally(()=>manager.itemEnd(key));
  return texture;
}

export class LocalTextureLoader extends TextureLoader{
  load(url,ok,progress,fail){
    if(!observer||url.startsWith('blob:')||url.startsWith('data:'))return super.load(url,ok,progress,fail);
    const {manager}=this,key=manager.resolveURL(this.path+url);
    return fillImage(manager,key,new Texture(),()=>imageSource(this,key,manager.abortController.signal,progress),ok,fail);
  }
}

export function nativeTextures(manager){
  return observer?new LocalTextureLoader(manager):new TextureLoader(manager);
}
