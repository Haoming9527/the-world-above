// Use the actual game canvas for preflight. No additional GPU allocation
// and no renderer fingerprint, synthetic stress test or WebGL 1 fallback.
export function worldContext(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,powerPreference:'high-performance',
    antialias:false,depth:true,stencil:false,desynchronized:false});
  if(!gl)throw Error('WebGL 2 is needed to enter.');
  return gl;
}
