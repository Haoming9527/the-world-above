// Compare the identity, seat, opening hours, route and rate of every
// standing, seated, walking and cycling resident. Service routes use
// disjoint 50-ID blocks even when no nearby actor has been requested.
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';

export async function timetable(page){
  return page.evaluate(async ()=>{
    const q=app.crowd;
    const byId=(a,b)=>a.id-b.id;
    const appointments=q.staff.map(p=>({
      id:p.id,key:p.seatKey,hours:p.hours,place:[p.s,p.h,p.z],seated:p.seat
    })).sort(byId);
    const paths=[...q.live,...q.cycles].map(c=>({
      id:c.actor.id,hours:c.actor.hours,length:c.path.length,cycle:!!c.actor.cycle,
      speed:c.speed??c.look?.speed,phase:c.phase??c.spacing
    })).sort(byId);
    // Enumerate every car, even trains beyond the passenger draw radius.
    const {riderList}=await import('/src/transit/seating.js');
    const roster=riderList();
    for(const {id:trainId,line} of app.railtime.states){
      for(let index=0;index<(line==='local'?3:5);index++){
        roster.add({trainId,index,line,matrix:app.camera.matrixWorld},index);
      }
    }
    const passengers=[...roster.passengers,...app.fleet.passengers].map(p=>p.id).sort((a,b)=>a-b);
    roster.dispose();
    const ids=[...q.table.map(p=>p.id),...passengers];
    const seen=new Set(),duplicates=[],bad=[];
    for(const id of ids){
      if(!Number.isInteger(id))bad.push(id);
      if(seen.has(id))duplicates.push(id);
      seen.add(id);
    }
    const blocks=q.service.map.raw.map(x=>x.i);
    const remote=new Set();
    for(const i of blocks){
      // A route instantiates zero to 45 visitors on demand. Cover the
      // maximum number of possible slots in every distant district.
      for(let j=0;j<45;j++){
        const id=300000+50*i+j;
        if(remote.has(id))duplicates.push(id);
        remote.add(id);
      }
    }
    const active=new Set();
    for(const [r,entries] of q.service.loaded){
      for(const [index,item] of entries.entries()){
        const instance=item.actor;
        if(instance.id!==300000+50*r.i+index||!remote.has(instance.id))bad.push(instance.id);
        active.add(instance);
      }
    }
    for(const person of q.table){
      if(!active.has(person)&&remote.has(person.id))duplicates.push(person.id);
    }
    for(const id of passengers)if(remote.has(id))duplicates.push(id);
    for(const person of active)if(!q.table.includes(person))bad.push(person.id);
    const monitored=[...q.staff].filter(v=>v.seatKey&&v.present&&app.actions.all.get(v.seatKey)?.enabled()).map(p=>p.id);
    const links=app.northBank.groups.map(g=>({name:g.name,length:g.path.length,n:g.items.length}));
    return {appointments,paths,passengers,blocks,remote:remote.size,ids:seen.size,duplicates,bad,monitored,links};
  });
}

if(process.argv[1].endsWith('/timetable.mjs')){
  const [old,now]=process.argv.slice(2).map(p=>JSON.parse(readFileSync(p,'utf8')));
  assert.deepEqual(now.bad,[]);
  assert.deepEqual(now.duplicates,[]);
  assert.deepEqual(now.monitored,[]);
  assert.deepEqual(now.links,old.links);
  assert.deepEqual(now.paths,old.paths);
  assert.deepEqual(now.passengers,old.passengers);
  assert.deepEqual(now.blocks,old.blocks);
  assert.equal(new Set(now.blocks).size,now.blocks.length);
  assert.ok(now.blocks.every(k=>Number.isSafeInteger(k)&&k>=0));
  const newIDs=[2854,2855];
  const anchors=now.appointments.filter(p=>newIDs.includes(p.id));
  assert.deepEqual(anchors.map(p=>p.id),newIDs);
  assert.deepEqual(anchors.map(p=>p.hours),[[351,435],[357,447]]);
  assert.ok(anchors.every(p=>p.seated===1));
  assert.deepEqual(anchors.map(p=>p.key),['loading-36-0','loading-36-1']);
  assert.deepEqual(now.appointments.filter(p=>!newIDs.includes(p.id)),old.appointments);
  assert.equal(now.ids,old.ids+2);
  const keys=now.appointments.map(p=>p.key).filter(Boolean);
  assert.equal(new Set(keys).size,keys.length);
  console.log({appointments:old.appointments.length,paths:old.paths.length,passengers:old.passengers.length,
    routeIds:now.blocks.length,reserved:now.remote,originalIds:old.ids,afterIds:now.ids,anchors});
}
