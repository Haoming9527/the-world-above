import assert from 'node:assert/strict';

// A hidden controls overlay and a rotated viewport must not change the
// original sign canvas or keep a previous quality tier's shadow allocation.
async function sample({tier,near,show}){
  const {renderer,display,user,time,ui,settings,fleet}=app;
  const gl=renderer.getContext();
  settings.hints=show;
  if(ui.shown!==show)ui.unclutter();
  display.setTier(tier);
  Object.assign(time,{elapsed:129.85,hour:9.3});
  const ferry=fleet.vessels[0];
  user.pose(near?[ferry.s,.119,ferry.z+14]:[.23,54,5.4],0,.07);
  user.align(0,true);
  await new Promise(requestAnimationFrame);
  app.draw(1/60);
  let u;
  fleet.group.traverse(o=>{if(!u&&o.material?.uniforms?.fMeter)u=o.material.uniforms});
  const texture=u.fSunMap.value;
  const {width:w,height:h}=texture.image;
  const current=renderer.properties.has(texture)?renderer.properties.get(texture).__webglTexture:null;
  const previous=window.__riverHandle;
  const oldLive=!!previous&&gl.isTexture(previous);
  window.__riverHandle=current;
  const active=u.fMeter.value.z>0;
  let coverage=0,checksum=0;
  if(active){
    if(!current||!gl.isTexture(current))throw Error('Active vessel has no shadow allocation');
    const prior=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),temp=gl.createFramebuffer();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,temp);
    try{
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,current,0);
      if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete shadow target');
      const pixels=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+2]!==0)continue;
        coverage++;
        checksum=(checksum+pixels[i]*256+pixels[i+1])>>>0;
      }
    }finally{
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prior);gl.deleteFramebuffer(temp);
    }
  }
  if(window.__plate.canvas.toDataURL()!==window.__plate.pixels)throw Error('Cabin print changed');
  return {tier,near,show:ui.shown,width:innerWidth,height:innerHeight,shadow:[w,h],oldLive,active,
    coverage,checksum,error:gl.getError()};
}

export async function restoration(page){
  const records=[];
  async function check(tier,near,show){
    const report=await page.evaluate(sample,{tier,near,show});
    const width=near?(tier===3?2048:576):1;
    assert.equal(report.error,0);
    assert.equal(report.show,show);
    assert.equal(report.active,near);
    assert.deepEqual(report.shadow,[width,Math.max(1,width*.75)]);
    assert.equal(report.oldLive,false,'The previous GL handle remained allocated');
    if(near)assert.ok(report.coverage>100,'Blank local solar map');
    records.push(report);
  }
  async function resize(width,height){
    await page.setViewportSize({width,height});
    await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h&&Math.abs(app.camera.aspect-w/h)<1e-6,[width,height]);
  }
  await check(3,true,true);
  await resize(896,414);
  await check(0,false,false);
  await check(0,true,false);
  await resize(414,896);
  await check(3,true,true);
  await check(0,false,true);
  assert.equal(records[0].coverage,records[3].coverage);
  assert.equal(records[0].checksum,records[3].checksum);
  return records;
}
