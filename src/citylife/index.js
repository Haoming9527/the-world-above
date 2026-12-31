import {assetBytes} from '../base/transfer.js';
import * as T from 'three';
import {createResidents} from '../residents/index.js';
import {rng,smooth,mod,TAU} from '../base/space.js';
import {Frame} from '../quay/works.js';
import {COURT} from '../quay/address.js';
import {courtesy} from './courtesy.js';
import {journeys} from './service.js';
import {hoursFor,attendance} from './hours.js';
import {circuit,Walking} from './route.js';

// The two lanes nearest the shopfronts skirt the tables, cycle rails and
// transom posts. The centre of the boulevard stays clear for through trips.
export const quayWalks=[
  [[-1.632,3.325,1.65],[-1.87,-18.241],[-1.46,-34.14],[-1.891,-42.242,1.938],
    [1.761,-42.427,1.912],[1.827,-29.11],[1.509,-14.041],[1.908,3.086,2]],
  [[-9.146,-7.691],[-9.247,-22.608],[-9.416,-37.951],[-4.167,-38.8],
    [-4.242,-22.117],[-4.139,-16.832,1.421],[-2.917,-11.792,1.435],[-2.932,-7.672,1.275]],
  [[3.019,-7.217,1.128],[2.972,-11.61,1.174],[4.456,-14.304],
    [4.246,-32.64,1.036],[9.229,-32.692,1.057],[9.31,-25.893],[9.652,-7.549]]
];

const missing=new T.Vector3(0,4705,0);
const side=new T.Vector3();

export async function neighborhood(app){
  const {ward,shadows,scene,depot,rig,world,time,quay,user,barriers}=app;
  const [people,roads]=await Promise.all([
    createResidents({depot,rig,shadows,cycles:ward.garden.cycles,survey:app.land.survey,civic:quay.light,quality:app.settings.tier}),
    assetBytes('/citylife/courses.bin')
  ]);
  scene.add(people.group);
  const live=[],groups=[],staff=[],table=[],bodies=[],cycles=[],traffic=[];
  const rand=rng(73643);

  const present=attendance(app);
  function settle(id,frame,pose,seated=false,options={}){
    const [x,y,z,angle]=pose;
    const f=frame.offset(x,seated?y-.45:y,z,angle);
    const p=f.intrinsic(0,0,0);
    const state={id,s:p.x,h:p.y,z:p.z,seat:seated?1:0,walk:0,travel:0,
      yaw:angle+frame.a,matrix:f.mat,carriage:false,bench:seated,hours:hoursFor(id),...options};
    state.present=present(state,true);
    table.push(state);staff.push(state);
    if(options.collide)barriers.post(p.x,p.z,.244,p.y-.138,p.y+1.72,state.hours?()=>state.present:null);
    return state;
  }
  function circuitGroup(knots,offsets,rate){
    const path=circuit(knots);path.name='Arcade '+groups.length;
    const list=[];
    for(const [id,part] of offsets){
      const m=people.describe(id);
      m.speed=rate;
      const person=new Walking(id,m,path,part*path.length,rand(0,198));
      person.actor.h=COURT;person.actor.local=true;
      live.push(person);list.push(person);table.push(person.actor);
    }
    groups.push({path,list,rate});
    return list;
  }
  circuitGroup(quayWalks[0],[[31,.122],[27,.327],[13,.484],[18,.613],[24,.824],[38,.859]],1.277);
  circuitGroup(quayWalks[1],[[16,.277],[14,.673]],1.101);
  circuitGroup(quayWalks[2],[[28,.096],[41,.447],[21,.633]],1.187);
  const {cafe,garden}=ward;
  settle(3,cafe.frame,cafe.staff[0],false,{service:true});
  settle(5,cafe.frame,cafe.staff[1],false,{service:true});
  settle(6,cafe.frame,cafe.seats[0],true,{converse:true});
  settle(1,cafe.frame,cafe.seats[1],true,{converse:true});
  settle(4,garden.benches[2].frame,[-.22,.45,.004,-.026],true);
  const {workshop,grafts,archive}=ward.market;
  settle(51,workshop.frame,workshop.staff[0],false,{service:true,collide:true});
  settle(52,workshop.frame,workshop.guest[0],false,{converse:true,collide:true});
  settle(53,grafts.frame,grafts.staff[0],false,{service:true,collide:true});
  settle(54,grafts.frame,grafts.guest,false,{converse:true,collide:true});
  settle(55,archive.frame,archive.seats[4],true);
  settle(56,archive.frame,archive.seats[2],true);
  const free=(x,z)=>{
    side.set(x,support(x,z),z);barriers.resolve(side);
    return Math.hypot(side.x-x,side.z-z)<.004;
  };
  const support=(x,z)=>ward.access.floor(x,z,z< -131&&z>=-350&&x>=74&&x<=91?6:.338,true)?.h??world.height(x,z);
  const grove=world.obstacles;
  let service;
  function start(){
    if(!service)service=journeys(app,roads,{people,live,table,cycles,present},support);
    return service;
  }
  const extras=[];
  world.obstacles=p=>{
    const trees=grove(p);
    if(!bodies.length&&!traffic.length)return trees;
    extras.length=0;
    for(const t of trees)extras.push(t);
    for(const b of bodies)if(Math.abs(b.x-p.x)<1.06&&Math.abs(b.z-p.z)<1.06)extras.push(b);
    for(const b of traffic)if(Math.abs(b.x-p.x)<2.09&&Math.abs(b.z-p.z)<2.09)extras.push(b);
    return extras;
  };
  const swarm=courtesy();
  function advance(current=time.elapsed){
    service.refresh();
    const subject=user.flight||world.aboard?missing:user.p;
    swarm(live,cycles,current,user.p);
    let i=0;
    for(const item of live){
      if(!present(item.actor))continue;
      const a=item.advance(current,subject,support,free,world.cycling?.active);
      if(subject===missing||Math.abs(subject.y-a.h)>1.72||Math.abs(a.s-subject.x)>3.7||Math.abs(a.z-subject.z)>3.7)continue;
      const body=bodies[i]??(bodies[i]={r:.213});
      body.x=a.s;body.z=a.z;body.low=a.h;body.high=a.h+1.71;
      i++;
    }
    bodies.length=i;
    traffic.length=0;
    for(const bike of cycles){
      if(!present(bike.actor))continue;
      if(current<bike.last||current-bike.last>1.12)bike.reset(current);
    }
    for(const bike of cycles)if(bike.actor.present)bike.decide(subject,user.velocity,live,cycles);
    for(const bike of cycles){
      if(!bike.actor.present)continue;
      const a=bike.step(current,subject);
      if(Math.abs(subject.y-a.h)<2&&Math.abs(subject.x-a.s)<4.7&&Math.abs(subject.z-a.z)<4.7)traffic.push(bike.body);
    }
  }
  const drawList=[];
  function update(camera,rail,boats){
    if(last!==time.elapsed||hour!==time.hour||service.refresh())advance(time.elapsed);
    last=time.elapsed;hour=time.hour;
    drawList.length=0;
    if(rail)for(const row of rail)drawList.push(row);
    if(boats)for(const row of boats)drawList.push(row);
    for(const a of table)if(present(a))drawList.push(a);
    people.update(camera,time.elapsed,drawList);
  }
  let last=-Infinity,hour=-Infinity;
  // advance runs before the capsule sweep. update also supports a frozen
  // scene rendered from a repeatable, scripted camera without a time step.
  world.advanceCrowd=()=>{advance();last=time.elapsed;hour=time.hour};
  return {group:people.group,people,table,live,cycles,start,get service(){return service},staff,groups,bodies,traffic,advance,settle,circuitGroup,update,
    setQuality:people.setQuality,dispose:people.dispose};
}

