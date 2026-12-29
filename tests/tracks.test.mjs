import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { C, mod, wrap, toSHZ, clamp } from '../src/base/space.js';
import { Barriers } from '../src/controls/physics.js';
import { landing } from '../src/stations/axis.js';
import { railcar } from '../src/transit/form.js';
import { limits } from '../src/railtime/index.js';
import { alignments } from '../src/ways/alignment.js';
import { stationHalf, halfStop, depthAt } from '../src/tracks/course.js';
import { makeDetail } from '../src/tracks/pages.js';
import { cutBarriers, insideCut } from '../src/tracks/cuts.js';
import { registerPiers,strutGeometry } from '../src/tracks/structure.js';
import { Stream,coat,straightFrame } from '../src/tracks/mesh.js';
import { contactAccess } from '../src/tracks/contact.js';
import { positionPoints, spacingAt, noseScale } from '../src/tracks/points.js';
import { boreWindow, boreExposure } from '../src/tracks/sight.js';
import { size, volume } from '../src/tracks/probes.js';
import { transport,verify } from '../scripts/tracks/returns.mjs';
import { json, source } from '../scripts/tracks/survey.mjs';
import { schedules, report, measure, assertSound } from '../scripts/tracks/geometry.mjs';

const {net,courses,portals,height}=schedules();
const {rim,express}=net.lines;
const local=courses.find(c=>c.line===rim);
const bridges=json('bridges');
const barriers=new Barriers();
for(const course of courses)registerPiers(barriers,course);
cutBarriers(barriers,portals);
const signs=[-1,1];
const v=new Vector3(),u=new Vector3();
function near(x,y,eps=1e-6){assert.ok(Math.abs(x-y)<eps,x+' vs '+y+' ± '+eps);}

test('Station landings meet the physical ends of all 30 platforms',()=>{
  for(const course of courses){
    const {line,pages}=course;
    const ends=pages.flatMap(p=>p.starts);
    const length=pages.flatMap(p=>p.segments).reduce((sum,s)=>sum+(s.station?s.b-s.a:0),0);
    near(length,2*halfStop*line.stations.length);
    assert.equal(ends.length,line.stations.length*2);
    for(const e of ends){
      const station=landing(line,e.stop);
      const gap=halfStop-e.half;
      assert.ok(gap>.009&&gap<2.7);
      near(stationHalf(e.stop),station.half);
      for(const side of signs){
        const a=station.point(4.485*side,station.half*e.sign,0);
        const b=line.point(e.d-gap*e.sign,4.485*side,railcar.floor);
        assert.ok(a.distanceTo(b)<.000002);
      }
    }
    for(const leg of course.piers.filter(p=>p.station)){
      const stop=line.stations.find(s=>Math.abs(wrap(leg.d-s.d,line.length))<halfStop);
      assert.ok(stationHalf(stop)-Math.abs(wrap(leg.d-stop.d,line.length))>1);
    }
    // The local guideway is closed. All running and emergency edges must join.
    if(line.closed)for(const x of [-5.25,-2.15,0,2.15,5.25]){
      const a=line.matrix(0,x),b=line.matrix(line.length,x);
      assert.deepEqual(a.elements,b.elements);
    }
  }
});

test('Every support clears the survey streets, bridges, ramps and canal',()=>{
  // Independent broad phase. Check the actual extents of the collision
  // boxes, including external rainwater drops and the survey seam.
  const bents=barriers.items;
  const grid=new Map(),key=(s,z)=>s*16384+z;
  for(const p of bents){
    const radius=p.r??Math.hypot(p.a,p.b);
    for(const period of [-C,0,C]){
      const i=Math.floor((p.x+period)/32),j=Math.floor(p.z/32);
      const index=key(i,j);
      if(!grid.has(index))grid.set(index,[]);
      grid.get(index).push({x:p.x+period,z:p.z,radius});
    }
  }
  let minimum=1e5,count=0,pairs=0;
  const check=([s,z],[s1,z1],width)=>{
    const dx=wrap(s1-s,C),dz=z1-z,r=width/2+8.5,len=dx*dx+dz*dz;
    const x0=Math.floor((s+Math.min(dx,0)-r)/32),x1=Math.floor((s+Math.max(dx,0)+r)/32);
    const y0=Math.floor((z+Math.min(dz,0)-r)/32),y1=Math.floor((z+Math.max(dz,0)+r)/32);
    for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++)for(const p of grid.get(key(i,j))??[]){
      const x=p.x-s,y=p.z-z,t=len?clamp((x*dx+y*dz)/len,0,1):0;
      const gap=Math.hypot(x-t*dx,y-t*dz)-width/2-p.radius;
      minimum=Math.min(gap,minimum);
      if(gap<0)assert.fail('Support meets route at '+p.x+','+p.z+' by '+(-gap));
      pairs++;
    }
    count++;
  };
  const data=source('network/streets.bin');
  for(let j=0;j<data.length;){
    const n=data.readUInt16LE(j),width=data[j+2]*.1;j+=4;
    let prev;
    for(let k=0;k<n;k++,j+=6){
      const p=[data.readInt16LE(j)/3,data.readInt16LE(j+2)/3];
      if(prev)check(prev,p,width);
      prev=p;
    }
  }
  assert.equal(count,57723);
  for(const b of bridges){
    for(let j=1;j<b.points.length;j++)check(b.points[j-1],b.points[j],b.width);
    for(let j=1;j<(b.ramp?.length||0);j++)check(b.ramp[j-1],b.ramp[j],3);
  }
  assert.ok(pairs>1000&&minimum>0);
  const canal=[];
  for(const bent of local.piers)for(const leg of bent.support){
    const x=leg.p.x;
    assert.ok(x<263.95||x>338.05);
    if(x>250&&x<355)canal.push(x);
  }
  assert.equal(canal.length,2);
  near(canal[0],258.5,.002);near(canal[1],342.2,.002);
  const north=local.piers.flatMap(b=>b.support).find(p=>Math.abs(p.p.x-90)<.01);
  assert.ok(north&&Math.abs(north.p.z+47.88)<.02);
  console.log('Smallest buffered gap to a route edge',minimum.toFixed(4),'m across',pairs,'nearby pairs');
});

test('The East ramp and transfer path have clear headroom beneath the guideway',()=>{
  const ramps=alignments({bridges},height);
  const ramp=ramps.find(r=>r.ramp);
  let room=Infinity,low=Infinity,count=0;
  for(let i=0;i<=320;i++)for(let k=-5;k<=5;k++){
    const p=ramp.point(ramp.length*i/320,k*.29);
    const at=toSHZ(p),copy=barriers.resolve(at.clone());
    assert.ok(copy.distanceTo(at)<.00001);
    let d=rim.station('east').d;
    for(let j=0;j<4;j++){
      const f=rim.frame(d);
      d+=v.subVectors(p,f.p).dot(f.z);
    }
    const f=rim.frame(d);
    const x=v.subVectors(p,f.p).dot(f.x);
    if(Math.abs(x)>5.25)continue;
    const h=toSHZ(rim.point(d,x,-depthAt(local,d))).y;
    room=Math.min(room,h-at.y);low=Math.min(low,h);
    for(const pier of local.piers)assert.ok(Math.abs(d-pier.d)>1.18);
    count++;
  }
  console.log('East minimum soffit and headroom',low.toFixed(4),room.toFixed(4),'m');
  assert.ok(count>20&&room>3.25&&low>7.0);
  const a=express.point(10689),b=rim.point(508);
  assert.ok(toSHZ(a).y-toSHZ(b).y-2.21-7.5>2.7);
});

test('Excavations stay inside wing walls, with roof clearance for all terrain skirts',()=>{
  let min=99,max=0,cap=99,clearance=99;
  for(const cut of portals.cuts){
    for(let d=cut.a+1.12;d<cut.b-1.12;d+=.217){
      for(const sign of signs){
        const inside=x=>{
          const q=toSHZ(rim.point(d,x*sign));
          return insideCut(cut,q.x,q.z);
        };
        let lo=5.74,hi=6.81;
        assert.ok(inside(lo)&&!inside(hi));
        for(let k=0;k<13;k++){
          const mid=.5*(lo+hi);
          if(inside(mid))lo=mid;else hi=mid;
        }
        min=Math.min(min,lo);max=Math.max(max,hi);
        if((cut.mouth-d)*cut.sign>=0){
          const q=toSHZ(rim.point(d,6.81*sign));
          cap=Math.min(cap,q.y+cut.wallTop(d)-height(q.x,q.z));
        }
      }
    }
  }
  assert.ok(min>6.16&&max<6.34&&cap>.45);
  const data=portals.uniforms.railRoof.value.image.data;
  for(const bore of portals.bores)for(let d=bore.start;d<bore.end;d+=.348){
    for(const x of [-5.84,0,5.84]){
      const p=toSHZ(rim.point(d,x,6.67));
      const index=Math.floor(mod(p.x,C)/8)*2;
      clearance=Math.min(clearance,data[index+1]-p.y);
      assert.ok(Math.abs(data[index]-p.z)<36);
    }
  }
  console.log('Cut half-widths',min.toFixed(4),max.toFixed(4),'m, coping above bank',cap.toFixed(4),'m, skirt above crown',clearance.toFixed(4),'m');
  assert.ok(clearance>.24);
});

test('Turnout blades keep flanges clear during all express direction changes',()=>{
  const circuit=net.circuits.find(c=>c.line===express);
  const states=circuit.trains.map(()=>({}));
  let turns=0,minimum=1;
  for(const turn of express.crossovers){
    let prior;
    const occupied=[0,0],dt=.153;
    for(let t=0;t<2*circuit.headway;t+=dt){
      for(let j=0;j<states.length;j++)circuit.at(circuit.trains[j],t,states[j]);
      const route=positionPoints(turn,states);
      const inUse=states.filter(s=>s.d>turn.d0-45&&s.d<turn.d1+45);
      assert.ok(inUse.length<=1);
      if(inUse.length){
        assert.equal(route,Number(inUse[0].dir===(turn.id==='south'?1:-1)));
        occupied[route]+=dt;
      }
      if(prior!==undefined&&prior!==route){
        assert.equal(inUse.length,0);turns++;
      }
      prior=route;
    }
    // Two headways provide two complete visits on each road. Allow for
    // at most one sample at each end and the difference in curve radius.
    const duration=2*(turn.d1-turn.d0+90)*.987/limits.shunt-4*dt;
    for(const t of occupied)assert.ok(t>=duration);
    for(let d=turn.d0;d<turn.d1;d+=.031){
      near(turn.point(d,.7175).distanceTo(turn.point(d,-.7175)),railcar.gauge);
      for(const track of [-1,0,1])for(const side of signs){
        const gap=spacingAt(turn,d,track,side);
        if(gap>=.091)minimum=Math.min(minimum,gap-.035*noseScale(gap));
      }
    }
  }
  // 679 mm is the back of the nearest wheel flange relative to the axle.
  assert.ok(minimum>(.7525-.679)+.004);
  assert.equal(turns,2*2*express.crossovers.length);
  console.log('Frog and blade clearance at the wheel back',(minimum-(.7525-.679)).toFixed(4),'m');
});

test('Tunnel shading follows every individual car and can be reversed',()=>{
  const eye=rim.point(575);
  let transitions=0,lastNear=0;
  const frames=[];
  for(let i=0;i<=180;i++){
    const time=113+i*.07;
    const cars=portals.shade(net.update(time,eye,{pinned:'R01',maxCars:8}));
    const resident=cars.filter(c=>c.trainId==='R01');
    assert.equal(resident.length,3);
    const state=net.states.find(s=>s.id==='R01');
    for(const car of cars){
      assert.ok(car.bore>=0&&car.bore<=1);
      if(car.route!=='rim')assert.equal(car.bore,0);
    }
    for(const car of resident) {
      const d=rim.running[state.dir].center(state.u+(car.index-1)*railcar.pitch);
      near(car.boreDistance,d);
      near(car.bore,portals.boreAt('rim',d));
      const f=rim.frame(d,-2.15);
      assert.ok(v.setFromMatrixPosition(car.matrix).distanceTo(f.p)<.151);
    }
    if(resident.some(c=>c.bore>0&&c.bore<1))transitions++;
    assert.ok(resident[2].bore>=lastNear-.00001&&resident[2].bore-lastNear<.143);
    lastNear=resident[2].bore;
    frames.push(resident.map(c=>c.bore));
  }
  assert.ok(transitions>16&&lastNear===1);
  for(let i=180;i>=0;i-=4){
    const arr=portals.shade(net.update(113+i*.07,eye,{pinned:'R01',maxCars:3}));
    assert.deepEqual(arr.map(c=>c.bore),frames[i]);
  }
});

test('Both portals must be occluded, with free flight never hidden outside the shell',()=>{
  const inside=boreWindow(portals);
  let occluded=0;
  for(const b of portals.bores){
    for(let d=b.start;d<b.end;d+=2.065){
      for(const [x,y] of [[0,7.06],[4.6,5.97],[6.47,2.7],[1,-.7],[-6.53,3.7],[0,65]]){
        assert.equal(inside(rim.point(d,x,y,v),d),null);
      }
      const here=inside(rim.point(d,-2.15,2.72,u),d);
      if(here){
        assert.ok(here.start>b.start&&here.end<b.end&&here.start<d&&here.end>d);
        occluded++;
      }
      if(d-b.start<62||b.end-d<62)assert.equal(here,null);
    }
  }
  assert.ok(occluded>1800);
});

test('Camera exposure crosses each portal continuously and excludes the land overhead',()=>{
  for(const cut of portals.cuts){
    let prior=0;
    for(let i=-145;i<=246;i++){
      const d=cut.mouth+i*.1*cut.sign;
      const weight=boreExposure(portals,v.set(2.15,2.72,d));
      assert.ok(weight>=prior&&weight-prior<.012);
      if(i===0)near(weight,.5);
      prior=weight;
      for(const [x,y] of [[0,6.68],[-2.15,9],[6,1],[4,5.99],[0,-1]])
        assert.equal(boreExposure(portals,v.set(x,y,d)),0);
    }
    near(prior,1);
  }
});

test('Baked bay radiometry closes energy and obeys reciprocity and periodicity',()=>{
  const result=transport();
  verify(result);
  assert.deepEqual(size,[result.width,result.height,result.slices]);
  const stock=Buffer.from(volume,'base64');
  assert.equal(stock.length,result.probes.length);
  let worst=0;
  for(let i=0;i<stock.length;i++)worst=Math.max(worst,Math.abs(stock[i]-result.probes[i]));
  assert.ok(worst<=1);
});

test('All walk-height vertices at low supports and portal cuts are blocked',()=>{
  // Use the player's broad phase and the real ground, independent of how a
  // support selected its collision shape. Leave 85 mm of body-radius margin.
  let checked=0;
  for(const page of local.pages){
    if(!page.piers.some(p=>p.support.some(leg=>leg.low>-8.5))&&!page.segments.some(s=>s.cut))continue;
    const g=makeDetail(page,2),attr=g.attributes;
    for(let i=0;i<attr.position.count;i++){
      const d=attr.way.getZ(i);
      if(portals.bores.some(b=>d>b.start+5&&d<b.end-5))continue;
      const p=toSHZ(v.fromBufferAttribute(attr.position,i),u);
      const above=p.y-height(p.x,p.z);
      if(above<=0||above>1.85)continue;
      const list=barriers.grid.get(Math.floor(p.x/8)*65536+Math.floor(p.z/8))??[];
      const covered=list.some(o=>{
        if(p.y<o.low||p.y>o.high)return false;
        const x=p.x-o.x,z=p.z-o.z;
        if(o.r)return x*x+z*z<(o.r+.15)**2;
        const dx=Math.max(0,Math.abs(x*o.c-z*o.s)-o.a);
        const dz=Math.max(0,Math.abs(x*o.s+z*o.c)-o.b);
        return dx*dx+dz*dz<.15**2;
      });
      if(!covered)assert.fail('Unprotected low fitting at '+p.toArray());
      checked++;
    }
    g.dispose();
  }
  assert.ok(checked>1000);
  console.log('Walk-height portal and low support vertices checked',checked);
});

test('Arches spanning the freight greenways leave high vehicle clearance',()=>{
  const course=courses.find(c=>c.line===express);
  const bearings=course.piers.filter(p=>p.struts.length);
  assert.equal(bearings.length,4);
  let clearance=Infinity;
  for(const pier of bearings){
    const p=toSHZ(express.point(pier.d));
    let highest=-Infinity;
    for(let s=-12;s<=12;s+=.25)for(let z=-12;z<=12;z+=.25)
      highest=Math.max(highest,height(p.x+s,p.z+z)+.13);
    for(const tier of [0,1,2]){
      const stream=new Stream();
      strutGeometry(stream,course,pier,tier);
      const inside=new Uint8Array(stream.count),elevation=new Float64Array(stream.count);
      for(let i=0;i<stream.count;i++){
        toSHZ(v.fromArray(stream.position,i*3),u);
        assert.ok(Math.abs(u.x-p.x)<12&&Math.abs(u.z-p.z)<12);
        elevation[i]=u.y;
        for(const [j,leg] of pier.struts.entries()){
          if(Math.hypot(leg.p.x-u.x,leg.p.z-u.z)<.915)inside[i]|=1<<j;
        }
      }
      for(let j=0;j<stream.length;j+=3){
        const a=stream.index[j],b=stream.index[j+1],c=stream.index[j+2];
        // Entire triangles inside a protected shaft are already separated
        // from the street. Radial height is concave, so its minimum over
        // any other triangle cannot be lower than its three vertices.
        if(inside[a]&inside[b]&inside[c])continue;
        const low=Math.min(elevation[a],elevation[b],elevation[c]);
        clearance=Math.min(clearance,low-highest);
      }
    }
  }
  console.log('Greenway clearance below fork frames',clearance.toFixed(4),'m');
  assert.ok(clearance>4.4);
});

test('Near-ground diffuse receivers retain all visible support bases',()=>{
  const {uniforms,list,update}=contactAccess(courses);
  assert.ok(list.length>900);
  let peak=0;
  for(const {point,foot,shape} of list){
    assert.ok(foot.w>0&&shape.z>0&&shape.w>=0);
    near(Math.hypot(shape.x,shape.y),1);
    // Any 30 m camera sphere has diameter 60 m. A support inside it
    // therefore has every other candidate within 60 m of itself.
    let n=0;
    for(const other of list)if(other.point.distanceToSquared(point)<60**2)n++;
    peak=Math.max(peak,n);
    update(point);
    const count=uniforms.railFootCount.value;
    assert.ok(uniforms.railFoot.value.slice(0,count).some(p=>p.equals(foot)));
    const p=toSHZ(point);
    assert.ok(p.x<=-224||p.x>=174||p.z<=-146||p.z>=152);
  }
  assert.ok(peak<=uniforms.railFoot.value.length);
});

test('The widening and offset steel shoulders have continuous geometric normals',()=>{
  const stream=new Stream(),count=36;
  const rings=[[0,.9,.9,1,0],[.68,1.16,.93,1.12,.02],[1.71,2.23,1.02,1.68,.17]];
  stream.rings(straightFrame(),coat.shaft,rings,count,0,0,true);
  const normal=i=>new Vector3().fromArray(stream.normal,i*3).multiplyScalar(1/32767);
  for(let j=0;j<count;j++){
    const t=2*Math.PI*j/count,a=Math.cos(t),b=Math.sin(t);
    const across=new Vector3(-1.16*b,0,.93*a).normalize();
    const along=new Vector3(.68+1.33*a,1.71,.17+.12*b).normalize();
    const n=normal(8*j+1);
    assert.ok(Math.abs(n.dot(across))<.00005&&Math.abs(n.dot(along))<.00005);
    assert.ok(n.distanceTo(normal(8*j+4))<.0001);
    assert.ok(n.distanceTo(normal(8*((j+count-1)%count)+2))<.0001);
  }
});

test('Physical rails, piers, arch, bores and both terminal geometries',()=>{
  const counts=report();
  for(const course of courses){
    const p=course.pages;
    const sample=new Set([p[0],p.at(-1),...p.filter(p=>p.arches.length||p.mouths.length||p.segments.some(s=>s.turn))]);
    for(const page of sample)for(const tier of [0,1,2])measure(page,tier,counts);
  }
  assertSound(counts);
  assert.ok(counts.triangles>600000);
});
