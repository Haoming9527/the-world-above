import {launch} from '../../tests/browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {boardLegend,idle,yard} from '../../src/transit/display.js';
const base=process.env.BASE_URL||'http://127.0.0.1:5178';
const directory=process.argv[2]||'../private/transit/stage';
const args=process.argv.slice(3);
const views=args.filter(k=>k!=='touch');
await mkdir(directory,{recursive:true});

for(const touch of args.includes('touch')?[true]:views.length?[false]:[false,true]){
  const url=base+'/scripts/transit/proof.html'+(touch?'?compact':'');
  const {browser,page,errors,requests}=await launch({url,wait:false,width:touch?414:1440,height:touch?876:900,touch});
  const prefix=touch?'touch-':'';
  try{
    await page.waitForFunction(()=>!!window.proof,null,{timeout:25000});
    console.log(await page.evaluate(()=>({renderer:proof.rendererName,load:proof.construct})));
    for(const file of ['identity.webp','surface.webp','finish.webp','light.bin']){
      assert(requests.some(s=>s.endsWith('/transit/'+file)),file);
    }
    const names=views.length?views:await page.evaluate(()=>Object.keys(proof.views));
    const captures={};
    for(const name of names){
      const {data,stats}=await page.evaluate(([name,over])=>proof.capture(name,over),[name,JSON.parse(process.env.OVERRIDES||'{}')]);
      const bytes=Buffer.from(data,'base64');
      captures[name]={...stats,hash:createHash('sha256').update(bytes).digest('hex')};
      await writeFile(join(directory,prefix+name+'.png'),bytes);
      assert(stats.cars&&stats.draws&&stats.triangles);
      console.log(prefix+name,stats.cars,stats.draws,stats.triangles);
    }
    if(!views.length){
      const report=await page.evaluate(()=>proof.inspect());
      console.log(prefix+'probes',report.probes,report.movement,report.byTier);
      await writeFile(join(directory,prefix+'checks.json'),JSON.stringify({captures,...report},null,2));
      assert.equal(report.glError,0);
      const tube=report.tunnel;
      console.log(prefix+'bore',tube);
      assert(tube.inverseError<.00012&&tube.sealed<1e-7);
      assert(tube.windshieldGain>.18&&tube.peak>tube.low*3&&tube.minimumField>.008);
      assert(tube.phaseWrap<.0006&&tube.period<1e-6);
      assert(tube.sourcePose<.0003&&tube.fieldPose<.0015);
      assert.deepEqual(report.atlases,(touch?[480,480,1024]:[960,960,2048]).map(n=>[n,n]));
      assert.equal(report.precision.length,12);
      for(const sample of report.precision)assert(sample.count<8&&sample.mean<.0005,'Unstable clipping at '+JSON.stringify(sample));
      assert.notEqual(captures.open.hash,captures.closed.hash);
      for(const [id,{delta,repeat}] of Object.entries(report.probes)){
        assert(delta.peak>2&&delta.mae>.00008,'No response from '+id);
        assert(repeat.mae<.01,'State did not restore for '+id);
      }
      for(const [key,code] of Object.entries({
        now:16+boardLegend.stations.indexOf('Tamarind'),
        next:boardLegend.stations.indexOf('East'),
        terminal:32+boardLegend.stations.indexOf('South Terminus'),
        fallback:idle,reverse:yard
      })){
        const banner=report.banners[key];
        assert.deepEqual(banner.codes,[code]);
        assert.equal(banner.passengers===0,key==='reverse');
      }
      assert(report.probes.direction.delta.change>1);
      assert(report.probes.tunnel.delta.change>1);
      assert(report.probes.lamps.delta.change>.1);
      assert(report.probes.drive.delta.mae<18);
      assert(report.byTier[0].triangles<report.byTier[3].triangles);
      for(const [i,positions] of report.movement.entries()){
        assert.equal(positions.length,2);
        for(const [j,z] of positions.entries())
          assert(Math.abs(z+4.25+(1-2*j)*.777*i/4)<.0001);
      }
    }
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>{
      proof.people?.dispose();proof.fleet.dispose();return proof.fleet.group.children.length;
    }),0);
  }finally{await browser.close()}
}
