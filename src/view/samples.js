// The global MAX_SAMPLES can be higher than RGBA16F supports. Also,
// requesting two samples may allocate four on tile renderers. Only use a
// two-sample resolve when both attachments support that count explicitly.
export function coverageBudget(colour,depth,memory,cores){
  const common=n=>colour.includes(n)&&depth.includes(n);
  const high=common(4)?4:common(2)?2:0;
  const light=memory>=8&&cores>=6&&common(2)?2:0;
  return [light,light,high,high];
}

export function sceneSamples(renderer){
  const gl=renderer.getContext();
  const fp=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const support=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)??[];
  return coverageBudget(support(fp?gl.RGBA16F:gl.RGBA8),
    support(renderer.capabilities.reversedDepthBuffer?gl.DEPTH_COMPONENT32F:gl.DEPTH_COMPONENT24),
    globalThis.navigator?.deviceMemory,globalThis.navigator?.hardwareConcurrency);
}

// Some high-density handsets have headroom between the delivered film
// size and the pixel budget of the next quality tier. Resolve that area
// into the existing display buffer. Never upgrade a fallback sample
// count, a restored context, an unknown memory limit or a desktop.
export function plateBudget(w,h,tier,counts,max,headroom){
  const native={w,h,samples:counts[tier]};
  if(tier>1||!headroom||native.samples!==2||counts[2]!==4||Math.min(w,h)<96)return native;
  // The adaptive controller can take all the extra work back. A smaller
  // display buffer must not cause a jump back up in the scene raster.
  const cap=tier===0?1310720:1572864;
  const density=Math.min(tier===0?1.5:1.24,max/Math.max(w,h),Math.sqrt(cap/(w*h)))*Math.min(1,headroom);
  if(density<1.16)return native;
  const x=Math.round(w*density);
  const y=Math.min(Math.round(h*density),Math.floor(cap/x));
  return {w:x,h:y,samples:4};
}
