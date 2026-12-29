// Paired draw timings for the ground receiver. The shared solar atlas is
// prepared before each timed pass. No sky, water, building or film draws.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {launch} from '../../tests/browser.mjs';

const shots={
  dawn:{ground:[.21,55.617,-6.167],focus:[48,139,-967],hour:6.3,exposure:1.094},
  pasture:{ground:[-6926,628,8119],focus:[-7010,515,8085],hour:10,exposure:.79},
  gravel:{ground:[1527,105,7723],focus:[1535,81,7735],hour:11.3,exposure:.77},
  bank:{ground:[-304,-.96,-153],focus:[-306,-2.32,-150.5],hour:9.33,exposure:.783}
};
async function sample(shots){
  const {land,camera,renderer,view,render}=window.app;
  const {parts,group}=land.ground;
  const tick=()=>new Promise(ok=>requestAnimationFrame(ok));
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!ext)throw Error('GPU timing requires EXT_disjoint_timer_query_webgl2');
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  const device=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):null;
  const originals=parts.map(p=>p.mesh.material);
  const install=ms=>{for(const [i,m] of ms.entries())parts[i].mesh.material=m};
  function make(name,change){
    const materials=originals.map(m=>{
      const fragmentShader=change(m.fragmentShader);
      if(name!=='fold'&&fragmentShader===m.fragmentShader)throw Error('Shader comparison needs updating');
      return new m.constructor({uniforms:m.uniforms,defines:m.defines,vertexShader:m.vertexShader,fragmentShader});
    });
    return {name,materials,samples:[]};
  }
  const modes=[
    make('general',text=>text.replace('#define GROUND_RECEIVER','')
      .replace('vec3 foundation=groundReceiver(norm);','vec3 foundation=norm;')),
    make('plane',text=>text.replace(/float receiverTest\([^]*?\n\}/,
      'float receiverTest(vec2 uv,float limit,float soft,float dy,float slopeY){return leakTest(uv,limit,soft);}')),
    make('fold',text=>text)
  ];
  const previous=renderer.getRenderTarget();
  const float=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const rows=[],pixel=float?new Uint16Array(4):new Uint8Array(4);
  const pending=[];
  function gather(){
    const bad=gl.getParameter(ext.GPU_DISJOINT_EXT);
    while(pending.length&&gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE)){
      const {query,mode}=pending.shift();
      const ms=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
      if(!bad)mode.samples.push(ms);
      gl.deleteQuery(query);
    }
  }
  try{
    for(const [shot,pose] of Object.entries(shots)){
      install(originals);
      render(pose);render(pose);
      renderer.setRenderTarget(view.target);
      for(const mode of modes)mode.samples=[];
      // Alternate order and starting program. Read one pixel outside the
      // query to keep long application queues out of the next sample.
      for(let i=-10;i<54;i++){
        await tick();
        for(let j=0;j<3;j++){
          const mode=modes[(i+12+j*(i%2?1:2))%3];
          install(mode.materials);
          const query=i>=0?gl.createQuery():null;
          if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
          renderer.render(group,camera);
          if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push({query,mode})}
          renderer.readRenderTargetPixels(view.target,0,0,1,1,pixel);
        }
        gather();
      }
      for(let i=0;i<25&&pending.length;i++){await tick();gather()}
      if(pending.length||gl.getError())throw Error('Unresolved timer or WebGL error');
      for(const {name,samples} of modes){
        samples.sort((a,b)=>a-b);
        const at=x=>Math.round(samples[Math.floor(samples.length*x)]*1e3)/1e3;
        if(samples.length<45)throw Error('Too few valid GPU samples');
        rows.push({shot,name,triangles:land.ground.triangles,count:samples.length,p10:at(.1),p50:at(.5),p90:at(.9)});
      }
      renderer.setRenderTarget(previous);
    }
  }finally{
    install(originals);
    renderer.setRenderTarget(previous);
    for(const mode of modes)for(const mat of mode.materials)mat.dispose();
  }
  return {device,width:view.target.width,height:view.target.height,rows};
}

const root=process.argv[2]??'http://127.0.0.1:5527/';
const report=[];
for(const quality of [0,2]){
  const touch=quality===0;
  const url=root+'scripts/ways/fixture.html?q='+quality+'&cold&cuts&detail';
  const {browser,page,errors}=await launch({url,width:touch?390:1440,height:touch?844:810,touch,unlimited:true});
  try{
    const result=await page.evaluate(sample,shots);
    assert.deepEqual(errors,[]);
    console.log(result.device,result.width,result.height);
    console.table(result.rows);
    report.push({quality,...result});
  }finally{await browser.close()}
}
if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(report,null,2));
