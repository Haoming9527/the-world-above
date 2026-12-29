// Requires local Vite. No application construction, interaction or game clock.
import {launch} from './browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {strict as assert} from 'node:assert';
const out=process.argv[2],compare=process.argv[3];
const site=new URL('/scripts/optics/field-gate.html',process.env.WORLD_URL||'http://127.0.0.1:5178/');
const {browser,page,errors}=await launch({url:null});
try{
  await page.goto(site.href);
  const records=await page.evaluate(async compare=>{
    const {measureField}=await import('/scripts/optics/field-gate.js');
    const list={};
    if(compare)list.old=await measureField({compare});
    list.current=await measureField();
    return list;
  },compare);
  for(const [id,{error,readings}] of Object.entries(records)){
    assert.equal(error,0);assert.equal(readings.length,4*5*9*3);
    for(const w of [499,1920,2160])for(const n of (w===499?[0,2]:[4])){
      const selected=readings.filter(r=>r.w===w&&r.samples===n);
      const max=f=>Math.max(...selected.map(f));
      const minWeight=Math.min(...selected.map(r=>r.minimum));
      const mass=max(r=>Math.abs(1-r.energy));
      const centre=max(r=>Math.hypot(r.dx,r.dy));
      const width=max(r=>Math.max(Math.abs(r.errorX),Math.abs(r.errorY)));
      console.log(id,w,n,{mass,centre,width,minWeight});
      assert.ok(minWeight>=0);
      if(id==='current'){
        assert.ok(mass<.005);
        assert.ok(centre<.004);
        assert.ok(width<.005);
      }
    }
  }
  if(out){
    await mkdir(out,{recursive:true});
    await writeFile(resolve(out,'profiles.json'),JSON.stringify(records));
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
