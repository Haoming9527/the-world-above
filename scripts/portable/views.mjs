// Repeatable material comparisons. Camera order matters for temporal passes.
import {preview} from 'vite';
import {launch} from '../../tests/browser.mjs';
import {gzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const [set='recovery',mode='off',out='../private/checks/portable/'+set+'-'+mode]=process.argv.slice(2);
const hours={architecture:9.25,details:10.55,ridge:6.25,recovery:9.25};
assert(Object.hasOwn(hours,set)&&['native','off','retry'].includes(mode));
const dir=resolve(out);
await mkdir(dir,{recursive:true});
const server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
  preview:{host:'127.0.0.1',port:0,open:false}});
const {page,browser,errors,requests}=await launch({touch:true,dpr:2.75,width:896,height:414,url:null});
try{
  if(mode==='retry')await page.route('**/blocks/**/*.bin',r=>r.fulfill({
    status:200,contentType:'application/octet-stream',body:gzipSync(Buffer.alloc(16))}));
  if(mode==='off')await page.addInitScript(()=>{
    const p=WebGL2RenderingContext.prototype,get=p.getExtension;
    p.getExtension=function(k){return k==='WEBGL_compressed_texture_astc'?null:get.call(this,k)};
  });
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/?q=0&freeze';
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:100000});
  const hour=hours[set];
  const poses=await page.evaluate(({set,hour})=>{
    const a=window.app,{time}=a;
    if(!a.depot.compact)throw Error('Expected compact profile');
    Object.assign(time,{freeze:true,meter:true,snap:true,hour,elapsed:2.675});
    const poses={
      seat:null,balcony:[[0,54,-6.12],-.041,.207],court:[[.086,.119,7.362],.1,-.083],
      bridge:[[82.454,.119,-347],3.12,-.11],flight:[[1240,411,-611],1.19,-.27],
      strada:[[2,.119,-70],-.337,.084],slope:[[2.032,.119,13.916],3.092,-.019],
      edge:[[712.25,21,-38],-1.45,-.25],bank:[[704.32,23,-48],1.45,-.13],
      west:[[-355,74,-235],-2.7,-.77],headland:[[981,171,-522],.423,-.45],
      distant:[[-2150,236,854],2.45,-.21]
    };
    for(const name of ['cafe','grafts','workshop','archive']){
      const {frame}=name==='cafe'?a.ward.cafe:a.ward.market[name];
      const p=frame.intrinsic(0,0,-1.7);
      poses[name]=[[p.x,.119,p.z],frame.a,.01];
    }
    for(const [id,names] of Object.entries({
      intake:'pressure gauge water vault experiment delivery harbor',
      lido:'cloister plaque face portal tea chair drum',flowers:'signs press lid scale anemone wheel east',
      plummet:'story approach entry court saddle crown'
    }))for(const name of names.split(' '))poses[id+'-'+name]=a[id].stops[name];
    poses.return=poses.balcony;
    if(set==='architecture')return poses;
    for(const id of [3,5,6,1,4,51,52,53,54,55,56]){
      const {s,h,z,yaw,seat}=a.crowd.staff.find(t=>t.id===id);
      const heading=yaw+.26;
      poses['person'+id]=[[s+Math.sin(heading)*.93,h,z+Math.cos(heading)*.93],heading,-.06,seat?1.21:1.57];
    }
    for(const [name,s,z,dir] of [['ridgeEast',1535,7735,.64],['ridgeWest',-2960,4560,-1.878],
      ['ridgeSouth',-2960,4560,1.27],['ridgeNorth',1535,7735,-2.784]]){
      const h=a.land.survey.height(s,z);
      poses[name]=[[s,h+.038,z],dir,-.04];
      poses[name+'Up']=[[s,h+74,z],dir,-.47];
    }
    Object.assign(poses,{
      shrub:[[771.438,5.509,-66.545],-1.75,-.1],blossom:[[35.788,-.1935,-80.417],-.04,-.42],
      estate:[[-125,222,145],-.441,-.876],nursery:[[-93.771,.08,-6.231],-.019,.17],
      pears:[[-105,.08,-52.746],1.408,.071],public:[[-14.21,.119,-31],1.542,-.091],
      steps:poses.slope,gates:[[6.33,.08,86.77],-1.851,.153],
      'lido-vineyard':a.lido.stops.vineyard,'flowers-buckets':a.flowers.stops.buckets
    });
    const list={
      ridge:'seat bridge flight ridgeEast ridgeEastUp ridgeNorthUp ridgeSouth ridgeSouthUp ridgeWest ridgeWestUp balcony',
      details:'seat balcony person3 person5 person6 person1 person4 person51 person52 person53 person54 person55 person56 steps gates nursery pears shrub public estate blossom lido-portal lido-vineyard flowers-buckets return',
      recovery:'seat bridge flight public pears person4 person56 cafe archive lido-plaque lido-cloister flowers-press ridgeEastUp ridgeNorthUp balcony'
    };
    return Object.fromEntries(list[set].split(' ').map(k=>[k,poses[k]]));
  },{set,hour});
  for(const [name,pose] of Object.entries(poses)){
    assert.notEqual(pose,undefined);
    const image=await page.evaluate(({pose,hour})=>{
      const {time,user,renderer}=window.app;
      if(pose)user.pose(...pose);else user.reset();
      Object.assign(time,{elapsed:2.675,hour,snap:true,meter:true});
      user.align(0,true);
      for(let i=0;i<4;i++)app.draw(0);
      if(renderer.getContext().getError())throw Error('Failed camera draw');
      return renderer.domElement.toDataURL('image/png').split(',')[1];
    },{pose,hour});
    await writeFile(resolve(dir,name+'.png'),Buffer.from(image,'base64'));
  }
  const packets=requests.filter(k=>k.includes('/blocks/')&&k.endsWith('.bin')).length;
  await writeFile(resolve(dir,'views.json'),JSON.stringify({set,hour,mode,packets,poses},null,2));
  console.log(Object.keys(poses).length,'views,',packets,'packet requests');
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close()}
