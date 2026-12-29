// A narrow lock on the quay crosses a fraction of a pixel at this
// distance. Read pigment before scene lighting, exposure or tonemapping.
import {strict as assert} from 'node:assert';
import {launch} from './browser.mjs';

const url=new URL('/scripts/residents/preview.html?manual&quality=3',process.env.WORLD_URL||'http://127.0.0.1:5178/');
const {browser,page,errors}=await launch({url:url.href,width:1360,height:765,wait:false});
try{
  await page.waitForFunction(()=>window.study,null,{timeout:60000});
  const result=await page.evaluate(async()=>{
    const {T,renderer,camera,people,view}=study;
    const {groundQuat,toXYZ}=await import('/src/base/space.js');
    const scene=new T.Scene(),samples=view.samples[3];
    const target=new T.WebGLRenderTarget(1360,765,{samples});
    const pixels=new Uint8Array(1360*765*4);
    camera.position.copy(toXYZ(8.583,1.739,-17.87));
    camera.quaternion.copy(groundQuat(8.583)).multiply(new T.Quaternion().setFromEuler(new T.Euler(.076,.89,0,'YXZ')));
    camera.fov=57.7911866;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const actor={id:24,walk:1,h:.119,yaw:-.02109979476125646};
    function advance(dt){
      actor.travel=166.78104871678272+dt*1.277;
      actor.s=1.6419922447547923+dt*1.277*Math.sin(actor.yaw);
      actor.z=-20.343075900031337+dt*1.277*Math.cos(actor.yaw);
      people.update(camera,68.8+dt,[actor]);
    }
    advance(0);
    const body=people.group.children.find(m=>m.geometry?.attributes.finish&&m.layers.isEnabled(0)&&m.visible);
    const mat=body.material,original=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-atlas-test';
    mat.onBeforeCompile=function(s,r){
      original.call(this,s,r);
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        if(kind!=2.)discard;
        float peak=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
        gl_FragColor=vec4(step(1.,peak),1.,0.,1.);
        return;
      `);
    };
    mat.needsUpdate=true;
    scene.add(body);
    renderer.setClearColor(0,0);
    renderer.setRenderTarget(target);
    const frames=[];
    for(const dt of [-.24,-.12,0,.12,.24]){
      advance(dt);
      renderer.clear();
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,1360,765,pixels);
      let hair=0,over=0;
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+1])hair++;
        if(pixels[i])over++;
      }
      frames.push({dt,hair,over});
    }
    renderer.setRenderTarget(null);
    target.dispose();
    return {renderer:study.name,samples,frames};
  });
  console.log(result);
  assert.equal(errors.length,0,errors[0]);
  for(const {hair,over} of result.frames){
    assert.ok(hair>100,'Missing hair silhouette');
    assert.equal(over,0,'Bright atlas texels leaked onto a dark lock');
  }
}finally{await browser.close()}
