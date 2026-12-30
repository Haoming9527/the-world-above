// Compare the two lightmap sizes with identical mobile renderer settings,
// static time, cameras and texture upload scheduling. Requires Vite.
import {launch} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve(process.argv[2]||'../private/peninsula/plates');
const origin=process.env.WORLD_URL||'http://127.0.0.1:5178/';
await mkdir(root,{recursive:true});
async function run(compact){
  const name=compact?'compact':'control';
  const {page,browser,errors,requests}=await launch({url:null,width:948,height:496,touch:true,dpr:1.3});
  try{
    await page.route('**/src/light/interior.js*',async route=>{
      const response=await route.fetch();
      let source=await response.text();
      if(!compact)source=source.replace("depot.compact?'/compact/':'/'","'/'");
      const before='const original=t.image;',after='depot.uploadPlate(t);';
      assert.ok(source.includes(before)&&source.includes(after));
      const body=source.replace(before,before+'const t0=performance.now();')
        .replace(after,`
          const t1=performance.now();
          ${after}
          (window.plateTime??=[]).push({
            name:folder+id,dual:id==='fold',w:original.width,h:original.height,
            decode:t1-t0,call:performance.now()-t1,bitmap:!!bitmap
          });
        `);
      await route.fulfill({response,body});
    });
    await page.goto(new URL('?freeze&q=0&trace=1',origin).href,{timeout:80000,waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.app,{},{timeout:80000});
    const report=await page.evaluate(async()=>{
      const {camera,user,renderer,time,home,ward,settings}=app;
      const {cafeOrigin}=await import('/src/quay/shop.js');
      const names=[];
      const take=(id,position,yaw,pitch,height,hour)=>{
        Object.assign(time,{hour,elapsed:42,snap:true,meter:true,freeze:true});
        if(position)user.pose(position,yaw,pitch,height);
        else user.reset();
        app.draw(0);app.draw(0);
        names.push(id);window['photo'+id]=renderer.domElement.toDataURL('image/png').split(',')[1];
      };
      take('dawn',null,0,0,0,6.3);
      take('apartment',[.603,54,-.57],2.365,-.97,1.337,7.7);
      take('evening',[-.846,54,-1.707],.812,-.154,1.62,21.3);
      take('gallery',[.3,54,5.26],2.89,-.08,1.62,8.3);
      for(const section of ['cafe','grafts','archive','workshop']){
        const frame=section==='cafe'?cafeOrigin:ward.market[section].frame;
        const p=frame.intrinsic(0,0,section==='cafe'?1.224:-1.08);
        take(section,p.toArray(),frame.a,-.136,1.62,8.4);
        take(section+'Night',p.toArray(),frame.a+.39,-.253,1.62,21.5);
      }
      return {names,plateTime:window.plateTime,compact:settings.compact,
              draw:[renderer.domElement.width,renderer.domElement.height],
              end:performance.now(),error:renderer.getContext().getError()};
    });
    assert.equal(report.compact,true);
    assert.equal(report.plateTime.length,25);
    assert.equal(report.error,0);
    for(const entry of report.plateTime)assert.equal(entry.w,(entry.dual?2:1)*(compact?1024:2048));
    const miB=report.plateTime.reduce((s,e)=>s+e.w*e.h*4,0)/2**20;
    // Measure all six local atlas sizes against the exact build's
    // metadata, including the odd chart shelf heights at Gallery 17.
    const expected=await page.evaluate(async compact=>{
      const all=await Promise.all(['','/gallery','/cafe','/archive','/workshop','/grafts']
        .map(section=>fetch('/light'+section+'/index.json').then(r=>r.json())));
      const ordinary=all.reduce((sum,{width,height})=>sum+width*height,0)*(compact?4:16);
      return (ordinary+all[0].width*all[0].height*(compact?2:8))/2**20;
    },compact);
    assert.equal(miB,expected);
    const uploadMS=report.plateTime.reduce((s,e)=>s+e.call,0);
    console.log(name,{miB,uploadMS,worstMS:Math.max(...report.plateTime.map(e=>e.call)),draw:report.draw});
    const images=requests.filter(u=>/\/light\/(?:\w+\/)?(?:compact\/)?(?:sky|sun|lamp|aux)\.webp/.test(u));
    assert.equal(images.length,24);
    assert.equal(requests.filter(u=>new URL(u).pathname===(compact?'/light/compact/':'/light/')+'fold.webp').length,1);
    assert.ok(images.every(u=>u.includes('/compact/')===compact));
    for(const key of report.names){
      const image=await page.evaluate(id=>window['photo'+id],key);
      await writeFile(root+'/'+name+'-'+key+'.png',Buffer.from(image,'base64'));
    }
    await writeFile(root+'/'+name+'.json',JSON.stringify({miB,uploadMS,...report},null,2));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
for(const compact of [false,true])await run(compact);
