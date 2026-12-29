// Walk the three morning routes, look for usable vacant places and
// check occupancy against the same scheduled actors the renderer sees.
import {launch,capture} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {estateRoutes} from '../scripts/estate/routes.mjs';
import assert from 'node:assert/strict';
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const draft=process.env.ESTATE_PLAN,touch=process.argv.includes('--touch');
const {page,browser,errors}=await launch({url:null,width:touch?390:1440,height:touch?844:810,touch,dpr:touch?2:1});
const out=(process.env.OUT||'../private/citylife/bank')+(touch?'/touch':'/desktop');
await mkdir(out,{recursive:true});
try{
  if(draft)await estateRoutes(page,{base,plan:draft,override:process.env.ESTATE_SRC});
  await page.goto(base+'?freeze&q='+(touch?0:2),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||document.getElementById('curtain')?.innerText?.includes('Unable'),{},{timeout:90000});
  const report=await page.evaluate(()=>{
    const {northBank,world,user,barriers,camera,actions,time,crowd}=app;
    const {seats,groups,walks}=northBank;
    time.meter=time.snap=true;time.hour=5;
    const at=(s,z)=>world.height(s,z);
    const bump=(x,y,z)=>{
      const p={x,y,z};barriers.resolve(p,world.obstacles(p));
      return Math.hypot(p.x-x,p.z-z);
    };
    const cases=[],problems=[],shots={},pads=[];
    const warn=(...a)=>{if(problems.length<100)problems.push(a)};
    user.reset();crowd.update(camera);
    for(const {name,path,items} of groups){
      let last,diff=0,slope=0,min=Infinity,max=-Infinity,angle=0,check=0;
      const hits=[],feet={};let hit=null;
      for(let u=0;u<=path.length;u+=.047){
        const p=path.at(u,feet),b=path.at(u+.27);
        angle=Math.max(angle,Math.acos(Math.min(1,p.tx*b.tx+p.tz*b.tz))/.27);
        const here=at(p.x,p.z);
        if(last!=null)diff=Math.max(diff,Math.abs(here-last));
        last=here;min=Math.min(min,here);max=Math.max(max,here);
        for(const step of [0,.049,-.049]){
          const x=p.x+p.tz*step,z=p.z-p.tx*step,y=at(x,z);
          check++;
          if(!Number.isFinite(y)||y<-.04)warn('support',name,u,x,y,z);
          if(step)slope=Math.max(slope,Math.abs((y-here)/step));
          const d=bump(x,y,z);
          if(d<.0001)continue;
          if(!hit||hit.end<u-.08)hits.push(hit={u,end:u,x,z,step,worst:0});
          hit.end=u;hit.worst=Math.max(hit.worst,d);
        }
      }
      cases.push({name,length:path.length,walkers:items.length,check,hits,min,max,diff,slope,angle});
      if(hits.length)warn(name,'collisions',hits.length);
      if(diff>.031||slope>.54||angle>3.5)warn(name,'grade or corner',diff,slope,angle);
    }
    for(const [i,p] of seats.entries()){
      const {key,frame,person,site}=p;
      const target=actions.all.get(key);
      const pad={i,key,kind:site.kind,s:p.s,z:p.z,person:person?.id};
      pads.push(pad);
      if(!target){warn('unknown seat',i);continue}
      time.hour=2.63;
      crowd.update(camera);
      if(person&&Math.abs(person.h+.45-p.h)>.0009)warn('contact',i,person.h,p.h);
      let best=Infinity;
      const test=target.p().clone();
      for(let j=0;j<30;j++){
        const side=Math.PI*(j%2?-1:1)*Math.ceil(j/2)/17;
        for(const d of [.91,1.09,1.27,1.47,1.71,1.94,2.06]){
          const sample=frame.intrinsic(d*Math.sin(side),0,d*Math.cos(side));
          const x=sample.x,z=sample.z,y=at(x,z);
          if(bump(x,y,z)>.0001||!Number.isFinite(y))continue;
          const pose=[[x,y,z],Math.atan2(x-p.s,z-p.z),Math.atan2(p.h+.132-1.62-y,d)];
          user.pose(...pose);
          const diff=camera.position.distanceTo(test);
          if(diff<best)best=diff;
          if(!target.enabled()||actions.gaze()!==target||!actions.use(target))continue;
          if(actions.focus?.seatKey!==key)warn('lost key',i);
          if(person){
            time.hour=(person.hours[0]+.25)/60;
            crowd.update(camera);
            if(person.present)warn('reoccupied',i);
          }
          actions.frame(1,68);actions.back(true);crowd.update(camera);
          if(person&&(!person.present||target.enabled()||actions.use(target)))warn('double booked',i);
          pad.pose=pose;
          break;
        }
        if(pad.pose)break;
      }
      if(!pad.pose)warn('unreachable',i,p.s,p.z,best,target.reach);
    }
    for(const [name,list,j] of [['turn',walks.bridgeWest,2],['garden',walks.garden,5],['east',walks.eastYard,4],['school',walks.school,2]]){
      const p=list[j],t=list[j+1];
      shots[name]={pose:[[p.s,p.h,p.z],Math.atan2(p.s-t.s,p.z-t.z),-.045],time:{hour:7.38,elapsed:8.133}};
    }
    return {cases,pads,problems,visitors:seats.filter(p=>p.person).length,shots};
  });
  await writeFile(out+'/bank.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report.cases,null,1),report.pads.length,report.visitors,report.problems);
  if(!process.argv.includes('--numbers'))for(const [key,pose] of Object.entries(report.shots))await capture(page,out+'/'+key+'.png',pose);
  assert.deepEqual(errors,[]);
  assert.equal(report.visitors,28);
  assert.equal(report.pads.length,46);
  assert.equal(report.cases.length,3);
  assert.deepEqual(report.problems,[]);
}finally{await browser.close()}
