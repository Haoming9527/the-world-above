// Run alongside Vite with an optional private directory for diagnostic images.
import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const base=process.env.BASE_URL||'http://127.0.0.1:5178';
const out=process.argv[2];
if(out)await mkdir(out,{recursive:true});

// Independent characteristic-admittance calculation. A film has optical
// admittance n cos(theta) for s and n/cos(theta) for p polarization.
function expected(angle,wavelength){
  const si=Math.sin(angle*Math.PI/180);
  const co=n=>Math.sqrt(1-(si/n)**2);
  const phase=2*Math.PI*98*1.38*co(1.38)/wavelength;
  const C=Math.cos(phase),S=Math.sin(phase);
  const power=p=>{
    const eta=n=>n*co(n)**p;
    const a=eta(1),film=eta(1.38),b=eta(1.5168);
    const num=(C*(a-b))**2+(S*(a*b/film-film))**2;
    const den=(C*(a+b))**2+(S*(a*b/film+film))**2;
    return num/den;
  };
  return (power(1)+power(-1))/2;
}
for(const [key,width,height,touch] of [['desk',1440,900,false],['touch',414,896,true]]){
  const url=base+'/scripts/scope/proof.html'+(touch?'?compact':'');
  const {browser,page,errors}=await launch({url,wait:false,width,height,touch});
  try{
    await page.waitForFunction(()=>!!window.proof);
    const {test,atlas,renderer}=await page.evaluate(()=>window.proof);
    assert.deepEqual(atlas,[2048,896]);
    let error=0;
    for(const [angle,rgb] of test.values)for(const [k,w] of [617,546,466].entries()){
      error=Math.max(error,Math.abs(rgb[k]-expected(angle,w)));
    }
    console.log(key,width,height,renderer,test.values,'Max optical error',error,'black and glint',test.dark,test.glint);
    assert(error<.0005);
    assert(test.dark.every(x=>Math.abs(x)<1e-6));
    assert(test.glint.every((x,j)=>Math.abs(x-2*test.values[0][1][j])<.0001));
    const hashes=[];
    for(const shot of ['stand','body','guard','crest','front','stand']){
      const {data,material}=await page.evaluate(k=>proof.capture(k),shot);
      if(shot==='crest')assert.equal(material,'Blackened brass etching');
      const buf=Buffer.from(data,'base64');
      hashes.push(createHash('sha256').update(buf).digest('hex'));
      if(out)await writeFile(join(out,key+'-'+shot+'.png'),buf);
    }
    assert.equal(hashes[0],hashes.at(-1),'A return to the first pose changed its pixels');
    assert.equal(new Set(hashes).size,5,'Different camera poses are identical');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
