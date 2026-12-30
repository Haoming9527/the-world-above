import {strict as assert} from 'node:assert';
import {district} from '../../../src/land/estate/yards/strand/plan.js';
import {estate} from '../../../src/land/estate/plans.js';
import {Frame} from '../../../src/quay/works.js';
import {measure} from '../survey.mjs';
import {inspect,itinerary} from './links.mjs';

// Continuous sweeps from the public waterfront, stopping in front of
// each original entrance on the nearest row of the district. Four return
// by existing streets. Check their full renderable strips, including the
// original door spurs, independently of the new paving sampler.
export async function thresholds(page){
  const survey=measure();
  const {lines}=district(survey);
  const pieces=itinerary(survey);
  const path=name=>lines.find(l=>l.name===name).points;
  const back=name=>path(name).slice().reverse();
  const cases=[];
  function arrival(id,route,through=false,terrace=false){
    const q=estate(survey,id);
    const side=terrace?2:q.door;
    const f=new Frame(q.x,q.level,q.z,q.yaw+side*Math.PI*.5);
    const {x,z}=f.intrinsic(terrace?-2*q.sw/7:0,0,(side&1?q.sw:q.sd)*.5);
    const end=route.at(-1);
    const reach=Math.hypot(x-end[0],z-end[1]);
    assert.ok(reach>.64&&reach<1.255,'Lost door '+id+' '+reach);
    cases.push([(terrace?'garden ':'door ')+id,route,id,through]);
  }
  const north=[...path('terrace avenue'),[148,-406.667],[147.667,-413],[147,-419.333]];
  const spur=[...north,[140.667,-418.667],[100.667,-416]];
  arrival(12604,[...spur,[84,-415],[85.094,-400.595]],true);
  arrival(36025,[...spur,[100.39,-413.53]],true);
  arrival(3702,[...north,[138.333,-457],[161.667,-460.333],[163.625,-447.876]],true);
  arrival(28536,[...north.slice(0,8),[150.667,-396.667],...back('terrace long house')],true);
  const foot=[path('interchange')[7],...back('inn').slice(0,2),...path('upper').slice(0,5)];
  const elm=[...foot,...path('mews 3').slice(0,4)];
  const house=[...elm,...back('entry 8051')];
  const lane=[...house.slice(0,-1),...back('front lane')];
  arrival(28536,[...lane,...back('front garden')],false,true);
  arrival(36028,[...lane,...back('front tea')]);
  arrival(8051,house);
  arrival(10487,[...foot,...back('front inn')]);
  arrival(22332,[...elm,...path('mews 3').slice(4,7),...back('entry 22332')]);
  arrival(13469,pieces.find(row=>row[0]==='grocer')[1]);
  const cut=[path('bend')[5],...pieces.find(row=>row[0]==='workshop')[1]];
  arrival(14005,[...cut,...back('front rigging')]);
  for(const [id,n] of [[31642,8],[18383,14],[11228,15],[17481,17]]){
    arrival(id,[...cut,...path('mews 4').slice(0,n),...back('entry '+id)]);
  }
  const school=path('school');
  arrival(26816,[...school.slice(0,5),...back('school court').slice(0,7),...back('front school')]);
  arrival(18765,[...school.slice(0,4),...pieces.find(row=>row[0]==='workroom')[1]]);
  arrival(23007,[...school.slice(0,9),...path('mews 5'),...back('entry 23007').slice(-3)]);
  assert.equal(new Set(cases.map(row=>row[2])).size,17);
  return inspect(page,cases);
}
