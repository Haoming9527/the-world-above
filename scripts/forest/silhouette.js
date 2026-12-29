// Keep the eye fixed and force each side of the handoff independently.
// A separate linear target records white leaf coverage and source green.
export function forestSampler(){
  const app=window.app;
  const {woods,renderer,view,camera,scene}=app;
  const original=renderer.getRenderTarget(),buffer=view.target.clone();
  buffer.depthTexture=null;
  buffer.setSize(660,412);
  const array=buffer.texture.type===1016?Uint16Array:Uint8Array;
  const mask=new array(buffer.width*buffer.height*4);
  const previous=new Map();
  const layers=[];
  const bg=scene.background,was=camera.layers.mask;
  camera.layers.set(27);
  scene.background=null;
  const lg=renderer.getClearAlpha();
  const saved=renderer.getClearColor({copy:c=>c.clone()});
  renderer.setClearColor(0x000000,0);
  const plane=renderer.autoClear;
  renderer.autoClear=true;
  woods.forest.group.traverse(o=>{
    const m=o.material;
    if(!m?.uniforms?.uCanopyBands)return;
    layers.push([o,o.layers.mask]);
    o.layers.enable(27);
    if(previous.has(m))return;
    previous.set(m,{code:m.fragmentShader,band:m.uniforms.uCanopyBands});
    m.uniforms.uCanopyBands={value:m.uniforms.uCanopyBands.value.clone()};
    m.fragmentShader=m.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.rgb=vec3(1.);');
    if(m.fragmentShader===previous.get(m).code)throw Error('Missing crown output');
    m.needsUpdate=true;
  });
  function read(z,w,paint=false){
    for(const [m,{band}] of previous){
      const u=m.uniforms.uCanopyBands.value;
      u.z=z??band.value.z;u.w=w??band.value.w;
    }
    renderer.setRenderTarget(buffer);
    renderer.clear(true,true,true);
    renderer.render(scene,camera);
    renderer.setRenderTarget(original);
    renderer.readRenderTargetPixels(buffer,0,0,buffer.width,buffer.height,mask);
    const weights=new Float32Array(360*280);
    let count=0;
    for(let y=66;y<346;y++)for(let x=150;x<510;x++){
      const offset=(y*buffer.width+x)*4;
      const v=mask[offset+(paint?1:0)];
      const coverage=array===Uint8Array?v/255:v<0x400?v*5.960464477539063e-8:2**((v>>10)-15)*(1+(v&1023)/1024);
      weights[count++]=coverage;
    }
    return weights;
  }
  let result;
  try{
    const individual=read(1500,1950),joined=read(210,280),transition=read();
    for(const [m,{code}] of previous){
      m.fragmentShader=code;m.needsUpdate=true;
    }
    const toneNear=read(1500,1950,true),toneFar=read(210,280,true);
    let sumNear=0,sumFar=0;
    for(let j=0;j<toneNear.length;j++){
      sumNear+=toneNear[j];sumFar+=toneFar[j];
    }
    let a=0,b=0,diff=0,transitionDiff=0,c=0,ix=0,union=0;
    for(let i=0;i<individual.length;i++){
      a+=individual[i];b+=joined[i];c+=transition[i];
      diff+=Math.abs(joined[i]-individual[i]);
      transitionDiff+=Math.abs(transition[i]-.5*(individual[i]+joined[i]));
      ix+=Math.min(joined[i],individual[i]);
      union+=Math.max(joined[i],individual[i]);
    }
    result={individual:a,joined:b,transition:c,overlap:ix/union,ratio:b/a,
            meanNear:sumNear/a,meanFar:sumFar/b,tone:(sumFar/b)/(sumNear/a),change:diff/individual.length,mid:transitionDiff/individual.length};
    if(!Number.isFinite(result.overlap))throw Error('Coverage fixture is empty');
  }finally{
    for(const [m,{code,band}] of previous){
      m.fragmentShader=code;m.uniforms.uCanopyBands=band;m.needsUpdate=true;
    }
    for(const [o,l] of layers)o.layers.mask=l;
    scene.background=bg;
    camera.layers.mask=was;
    renderer.setClearColor(saved,lg);
    renderer.autoClear=plane;
    renderer.setRenderTarget(original);
    buffer.dispose();
  }
  return result;
}
