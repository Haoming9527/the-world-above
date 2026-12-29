// Record the two walks, one HDR exposure and an independent grid of rays.
// The 4K setting is optional. Run the Python measurement on the resulting
// directory, or provide a second directory for a matched comparison.
import {walk} from './walk.mjs';
import {resolve} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const out=resolve(process.argv[2]??'../sensor');
const options=JSON.parse(process.argv[3]??'{}');
const {devices=['touch','desktop'],chart=true,history=false,msaa}=options;

for(const mode of devices){
  const folder=resolve(out,mode);
  const n=options.reference??(mode==='print'?6:8);
  assert.ok(Number.isInteger(n)&&n>=0&&n<=32);
  assert.ok(msaa===undefined||[0,2,4].includes(msaa));
  const prepare=(page,profile)=>page.evaluate(async config=>{
    const bundle=await import('/scripts/optics/ray-bundle.js');
    window.opticalBundle=bundle;
    return bundle.prepare(app,config);
  },{...profile,reference:n,recent:history?18:1,history,msaa,upper:!!options.upper,native:!!options.native});
  const {initial,page,browser,errors,until}=await walk(mode,folder,{prepare});
  const log=(name,info)=>writeFile(resolve(folder,name+'.json'),JSON.stringify(info,null,2));
  try{
    await log('status',initial);
    assert.equal(initial.error,0);
    const shot=await page.evaluate(()=>window.opticalBundle.walk());
    await log('route',shot);
    assert.equal(shot.frame,until);
    assert.equal(shot.gl,0);
    console.log(mode,shot.frame,shot.size,shot.eye);
    if(n){
      const ref=await page.evaluate(()=>window.opticalBundle.measure());
      await log('reference',ref);
      assert.equal(ref.gl,0);
      assert.equal(ref.n,n*n);
      console.log(mode,ref.n,'rays');
    }
    if(chart){
      const aperture=await page.evaluate(()=>window.opticalBundle.aperture());
      await log('chart',aperture);
      assert.equal(aperture.gl,0);
      console.log(mode,JSON.stringify(aperture.results));
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
