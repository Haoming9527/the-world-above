// Measure the canal's contribution from beneath one flat part of the
// loggia. Isolate sunlight reflected from the water, upstream of the
// camera response. All replacements are private to this browser session.
import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';
import {Vector3,Vector4} from 'three';
import {canalLobe} from '../../src/home/eaves.js';
const {browser,page,errors}=await launch({url:null,width:1200,height:710});
try{
  for(const [file,edits] of [
    ['index.js',[['const keep=separate','const keep=false&&separate'],['return output.texture;','window.riverProbe=output;return output.texture;']]],
    ['light.js',[['return mix(body,mirror,f)+spec*uFlux*(1.-w.foam);','return vec3(spec*(1.-w.foam));'],
      ['gl_FragColor=vec4(source,1.);','gl_FragColor=vec4(0.);'],
      ['gl_FragColor=vec4(mix(source,c,fade),1.);','gl_FragColor=vec4(c*fade,1.);']]]
  ]){
    await page.route('**/src/river/'+file+'*',async route=>{
      const res=await route.fetch();
      let body=await res.text();
      for(const [from,to] of edits){
        assert.ok(body.includes(from),from);
        body=body.replace(from,to);
      }
      await route.fulfill({response:res,body});
    });
  }
  await page.goto((process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q=2');
  await page.waitForFunction(()=>window.app,null,{timeout:120000});
  const results=await page.evaluate(async()=>{
    const T=await import('/tests/engine.js');
    const {rig,user,camera,time,draw,renderer,settings,home,display}=app;
    settings.freeze=false;settings.adaptive=false;settings.reduce=false;
    time.meter=false;time.freeze=true;display.resize();home.state.slide=1;
    camera.fov=34;camera.updateProjectionMatrix();
    const samples=[];
    const dir=new T.Vector3();
    for(const [x,z] of [[-.6,-4.92],[.5,-4.19],[-2.8,-5.42],[3.51,-5.04]]){
      user.pose([x,54,z],-.16,-.251,2.822);
      user.align(0,true);
      for(const hour of [6.3,6.65,7,7.25,7.5,7.8,8.15,9.0,10,11.8,17.7]){
        time.hour=hour;time.elapsed=5.89167;
        draw(0);
        const t=window.riverProbe,w=t.width,h=t.height;
        const raw=new Uint16Array(4*w*h),linear=new Float16Array(raw.buffer);
        renderer.readRenderTargetPixels(t,0,0,w,h,raw);
        let energy=0,irradiance=0,sx=0,sy=0,xx=0,yy=0,best=0;
        const pitch=2/(h*camera.projectionMatrix.elements[5]);
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
          const g=linear[4*(i+w*j)];
          if(!Number.isFinite(g))throw Error('Invalid glitter value');
          if(g<1e-8)continue;
          dir.set((i+.5-w/2)*pitch,(j+.5-h/2)*pitch,-1);
          const omega=pitch*pitch/dir.length()**3;
          dir.normalize().applyQuaternion(camera.quaternion);
          const q=g*omega;
          energy+=q;irradiance-=q*dir.y;
          sx+=q*dir.x;sy+=q*dir.y;xx+=q*dir.x**2;yy+=q*dir.y**2;best=Math.max(g,best);
        }
        samples.push({x,z,hour,eye:camera.position.toArray(),sun:rig.uniforms.uSun.value.toArray(),solar:rig.solar,
          energy,irradiance,dx:sx/energy,dy:sy/energy,sdx:Math.sqrt(xx/energy-(sx/energy)**2),
          sdy:Math.sqrt(yy/energy-(sy/energy)**2),peak:best});
      }
    }
    return {samples,gl:renderer.getContext().getError()};
  });
  assert.equal(results.gl,0);
  assert.deepEqual(errors,[]);
  const beam=new Vector4(),sun=new Vector3();
  let maxEnergyError=0,peak=0,aim=0,late=0;
  for(const m of results.samples){
    canalLobe(sun.fromArray(m.sun),beam);
    const error=Math.abs(m.energy-beam.w*m.solar);
    peak=Math.max(peak,m.energy);maxEnergyError=Math.max(maxEnergyError,error);
    if(m.hour>=9)late=Math.max(late,m.energy);
    if(m.energy>.001){
      const miss=Math.hypot((beam.x-m.dx)/m.sdx,(beam.y-m.dy)/m.sdy);
      aim=Math.max(aim,miss);
    }
  }
  console.log(JSON.stringify({peak,maxEnergyError,aim,late,samples:results.samples}));
  // A changed bank or water shader can shift the glint away from its
  // measured position. Flag excursions outside the lobe's own spread.
  assert.ok(peak>0&&aim<1&&late<.001);
  assert.ok(maxEnergyError<.12*peak);
}finally{await browser.close()}
