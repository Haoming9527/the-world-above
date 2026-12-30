// The world is served from one HTTP origin. Never replay an external
// request or a local object URL, even if a loader rewrites the original.
export function localAsset(path){
  const here=globalThis.location;
  if(!here)return false;
  try{
    const url=new URL(path,globalThis.document?.baseURI||here.href);
    return (url.protocol==='http:'||url.protocol==='https:')&&
      url.origin===here.origin&&!url.username&&!url.password;
  }catch{return false}
}

const delays=[200,800];
export const transientStatus=status=>status===408||status===502||status===503||status===504;

export async function retryAsset(url,attempt,signal){
  if(attempt>=delays.length||!localAsset(url))return false;
  if(signal?.aborted)throw signal.reason;
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{
      signal?.removeEventListener('abort',abort);
      resolve();
    },delays[attempt]);
    function abort(){
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal?.addEventListener('abort',abort,{once:true});
  });
  return true;
}

// Retry the transfer only. A broken stream and a rejected decoder can
// both surface as TypeError. Mark failures at the source of the bytes,
// before parsing JSON, unpacking gzip or building any scene objects.
export async function transfer(url,body,{signal,priority}={}){
  for(let attempt=0;;attempt++){
    if(signal?.aborted)throw signal.reason;
    let retry=false,redirected=false;
    const interrupted=error=>{retry=error instanceof TypeError;throw error};
    try{
      const response=await fetch(url,{signal,priority,cache:attempt?'reload':'default'}).catch(interrupted);
      redirected=response.redirected;
      if(!response.ok||response.headers.get('Content-Type')?.startsWith('text/html')){
        retry=transientStatus(response.status)&&!response.headers.has('Retry-After');
        response.body?.cancel().catch(()=>{});
        const error=Error('Could not load '+url+' (HTTP '+response.status+')');
        error.status=response.status;
        throw error;
      }
      return await body(response,interrupted);
    }catch(error){
      if(!retry||redirected||!await retryAsset(url,attempt,signal))throw error;
    }
  }
}

export const assetBytes=(url,options)=>transfer(url,(r,fail)=>r.arrayBuffer().catch(fail),options);
export const assetBlob=(url,options)=>transfer(url,(r,fail)=>r.blob().catch(fail),options);
export const assetJSON=(url,options)=>transfer(url,(r,fail)=>r.text().catch(fail),options).then(JSON.parse);
