import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';
import {stage,placeCamera,views,audit} from './stage.mjs';
import {probes} from './probes.mjs';

const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const output=resolve(process.argv[2]||'../private/peninsula/visual');
const touch=!!process.env.TOUCH,limited=!!process.env.LIMITED;
const q=+(process.env.QUALITY??(touch?0:2));
const captures=process.env.VIEWS?.split(',')||[];
const run=views.filter(row=>!captures.length||captures.includes(row[0]));
await mkdir(output,{recursive:true});
const {page,browser,errors,log}=await launch({url:null,touch,
  width:+(process.env.WIDTH||(touch?414:1200)),height:+(process.env.HEIGHT||(touch?868:676))});
try{
  await stage(page,{limited});
  await page.goto(new URL('?freeze&trace=1&q='+q,base).href,{waitUntil:'domcontentloaded',timeout:65000});
  await page.waitForFunction(()=>window.app||document.getElementById('curtain')?.innerText?.includes('Unable'),{},{timeout:70000});
  const status=await page.evaluate(()=>window.app?.peninsula?.stats??document.getElementById('curtain')?.innerText);
  console.log('Install',status);
  assert.equal(typeof status,'object');
  await page.evaluate(placeCamera);
  const shots={};
  for(const row of run){
    await page.evaluate(r=>penPose(r),row);
    const [name]=row;
    for(const level of process.env.ONLY?[1]:[0,1]){
      const {png,gain,calls}=await page.evaluate(weight=>{
        app.peninsula.u.uPenWeight.value=weight;
        app.draw(0);app.draw(0);
        const meter=new Uint8Array(4);
        app.renderer.readRenderTargetPixels(app.view.transport.meter,0,0,1,1,meter);
        const gain=app.view.u.uAuto.value?2**(-3+8*(meter[0]+meter[1]/255)/255):app.view.u.uGain.value;
        return {png:app.canvas.toDataURL('image/png').split(',')[1],
          gain,calls:app.renderer.info.render.calls};
      },level);
      const title=(level?'after-':'before-')+name;
      shots[title]={gain,calls};
      await writeFile(output+'/'+title+'.png',Buffer.from(png,'base64'));
    }
  }
  const results=await page.evaluate(audit);
  if(process.env.PROBES){
    const values=await probes(page);
    await writeFile(output+'/sensors.json',JSON.stringify(values,null,2));
  }
  const {programs,stats,error,limit}=results;
  await writeFile(output+'/report.json',JSON.stringify({shots,...results},null,2));
  console.log('Touched programs',programs.length,'max units',Math.max(...programs.map(p=>p.count)),'of',limit,
    'GL error',error,'errors',errors.slice(0,2));
  assert.ok(stats.civic>0&&stats.soil>0&&stats.grass>0&&stats.wood>0&&stats.rail>0);
  assert.ok(programs.length>0&&programs.every(p=>p.count<=limit&&p.ok));
  assert.equal(error,0);assert.deepEqual(errors,[]);
}finally{
  await writeFile(output+'/console.txt',log.join('\n'));
  await browser.close();
}
