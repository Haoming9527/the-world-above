// Approach the moving optic from the ground and the low-gravity core.
// Check the actual half-float plates before the display transform.
import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';
const {browser,page,errors}=await launch({
  width:800,height:450,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q=2',wait:false
});
try{
  await page.waitForFunction(()=>window.app,null,{timeout:120000});
  const readings=await page.evaluate(async()=>{
    const T=await import('/tests/engine.js');
    const {aperture}=await import('/src/base/day.js');
    const {SUN_RADIUS,HOME}=await import('/src/base/space.js');
    const {view,renderer:r,rig,user,camera,time}=app;
    const ground=new T.Vector3(0,HOME+1.6,0);
    time.freeze=time.meter=time.snap=true;
    function read(target){
      const u16=new Uint16Array(target.width*target.height*4);
      r.readRenderTargetPixels(target,0,0,target.width,target.height,u16);
      let peak=0,invalid=0;
      for(let i=0;i<u16.length;i++)if(i%4<3){
        const v=u16[i];
        if((v&31744)===31744)invalid++;
        else peak=Math.max(v&32767,peak);
      }
      const scale=target.width===1?T.DataUtils.fromHalfFloat(u16[3]):1;
      return {peak:T.DataUtils.fromHalfFloat(peak)*scale,invalid,raw:peak};
    }
    const cases=[];
    const test=(hour,where,off=0)=>{
      time.hour=hour;
      const head=aperture(hour),radius=SUN_RADIUS*head.distanceTo(ground);
      const point=Array.isArray(where)?new T.Vector3(...where):
        new T.Vector3(0,-.805,.5933).normalize().multiplyScalar(where*radius).add(head);
      user.flight=true;
      user.world.copy(point);
      camera.position.copy(point);camera.lookAt(head);
      camera.rotateY(off);
      camera.updateMatrixWorld(true);
      app.draw(0);
      const u=view.u;
      const plate=read(u.uResolved.value.renderTarget);
      const visible=u.uChief.value.w!==0;
      const incident=visible?read(u.uIncident.value.renderTarget):{invalid:0,peak:0};
      const sun=rig.uniforms.uFlux.value.r;
      cases.push({hour,range:Math.round(head.distanceTo(point)/radius*100)/100,
        off,sun,plate,incident,visible,gl:r.getContext().getError()});
    };
    for(const h of [6.3,7.15,9.5,12,15.8,17.7,22.1])test(h,[.1,91,-12]);
    const fov=camera.fov;
    // Broaden the field to include a much larger solid angle of the
    // emitter and exercise the scaled storage path near the axis.
    camera.fov=82;camera.updateProjectionMatrix();
    for(const d of [200,50,10,4,2,1.75,1.5,1.25,1.08,1.01])test(12,d);
    camera.fov=fov;camera.updateProjectionMatrix();
    for(const a of [.35,.69,.81,.94,1.32,2.8])test(12,50,a);
    return cases;
  });
  console.table(readings.map(({hour,range,off,plate,incident,visible})=>({
    hour,range,off,visible,peak:plate.peak,energy:incident.peak,bad:plate.invalid+incident.invalid
  })));
  assert.deepEqual(errors,[]);
  for(const row of readings){
    assert.equal(row.gl,0);
    assert.equal(row.plate.invalid,0);
    assert.equal(row.incident.invalid,0);
    if(row.visible)assert.ok(row.incident.raw<31743,'saturated half');
    if(row.sun===0||row.off>1)assert.equal(row.visible,false);
  }
  assert.ok(readings[0].incident.peak>.1);
  assert.ok(readings.some(r=>r.plate.peak>38000));
  assert.ok(readings.some(r=>r.incident.peak>65504));
}finally{await browser.close()}
