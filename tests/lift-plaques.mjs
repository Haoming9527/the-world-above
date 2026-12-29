// Exercise the real assembled cabins, including the baked home cabin and
// lazy station construction. Check Canvas text at the point of drawing,
// then confirm that this exact map was uploaded in an in-cabin render.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch} from './browser.mjs';
import {restoration} from './print-restore.mjs';

const dir=resolve(process.argv[2]||'../private/memory/lifts');
await mkdir(dir,{recursive:true});
const checks=[
  ['home',0,'Tamarind','GALLERY 17 / QUAY'],
  ['rim-tamarind',-1,'Tamarind','PLATFORM 1 / QUAY'],
  ['rim-tamarind',1,'Tamarind','PLATFORM 2 / QUAY'],
  ['rim-east',1,'East','PLATFORM 2 / STREET'],
  ['express-north',-1,'North Terminus','PLATFORM 1 / STREET'],
  ['rim-orchards',1,'Quince Ridge','PLATFORM 2 / STREET'],
  ['express-south',1,'South Terminus','PLATFORM 2 / STREET']
];
function observe(){
  const labels=window.__cabinLabels=new WeakMap();
  const signs=window.__signSizes={};
  const samples=new Set(['O L D Q U A Y','RIVER / 04','Wren Works','Industrial clock repair',
    'Wait behind the brass strip','Tamarind Court','Find us past the tram, on the path to the river.']);
  const proto=CanvasRenderingContext2D.prototype;
  const fill=proto.fillText;
  proto.fillText=function(text,x,y,maxWidth){
    const result=fill.apply(this,arguments);
    const c=this.canvas;
    const clean=String(text).trim().replace(/\s+/g,' ');
    if(samples.has(clean))(signs[clean]??=[]).push([c.width,c.height]);
    if(!((c.width===768&&c.height===977)||(c.width===512&&c.height===651)))return result;
    const m=this.measureText(text),matrix=this.getTransform();
    const k=maxWidth?Math.min(1,maxWidth/m.width):1;
    const entries=labels.get(c)||[];
    entries.push({
      text:text.trim().replace(/\s+/g,' '),font:this.font,
      left:(x-m.actualBoundingBoxLeft*k)*matrix.a+matrix.e,
      right:(x+m.actualBoundingBoxRight*k)*matrix.a+matrix.e,
      top:(y-m.actualBoundingBoxAscent)*matrix.d+matrix.f,
      bottom:(y+m.actualBoundingBoxDescent)*matrix.d+matrix.f
    });
    labels.set(c,entries);
    return result;
  };
}

async function read({checks,capture}){
  if(!window.app)throw Error('Application did not load');
  const {user,camera,stations,quay,renderer,time,draw}=app;
  Object.assign(time,{freeze:true,meter:true,snap:false});
  const labels=window.__cabinLabels;
  if(!quay.transfer.meta?.hash||quay.transfer.stale)throw Error('Gallery light cache mismatch');
  const cases=[];
  for(const [id,side] of checks){
    await new Promise(r=>requestAnimationFrame(r));
    let shaft=quay.shaft;
    if(id!=='home'){
      const st=stations.get(id);
      if(!st)throw Error('Unknown stop '+id);
      const {elevator}=stations.ensure(st).platforms.find(p=>p.side===side);
      elevator.ensure();shaft=elevator.lift;
    }
    shaft.update();
    const cab=shaft.moving.cab;
    cab.updateWorldMatrix(true,true);
    const found=[];
    cab.traverse(node=>{
      const texture=node.material?.map;
      const entries=labels.get(texture?.image);
      if(entries?.some(e=>e.text.includes('persons')))found.push({texture,entries});
    });
    if(found.length!==1)throw Error('Expected one boarding plaque in '+id+', got '+found.length);
    const {texture,entries}=found[0],source=texture.image;
    if(id==='home')window.__plate={canvas:source,pixels:source.toDataURL()};
    const focus=camera.position.clone().set(.883,1.632,.24841).applyMatrix4(cab.matrixWorld);
    const dist=Math.max(.374/.64,.294/(camera.aspect*.76))/(2*Math.tan(camera.fov*Math.PI/360));
    camera.position.set(.883,1.632,.24841+dist).applyMatrix4(cab.matrixWorld);
    camera.up.setFromMatrixColumn(cab.matrixWorld,1).normalize();
    camera.lookAt(focus);
    user.world.copy(camera.position);
    const {x,y,z}=user.world;
    user.p.set(2560*Math.atan2(x,2560-y),2560-Math.hypot(x,2560-y)-1.62,z);
    camera.getWorldDirection(user.forward);
    user.up.set(0,1,0).applyQuaternion(camera.quaternion);
    camera.updateMatrixWorld(true);
    draw(1/60);draw(1/60);
    const uploaded=renderer.properties.has(texture)&&!!renderer.properties.get(texture).__webglTexture;
    const error=renderer.getContext().getError();
    const raw=capture?source.toDataURL('image/png'):null;
    const view=capture?renderer.domElement.toDataURL('image/png'):null;
    cases.push({id,side,entries,w:source.width,h:source.height,uploaded,error,raw,view});
  }
  return {hash:quay.transfer.meta.hash,cases,signs:window.__signSizes};
}

for(const profile of (process.env.PROFILES||'desktop,touch').split(',')){
  const touch=profile==='touch';
  const {browser,page,errors}=await launch({url:null,touch,width:touch?414:1440,height:touch?896:844,dpr:touch?2.75:1});
  try{
    const url=new URL(process.env.BASE_URL||'http://127.0.0.1:5178');
    url.searchParams.set('q',touch?'0':'2');
    url.searchParams.set('adaptive','0');
    await page.addInitScript(observe);
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.app||document.querySelector('#curtain')?.innerText?.includes('Unable'),null,{timeout:120000});
    const result=await page.evaluate(read,{checks,capture:process.env.CAPTURE==='1'});
    for(const [i,caseResult] of result.cases.entries()){
      const {id,side,w,h,entries,uploaded,error}=caseResult;
      const tag=profile+'-'+id+'-'+(side>0?2:side<0?1:0);
      for(const which of ['raw','view']){
        if(caseResult[which])await writeFile(dir+'/'+tag+'-'+which+'.png',Buffer.from(caseResult[which].split(',')[1],'base64'));
        delete caseResult[which];
      }
      assert.deepEqual([w,h],touch?[512,651]:[768,977],tag);
      assert.equal(error,0,tag+' GL error');
      assert.ok(uploaded,tag+' missing GL upload');
      assert.deepEqual(entries.map(e=>e.text),[
        checks[i][2],checks[i][3],
        '20 persons · 1 600 kg','In case of fire, use the stairs.',
        id==='home'?'GARDEN LIFTS / 61–29B':'GARDEN LIFTS / TYPE 6'
      ],tag);
      for(const [n,e] of entries.entries()){
        assert.ok(e.left>.045*w&&e.right<.955*w&&e.bottom<.96*h,tag+' bounds '+e.text);
        assert.ok(e.top>(entries[n-1]?.bottom||0)+h*.025,tag+' clearance '+e.text);
      }
    }
    const expected={
      'O L D Q U A Y':[1960,536],
      'RIVER / 04':[840,1450],
      'Wren Works':touch?[960,960]:[1920,1920],
      'Industrial clock repair':touch?[1024,768]:[2048,1536],
      'Wait behind the brass strip':touch?[555,896]:[832,1344],
      'Tamarind Court':touch?[512,1863]:[768,2794],
      'Find us past the tram, on the path to the river.':touch?[1024,576]:[1536,864]
    };
    for(const [key,[w,h]] of Object.entries(expected)){
      assert.ok(result.signs[key]?.some(([a,b])=>a===w&&b===h),key+' '+JSON.stringify(result.signs[key]));
    }
    if(touch)result.restoration=await restoration(page);
    assert.deepEqual(errors,[]);
    await writeFile(dir+'/'+profile+'.json',JSON.stringify(result,null,2)+'\n');
    console.log(profile,result.cases.length,'cabins passed. Gallery chart',result.hash);
  }finally{await browser.close()}
}
