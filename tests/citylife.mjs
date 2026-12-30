import {launch,capture} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir=process.argv[2]||'../private/commute/live';
const touch=process.argv.includes('--touch'),fast=process.argv.includes('--brief');
const {browser,page,errors}=await launch({width:touch?412:1440,height:touch?851:810,touch,
  url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2)});
await mkdir(dir,{recursive:true});
try{
  const report=await page.evaluate(({fast})=>{
    const {crowd:q,time,user,barriers,ward,world,actions}=app;
    time.meter=time.snap=true;
    const at=(h,t)=>{time.hour=h;time.elapsed=t;q.advance(t)};
    const pose=(s,z,y=.119)=>user.pose([s,y,z],0,0);
    const out={errors:[],city:[],intervals:[],studies:[],support:[],motion:[],overlap:{},shots:{}};
    const {raw,make}=q.service.map;
    let length=0,loops=0;
    for(const record of raw){
      const e=make(record);
      length+=e.length;loops++;
    }
    out.city=[loops,length];
    pose(-8,-70,50);
    for(const h of [3,5,6.3,9,11.9,13,14.5,18.2,23]){
      time.hour=h;
      q.update(app.camera);
      out.intervals.push([h,...[q.staff,q.live.map(o=>o.actor),q.cycles.map(o=>o.actor)].map(a=>a.filter(v=>v.present!==false).length)]);
      for(const a of q.staff)if(a.seatKey&&a.present&&actions.all.get(a.seatKey)?.enabled())out.errors.push('Seat double-booked '+a.id);
      const flower=q.staff.filter(a=>a.id>=642&&a.id<=644&&a.present).length;
      if(h>=13&&flower!==0||h===6.3&&flower!==3)out.errors.push('Shop hours '+h);
    }
    const routes=new Map();
    for(const item of [...q.cycles,...q.live])if(item.actor.local)routes.set(item.path,item.actor.cycle?1:0);
    for(const [path,vehicle] of routes){
      const temp={};
      let worst=0,mark='',count=0,off=0,collisions=0,first=0,peak=0;
      const at=(s,z)=>ward.access.floor(s,z,z< -131&&z>-350&&s>73&&s<92?6:.338,true)?.h??world.height(s,z);
      let last;
      const minGrade=path.name==='Reed Line'?-1.501:-.011;
      for(let u=0;u<=path.length;u+=.047){
        const {x,z,curvature}=path.at(u,temp);
        let y=at(x,z);
        const p={x,y,z};barriers.resolve(p);
        if(Math.abs(x-p.x)+Math.abs(z-p.z)>.001){collisions++;if(collisions===1)first=[x,z]}
        if(last!=null&&Math.abs(y-last)>worst){
          worst=Math.abs(y-last);mark=[x,z,last,y].map(x=>+x.toFixed(3));
        }
        last=y;
        if(!Number.isFinite(y)||y<minGrade||y>5.12)out.errors.push(path.name+' unsupported '+u);
        if(!Number.isFinite(y)||y<minGrade)off++;
        if(curvature)peak=Math.max(peak,Math.abs(curvature));
        count++;
      }
      out.support.push({name:path.name,vehicle,count,off,worst,mark,collisions,first,peak});
    }
    const qshot=(name,bike,d,side)=>{
      const {actor:a,p}=bike;
      const s=a.s+p.tx*d+p.tz*side,z=a.z+p.tz*d-p.tx*side;
      const h=bike.path.height(s,z);
      if(h<-.5)return;
      const dx=s-a.s-p.tx*.681,dz=z-a.z-p.tz*.681;
      out.shots[name]={pose:[[s,h,z],Math.atan2(dx,dz),Math.atan2(a.h+.928-h-1.62,Math.hypot(dx,dz))],time:{hour:time.hour,elapsed:time.elapsed},id:a.id};
    };
    for(const [s,z] of [[1,-58],[83,-119],[-130,24],[54,14],[-591,-467],[0,-814],[15,-56]]){
      const t0=time.elapsed+12;
      pose(s,z);
      at(7.41,t0);
      let n=0,eye=0,restarts=0,min=Infinity,walkers=0,vehicles=0;
      const nb=q.cycles.filter(q=>q.actor.present);
      for(const a of nb)if(a.actor.local&&!out.shots[a.path.name])qshot(a.path.name,a,4.51,1.731);
      const yieldMeter=new Map();
      const steps=fast?450:2640;
      const started=performance.now();
      for(let i=0;i<steps;i++){
        const t=t0+(i+1)/30;
        at(7.41,t);
        if(i%3)continue;
        for(const w of q.live){
          const a=w.actor;
          if(a.present===false)continue;
          if(Math.abs(a.s-s)<70&&Math.abs(a.z-z)<70&&a.h<8)walkers++;
          if(!Number.isFinite(a.s+a.z+a.h+a.travel+a.yaw))out.errors.push('Bad walker '+a.id);
        }
        for(const bike of q.cycles){
          const a=bike.actor;
          if(!a.present)continue;
          if(!Number.isFinite(a.s+a.z+a.h+a.travel+a.yaw+a.pitch))out.errors.push('Bad rider '+a.id);
          if(Math.abs(a.s-s)>69||Math.abs(a.z-z)>69)continue;
          n++;vehicles++;
          const b=bike.body;
          const dx=s-b.x,dz=z-b.z;
          min=Math.min(min,Math.hypot(Math.max(0,Math.abs(dx*b.c-dz*b.s)-b.a),Math.max(0,Math.abs(dz*b.c+dx*b.s)-b.b)));
          if(a.cycle.speed<.05)eye++;
          if(yieldMeter.get(a.id)&&a.cycle.speed>1)restarts++;
          yieldMeter.set(a.id,a.cycle.speed<.05||yieldMeter.get(a.id)&&a.cycle.speed<=1);
          const test=(o,id)=>{
            if(Math.abs(b.x-o.s)>3||Math.abs(b.z-o.z)>3||Math.abs(a.h-o.h)>1.5)return;
            const x=o.s-b.x,z=o.z-b.z;
            const d=Math.hypot(Math.max(0,Math.abs(x*b.c-z*b.s)-b.a),Math.max(0,Math.abs(x*b.s+z*b.c)-b.b));
            if(d<(o.cycle?.265:.162)){
              const key=a.id+'-'+id;
              const p=out.overlap[key]??={count:0,place:[b.x,b.z],t,local:!!a.local};
              p.count++;
            }
          };
          for(const x of q.cycles)if(x!==bike&&x.actor.present)test(x.actor,x.actor.id);
          for(const x of q.live)if(x.actor.present!==false)test(x.actor,x.actor.id);
        }
      }
      const ms=performance.now()-started;
      out.motion.push({s,z,steps,ms:ms/steps,walkers:walkers*3/steps,vehicles:vehicles*3/steps,n,stopped:eye/Math.max(1,n),restarts,min});
    }
    return out;
  },{fast});
  await writeFile(dir+'/report.json',JSON.stringify(report,null,1));
  console.log('city',report.city,'levels',report.intervals,'errors',report.errors.slice(0,9));
  for(const x of report.support)if(x.off||x.worst>.016||x.collisions)console.log('grade',x);
  console.log('motion',report.motion.map(a=>[a.s,a.z,a.ms,a.vehicles,a.stopped,a.min]));
  console.log('intersections',Object.entries(report.overlap).sort((a,b)=>b[1].count-a[1].count).slice(0,5));
  if(!process.argv.includes('--numbers')){
    for(const [name,view] of Object.entries(report.shots)){
      await capture(page,dir+'/'+name.replaceAll(' ','_')+'.png',view);
    }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(report.errors,[]);
  for(const route of report.support){
    assert.equal(route.collisions,0,route.name);
    assert.equal(route.off,0,route.name);
    assert.ok(route.worst<.017,route.name);
  }
  assert.deepEqual(report.overlap,{});
}finally{await browser.close()}
