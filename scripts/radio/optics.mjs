import * as T from 'three';
import {acquire} from '../../src/light/export.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {sample} from './study.js';
import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {strict as assert} from 'node:assert';

const directory=resolve(process.argv[2]||'../private/radio/preview');
const executable=process.env.TRANSPORT;
const bake=!!executable;
const compact=process.argv.includes('--compact');
await mkdir(directory,{recursive:true});
if(bake&&!process.argv.includes('--cached')){
  const loader={load:()=>new T.Texture()};
  const {room}=sample({loader,surface:createSurfaces(loader,{compact})});
  const {meta,tri,pts}=acquire(room,Number(process.env.DENSITY||76));
  await writeFile(directory+'/meta.json',JSON.stringify(meta));
  await writeFile(directory+'/tri.bin',Buffer.from(tri.buffer));
  await writeFile(directory+'/pts.bin',Buffer.from(pts.buffer));
  const run=(script,...args)=>execFileSync(process.env.PYTHON||'python3',['scripts/light/'+script+'.py',directory,...args],{stdio:'inherit'});
  run('solve',resolve(executable),process.env.SPP||'144','4');
  run('pack',directory+'/light');
}
const url=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178/').origin;
const {page,browser,errors}=await launch({url:null,wait:false,width:1600,height:1000,touch:compact});
try{
  await page.route(url+'/study.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="/orbit.svg"><body></body>'}));
  if(bake)await page.route(url+'/light/**',route=>route.fulfill({path:directory+new URL(route.request().url()).pathname}));
  await page.goto(url+'/study.html');
  const driver=await page.evaluate(async ({bake,compact})=>{
    const {study}=await import('/scripts/radio/study.js');
    window.sample=await study(bake,compact);
    return window.sample.driver;
  },{bake,compact});
  console.log(driver,compact?'compact':'standard',bake?'baked':'direct only');
  const all={};
  const hero={eye:[-.22,.90,1.28],target:[0,.508,.24],fov:49};
  const body={eye:[.197,.901,1.02],target:[-.056,.63,.24],fov:34};
  const plate={eye:[.05,1.62,.78],target:[0,.534,.267],fov:28};
  const dial={eye:[-.028,.814,.663],target:[-.105,.661,.211],fov:25};
  const views={
    hero,body,plate,dial,
    later:{...plate,hour:6.68},
    specular:await page.evaluate(()=>window.sample.glint(0)),
    offAngle:await page.evaluate(()=>window.sample.glint(.49)),
    bareFace:{...await page.evaluate(()=>window.sample.glint(0)),noCrystal:true},
    side:{...body,eye:[-.612,.895,.817]},
    noon:{...hero,hour:12,exposure:4},
    lamp:{...hero,hour:12,lamps:true,exposure:4},
    pilot:{...dial,hour:6.3,playing:true},
    night:{...body,hour:22.1235,playing:true,exposure:5.2},
    phone:{...hero,eye:[-.16,1.62,.875],size:[720,1440],fov:67}
  };
  for(const [key,view] of Object.entries(views)){
    const {image,...details}=await page.evaluate(view=>window.sample.draw(view),view);
    await writeFile(directory+'/'+key+'.png',Buffer.from(image.split(',')[1],'base64'));
    all[key]=details;
  }
  const display=Object.fromEntries(Object.entries(all).map(([k,v])=>[k,v.optics]));
  const contrast=({shade:[a,b,c]})=>(a+c)*.5-b;
  const metrics={
    pilot:display.pilot.pilot-display.dial.pilot,
    reflection:display.specular.crystal-display.offAngle.crystal,
    bare:display.specular.crystal-display.bareFace.crystal,
    emitter:display.lamp.globe-display.noon.globe,
    spill:display.lamp.spill-display.noon.spill,
    dawnWire:contrast(display.plate),laterWire:contrast(display.later),
    travel:Math.hypot(...display.plate.receiver.map((x,k)=>x-display.later.receiver[k]))
  };
  console.log(metrics);
  await writeFile(directory+'/views.json',JSON.stringify({driver,views,all},null,2));
  assert.deepEqual(errors,[]);
  assert(display.lamp.spill!==null&&display.noon.spill!==null);
  assert(metrics.pilot>5&&metrics.reflection>5&&metrics.bare>1&&metrics.emitter>5);
  if(bake)assert(metrics.spill>3,'No lamp light on the backing panel');
  assert(metrics.dawnWire>2&&metrics.laterWire>2&&metrics.travel>4,'Predicted moving shadow is missing');
}finally{await browser.close()}
