// Read the exact resolved eye depth or the actual directional light map
// without loading another copy of Three into the production build.
export function installDepthReader(){
  const {home,reflection,camera,renderer:r}=app,gl=r.getContext();
  window.depthReader=target=>{
    const {width:w,height:h,depthTexture}=target;
    const quad=home.bath.mirror;
    const film=new reflection.mirror.constructor(w,h,{depthBuffer:false});
    const material=new quad.material.constructor({
      uniforms:{surface:{value:depthTexture}},depthTest:false,depthWrite:false,toneMapped:false,
      vertexShader:'void main(){gl_Position=vec4(uv*2.-1.,.5,1.);}',
      fragmentShader:`
        uniform highp sampler2D surface;
        void main(){
          uint code=floatBitsToUint(texelFetch(surface,ivec2(gl_FragCoord.xy),0).r);
          uvec4 words=uvec4(code,code>>8u,code>>16u,code>>24u);
          gl_FragColor=vec4(words&uvec4(255u))/255.;
        }`
    });
    const plane=new quad.constructor(quad.geometry,material);
    plane.frustumCulled=false;
    // A non-comparison sampler on the single texture unit permits a
    // PCF depth read without modifying the production shadow texture.
    const sampler=gl.createSampler();
    gl.samplerParameteri(sampler,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.samplerParameteri(sampler,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.samplerParameteri(sampler,gl.TEXTURE_COMPARE_MODE,gl.NONE);
    return (out=new Uint8Array(w*h*4))=>{
      const last=r.getRenderTarget();
      const unit=gl.getParameter(gl.ACTIVE_TEXTURE);
      gl.activeTexture(gl.TEXTURE0);
      const old=gl.getParameter(gl.SAMPLER_BINDING);
      gl.activeTexture(unit);
      try{
        gl.bindSampler(0,sampler);
        r.setRenderTarget(film);r.render(plane,camera);
        r.readRenderTargetPixels(film,0,0,w,h,out);
      }finally{
        r.setRenderTarget(last);gl.bindSampler(0,old);
      }
      const words=new Uint32Array(out.buffer);
      if(!words.some(n=>n!==words[0]))throw Error('Empty depth probe');
      return words;
    };
  };
}
