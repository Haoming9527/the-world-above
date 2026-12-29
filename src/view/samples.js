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

