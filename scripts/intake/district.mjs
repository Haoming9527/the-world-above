// Test arrivals across the joint between the intake, the public quay and
// the lawns. This intentionally uses the live town's collision map.
import {capture} from '../../tests/browser.mjs';
import {enter} from './stage.mjs';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';

const folder=resolve(process.argv[2]||'../private/intake/district');
await mkdir(folder,{recursive:true});
const {page,browser,errors,stops}=await enter(1280,720);
try{
  const result=await page.evaluate(async()=>{
    const {walk}=await import('/scripts/intake/walk.js');
    const {S,H,Z}=await import('/src/intake/works.js');
    const routes={
      station:[[0,-138.476],[0,-127.11],[-79.512,-127.11],[-119,-127.11],[-119,-103.774]],
      waterside:[[-186,-129.573],[-119,-129.573],[-75,-129.573]],
      front:[[-78.083,-120.199],[-119.039,-120.199],[-171.118,-120.199]],
      sideWest:[[-168.467,-95],[-128.036,-95]],
      sideEast:[[-75.176,-95],[-110.884,-95]],
      rearLawn:[[-119,-61.557],[-119,-85.944]],
      quay:[[2.514,-119.997],[-41.683,-119.997],[-69.787,-119.997]],
    };
    for(const r of Object.values(routes))for(const v of r){v[0]-=S;v[1]-=Z}
    const travel=walk(app,routes);
    const p=app.user.p.clone(),q=p.clone();
    const gaps=[],clear=[];
    let maximum=0,minimum=1e3;
    for(let i=0;i<=2560;i++){
      const s=-165+i*(77/2560);
      p.set(s,H,-131.8);q.copy(p);app.barriers.resolve(q);
      if(q.distanceTo(p)<.001){
        if(!gaps.length||s-gaps.at(-1)[1]>.05)gaps.push([s,s]);
        else gaps.at(-1)[1]=s;
      }
      for(const z of [-130.2,-127.227,-123.111,-119.5]){
        p.set(s,H,z);q.copy(p);app.barriers.resolve(q);
        if(q.distanceTo(p)>.001&&clear.length<8)clear.push([s,z,q.distanceTo(p)]);
        const y=app.world.surface(s,z,.18);
        maximum=Math.max(maximum,y);minimum=Math.min(minimum,y);
      }
    }
    const furniture=app.civic.sites.filter(({s,z})=>s>=-166&&s<=-78&&z>=-144&&z<=-65);
    const visitors=app.intake.visitors.map(({frame,pose,seated})=>[
      ...frame.intrinsic(...pose.slice(0,3)).toArray(),seated
    ]);
    return {travel,gaps,clear,maximum,minimum,furniture,visitors};
  });
  console.info(JSON.stringify(result));
  await writeFile(folder+'/report.json',JSON.stringify(result,null,2));
  const views={
    pier:[-152.176,-129.435,-119,-139,-.375],
    bankWest:[-166.092,-129.786,-163.01,-131.711,.61],
    bankEast:[-87.488,-130.029,-90.009,-131.787,.48],
    tenders:[-93.904,-124.239,-123.34,-143.239,1.093],
    orchard:[-75.954,-95,-121,-95,1.623,0],
    lawns:[-119,-63.112,-119,-82,2.394,0],
    across:[-170.066,-95,-119,-95,1.614,0],
    riverWalk:[-66.351,-124.893,-120.557,-117.702,1.591],
    approach:stops.approach,water:stops.water,delivery:stops.delivery,boat:stops.boat,
    verge:[-101.346,-113.637,-98.117,-119,.234],
    return:stops.return,...(stops.gate?{gate:stops.gate}:{}),
  };
  for(const [id,v] of Object.entries(views)){
    const [x,z,a,b,y,h=.119]=v;
    const pose=typeof x==='number'?[[x,h,z],Math.atan2(x-a,z-b),Math.atan2(y-1.62-h,Math.hypot(x-a,z-b)),1.62]:v;
    const shot={pose,time:{meter:true,snap:true,elapsed:15.151,hour:6.364}};
    await page.evaluate(({pose,time})=>{
      app.user.pose(...pose);app.user.align(0,true);Object.assign(app.time,time);app.draw(0);
    },shot);
    await capture(page,folder+'/'+id+'.png',shot);
  }
  assert.equal(errors.length,0);
  assert.equal(result.travel.errors.length,0);
  assert.equal(result.gaps.length,3);
  assert.equal(result.clear.length,0);
  assert.ok(result.maximum-result.minimum<.002);
}finally{await browser.close()}
