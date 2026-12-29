import * as T from 'three';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRailTime} from '../../src/railtime/index.js';
import {railcar} from '../../src/transit/form.js';
import {riderList,seating,seatAdvance,seatHeightScale} from '../../src/transit/seating.js';
import {residents,posed} from './pose.mjs';

// A width scaled by +4% is the largest possible value in the crowd module.
// The padded back's front edge at its centreline is the tightest section.
const spine=[[.437,.119],[.479,.092],[.542,.081],[.597,.079],[.644,.093],[.766,.127],
  [.938,.155],[.961,.139],[.971,.132],[.999,.127],[1.077,.141],[1.117,.153],[1.142,.179]];
function clearance(y){
  for(let i=1;i<spine.length;i++){
    const [a,u]=spine[i-1],[b,v]=spine[i];
    if(y>=a&&y<=b)return u+(v-u)*(y-a)/(b-a);
  }
  return 1;
}
const header=await residents();
assert.equal(header.models.length,8);
const fit=[];
for(const [id,model] of header.models.entries()){
  let sole=1,lowest=1,highest=-1,arm=.24,knee=0,back=1,edge=0;
  for(let f=0;f<header.rest;f++){
    let thigh=5;
    posed(header,model,f,(x,y,z)=>{
      x=Math.abs(x)*1.04;y*=seatHeightScale;z+=seatAdvance;
      sole=Math.min(sole,y);knee=Math.max(knee,z);edge=Math.max(edge,x);
      if(x<.178&&z>-.177&&z<.213)thigh=Math.min(thigh,y);
      if(y>.605&&y<.68&&z>-.19&&z<.257)arm=Math.min(arm,.242-x);
      if(y>.46&&y<1.134&&x<.25)back=Math.min(back,clearance(y)+z);
    });
    lowest=Math.min(lowest,thigh);highest=Math.max(highest,thigh);
  }
  fit.push({sole,lowest,highest,arm,knee,back,edge});
  const mm=a=>Math.round(a*1e3);
  console.log(id,model.style,'mm at floor, hip min/max, arm gap, toes, back gap, width',
    [sole,lowest,highest,arm,knee,back,edge*2].map(mm));
  assert(sole>=-.002&&sole<.002,'Floating feet');
  assert(lowest>.466&&highest<.489,'Pelvis outside padding');
  assert(arm>0,'Armrest interference');
  assert(back>-.009,'Backrest interference');
  assert(knee<.68,'Insufficient leg room');
}

const read=id=>JSON.parse(readFileSync('public/network/'+id+'.json','utf8'));
const net=createRailTime({express:read('express'),rim:read('rim')});
const roster=riderList(),reference=roster.passengers;
const seen=new Map(),counts=[0,0,0,0,0];
const actorSet=new Set();
const p=new T.Vector3(),forward=new T.Vector3(),carInverse=new T.Matrix4(),local=new T.Matrix4();
const close=(a,b)=>assert(Math.abs(a-b)<.00001,[a,b]);
let doorGap=10,aisle=10;
for(const t of [13,27,89.5,277,932,1421.8]){
  const ids=t===13?net.ids:[...net.ids].reverse();
  for(const id of ids){
    const {cars}=net.train(id,t);
    for(const c of cars){
      roster.reset();roster.add(c,c.index);assert.equal(reference,roster.passengers);
      const list=roster.passengers;
      if(!seen.has(c.id)){
        assert(list.length>=2&&list.length<=6);
        counts[list.length-2]++;
        seen.set(c.id,list.map(a=>({record:a,seat:c.matrix.clone().invert().multiply(a.matrix)})));
        for(const a of list){
          assert(a.id>=1000&&a.id<3000&&!actorSet.has(a.id));actorSet.add(a.id);
        }
      }
      const seats=seen.get(c.id);
      const occupied=new Set();
      carInverse.copy(c.matrix).invert();
      for(const [i,a] of list.entries()){
        assert.equal(a,seats[i].record);assert.equal(a.walk+a.travel,0);assert.equal(a.seat,1);
        local.multiplyMatrices(carInverse,a.matrix);
        for(let j=0;j<16;j++)close(local.elements[j],seats[i].seat.elements[j]);
        const profile=fit[a.id%8];
        p.setFromMatrixPosition(local);forward.setFromMatrixColumn(local,2);
        close(p.y,railcar.floor);
        close(new T.Vector3().setFromMatrixColumn(local,1).length(),seatHeightScale);
        const plan=seating[c.line],rim=c.line==='local';
        const axis=Math.sign(rim?-p.x:p.z);
        close(rim?forward.x:forward.z,axis);
        p.addScaledVector(forward,-seatAdvance);
        close(Math.abs(p.x),plan.x);
        assert(plan.rows.some(z=>Math.abs(z-Math.abs(p.z))<1e-5));
        assert(Math.abs(p.z)<2.65,'Seat assigned in observation bay');
        const code=[Math.round(p.x*100),Math.round(p.z*100)].join('/');
        assert(!occupied.has(code),'Double-booked seat');occupied.add(code);
        const front=Math.abs(p.z)+(rim?profile.edge:profile.knee);
        doorGap=Math.min(doorGap,3.5-front);
        aisle=Math.min(aisle,Math.abs(p.x)-(rim?profile.knee:profile.edge));
      }
    }
  }
}
assert(doorGap>.23);assert(aisle>.25);
console.log('Cars',seen.size,'riders',actorSet.size,'occupancy bins 2 to 6',counts);
console.log('Minimum door clearance',doorGap,'central corridor width',2*aisle);
roster.dispose();
