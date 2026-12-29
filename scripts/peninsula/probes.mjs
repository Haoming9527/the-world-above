import assert from 'node:assert/strict';

// Reuse one complete browser session for every independent CPU/GPU test.
// Each diagnostic restores the live render target before returning.
export async function probes(page,groups=['district','yard','houses']){
  const rows=[];
  if(groups.includes('district'))for(const mode of ['bed','air','both']){
    const result=await page.evaluate(async key=>(await import('/scripts/peninsula/response.js')).respond(app,key),mode);
    rows.push({kind:'district '+mode,count:result.size,result:result.summary,error:result.error});
  }
  if(groups.includes('yard'))for(const ground of [false,true]){
    const result=await page.evaluate(async mode=>(await import('/scripts/yard/sensors.js')).verifyYard(app,mode),ground);
    rows.push({kind:ground?'yard paving':'yard volume',...result});
  }
  if(groups.includes('houses'))for(const round of [false,true]){
    const result=await page.evaluate(async mode=>(await import('/scripts/peninsula/houses/sensors.js')).verifyHousing(app,mode),round);
    rows.push({kind:round?'round':'flat',...result});
  }
  const failures=[];
  for(const row of rows){
    const {kind,count,error,result}=row;
    console.log(kind,count,'sampled points, six maximum errors',result.map(v=>v.max.toExponential(3)).join(' '));
    assert.equal(error,0);
    for(const [index,channel] of result.entries()){
      const {max,bad,rms,peak}=channel;
      if(bad!==undefined)assert.equal(bad,0);
      if(kind.startsWith('district')){
        if(max>[.008,.0012,.0012,.002,.002,.009][index])failures.push({kind,index,...channel});
      }else if(!(peak>0&&max<.004*Math.max(1,peak)&&rms<.0005)){
        failures.push({kind,index,...channel});
      }
    }
  }
  assert.deepEqual(failures,[]);
  return rows;
}
