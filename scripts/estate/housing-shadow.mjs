// Probe adjacent bays on the fourth gallery of lease 1617. The first
// is open, the second has a lowered screen. Use the light camera and
// comparison sampler from the renderer, with the solid castings alone.
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const tier=process.argv.includes('--touch')?0:2;
const {browser,page,errors}=await launch({url:null,width:1280,height:720});
try{
  await page.goto(new URL('/scripts/estate/test.html?trees&roads&q='+tier,base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.block!==undefined,null,{timeout:120000});
  const report=await page.evaluate(async()=>{
    const {screenPass}=await import('/src/view/film.js');
    const {depthLayer}=await import('/src/light/rigid.js');
    const {scene,renderer,camera,city,draw,target}=window.block;
    const key=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
    const uniform=city.group.children.find(o=>o.material?.uniforms?.sNearby).material.uniforms;
    const {sNearby,sNearbyMatrix,sNearbySize}=uniform;
    const casters=city.group.children.filter(o=>o.geometry?.attributes?.iShell);
    if(!casters.length)throw Error('Missing depth casters');
    const gl=renderer.getContext();
    const before=renderer.getRenderTarget();
    const size=112,w=2.8;
    const tiny=target(1,1),read=target(size,size);
    const buffer=new Uint8Array(size*size*4);
    const anchor=camera.position.clone(),xAxis=anchor.clone(),yAxis=anchor.clone(),zAxis=anchor.clone();
    const surface=screenPass({sNearby,sNearbySize,sNearbyMatrix,origin:{value:anchor},
      xAxis:{value:xAxis},zAxis:{value:zAxis},up:{value:yAxis},width:{value:w}},`
      uniform highp sampler2DShadow sNearby;
      uniform vec4 sNearbySize;
      uniform mat4 sNearbyMatrix;
      uniform vec3 origin,xAxis,zAxis,up;
      uniform float width;
      void main(){
        vec2 local=(vT-.5)*width;
        vec3 p=origin+local.x*xAxis+local.y*zAxis+sNearbySize.z*up;
        vec4 coord=sNearbyMatrix*vec4(p,1.);
        vec3 uv=coord.xyz/coord.w;
        #ifdef USE_REVERSED_DEPTH_BUFFER
          uv.z-=sNearbySize.y;
        #else
          uv.z+=sNearbySize.y;
        #endif
        float edge=max(abs(uv.x-.5),abs(uv.y-.5));
        gl_FragColor=vec4(texture(sNearby,uv),float(edge<.48),0.,1.);
      }
    `);
    const coverage=[];
    const fixture=[[371.92,14.91,-573.74],[372.234,15.066,-578.728]];
    const shadow=key.shadow.camera;
    const saved=[camera.layers.mask,key.layers.mask,shadow.layers.mask];
    for(const hour of [15.5,16.5,17.5])for(const shaded of [false,true]){
      draw([fixture[0],fixture[1],hour]);
      const e=city.roofline.residents.find(a=>a.a.id===1617);
      const f=e.facades.find(f=>f.side===0&&f.upper);
      const {c,s,X,Y}=e;
      xAxis.set(c*X,c*Y,-s);yAxis.set(s*X,s*Y,c);zAxis.set(-Y,X,0);
      anchor.copy(f.origin).addScaledVector(xAxis,(shaded?.5:1.5)*f.unit).addScaledVector(zAxis,11.2).addScaledVector(yAxis,.15);
      const light=key.position.clone().sub(key.target.position).normalize();
      const aN=light.dot(yAxis),dx=light.dot(xAxis)/aN,dy=light.dot(zAxis)/aN;
      camera.layers.set(31);key.layers.enable(31);shadow.layers.set(depthLayer);
      renderer.setRenderTarget(tiny);
      try{renderer.render(scene,camera)}finally{
        [camera.layers.mask,key.layers.mask,shadow.layers.mask]=saved;
        renderer.setRenderTarget(before);
      }
      surface.draw(renderer,read);
      renderer.readRenderTargetPixels(read,0,0,size,size,buffer);
      const row={hour,shaded,dy,dx,lit:0,guard:0,soffit:0,shade:0,wrong:0,skipped:city.stats.shells.skipped};
      if(Math.abs(dx)>.15)throw Error('Ray crosses the bay edge');
      for(let i=0;i<size*size;i++){
        if(buffer[i*4+1]<250)throw Error('Receiver outside local map');
        const x=((i%size+.5)/size-.5)*w,y=((Math.floor(i/size)+.5)/size-.5)*w+1.6;
        if(Math.abs(x)>1.08)continue;
        const v=buffer[i*4];
        // Project up from a plane 150 mm off the back wall. Skip
        // the filter transition next to the rail, slab and cloth.
        const plane=t=>y+(1.54+t-.15)*dy;
        let hit='';
        if(!shaded&&plane(.134)<.94)hit='guard';
        else if(!shaded&&plane(.2)>3.17)hit='soffit';
        else if(plane(.01)>1.32&&plane(.226)<2.91){
          // This ray clears rail and slab in both bays. On the
          // second stack only the screen can take its light.
          if(!shaded)hit='lit';
          else if(plane(-.302)>.72&&plane(-.302)<2.87)hit='shade';
        }
        if(hit){
          row[hit]++;
          if(hit==='lit'?v<252:v>3)row.wrong++;
        }
      }
      coverage.push(row);
    }
    return {coverage,gl:gl.getError()};
  });
  assert.deepEqual(errors,[]);assert.equal(report.gl,0);
  const total={};
  for(const key of ['lit','guard','soffit','shade','wrong','skipped']){
    total[key]=report.coverage.reduce((n,r)=>n+r[key],0);
  }
  console.log({tier,total,views:report.coverage});
  assert.equal(total.wrong+total.skipped,0);
  assert.ok(Math.min(total.lit,total.guard,total.soffit,total.shade)>500);
}finally{await browser.close()}
