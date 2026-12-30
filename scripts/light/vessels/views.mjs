// Exercise the actual application with a local candidate. Browser routing
// overrides only the apartment light files for this test session.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch,capture} from '../../../tests/browser.mjs';

const root=resolve(process.argv[2]),output=resolve(process.argv[3]||root+'/views');
const control=resolve(process.env.CONTROL||'public/light'),touch=!!process.env.TOUCH;
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
await mkdir(output,{recursive:true});
function look([x,y,z],[a,b,c],hour=6.3){
  const yaw=Math.atan2(x-a,z-c),pitch=Math.atan2(b-y,Math.hypot(a-x,c-z));
  return {pose:[[x,54,z],yaw,pitch,y],time:{hour,elapsed:1.625}};
}
function armchair(hour){
  const c=Math.cos(-.75),s=Math.sin(-.75);
  const chair=(x,y,z)=>[2.336+c*x+s*z,.0095+y,-2.2-s*x+c*z];
  return look(chair(.4892,1.598,.6513),chair(.151,.589,-.174),hour);
}
const bed={start:true,time:{hour:6.3,elapsed:1.625}};
const poses={
  true:bed,
  dining:look([1.32,1.362,.356],[1.3,.558,-1.12]),
  side:look([-.52,1.5,-2.514],[-2.37,.69,1.549]),
  held:{...bed,home:{drawn:true,gather:1}},
  half:{...bed,home:{drawn:false,gather:.5}},
  breakfast:look([-1.02,1.31,.425],[1.2,.46,-1.3],7.93),
  noon:look([-.33,1.511,2.05],[.65,.775,-2.07],12),
  lamplight:look([.39,1.67,1.97],[.47,1.45,-2.74],21.8),
  readingLamp:armchair(22.8),
  readingDay:armchair(9.44),
  paired:look([-2.33,1.15,-1.32],[-3.146,.228,-2.715]),
  heart:look([-3.135,.29,-1.869],[-3.467,.146,-2.544]),
  trailing:look([-3.819,.49,-2.044],[-3.347,.136,-2.586],8.1),
  byNight:look([-3.135,.29,-1.869],[-3.467,.146,-2.544],22.5),
  over:look([-3.16,1.68,-1.802],[-3.296,.18,-2.633]),
  calathea:look([2.988,1.113,-2.154],[3.213,.194,-2.905]),
  succulent:look([3.625,1.812,-1.896],[4.034,1.662,-1.942],8),
  saucer:look([-2.555,.496,-5.357],[-3.25,.117,-5.806],8.6),
  tray:look([-3.07,1.203,-5.084],[-3.831,.976,-5.281],6.3),
  flowers:look([2.898,1.238,-4.956],[3.89,.963,-5.281],10),
  west:look([-2.4,1.664,-4.78],[-3.782,.795,-5.454],17.3)
};
const records={};
for(const [label,folder] of [['control',control],['candidate',resolve(root,'finished')]]){
  const {browser,page,errors,requests}=await launch({url:null,touch,width:touch?414:1920,height:touch?868:1080});
  try{
    const received=[];
    if(!(process.env.LIVE&&label==='candidate'))await page.route(/\/light\/(?:index\.json|details\.bin|(?:compact\/)?(?:sky|sun|lamp|aux|fold)\.webp)(?:\?.*)?$/,async route=>{
      const path=new URL(route.request().url()).pathname.split('/light/')[1];
      received.push(path);
      await route.fulfill({path:resolve(folder,path)});
    });
    await page.goto(new URL('?freeze&q='+(touch?0:3),base).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.app,{}, {timeout:90000});
    const result=records[label]={};
    const meta=JSON.parse(await readFile(resolve(folder,'index.json')));
    result.meta=await page.evaluate(()=>{
      app.time.meter=true;app.time.snap=true;
      return app.indirect.meta;
    });
    assert.deepEqual(result.meta,meta);
    if(process.env.LIVE&&label==='candidate')received.push(...requests.map(r=>new URL(r).pathname).filter(p=>/^\/light\/(?:index\.json|details\.bin|(?:compact\/)?(?:sky|sun|lamp|aux|fold)\.webp)$/.test(p)).map(p=>p.slice(7)));
    assert.equal(received.length,meta.linen?7:6);
    assert.equal(received.filter(f=>f.startsWith('compact/')).length,touch?(meta.linen?5:4):0);
    result.anchors=await page.evaluate(()=>{
      const {renderer,indirect,home}=app;
      const gl=renderer.getContext();
      const progs=renderer.info.programs.filter(p=>gl.getAttribLocation(p.program,'gardenGI0')>=0);
      const sizes=progs.map(p=>Object.keys(p.getAttributes()).length);
      return {assigned:indirect.anchors||null,sizes,max:gl.getParameter(gl.MAX_VERTEX_ATTRIBS)};
    });
    if(meta.anchors){
      assert.equal(result.anchors.assigned.count,meta.anchors.count);
      assert.ok(result.anchors.sizes.length&&Math.max(...result.anchors.sizes)<=16);
      console.log('Anchored shaders',result.anchors);
    }
    result.views={};
    for(const [id,pose] of Object.entries(poses)){
      if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(id))continue;
      result.views[id]=await capture(page,resolve(output,label+'-'+id+'.png'),pose);
      const err=await page.evaluate(()=>app.renderer.getContext().getError());
      assert.equal(err,0);
    }
    console.log(label,meta.total,meta.samples,Object.keys(result.views).length,'views');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
for(const field of ['hash','width','height','totalPixels','vertexCount','density']){
  assert.equal(records.candidate.meta[field],records.control.meta[field]);
}
await writeFile(output+'/report.json',JSON.stringify(records,null,2));
