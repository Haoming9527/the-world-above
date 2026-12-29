// Measure the primary lobes at source resolution before the lens or grade.
import {launch} from '../../../tests/browser.mjs';
import assert from 'node:assert/strict';
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const {page,browser,errors}=await launch({url:new URL('?freeze&q=2',base).href,width:1920,height:1080});
try{
 const result=await page.evaluate(async()=>{
  const T=await import('/tests/engine.js');
  const {renderer:r,scene,camera,time,user,home}=app;
  app.settings.freeze=false;app.settings.adaptive=false;app.settings.reduce=false;
  app.display.resize();time.meter=true;time.snap=true;user.reset();app.draw(0);
  time.snap=false;time.rate=1;
  for(let j=0;j<24;j++)app.step(1/60);
  time.freeze=true;
  let mat;
  home.room.traverse(o=>{if(o.isMesh&&o.material.userData.surface==='floor')mat=o.material});
  const gl=r.getContext(),w=r.domElement.width,h=r.domElement.height;
  if(!gl.getExtension('EXT_color_buffer_float'))throw Error('Need floating-point colour target');
  const t=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:true});
  const pixels=new Float32Array(w*h*4);
  const key=mat.customProgramCacheKey(),compile=mat.onBeforeCompile;
  const film=r.properties.get(mat).uniforms.uWoodAmount;
  mat.customProgramCacheKey=()=>key+'-timber-test';
  mat.onBeforeCompile=function(s,r){
    compile.call(this,s,r);
    const i=s.fragmentShader.lastIndexOf('}');
    s.fragmentShader=s.fragmentShader.slice(0,i)+
      'vec3 yWeight=vec3(.2126,.7152,.0722);'+
      'gl_FragColor=vec4(material.roughness,dot(yWeight,reflectedLight.directSpecular),'+
      'dot(yWeight,reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular),'+
      'localPos.y>53.99994?-13.:0.);}';
  };
  mat.needsUpdate=true;
  const frames=[];
  for(const amount of [0,1]){
    film.value=amount;
    r.setRenderTarget(t);r.clear();r.render(scene,camera);
    r.readRenderTargetPixels(t,0,0,w,h,pixels);
    let sum=0,squares=0,count=0,specular=0,other=0;
    for(let j=0;j<pixels.length;j+=4){
      if(pixels[j+3]!==-13)continue;
      count++;sum+=pixels[j];squares+=pixels[j]**2;
      specular+=pixels[j+1];other+=pixels[j+2];
    }
    const mean=sum/count;
    frames.push({amount,count,mean,sd:Math.sqrt(squares/count-mean**2),specular:specular/(specular+other)});
  }
  return {width:w,height:h,pose:camera.position.toArray(),hour:time.hour,frames,error:gl.getError()};
 });
 console.log(JSON.stringify(result,null,2));
 assert.deepEqual(errors.slice(0,4),[]);
 const [a,b]=result.frames;
 assert.equal(result.error,0);
 assert(a.count>10000&&a.count===b.count);
 assert(Math.abs(a.mean-b.mean)<.015&&b.sd>a.sd);
 assert(Math.abs(a.specular-b.specular)<.05);
}finally{await browser.close()}
