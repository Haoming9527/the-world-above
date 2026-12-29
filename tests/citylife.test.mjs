import test from 'node:test';
import assert from 'node:assert/strict';
import {Walking,circuit} from '../src/citylife/route.js';
import {course} from '../src/citylife/course.js';
import {Rider} from '../src/citylife/rider.js';
import {onDuty,attendance} from '../src/citylife/hours.js';
import {courtesy} from '../src/citylife/courtesy.js';
import {walks,lanes} from '../src/citylife/lines.js';
import {gates} from '../src/citylife/crossings.js';

const blocks=[[0,-25,4],[0,25,4],[25,25,4],[25,-25,4]];
const height=()=>0,open=()=>true;
const spectator={x:-8,y:0,z:0},still={x:0,z:0};

test('shifts cross midnight, preserve nearby occupants and respect a visitor using the seat',()=>{
  for(const [t,v] of [[21,false],[22,true],[23.99,true],[0,true],[.25,false],[1,false]])
    assert.equal(onDuty(t,[1320,15]),v);
  const app={time:{hour:12},user:{p:{x:0,y:0,z:1}},camera:{matrixWorld:{elements:Array(16).fill(0)}},actions:{}};
  const visible=attendance(app);
  const a={hours:[720,961],s:0,z:0,h:0,seatKey:'garden'};
  assert.equal(visible(a,true),true);
  app.time.hour=16.32;
  assert.equal(visible(a),true);
  app.user.p.x=68;
  assert.equal(visible(a),false);
  app.actions.focus={seatKey:'garden'};app.time.hour=13;
  assert.equal(visible(a),false);
  app.actions.focus=null;
  assert.equal(visible(a),true);
});

for(const trike of [false,true])for(const hz of [15,30,60,120]){
  test('braking, waiting and starting after a visitor crosses ('+(trike?'carrier':'bicycle')+', '+hz+' Hz)',()=>{
    const path=course(blocks,height);
    const b=new Rider(78,path,0,trike?2:1,0,trike?3.82:5.516);
    const subject={x:0,y:0,z:0};
    b.reset(0);let minimum=Infinity,rest=0,peak=0;
    for(let i=1;i<=hz*12;i++){
      if(i>8*hz)subject.x=6.11;
      b.decide(subject,still,[],[b]);
      const before=b.speed;
      b.step(i/hz,subject);
      if(i<=8*hz){
        const gap=-(b.actor.z+b.front);
        assert.ok(gap>.323);
        peak=Math.max(peak,(before-b.speed)*hz);
        minimum=Math.min(minimum,gap);
        if(!b.speed)rest++;
      }
    }
    assert.ok(minimum<=2.4&&peak<4.49);
    assert.ok(rest>hz&&b.speed>2.6&&b.actor.z>3.16);
  });
}
test('a turn preserves distance and respects the axle lateral acceleration envelope',()=>{
  for(const [name,type,v,,pts] of lanes){
    const path=course(pts,height);
    const bike=new Rider(11,path,0,type,0,v);
    let last;
    for(let t=0;t<path.length;t+=.041){
      const p=path.at(t),q=path.at(t+path.length);
      assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<1.e-8,name);
      if(last)assert.ok(Math.abs(.041-Math.hypot(p.x-last.x,p.z-last.z))<.0002);
      const speed=path.speedLimit(p,v,bike.side);
      assert.ok(speed**2*Math.abs(p.curvature)<=bike.side+1.e-6,name);
      last=p;
    }
  }
});

test('a walker makes room for a stationary visitor and resumes the centreline',()=>{
  const path=circuit(blocks);
  const actor=new Walking(1,{speed:1.32},path,12,.31);
  let nearest=30;
  for(let i=0;i<900;i++){
    const a=actor.advance(i/30,{...still,y:0},height,open);
    nearest=Math.min(nearest,Math.hypot(a.s,a.z));
  }
  assert.ok(nearest>.63);
  assert.ok(actor.speed>1&&actor.actual>43&&Math.abs(actor.offset)<.08);
});

for(const [approach,role] of [[6.56,'committed rider'],[8.02,'stopping rider'],[10,'rolling approach']]){
test('the surveyed crossing clears safely for a '+role,()=>{
  const bikeRow=lanes.find(r=>r[0]==='Mending'),personRow=walks.find(r=>r[0]==='Canal');
  const bikePath=course(bikeRow[4],height),path=circuit(personRow[3]);
  path.name=personRow[0];bikePath.name=bikeRow[0];
  const [a,b,{Canal:positions}]=gates.Mending[0];
  const bike=new Rider(3,bikePath,(a-approach)/bikePath.length,bikeRow[1],1,bikeRow[2]);
  const walker=new Walking(5,{speed:personRow[1]},path,positions[0][0]-1.449,0);
  const plan=courtesy(),bikes=[bike],walkers=[walker],view={x:-119,z:5,y:8};
  bike.reset(0);walker.advance(0,view,height,open);
  let fastest=0,minimum=10,delay=0,pause=0,slow=10;
  for(let i=1;i<=900;i++){
    const t=i/60;
    plan(walkers,bikes,t,view);
    walker.advance(t,view,height,open);
    bike.decide(view,still,walkers,bikes);bike.step(t,view);
    const p=bike.body,u=walker.actor.s-p.x,v=walker.actor.z-p.z;
    minimum=Math.min(minimum,Math.hypot(Math.max(0,Math.abs(u*p.c-v*p.s)-p.a),Math.max(0,Math.abs(u*p.s+v*p.c)-p.b)));
    if(bike.speed<.3)delay++;
    if(walker.speed<.3)pause++;
    slow=Math.min(slow,bike.speed);
    if(bike.actual>b)fastest=Math.max(fastest,bike.speed);
  }
  assert.ok(minimum>.29&&fastest>3.37,[minimum,fastest,delay].join(' '));
  if(role==='committed rider')assert.ok(pause>10&&!delay);
  if(role==='stopping rider')assert.ok(delay>10&&!pause);
  if(role==='rolling approach')assert.ok(slow<3.37&&!delay&&!pause);
});
}

test('each bicycle axle follows a sloping road on the inhabited shell',()=>{
  const f=(s,z)=>.18+.046*z;
  const path=course(blocks,f);
  const bike=new Rider(12,path,.04,1,0,4.54);
  bike.reset(0);
  assert.equal(bike.actor.h,f(bike.actor.s,bike.actor.z));
  assert.ok(Math.abs(Math.tan(bike.actor.pitch)-.046)<1.e-9);
});
