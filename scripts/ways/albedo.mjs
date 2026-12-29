import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

const base=(process.argv[2]||'http://127.0.0.1:5527/')+'scripts/ways/fixture.html?cuts&';
const {browser,page,errors,requests}=await launch({url:null,width:990,height:560,wait:false});
const logs={};
const tiles=()=>requests.filter(r=>/\/geography\/land-[01]{2}\.webp/.test(r));
async function open(q){
  await page.goto(base+'q='+q,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,{},{timeout:55000});
}
async function visit({first=false,quality=null,deny=false,race=false}={}){
  return page.evaluate(async({first,quality,deny,race})=>{
    const app=window.app,{land,renderer}=app;
    const ground=land.ground,gl=renderer.getContext();
    const native=typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap==='function'&&
      renderer.extensions.has('EXT_texture_compression_bptc');
    const WorkerClass=window.Worker;
    let failures=0;
    if(deny)window.Worker=class{constructor(){failures++;throw Error('Test blocked worker')}};
    const start=performance.now();
    try{
      if(first)await land.detail(renderer,true);
      if(race)for(const n of [3,1,0,3,2,0,1]){
        ground.setQuality(n);
        await new Promise(r=>setTimeout(r,27));
      }
      if(quality!==null)ground.setQuality(quality);
      await ground.pendingDetail;
    }finally{window.Worker=WorkerClass}
    const states=ground.parts.map(({u})=>{
      const t=u.uTile.value;
      return {mode:t===u.uLand.value?0:t.isCompressedTexture?1:2,alpha:u.uOpacity.value,
        size:t.image.width,name:t.name,mips:t.mipmaps.length,
        gpu:t.mipmaps.reduce((s,m)=>s+m.data.byteLength,0),
        srgb:t.colorSpace==='srgb',saved:t.image instanceof HTMLImageElement};
    });
    app.draw();
    return {native,failures,pending:!!ground.pendingDetail,states,ms:performance.now()-start,
      textures:renderer.info.memory.textures,error:gl.getError()};
  },{first,quality,deny,race});
}
async function verify(label){
  const r=logs[label]=await page.evaluate(async()=>(
    await import('/scripts/ways/albedo.js')).albedoCheck(window.app));
  assert.equal(r.error,0);
  for(const tile of r.results){
    assert.deepEqual(tile.extent,[4096,4096]);
    assert.equal(tile.levels.length,13);
    const initial=tile.levels[0];
    console.log(label,tile.name,initial.rmse.toFixed(3),initial.linear.toFixed(5),initial.p99);
    for(const row of tile.levels){
      assert.equal(row.alpha,0);
      if(!tile.compressed)assert.equal(row.high,0);
      else{
        assert.ok(row.rmse<(row.level===0?1.7:row.width>=32?3.6:9));
        assert.ok(row.p99<=(row.level===0?6:row.width>=32?13:22));
        if(row.level===0)assert.ok(row.linear<.009);
      }
    }
  }
}
function state(label,r,kind){
  logs[label]=r;
  console.log(label,r.states.map(s=>s.mode),r.textures,r.ms.toFixed(1));
  assert.equal(r.error,0);assert.equal(r.pending,false);
  for(const t of r.states){
    assert.equal(t.mode,kind);assert.equal(t.size,kind?4096:2048);
    assert.equal(t.alpha,kind?1:0);assert.equal(t.srgb,true);
    if(kind===1){assert.equal(t.mips,13);assert.equal(t.gpu,22369648)}
    if(kind===2)assert.equal(t.saved,true);
  }
}
try{
  await open(2);
  const loaded=await visit({first:true}),mode=loaded.native?1:2;
  state('high',loaded,mode);
  state('ultra',await visit({quality:3}),2);
  state('balanced',await visit({quality:1}),mode);
  const released=await visit({quality:0});
  state('minimum',released,0);
  const restored=await visit({quality:2});
  state('restored',restored,mode);
  const raced=await visit({quality:2,race:true});
  state('rapid',raced,mode);
  assert.equal(restored.textures,released.textures+4);
  assert.equal(raced.textures,restored.textures);
  assert.equal(tiles().length,4);
  await verify('highReadback');
  state('ultraAgain',await visit({quality:3}),2);
  await verify('ultraReadback');
  await open(2);
  const denied=await visit({first:true,deny:true});
  state('workerFallback',denied,2);
  if(denied.native)assert.equal(denied.failures,1);
  const previous=tiles().length;
  await open(0);
  state('compact',await visit({first:true}),0);
  state('compactUltra',await visit({quality:3}),0);
  assert.equal(tiles().length,previous);
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();
  if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(logs,null,2));
}
