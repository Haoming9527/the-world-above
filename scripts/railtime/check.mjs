import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { TRACK, SHUNT, doors, limits } from '../../src/railtime/index.js';
import { R } from '../../src/base/space.js';
import { rail, sources } from './helpers.mjs';

const net=rail();
const col=(M,i)=>new Vector3().setFromMatrixColumn(M,i);
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b} tol ${tol}`);
const same=(M,N,tol=1e-7)=>M.elements.forEach((x,i)=>near(x,N.elements[i],tol));
function basis(M) {
  const [x,y,z]=[0,1,2].map(i=>col(M,i));
  for (const v of [x,y,z]) near(v.length(),1,1e-12);
  near(x.dot(y),0,1e-12);
  near(x.dot(z),0,1e-12);
  near(y.dot(z),0,1e-12);
  near(M.determinant(),1,2e-12);
}

for (const line of Object.values(net.lines)) {
  const route=line.route;
  test(route+' survey knots, radial up and stop frames',()=>{
    const M=new Matrix4(),p=new Vector3();
    const points=sources[route].points;
    assert.equal(points.length,line.distances.length);
    for (let i=0;i<points.length;i++) {
      const [s,z,h]=points[i], d=line.distances[i];
      p.set((R-h)*Math.sin(s/R),R-(R-h)*Math.cos(s/R),z);
      basis(line.matrix(d,0,M));
      near(col(M,3).distanceTo(p),0,i===points.length-1?0.00001:1e-8);
      const radial=new Vector3(-p.x,R-p.y,0).normalize();
      assert(col(M,1).dot(radial)>.998);
      near(col(M,0).dot(radial),0,1e-8);
      for (const x of line.tracks) {
        const ideal=col(M,3).addScaledVector(col(M,0),x);
        near(ideal.distanceTo(line.point(d,x)),0,1e-10);
      }
    }
    for (const stop of line.stations) {
      assert.equal(stop,line.station(stop.id));
      same(stop.matrix,line.matrix(stop.d));
      const [s,z,h]=stop.point;
      const p=col(stop.matrix,3);
      near(p.z,z);
      near(Math.hypot(p.x,R-p.y),R-h);
      near(p.x,(R-h)*Math.sin(s/R));
    }
  });

  test(route+' true running distance, track frames and switch geometry',()=>{
    for (const dir of [-1,1]) {
      const path=line.running[dir];
      for (let i=0;i<4000;i++) {
        const d=(line.closed?line.length*((i+.7)/800-2):1+(line.length-2)*(i+.7)/4000);
        const u=path.distance(d);
        near(path.center(u),d,5e-8);
        const M=path.matrix(u);
        basis(M);
        const chord=path.point(u+.04).sub(path.point(u-.04));
        near(chord.length(),.08,5e-8);
        near(chord.normalize().distanceTo(col(M,2)),0,2e-6);
        if (path.turn) same(M,path.turn.matrix(d));
        else same(M,line.matrix(d,-dir*TRACK));
      }
      if (line.closed) {
        same(path.matrix(-2*path.length),path.matrix(0));
        same(path.matrix(path.length-.0001),path.matrix(-.0001));
        same(path.matrix(.0001),path.matrix(-.0001),2.1e-4);
      }
    }
    for (const turn of line.crossovers) {
      same(turn.matrix(turn.d0),line.matrix(turn.d0,-TRACK));
      same(turn.matrix(turn.d1),line.matrix(turn.d1,TRACK));
      near(turn.value((turn.d0+turn.d1)/2),0);
      for (const end of [turn.d0,turn.d1]) {
        const before=col(turn.matrix(end-.01),2), after=col(turn.matrix(end+.01),2);
        const center=col(turn.matrix(end),2);
        near(before.add(after).addScaledVector(center,-2).length(),0,1e-7);
      }
      const stop=line.station(turn.id);
      const d=stop.d+Math.sign(turn.d0-stop.d)*SHUNT;
      const {1:a,'-1':b}=line.running;
      for(const pos of [d-45,d,d+45]) same(a.matrix(a.distance(pos)),b.matrix(b.distance(pos)));
    }
  });

  test(route+' cached odometers against direct five-point quadrature',()=>{
    let worst=0;
    for (const path of Object.values(line.running)) {
      for (let i=0;i<line.chord.length;i++) {
        const a=path.distances[i], h=path.distances[i+1]-a;
        let prev=0;
        for(let j=1;j<32;j++) {
          const s=j*h/32;
          const p=line.param(i,a+s,path);
          assert(p>prev && p<line.chord[i]);
          prev=p;
          worst=Math.max(worst,Math.abs(line.integral(i,p,path)-s));
        }
      }
    }
    assert(worst<1e-9,route+' odometer error '+worst);
  });
}

for (const c of net.circuits) {
  const train=c.trains[0], route=c.line.route;
  const label=route+' '+train.id;
  test(label+' motion integrals, speed, acceleration and jerk',()=>{
    const a={},b={},cl={};
    const dt=.003;
    for (const e of c.events) {
      const run=e.run;
      let last=-Infinity;
      for(let i=0;i<=500;i++) {
        const t=i===500?run.duration:run.duration*i/500;
        const q=run.at(t,cl);
        assert(q.distance>=last);
        last=q.distance;
        assert(q.speed>=0 && q.speed<=run.ceiling+1e-8);
        assert(Math.abs(q.acceleration)<=limits.longitudinal+1e-8);
        assert(Math.abs(q.jerk)<=limits.jerk+1e-8);
        if(!i || i===500) {
          near(q.distance,i?run.length:0,1e-10);
          near(q.speed,0,1e-10);
          near(q.acceleration,0,1e-10);
        }
        run.at(t-dt,a); run.at(t+dt,b);
        near((b.distance-a.distance)/(2*dt),q.speed,3e-6);
        near((b.speed-a.speed)/(2*dt),q.acceleration,.001);
        assert(Math.abs(b.acceleration-a.acceleration)<2*dt*limits.jerk+1e-8);
      }
    }
  });

  test(label+' body continuity at every stop, crossover reversal and seam',()=>{
    for (const e of c.events) {
      const arrival=train.start+e.time;
      for (const offset of [0,e.dwell,e.id?2:doors.reverse/2]) {
        const t=arrival+offset;
        const early=net.train(train.id,t-.001),late=net.train(train.id,t+.001);
        near(early.odometer,late.odometer,1e-7);
        near(early.meters,late.meters,1e-7);
        for(let i=0;i<early.cars.length;i++) {
          const a=early.cars[i],b=late.cars[i];
          assert.equal(a.id,b.id);
          same(a.matrix,b.matrix,1e-7);
          for(const j of [0,1]) same(a.bogies[j],b.bogies[j],1e-7);
        }
      }
      if (!e.id) {
        const a=net.train(train.id,arrival+1),b=net.train(train.id,arrival+4);
        assert.equal(a.phase,'reverse');
        assert.equal(a.dir,-b.dir);
        assert.equal(a.door+b.door,0);
        assert.equal(a.speed+b.speed,0);
        assert.notEqual(a.leadIndex,b.leadIndex);
      }
    }
  });

  test(label+' doors, platform side, boarding and trip lookups',()=>{
    const schedule=[[0,'arrived',0],[.65,'opening',0],[1.55,'opening',.5],
      [2.45,'open',1],[18.99,'open',1],[19,'closing',1],[20,'closing',.5],
      [21,'ready',0],[22.99,'ready',0]];
    for (const e of c.events) {
      if(!e.id) continue;
      const arrival=train.start+e.time;
      for(const [delay,phase,fraction] of schedule) {
        const t=arrival+delay;
        const v=net.train(train.id,t);
        assert.equal(v.station,e.id);
        near(v.d,e.d); near(v.speed,0);
        near(v.offset,-e.dir*TRACK);
        near(v.arrival,arrival);
        near(v.departure,arrival+23);
        assert.equal(v.dir,e.dir);
        assert.equal(v.phase,phase);
        assert.equal(v.boardable,phase==='open'&&!e.terminal);
        near(v.door,fraction);
        near(v.doors[e.dir>0?0:1],fraction);
        near(v.doors[e.dir>0?1:0],0);
        const sign=net.next(route,e.id,e.dir,t);
        assert.equal(sign.trainId,train.id);
        near(sign.distance,0); near(sign.seconds,0);
        near(sign.openAt,arrival+2.45);
        near(sign.closeAt,arrival+19);
        assert.equal(sign.boardable,v.boardable);
        const trip=net.journey(train.id,null,t);
        assert.equal(trip.station,v.next);
        near(trip.arrival,v.nextArrival);
        near(trip.departure,v.nextDeparture);
        near(trip.distance,v.distanceToNext);
        assert(trip.distance>0);
        if (!e.terminal) {
          const dest=net.journey(train.id,v.destination,t);
          assert(dest.arrival>=trip.arrival);
          if (route==='express') assert(dest.terminal);
        }
      }
      const leaving=net.train(train.id,arrival+23);
      assert.equal(leaving.station,null);
      assert.equal(leaving.phase,e.terminal?'shunt':'running');
      const imminent=net.next(route,e.id,e.dir,arrival+18);
      const usable=net.next(route,e.id,e.dir,arrival+18,2);
      assert.equal(usable.trainId,imminent.following.trainId);
      near(usable.distance,imminent.following.distance);
      near(usable.arrival,arrival+c.headway);
      assert(usable.distance>0);
      assert.equal(net.next(route,e.id,e.dir,arrival+23).trainId,usable.trainId);
      assert.equal(net.next(route,e.id,e.dir,arrival,17),null);
    }
  });

  test(label+' arbitrary seeks, negative times, time warp and repeating service',()=>{
    const out={};
    assert(75<=c.headway && c.headway<=150);
    for (const t of [77,0,-11,222.3,9990.333,-1213131.75,888888.756,8,7,42.222]) {
      const v=net.train(train.id,t);
      const then=net.train(train.id,t+c.period,out);
      near(v.odometer+c.total,then.odometer);
      near(v.meters+c.meters,then.meters);
      near(v.speed,then.speed);
      assert.equal(v.station,then.station);
      for(let i=0;i<v.cars.length;i++) same(v.cars[i].matrix,then.cars[i].matrix);
      const future=net.journey(train.id,null,t);
      const arrived=net.train(train.id,future.arrival,out);
      assert.equal(arrived.station,future.station);
      near(arrived.odometer-v.odometer,future.distance);
      const again=net.train(train.id,t,out);
      assert.deepEqual(again,v);
      for (const e of c.events) {
        if(!e.id) continue;
        const call=net.next(route,e.id,e.dir,t);
        assert(call.departure>t);
        near(call.following.arrival-call.arrival,c.headway);
        for (const stop of [call,call.following]) {
          const at=net.train(stop.trainId,stop.arrival), now=net.train(stop.trainId,t);
          assert.equal(at.station,e.id);
          assert.equal(at.dir,e.dir);
          near(stop.distance,at.odometer-now.odometer);
        }
      }
    }
  });
}

test('two running directions at each stop, with deterministic complete-car selection',()=>{
  assert.equal(new Set(net.ids).size,net.ids.length);
  for (const line of Object.values(net.lines)) for(const s of line.stations)
    for (const d of [-1,1]) assert(net.next(line.route,s.id,d,0));
  assert.equal(net.next('express','tamarind',1,0),null);
  const eye=new Vector3(0,54,0);
  const rev=net.ids.at(-1);
  for (const budget of [96,48,12,8,5,3,2,0,200]) {
    const t=81.2+budget;
    const cars=net.update(t,eye,{pinned:rev,maxCars:budget});
    assert(cars.length<=Math.min(budget,96));
    if (budget>=3) assert.equal(cars[0].trainId,rev);
    assert.equal(new Set(cars.map(c=>c.id)).size,cars.length);
    let count=0;
    for (const state of net.states) {
      if (!state.visible) { assert.equal(state.cars,null); continue; }
      const solo=net.train(state.id,t), n=state.line==='local'?3:5;
      assert.equal(state.cars.length,n);
      const first=cars.indexOf(state.cars[0]);
      assert(first>=0);
      for(let i=0;i<n;i++) {
        const car=cars[first+i];
        assert.equal(car.index,i);
        assert.equal(car.trainId,state.id);
        assert.equal(car.end,!i?-1:i===n-1?1:0);
        same(car.matrix,solo.cars[i].matrix);
        basis(car.matrix);
      }
      count+=n;
    }
    assert.equal(count,cars.length);
  }
  const first=net.update(411.34,eye).map(c=>c.id);
  net.update(-1e4,new Vector3(66,43,200));
  assert.deepEqual(net.update(411.34,{position:eye}).map(c=>c.id),first);
});

test('arrival and departure queries agree at wall-clock precision',()=>{
  for (const t of [-1e10,-1.8e9,1e8,1.8e9,1e10]) {
    for (const c of net.circuits) for (const e of c.events) {
      if (!e.id) continue;
      const at=clock=>net.next(c.line.route,e.id,e.dir,clock);
      const call=at(t);
      const train=clock=>net.train(call.trainId,clock);
      assert.equal(train(call.arrival).station,e.id);
      assert.equal(train(call.openAt).phase,'open');
      assert.equal(train(call.closeAt).phase,'closing');
      assert.equal(train(call.departure).station,null);
      assert.equal(at(call.departure).trainId,call.following.trainId);
      assert.equal(at(call.arrival).trainId,call.trainId);
      assert(net.journey(call.trainId,e.id,call.arrival).arrival>call.arrival);
    }
  }
});
