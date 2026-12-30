import {DefaultLoadingManager} from 'three';
import {assetBytes} from './transfer.js';

// One loading-manager item covers every attempt, including the quiet
// interval between requests. Keep it open for any dependent resources
// started by a callback or an asynchronous GLB parse.
export async function loadBinary(manager=DefaultLoadingManager,path,consume){
  const key=manager.resolveURL(path);
  manager.itemStart(key);
  try{
    const bytes=await assetBytes(key,{signal:manager.abortController.signal});
    return consume?await consume(bytes):bytes;
  }catch(error){
    manager.itemError(key);
    throw error;
  }finally{
    manager.itemEnd(key);
  }
}

// These callbacks start work without awaiting it. The manager owns the
// failure and depot.ready() reports it together with any missing textures.
export function queueBinary(manager,path,consume){
  loadBinary(manager,path,consume).catch(()=>{});
}
