// In a dev server, isolate light components upstream of exposure, lens and grain.
export async function install(){
  const T=await import('/tests/engine.js');
  const {renderer:r,camera,scene,home}=app;
  const gl=r.getContext();
  if(!gl.getExtension('EXT_color_buffer_float'))throw Error('Need floating point readback');
  const w=r.domElement.width,h=r.domElement.height;
  const target=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:true});
  const pixels=new Float32Array(w*h*4);
  const mats=[],ids=[];
  home.room.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(!['weave','Pale herringbone wool','Cushion ticking','Lian’s boatneck'].includes(m.name)&&
      !(m.vertexColors&&['ash','oak'].includes(m.name)&&r.properties.get(m)?.uniforms?.uWoodAmount))return;
    if(mats.includes(m))return;
    mats.push(m);ids.push(m.name);
  });
  window.measure=()=>{
    const saved=[];
    mats.forEach((m,k)=>{
      const key=m.customProgramCacheKey(),orig=m.customProgramCacheKey,compile=m.onBeforeCompile;
      m.customProgramCacheKey=()=>key+'-fields'+k;
      m.onBeforeCompile=function(s,renderer){
        compile.call(this,s,renderer);
        const i=s.fragmentShader.lastIndexOf('}');
        s.fragmentShader=s.fragmentShader.slice(0,i)+
          'vec3 yWeight=vec3(.2126,.7152,.0722);'+
          'gl_FragColor=vec4(dot(yWeight,reflectedLight.directDiffuse),dot(yWeight,reflectedLight.indirectDiffuse),'+
          'dot(yWeight,reflectedLight.directSpecular+reflectedLight.indirectSpecular),-'+(k+1)+'.);}';
      };
      m.needsUpdate=true;
      saved.push(()=>{m.onBeforeCompile=compile;m.customProgramCacheKey=orig;m.needsUpdate=true;});
    });
    const prev=r.getRenderTarget();
    r.setRenderTarget(target);r.clear();r.render(scene,camera);
    r.readRenderTargetPixels(target,0,0,w,h,pixels);
    r.setRenderTarget(prev);
    for(const fn of saved)fn();
    const values=ids.map(()=>({direct:0,bounce:0,spec:0,n:0,mean:0}));
    for(let j=0;j<pixels.length;j+=4){
      const i=-pixels[j+3]-1;
      if(!values[i])continue;
      const d=values[i];
      d.n++;d.direct+=pixels[j];d.bounce+=pixels[j+1];d.spec+=pixels[j+2];
    }
    for(const d of values){
      if(!d.n)continue;
      const power=d.direct+d.bounce+d.spec;
      d.mean=power/d.n;
      for(const k of ['direct','bounce','spec'])d[k]/=power||1;
    }
    return Object.fromEntries(ids.map((key,i)=>[key,values[i]]));
  };
  return ids;
}
