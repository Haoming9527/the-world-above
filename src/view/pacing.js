// Let the browser process input, release transient uploads and drain its
// GPU queue between large jobs. Never synchronously wait on the driver.
export const rest=()=>new Promise(resolve=>setTimeout(resolve,12));
export async function drain(renderer){
  const gl=renderer.getContext();
  if(gl.isContextLost())return;
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!fence)return rest();
  gl.flush();
  const stop=performance.now()+2500;
  try{
    do{
      await rest();
    }while(!gl.isContextLost()&&performance.now()<stop&&
      gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED);
  }finally{gl.deleteSync(fence)}
}
