// Walk the visitor to the loggia, then measure the same camera against
// the complete scene depth. The supplementary passes do not run in-game.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {walk} from '../optics/walk.mjs';
const mode=process.argv.includes('--touch')?'touch':'desktop';
const folder=join(process.env.OUT||'../private/estate/housing',mode);
const {page,browser,hz,until,errors}=await walk(mode,folder);
try{
  const pose=await page.evaluate(async ({hz,until})=>{
    const {camera:c,renderer:r,time,view:v,canvas}=app;
    for(let i=Math.round(.4*hz);i<until;i++)app.step(1/hz);
    const png=canvas.toDataURL().slice(22);
    const meter=new Uint8Array(4);
    r.readRenderTargetPixels(v.transport.meter,0,0,1,1,meter);
    const ev=(meter[0]+meter[1]/255)*8/255-3;
    const [w,h]=[v.target.width,v.target.height];
    return {png,pose:{eye:c.position.toArray(),quaternion:c.quaternion.toArray(),elapsed:time.elapsed,
      hour:time.hour,ev,fov:c.fov,clip:[c.near,c.far],w,h,screen:[canvas.width,canvas.height],age:v.emulsion.age,
      calls:r.info.render.calls,triangles:r.info.render.triangles,gl:r.getContext().getError()}};
  },{hz,until});
  const file=mode==='touch'?'track':'loggia';
  await writeFile(join(folder,file+'.png'),Buffer.from(pose.png,'base64'));
  console.log(file,pose.pose);
  await writeFile(join(folder,'camera.json'),JSON.stringify(pose.pose,null,2));
  assert.equal(pose.pose.gl,0);
  if(!process.argv.includes('--picture')){
    const record=await page.evaluate(async ({w,h})=>{
      const {scene,renderer:r,camera:c,land:{city},view:v,portals}=app;
      // One sample gives an unambiguous lease ID. Preserve the film's
      // depth precision, especially for a reversed projection far away.
      const z=v.target.depthTexture,depthTexture=new z.constructor(w,h,z.type);
      const target=new v.target.constructor(w,h,{depthBuffer:true,depthTexture});
      const cityMaterials=new Set();
      const key='gl_FragColor=vec4(lightThroughAir(max(vec3(0.),col),vP),1.);';
      const channel={value:0};
      const hidden=[];
      city.group.traverse(o=>{
        if(!o.isMesh)return;
        if(o.material?.fragmentShader?.includes('float mixFar='))cityMaterials.add(o.material);
        else if(o.visible)hidden.push(o);
      });
      for(const mat of cityMaterials){
        const shader=mat.fragmentShader;
        for(const tap of [key,'void main(){','    vec3 substrate=base;','  vec3 col=base*(occ*sky+']){
          if(!shader.includes(tap))throw Error('missing audit tap '+tap);
        }
        mat.fragmentShader=shader
          .replace('void main(){','uniform int uObserve;\nvoid main(){\n  vec4 taps=vec4(.0);')
          .replace('    vec3 substrate=base;', '    taps=vec4(coarse,mixFar,.5*b);\n'+
            'if(uObserve==6){mixFar=0.;coarse=0.;} if(uObserve==7)cutSky=0.;\n    vec3 substrate=base;')
          .replace('  vec3 col=base*(occ*sky+', '  if(uObserve==8)occ=1.;\n  vec3 col=base*(occ*sky+')
          .replace(key,key+
            'float owner=round(vReflect.z);'+
            'if(uObserve==1)gl_FragColor=vec4(mod(owner,256.),floor(owner/256.),float(kind),plane==0.?vInfo2.z+1.:255.)/255.;'+
            'if(uObserve==2)gl_FragColor=vec4(cutSky,occ,incident,glass);'+
            'if(uObserve==3)gl_FragColor=taps;'+
            'if(uObserve==4)gl_FragColor=vec4(base.r,dist/2400.,nl,nv);'+
            'if(uObserve>=5)gl_FragColor=vec4(col*4.,1.);');
        mat.uniforms.uObserve=channel;mat.needsUpdate=true;
      }
      r.shadowMap.autoUpdate=false;
      r.setRenderTarget(target);r.setClearColor(0,0);r.clear();portals.predraw();
      // Draw the full scene once. Subsequent probes share its depth
      // buffer, so a branch, pier or embankment still hides the walls.
      try{r.render(scene,c)}finally{portals.restore()}
      for(const o of hidden)o.visible=false;
      r.autoClear=false;
      const bytes=new Uint8Array(w*h*4);
      for(const name of ['lease','light','filter','surface','radiance','unfiltered','no-horizon','no-contact']){
        channel.value++;r.clear(true,false,false);r.render(city.group,c);
        r.readRenderTargetPixels(target,0,0,w,h,bytes);
        const res=await fetch('/__sensor/'+name+'.rgba',{method:'POST',body:bytes});
        if(!res.ok)throw Error('sensor output');
      }
      return {materials:cityMaterials.size,reversed:r.capabilities.reversedDepthBuffer,
        depth:depthTexture.type,samples:target.samples,gl:r.getContext().getError()};
    },pose.pose);
    console.log(record);
    assert.ok(record.materials>0);assert.equal(record.gl,0);
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();
}
