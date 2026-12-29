import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const base=fileURLToPath(new URL('../../',import.meta.url));
const output=process.argv[2]?resolve(process.argv[2]):null;
if(output)await mkdir(output,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--disable-dev-shm-usage']
});
const phone=process.env.MOBILE==='1',errors=[];
const options={quality:Number(process.env.QUALITY??(phone?0:2)),compact:phone,transit:process.env.NO_CARS!=='1',river:process.env.NO_RIVER!=='1'};
const width=Number(process.env.WIDTH|| (phone?432:1440)),height=Number(process.env.HEIGHT||(phone?780:810));
try{
  const page=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone});
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message.slice(0,2400));});
  page.on('console',msg=>{
    if(msg.type()==='error'){
      if(!errors.includes(msg.text()))console.error(msg.text().slice(0,2700));
      errors.push(msg.text());
    }
  });
  await page.route('**/*',route=>{
    const {hostname,pathname}=new URL(route.request().url());
    if(hostname!=='tracks.test')return route.abort();
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:`<!doctype html>
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <style>body{margin:0}</style><canvas></canvas>
      <script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`});
    const p=pathname.slice(1);
    if(pathname==='/favicon.ico')return route.fulfill({status:204,body:''});
    const path=/^(scripts|src|node_modules)\//.test(p)?p:'public/'+p;
    return route.fulfill({path:resolve(base,path)});
  });
  await page.goto('http://tracks.test/');
  const info=await page.evaluate(async options=>{
    const {setup}=await import('/scripts/tracks/browser.js');
    const api=window.guideway=await setup(options);
    return {gpu:api.device,stats:api.tracks.stats,scenes:api.scenes};
  },options);
  console.log(info.gpu,info.stats);
  const shots=process.argv.length>3?process.argv.slice(3):process.env.BENCH||process.env.CULL||process.env.STREAM||process.env.LIGHT?[]:info.scenes;
  const log=[];
  for(const key of shots) {
    const [name,time]=key.split('-');
    const cfg={hour:time===undefined?9.3:Number(time),cars:process.env.CARS==='1',fov:Number(process.env.FOV??58)};
    const {png,...row}=await page.evaluate(([name,options])=>window.guideway.snapshot(name,options),[name,cfg]);
    if(output)await writeFile(resolve(output,key+'.png'),Buffer.from(png.split(',')[1],'base64'));
    log.push(row);
    console.log(key,JSON.stringify(row));
    assert.equal(row.error,0);
    assert.equal(errors.length,0);
  }
  let profile,culling,stream,light;
  if(process.env.LIGHT){
    light=await page.evaluate(async()=>{
      const {photometry}=await import('/scripts/tracks/light.js');
      return photometry(window.guideway);
    });
    console.log('Photometry',JSON.stringify(light));
    assert.equal(light.error,0);
    assert.ok(light.peak<.018&&light.rms<.0045);
    assert.ok(Math.abs(light.ratio-4)<.1&&light.back===0);
    assert.ok(light.pool>2*light.between&&Math.abs(light.following-light.pool)<.025&&Math.abs(light.opposite-light.pool)<.025);
    assert.ok(light.polished>light.brushed&&light.brushed>light.turned);
  }
  if(process.env.STREAM){
    stream=await page.evaluate(async n=>{
      const {streaming}=await import('/scripts/tracks/benchmark.js');
      return streaming(window.guideway,n);
    },Number(process.env.STREAM));
    console.log('Streaming',JSON.stringify(stream));
    for(const entry of stream){
      assert.equal(entry.missed,0);
      assert.equal(entry.glError,0);
    }
  }
  if(process.env.CULL){
    culling=await page.evaluate(async quick=>{
      const {occlusion}=await import('/scripts/tracks/occlusion.js');
      return occlusion(window.guideway,quick);
    },process.env.CULL==='quick');
    console.log('Exterior occlusion',JSON.stringify(culling));
    assert.ok(culling.length>1);
    for(const sample of culling) {
      assert.equal(sample.error,0);
      assert.ok(sample.peak<=1,'Exterior leaked into a closed bore');
    }
  }
  if(process.env.BENCH){
    const cfg={frames:Number(process.env.BENCH),profile:process.env.PASS||'both',narrow:process.env.NARROW==='1'};
    profile=await page.evaluate(async cfg=>{
      const {benchmark}=await import('/scripts/tracks/benchmark.js');
      return benchmark(window.guideway,cfg);
    },cfg);
    console.log(JSON.stringify(profile));
    for (const entry of profile.cases)assert.equal(entry.glError,0);
    assert.equal(errors.length,0);
  }
  if(output)await writeFile(resolve(output,'results.json'),JSON.stringify({info,options,log,profile,culling,stream,light},null,2));
} finally {
  await browser.close();
}
