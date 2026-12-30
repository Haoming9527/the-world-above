// Oblique site inspections and camera baselines for paired.mjs. Arguments
// are lease axes in metres, using the site's local tangent plane.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {Vector3} from 'three';
import {launch} from '../../tests/browser.mjs';
import {toSHZ} from '../../src/base/space.js';
import {design} from '../../src/land/estate/near.js';
import {measure} from './survey.mjs';
import {estateRoutes} from './routes.mjs';

const {values:q}=parseArgs({options:{
  base:{type:'string',default:'http://127.0.0.1:5178/'},tier:{type:'string',default:'2'},
  out:{type:'string',default:'../private/estate/skyline'},override:{type:'string'},
  print:{type:'boolean'},only:{type:'string'}
}});
const survey=measure();
function coordinates(v){
  const [s,h,z]=toSHZ(v).toArray();
  return [s,h-survey.height(s,z),z];
}
function visit(id,eye,target,hour,fov=58){
  const {X,Y,s,c,origin}=design(survey,id);
  function place([x,h,z]){
    const u=x*c+z*s;
    return coordinates(origin.clone().add(new Vector3(u*X-h*Y,u*Y+h*X,z*c-x*s)));
  }
  return [place(eye),place(target),hour,fov];
}
const home=new Vector3(-.203,55.595,-4.729);
const lookAt=home.clone().addScaledVector(new Vector3(.072826,.174716,-.981922),50);
const views={
  loggia:[coordinates(home),coordinates(lookAt),6.30142,57.7912],
  mill:visit(257,[171,126,-156],[0,104,0],8.4),
  millFlue:visit(257,[58,146,-36],[15,129,-7],16.6),
  millLantern:visit(257,[57,216,46],[6,191,-4],6.33),
  returnWing:visit(257,[57,150,24],[14,138,1],15.32),
  sail:visit(153,[-152,148,-238],[0,132,0],16.72),
  crossing:visit(153,[-35,133,-72],[1,128,-14],8.36),
  night:visit(153,[22,135,-72],[1,128,-14],19.14),
  collector:visit(153,[-56,258,-54],[-7,240,-6],16.91),
  orchard:visit(48,[341,216,-153],[0,158,0],16.22),
  gallery:visit(48,[96,233,24],[22,228,0],9.3),
  ridge:visit(48,[86,322,48],[15,307,0],17.0),
  plant:visit(5527,[41,111,-34],[0,91,0],16.46),
  scrubber:visit(14031,[34,81,36],[9,63,0],9.83),
  door:visit(153,[8,124,-12],[-5,124,-2],9.2),
  bench:visit(48,[23,225.7,6.77],[18.27,223.7,9.99],14.66),
  service:visit(153,[-34,248,-11],[-20,246,-5],16.91),
  landing:visit(5527,[4,100,3],[-14,98,-3],16.38),
};
const selected=Object.fromEntries((q.only?q.only.split(','):Object.keys(views)).map(name=>{
  assert.ok(name in views,'Unknown visit '+name);
  return [name,views[name]];
}));
if(q.print)console.log(JSON.stringify(selected));
else{
  await mkdir(q.out,{recursive:true});
  const compact=q.tier==='0';
  const {page,browser,errors}=await launch({width:compact?832:1600,height:compact?482:900,url:null});
  try{
    await estateRoutes(page,q);
    const url=new URL('/scripts/estate/test.html?roads=1&trees=1&q='+q.tier,q.base);
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!window.block,undefined,{timeout:60000});
    const stats=await page.evaluate(()=>block.stats);
    console.log(stats.gpu);
    const shots={};
    for(const [name,config] of Object.entries(selected)){
      const {url,info}=await page.evaluate(p=>block.sample(p),config);
      assert.equal(info.error,0);
      shots[name]=info;
      await writeFile(q.out+'/'+name+'.png',Buffer.from(url.split(',')[1],'base64'));
      console.log(name,info.calls,info.tri);
    }
    assert.deepEqual(errors,[]);
    await writeFile(q.out+'/site.json',JSON.stringify({stats,shots},null,2));
  }finally{await browser.close()}
}
