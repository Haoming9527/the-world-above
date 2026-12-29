import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion,Matrix4} from 'three';
import {readFileSync} from 'node:fs';
import {createRailTime,TRACK} from '../src/railtime/index.js';
import {landing,edge,sides,level} from '../src/stations/axis.js';
import {portalsFor,SHOE} from '../src/stations/platform.js';
import {onCar} from '../src/mobility/carriage.js';
import {toSHZ} from '../src/base/space.js';

const data=Object.fromEntries(['rim','express'].map(r=>[r,JSON.parse(readFileSync(new URL('../public/network/'+r+'.json',import.meta.url)))]));
const rail=createRailTime(data);
const stations=Object.values(rail.lines).flatMap(line=>line.stations.map(stop=>landing(line,stop)));
const stats={};
const limit=(label,x,threshold,info)=>{
  if(!(x<=threshold))assert.fail([label,x,info].join(' '));
  if(!(label in stats)||stats[label]<x)stats[label]=x;
};
test('All 15 stops follow the moving rail frames and the footprint remains traversable',()=>{
  let samples=0;
  const local=new Vector3();
  for(const st of stations)for(const side of sides){
    const ports=portalsFor(st);
    const call=rail.next(st.route,st.key,-side,64.812);
    const service=rail.train(call.trainId,call.openAt+2);
    assert.equal(service.station,st.key);
    assert.equal(service.terminal,st.terminating(side));
    assert.equal(service.door,1);
    assert.equal(service.boardable,!service.terminal);
    for(let i=0;i<=230;i++)for(const X of [3.65,4.17,5.238,7.67,8.51]){
      const T=(i/115-1)*st.half;
      const p=st.bearing(side*X,T);
      limit('deck vertical error',Math.abs(p.y-st.H),.026,st.id+' '+T);
      st.inverse(p.x,p.z,local);
      limit('plan error',Math.hypot(local.x-side*X,local.z-T),.072,st.id+' '+T);
      samples++;
    }
    for(const port of ports){
      const m=service.cars[port.i].matrix;
      const q=new Vector3(1.45*side,level,port.sign*4.25).applyMatrix4(m);
      const doorway=st.at(port.t).mat.invert();
      q.applyMatrix4(doorway);
      limit('sill height difference',Math.abs(q.y),.015,st.id);
      limit('lateral clearance error',Math.abs(q.x-side*(TRACK+1.45)),.012,st.id);
      limit('doorway longitudinal error',Math.abs(q.z),.076,st.id);
      assert.ok(SHOE-.75-.081-Math.abs(q.z)>.0);
    }
  }
  assert.equal(stations.length,15);
  console.info(samples,'positions examined',stats);
});
test('Aisle stays continuous when stepping across the inter-car bellows in either direction',()=>{
  const q=new Quaternion(),point=new Vector3();
  const qa=q.clone(),pa=point.clone();
  let joints=0;
  for(const id of ['R01','L02','E03']){
    for(let t=1;t<2160;t+=1.307){
      const s=rail.train(id,t);
      for(let i=0;i<s.cars.length-1;i++){
        const z=18*(i-(s.cars.length-2)*.5);
        for(const d of [-.5,0,.5]){
          onCar(s.cars,.133,2.72,z+d-.0001,pa,qa);
          onCar(s.cars,.133,2.72,z+d+.0001,point,q);
          limit('join discontinuity',pa.distanceTo(point),.00026,id);
          limit('join angle discontinuity',qa.angleTo(q),.00010,id);
          joints++;
        }
      }
    }
  }
  console.info(joints,'floor joins',stats);
});

