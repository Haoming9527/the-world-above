// Start the project Vite server before rendering these inspection views.
import * as T from 'three';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';
import {createSurfaces} from '../../src/surfaces/index.js';
import {acquire} from '../../src/light/export.js';
import {layout,fixture,chief} from './study.js';

const directory=resolve(process.argv.slice(2).find(x=>!x.startsWith('--'))||'../private/grafts/study');
const origin=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178').origin;
const compact=process.argv.includes('--compact'),cached=process.argv.includes('--cached');
const walk=process.argv.includes('--walk');
const useBake=!walk&&(!!process.env.TRANSPORT||cached);
await mkdir(directory,{recursive:true});
if(useBake&&!cached){
  const loader={load:()=>new T.Texture()};
  const {room}=await fixture({loader,surface:createSurfaces(loader,{compact}),compact});
  const density=Number(process.env.DENSITY||56);
  const proxy=(x,y,z,w,h,d,c)=>({g:new T.BoxGeometry(w,h,d),local:new T.Matrix4().makeTranslation(x,y,z),
    mat:{metalness:0,userData:{albedo:c}}});
  const mask=[
    proxy(0,-.51,4.2,60,.96,22,[.229,.197,.172]),
    proxy(0,7.2,-2.117,9,6.201,6.249,[.23,.12,.075]),
    proxy(-5.32,2,-2.62,4.585,4,5.817,[.221,.106,.072]),
    proxy(5.32,2,-2.62,4.585,4,5.817,[.221,.106,.072]),
    proxy(0,3.735,.142,5.98,.725,.399,[.462,.408,.333]),
    ...[-1,1].flatMap(s=>[
      proxy(s*2.748,1.766,.117,.501,3.533,.348,[.233,.143,.09]),
      proxy(s*1.159,1.703,.063,.074,3.406,.09,[.092,.059,.042])
    ]),
    proxy(0,2.336,.057,5.124,.106,.086,[.092,.059,.042])
  ];
  const data=acquire(null,density,layout([room],density),mask);
  data.meta.suns=[6.3,7.93,11.8,17.7].map(h=>chief(h).toArray());
  data.meta.section='grafts';
  for(const k of ['pts','tri'])await writeFile(directory+'/'+k+'.bin',Buffer.from(data[k].buffer));
  await writeFile(directory+'/meta.json',JSON.stringify(data.meta));
  const script=(name,...args)=>execFileSync(process.env.PYTHON||'python3',
    ['-B','scripts/light/'+name+'.py',directory,...args],{stdio:'inherit'});
  script('solve',resolve(process.env.TRANSPORT),process.env.SPP||'256','4');
  script('pack',directory+'/light');
}
const [width,height]=walk&&compact?[740,1600]:[1600,1000];
const {page,browser,errors}=await launch({url:null,wait:false,width,height,touch:compact});
try{
  await page.route(origin+'/graft-study.html',route=>route.fulfill({contentType:'text/html',
    body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="/orbit.svg">'+
      (walk?'<link rel="stylesheet" href="/src/style.css">':'')+'<body></body>'}));
  if(useBake)await page.route(origin+'/graft-study/light/**',route=>route.fulfill({
    path:directory+'/light/'+new URL(route.request().url()).pathname.split('/').at(-1)
  }));
  await page.goto(origin+'/graft-study.html');
  if(walk){
    await page.evaluate(async compact=>{
      const {walk}=await import('/scripts/grafts/walk.js');
      window.route=await walk(compact);
    },compact);
    while(true){
      const {done,value}=await page.evaluate(()=>window.route.next());
      if(done){
        console.log(value);
        await writeFile(directory+'/walk.json',JSON.stringify(value,null,2));
        break;
      }
      const [name,url]=value;
      await writeFile(directory+'/walk-'+name+'.png',Buffer.from(url.split(',')[1],'base64'));
    }
    assert.deepEqual(errors,[]);
  }else await inspect();
}finally{await browser.close()}

async function inspect(){
  const report=await page.evaluate(async ([compact,baked])=>{
    const {study}=await import('/scripts/grafts/study.js');
    const {driver,buildMs}=window.graftLab=await study(compact,baked);
    return {driver,buildMs,baked,compact};
  },[compact,useBake]);
  const door={eye:[.062,1.63,.749],target:[.021,1.46,-3.229],fov:58};
  const bench={id:'grafts-bench'},book={id:'grafts-register'};
  const views={
    door,bench,book,
    aisle:{eye:[1.418,1.63,-1.56],target:[-.274,1.468,-3.896],fov:62},
    wash:{eye:[-.432,1.61,-2.194],target:[-2.489,1.216,-2.682],fov:59},
    desk:{eye:[.688,1.61,-2.676],target:[2.33,1.258,-2.164],fov:55},
    nursery:{eye:[.647,1.433,.147],target:[2.015,.874,-.632],fov:55},
    archive:{eye:[-.225,1.621,-3.344],target:[-1.998,1.376,-4.754],fov:49},
    stock:{eye:[-.415,1.61,-2.946],target:[2.429,1.427,-3.89],fov:43},
    flowers:{eye:[.512,1.565,-4.336],target:[.538,1.677,-4.741],fov:38},
    endGrain:{eye:[.365,1.091,-2.067],target:[.283,.927,-2.164],fov:29},
    noon:{...door,time:12},sunset:{...door,time:17.7},night:{...door,time:22},
    near52:{eye:[0,1.62,52],target:[0,1.482,-2.003],fov:51},
    far52:{eye:[0,1.62,52],target:[0,1.482,-2.003],fov:51,far:true},
    portrait:{...door,size:[740,1600],fov:69},
    portraitBook:{...book,size:[740,1600]},portraitBench:{...bench,size:[740,1600]}
  };
  report.views={};
  for(const [key,view] of Object.entries(views)){
    if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(key))continue;
    const {result,...info}=await page.evaluate(pose=>window.graftLab.draw(pose),view);
    report.views[key]=info;
    await writeFile(directory+'/'+key+'.png',Buffer.from(result.split(',')[1],'base64'));
  }
  if(useBake){
    report.lighting=await page.evaluate(()=>window.graftLab.lighting());
    console.log(report.lighting);
  }
  if(process.argv.includes('--time')){
    report.timing=await page.evaluate(async ()=>{
      const runs=[];
      for(let i=0;i<3;i++){
        const run={};
        if(i%2===0)run.baseline=await window.graftLab.measure(false,false);
        run.near=await window.graftLab.measure();
        if(i%2!==0)run.baseline=await window.graftLab.measure(false,false);
        run.far=await window.graftLab.measure(true);
        runs.push(run);
      }
      return runs;
    });
    console.log(report.driver,report.timing);
  }
  await writeFile(directory+'/inspection.json',JSON.stringify(report,null,2));
  console.log(Object.keys(report.views).length+' captures',report.views.door);
  assert.deepEqual(errors,[]);
}
