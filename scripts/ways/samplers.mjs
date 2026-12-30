import {launch} from '../../tests/browser.mjs';
import {stat} from 'node:fs/promises';
import assert from 'node:assert/strict';
const main=process.argv.includes('--main');
const base=(process.argv.find(a=>/^https?:/.test(a))||'http://127.0.0.1:5527/')+
  (main?'?freeze&':'scripts/ways/fixture.html?cuts&');
const {browser,page,errors}=await launch({url:null,width:963,height:544,wait:false});

function inspect(){
  const {ways,land,renderer,depot}=window.app;
  const gl=renderer.getContext();
  const results=[];
  const remote=ways.group.getObjectByName('Public ways • farm lanes')?.material;
  const selected=[land.ground.parts[0].mesh.material,ways.roads.mesh.material];
  if(remote)selected.push(remote);
  for(const m of selected){
    const p=renderer.properties.get(m).currentProgram.program;
    const count=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    const units=[];
    const stages=gl.getAttachedShaders(p).map(s=>({type:gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.VERTEX_SHADER?'vertex':'fragment',
      source:gl.getShaderSource(s)}));
    for(let i=0;i<count;i++){
      const {name,type}=gl.getActiveUniform(p,i);
      if(![gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_2D_SHADOW,gl.UNSIGNED_INT_SAMPLER_2D,gl.SAMPLER_3D,gl.SAMPLER_CUBE].includes(type))continue;
      const unit=gl.getUniform(p,gl.getUniformLocation(p,name));
      units.push({name,unit});
    }
    const active=stages.map(({source,type})=>({type,samplers:units.filter(u=>source.includes(u.name)).map(u=>u.name)}));
    results.push({program:m===remote?'Farm lanes':m.name,active,unique:new Set(units.map(u=>u.unit)).size,count:units.length,
      last:Math.max(...units.map(u=>u.unit)),error:gl.getError()});
  }
  let sum=0;
  for(const i of ways.roads.map.addresses)sum=(Math.imul(sum,31)+i)|0;
  const {stats}=ways;
  const layers=land.ground.uniforms.uSoilNormals?.value?.image;
  return {max:depot.maxTextures,rendererMax:renderer.capabilities.maxTextures,combined:gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS),results,
    layers:layers?[layers.width,layers.height,layers.depth]:null,sum,entrances:stats.entrances,indexed:stats.segments,
    workerMs:stats.workerMs,localIndexMs:stats.localIndexMs};
}
try{
  // Make Three read the conservative limits before it creates its own
  // texture-unit allocator. This complements the isolated app-level cap.
  await page.addInitScript(()=>{
    if(!new URLSearchParams(location.search).has('limited'))return;
    const p=WebGL2RenderingContext.prototype,get=p.getParameter;
    p.getParameter=function(id){
      const v=get.call(this,id);
      if(id===this.MAX_TEXTURE_IMAGE_UNITS||id===this.MAX_VERTEX_TEXTURE_IMAGE_UNITS)return Math.min(v,16);
      if(id===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(v,32);
      return v;
    };
  });
  const expected=(await stat(new URL('../../public/estate/steps.bin',import.meta.url))).size/10;
  let first;
  for(const query of ['q=2','q=2&limited',main?'q=0&limited':'q=0&limited&fallback']){
    await page.goto(base+query,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.app,{},{timeout:85000});
    if(main)await page.evaluate(()=>{
      const {user,draw}=window.app;
      user.pose([-235,0,-48],1.43,-.38);
      draw(0);
    });
    const result=await page.evaluate(inspect);
    console.log(query,JSON.stringify(result));
    for(const c of result.results){
      assert.equal(c.error,0);
      assert.equal(c.unique,c.count);
      assert.ok(c.count<=Math.min(31,result.combined,result.max));
      assert.ok(c.last<result.rendererMax);
      // The elevation atlas already used in the vertex stage is also
      // sampled for slopes in the fragment stage. This is a shared unit.
      // The full path runs only on devices advertising at least 18 slots.
      const vertex=c.active.find(s=>s.type==='vertex').samplers;
      const fragment=c.active.find(s=>s.type==='fragment').samplers;
      assert.ok(fragment.length<=result.rendererMax&&vertex.length<=16);
      assert.ok(fragment.length<=(result.rendererMax>=18?17:16));
      if(c.program==='Farm lanes'){
        // Far paving shares the existing lease register with the ground.
        assert.ok(c.count<=8);
        assert.ok(fragment.includes('uLots'));
        assert.ok(fragment.includes('uForestShade')&&fragment.includes('uSurvey'));
        assert.ok(!fragment.includes('sNearby'));
      }
      if(fragment.length>16){
        assert.ok(vertex.includes('uDEM')&&fragment.includes('uDEM'));
        assert.equal(c.program,'Folded landscape');
        assert.equal(c.count,18);
      }
      assert.ok(c.active.find(s=>s.type==='vertex').samplers.includes('railRoof'));
    }
    if(query.includes('limited')){
      assert.equal(result.rendererMax,16);
      assert.equal(result.combined,32);
      assert.equal(result.layers?.[2],3);
      assert.ok(result.layers?.[0]>=192);
    }
    first??=result;
    assert.equal(result.sum,first.sum);
    assert.equal(result.entrances,expected);
    assert.ok(query.includes('fallback')?result.localIndexMs>0:result.workerMs>0);
  }
}finally{await browser.close()}
if(errors.length)throw Error(errors.join('\n'));

