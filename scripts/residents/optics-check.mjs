// Exercise the actual WebGL2 material in a running browser. Read the
// computed terms from a diagnostic target before post-processing and
// compare direct and indirect Fresnel, pupil adaptation and blink closure.
import {strict as assert} from 'node:assert';
import {launch} from '../../tests/browser.mjs';
const quality=Number(process.argv[2]??2);
const url='http://127.0.0.1:5178/scripts/residents/preview.html?manual&quality='+quality;
const {browser,page,errors}=await launch({url:null,wait:false,width:640,height:640,touch:quality===0});
try{
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.study,null,{timeout:30000});
  const result=await page.evaluate(async()=>{
    const {rng}=await import('/src/base/space.js');
    const {T,draw,renderer,scene,camera,people}=window.study;
    const target=new T.WebGLRenderTarget(640,640);
    const pixels=new Uint8Array(640*640*4);
    const mat=people.group.children.find(m=>m.geometry?.attributes.finish&&m.layers.isEnabled(0)).material;
    const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    const pass={value:0};
    mat.customProgramCacheKey=()=>key+'-measure';
    mat.onBeforeCompile=function(s,r){
      before.call(this,s,r);
      s.uniforms.measure=pass;
      s.fragmentShader='uniform float measure;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 monitor=vec3(25.*material.specularColor.x,25.*material.specularColorBlended.x,material.roughness);
        if(measure>0.5)monitor=vec3(length(vFabric.xy)/8.,dot(material.diffuseColor,vec3(.33,.34,.33))*7.,vSurface.y);
        if(measure>1.5)monitor=vec3(reflectedLight.directSpecular.r,reflectedLight.indirectSpecular.r*24.,gl_FrontFacing?1.:0.);
        if(measure>2.5)monitor=vec3(.5+4.*(normalize(vNormal).xy-geometryViewDir.xy),length(vFabric.xy)/1.2);
        gl_FragColor=vec4(monitor,(kind+1.)/16.);
        return;
      `);
    };
    mat.needsUpdate=true;
    const id=3,rand=rng(id*15485863+1831),phase=rand(0,1);
    rand(4.8,7.23);
    const period=rand(3.13,5.53);
    const blink=(2+.44+.29*Math.sin(2*1.96+13.47*phase)-phase*.91)*period;
    const face={id,hour:16.8,time:blink-.123,origin:[.71,.11,-18.29],
      eye:[.14,1.65,.96],target:[.0,1.607,.042],fov:12};
    function render(mode,values={}){
      pass.value=mode;
      draw({...face,...values});
      const previous=renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,640,640,pixels);
      renderer.setRenderTarget(previous);
    }
    function collect(type){
      const ids=[];
      for(let k=0;k<pixels.length;k+=4){
        if(Math.round(16*pixels[k+3]/255)===type+1)ids.push(k);
      }
      return ids;
    }
    render(0);
    const skin=collect(0),eye=collect(1);
    const fresnel=(ids,v)=>{
      const expected=255*v;
      let error=0,min=255,max=0;
      for(const k of ids){
        error=Math.max(error,Math.abs(pixels[k]-expected),Math.abs(pixels[k+1]-expected));
        min=Math.min(min,pixels[k+2]);
        max=Math.max(max,pixels[k+2]);
      }
      return {samples:ids.length,error,min:min/255,max:max/255};
    };
    const dermal=fresnel(skin,.614),tear=fresnel(eye,.526);
    render(1);
    const day=pixels.slice();
    render(1,{hour:22.4});
    let altered=0,inside=0,radius=0;
    for(const k of eye){
      const r=8*day[k]/255;
      if(day[k+1]>pixels[k+1]+4){
        altered++;
        radius+=r;
        if(r<1.44||r>2.93)inside++;
      }
    }
    render(2);
    let spec=0,indirect=0;
    for(const k of eye){
      spec=Math.max(spec,pixels[k]);
      indirect+=pixels[k+1]/255/24;
    }
    render(2,{hour:22.4});
    let dark=0;
    for(const k of eye)dark=Math.max(dark,pixels[k]);
    render(0,{time:blink+.07});
    const shut=collect(1).length;
    // In a live close-up, estimate the optical axis at the centre of
    // each cornea without reusing the CPU gaze calculation. Average
    // the signed error over a small symmetric patch around the pupil.
    render(3,{id:63,service:true,greet:.92,eye:[.171,1.607,.835],
      target:[.022,1.568,.119],fov:10,time:2.33});
    const pupils=[[],[]];
    for(const k of collect(1)){
      if(pixels[k+2]>175)continue;
      const i=k/4;
      pupils[Number(i%640>=320)].push([pixels[k],pixels[k+1]]);
    }
    const focus=pupils.map(list=>{
      const mean=k=>list.reduce((s,v)=>s+v[k]/255-.5,0)/(4*list.length);
      return {count:list.length,errorDeg:Math.asin(Math.hypot(mean(0),mean(1)))*180/Math.PI};
    });
    target.dispose();
    return {gpu:window.study.name,focus,dermal,tear,altered,inside,meanRadius:radius/altered,
      spec,dark,indirect:indirect/eye.length,shut};
  });
  console.log(result);
  assert.equal(errors.length,0,errors[0]);
  for(const f of [result.dermal,result.tear]){
    assert.ok(f.samples>500&&f.error<1.1,'Mismatch between the direct and reflected Fresnel terms');
  }
  for(const patch of result.focus){
    assert.ok(patch.count>=24&&patch.errorDeg<2.,'Cornea failed to follow the nearby visitor');
  }
  assert.ok(result.dermal.max-result.dermal.min>.115);
  assert.ok(result.altered>50&&result.inside<.05*result.altered);
  assert.ok(result.meanRadius>1.8&&result.meanRadius<2.6);
  assert.ok(result.spec>15&&result.dark<2&&result.indirect>.0001,'Wet surface failed to respond to the light');
  assert.ok(result.shut<.035*result.tear.samples,'Lids failed to cover the cornea');
}finally{await browser.close()}

