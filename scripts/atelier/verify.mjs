// Isolated diagnostic only. Run Vite and optionally provide a capture directory.
import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const base=process.env.BASE_URL||'http://127.0.0.1:5178';
const out=process.argv[2];
if(out)await mkdir(out,{recursive:true});
for(const [key,width,height,touch] of [['desk',1360,900,false],['touch',414,896,true]]){
  const url=base+'/scripts/atelier/check.html'+(touch?'?compact':'');
  const {browser,page,errors}=await launch({url,wait:false,width,height,touch});
  try{
    await page.waitForFunction(()=>!!window.proof);
    const dims=await page.evaluate(()=>[proof.width,proof.height]);
    assert.deepEqual(dims,[2048,2048]);
    const gpu=await page.evaluate(()=>proof.renderer);
    const hashes=[];
    for(const shot of ['station','approach','right','station']){
      const {data,plate,diary}=await page.evaluate(k=>proof.capture(k),shot);
      const buf=Buffer.from(data,'base64');
      if(shot==='station'){
        assert.equal(plate.visible,true);
        assert.equal(plate.object,'Intaglio on rag paper');
      }else if(shot==='approach'){
        assert.equal(diary.visible,true);
        assert.equal(diary.object,'Intaglio on rag paper');
      }
      hashes.push(createHash('sha256').update(buf).digest('hex'));
      if(out)await writeFile(join(out,key+'-'+shot+'.png'),buf);
    }
    assert.equal(hashes[0],hashes[3],'A return to the first pose changed its pixels');
    assert.equal(new Set(hashes).size,3,'Different camera poses are identical');
    assert.deepEqual(errors,[]);
    console.log(key,width,height,gpu,'atlas',...dims,'approach, visibility, return and error checks passed');
  }finally{await browser.close()}
}
