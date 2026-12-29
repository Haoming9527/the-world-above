// Controlled half-float probe. Put two diagonal edges close to the camera,
// over open water. A covered sample emits a strong, known red component.
// Alpha carries a negative lens marker with a known value. Inspect it in
// HDR before tone mapping and flares hide the coverage error.
import {launch} from './browser.mjs';
import {installFrameProbe} from './raw-frame.mjs';
import {channel} from './soil-fixtures.mjs';
import {strict as assert} from 'node:assert';
const touch=process.argv.includes('--compact'),single=process.argv.includes('--single');
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2);
const {page,browser,errors}=await launch({url,width:touch?390:1280,height:touch?844:720,touch,dpr:touch?2:1});
try{
  await page.evaluate(installFrameProbe);
  const result=await page.evaluate(async ({fixture,single})=>{
    const T=await import('/tests/engine.js');
    app.settings.adaptive=false;
    const {view,user,time,scene,renderer}=app;
    const {target,u}=view,gl=renderer.getContext();
    if(target.texture.type!==T.HalfFloatType)return {skip:'Half-float HDR unavailable'};
    if(single){target.dispose();target.samples=0;}
    time.snap=true;time.choose(fixture.hour,0);time.rate=0;
    user.pose(...fixture.pose);
    const {width,height,samples}=target;
    const buffer=()=>new Uint16Array(width*height*4);
    function read(dest){
      app.draw(0);
      drawForwardFrame(dest);
      const data=buffer();
      renderer.readRenderTargetPixels(u.uFrame.value.renderTarget,0,0,width,height,data);
      return data;
    }
    const marker=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      transparent:true,blending:T.NoBlending,depthWrite:true,
      vertexShader:'void main(){gl_Position=vec4(.021*position.x+.733*position.y,.814*position.y,.5,1.);}',
      fragmentShader:'void main(){gl_FragDepth='+ (renderer.capabilities.reversedDepthBuffer?'.9':'.1')+';gl_FragColor=vec4(8.,0.,0.,-.125);}'
    }));
    marker.frustumCulled=false;marker.renderOrder=1e6;marker.name='Coverage control';
    marker.layers.enableAll();scene.add(marker);
    const store=target.storeMultisampledDepthBuffer;
    const expected=store&&samples>0&&!renderer.extensions.has('WEBGL_multisampled_render_to_texture')&&
      !/OculusBrowser/.test(navigator.userAgent);
    const out={width,height,samples,expected};
    for(const keep of [false,true]){
      target.storeMultisampledDepthBuffer=keep&&store;
      marker.visible=false;
      const raw=buffer(),base=read(raw);
      marker.visible=true;
      const marked=buffer(),after=read(marked);
      const resident=buffer();
      renderer.readRenderTargetPixels(target,0,0,width,height,resident);
      const f=T.DataUtils.fromHalfFloat;
      let partial=0,erased=0,lostAlpha=0,fullErrors=0,foreground=0;
      const deviation=[];
      for(let i=0;i<base.length;i+=4){
        if(marked[i+3]!==resident[i+3])lostAlpha++;
        // Mixing opaque alpha 1 with the marker's -.125 gives the exact
        // coverage, even when depth resolve chose the opposite sample.
        const coverage=(1.-f(marked[i+3]))/1.125;
        if(coverage>.999){foreground++;if(f(after[i])<7.99)fullErrors++;continue;}
        // Keep genuine mixed cells where water differs from the raw bed.
        if(coverage<.01||Math.abs(f(base[i])-f(raw[i]))<.002)continue;
        if(Math.abs(f(marked[i])-f(raw[i])*(1-coverage)-8*coverage)>.01)continue;
        partial++;
        if(f(after[i])<7.99*coverage)erased++;
        deviation.push(Math.abs(f(after[i])-f(base[i])*(1-coverage)-8*coverage));
      }
      deviation.sort((a,b)=>a-b);
      out[keep?'active':'control']={
        partial,erased,foreground,fullErrors,lostAlpha,p90:deviation[Math.floor(.9*partial)],
        retained:u.uFrame.value===target.texture,gl:gl.getError()
      };
    }
    return out;
  },{fixture:channel.arch,single});
  console.log(result);
  assert.deepEqual(errors,[]);
  if(!result.skip){
    const {control,active,expected}=result;
    assert.equal(control.gl,0);
    assert.equal(active.gl,0);
    assert.equal(active.lostAlpha,0);
    assert(active.foreground>0);
    assert.equal(active.fullErrors,0);
    assert.equal(active.retained,expected);
    if(expected){
      assert(active.partial>100);
      assert.equal(active.erased,0);
      assert(active.p90<.01);
    }else assert.deepEqual(control,active);
  }
}finally{await browser.close()}
