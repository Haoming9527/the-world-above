// node tests/memory.mjs [output directory]
// DIST=/path/to/frozen/dist uses an isolated Vite production preview.
// PROFILES=desktop,touch runs each in a new browser, sequentially.
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {preview} from 'vite';
import {launch} from './browser.mjs';
import {installLedger} from './memory-gl.mjs';
import {fixture,visit,terrainDigest} from './memory-visit.mjs';
import {summarize,display} from './memory-report.mjs';

const profiles={
  desktop:{width:1440,height:844,dpr:1,touch:false,tier:2},
  desktop3:{width:1440,height:844,dpr:1,touch:false,tier:3},
  touch:{width:414,height:896,dpr:2.75,touch:true,tier:0}
};
const dir=resolve(process.argv[2]||'../private/memory/run');
const names=(process.env.PROFILES||'desktop,touch').split(',');
const frames=Number(process.env.FRAMES||6);
const startupOnly=process.env.STARTUP_ONLY==='1';
const slowMs=Number(process.env.SLOW_MS||5);
assert(Number.isInteger(frames)&&frames>=1&&frames<=60,'FRAMES must be between 1 and 60');
assert(Number.isFinite(slowMs)&&slowMs>=0,'Invalid SLOW_MS');
for(const name of names)assert(Object.hasOwn(profiles,name),'Unknown profile '+name);
await mkdir(dir,{recursive:true});
let server,base=process.env.BASE_URL||'http://127.0.0.1:5178/';
try{
  if(process.env.DIST){
    server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST)},
      preview:{host:'127.0.0.1',port:0,open:false}});
    base='http://127.0.0.1:'+server.httpServer.address().port+'/';
  }
  for(const name of names){
    const spec=profiles[name];
    const url=new URL(base);
    url.searchParams.set('q',String(spec.tier));
    url.searchParams.set('adaptive','0');
    url.searchParams.delete('freeze');
    const {browser,page,errors}=await launch({...spec,url:null,debug:!!process.env.VERBOSE});
    try{
      if(process.env.NO_ASTC==='1')await page.addInitScript(()=>{
        const proto=WebGL2RenderingContext.prototype,get=proto.getExtension;
        proto.getExtension=function(key){return /astc/i.test(key)?null:get.apply(this,arguments)};
      });
      await page.addInitScript(installLedger,{slowMs});
      await page.goto('data:text/html,allocation-fixture');
      const validation=await page.evaluate(fixture);
      console.log(name,'fixture passed',validation);
      await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.app||document.querySelector('#curtain')?.innerText?.includes('Unable'),null,{timeout:120000});
      const result=await page.evaluate(visit,{frames,startupOnly});
      const report={profile:name,frames,startupOnly,slowMs,validation,errors,...result};
      if(process.env.TILES==='1'&&!result.device.settings.compact){
        report.terrain=await page.evaluate(terrainDigest,false);
        if(process.env.REUPLOAD==='1'){
          const second=await page.evaluate(terrainDigest,true);
          assert.deepEqual(second,report.terrain,'The retained image changed on GPU re-upload');
          report.recovered=true;
        }
      }
      await writeFile(dir+'/'+name+'.json',JSON.stringify(report));
      const summary=summarize(report);
      await writeFile(dir+'/'+name+'.summary.json',JSON.stringify(summary,null,2)+'\n');
      console.log(name,'saved',dir);
      display(summary);
      assert.deepEqual(errors,[]);
      assert.deepEqual(report.warnings,[]);
      assert.equal(report.contextLoss,0);
      assert.equal(report.device.settings.mobile,spec.touch);
      for(const s of report.stages)assert.equal(s.items.reduce((sum,[,bytes])=>sum+bytes,0),s.live);
      if(process.env.ASSERT_WARM==='1'){
        assert.ok(!startupOnly&&report.shading.length,'ASSERT_WARM requires the full run');
        // Changing tiers can intentionally enable a new optical pass or
        // different vegetation coverage. Expose those counts separately.
        const late=report.shading.filter(s=>s.created!=='boot');
        const visit=late.filter(s=>!s.created.startsWith('Setting '));
        assert.deepEqual(visit.map(s=>[s.created,s.name||s.type]),[],'Unexpected shader on camera route');
        console.log('Extra programs on explicit quality changes',late.length);
      }
      if(process.env.CHECK_TILES==='1'){
        const objects=new Map(report.objects.map(o=>[o.id,o]));
        for(const s of report.stages){
          if(!s.tileModes)continue;
          const expected=report.device.settings.compact||s.tier===0?'base':s.tier===3?'original':'compressed';
          assert.deepEqual(s.tileModes,Array(4).fill(expected),s.title+' tile selection');
          const active=s.items.filter(([id])=>objects.get(id).terrainTile);
          assert.equal(active.length,expected==='base'?0:4,s.title+' live terrain textures');
          for(const [id,bytes] of active){
            const o=objects.get(id);
            assert.equal(o.mips,13,s.title+' '+o.terrainTile+' mip levels');
            const compressed=expected==='compressed';
            assert.equal(o.format,compressed?'COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT':'SRGB8_ALPHA8',s.title);
            assert.equal(bytes,compressed?22369648:89478484,s.title+' '+o.terrainTile+' bytes');
          }
        }
        console.log('All selected terrain modes and retained stores match');
      }
    }finally{await browser.close()}
  }
}finally{if(server)await server.close()}
