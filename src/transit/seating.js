import * as T from 'three';
import {rng} from '../base/space.js';
import {railcar,halfPi,halves} from './form.js';

export const seating={
  express:{x:.897,rows:[.505,1.523,2.541,5.652,6.704]},
  local:{x:.934,rows:[.283,.849,1.415,1.981,2.547,5.756,6.322,6.888]}
};
export const seatHeightScale=1.065,seatAdvance=.075;
export const passengerRange=75;

function randomize(a,random){
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(random(0,i+1)),item=a[j];a[j]=a[i];a[i]=item;
  }
  return a;
}
// Allocate one block of eight resident IDs per physical carriage. The cars
// keep their numbers through a reversal or a change to the visibility list.
function address(car,token,index){
  const route=car.trainId||token;
  const n=Number(route.slice(1,3))-1;
  const k=car.index??index;
  if(n>=0&&n<22){
    if(route[0]==='E'&&k<5)return 5*n+k;
    if(route[0]==='R'&&k<3)return 110+3*n+k;
    if(route[0]==='L'&&k<3)return 176+3*n+k;
  }
  // A deterministic slot for isolated, unnumbered cars in the test fixture.
  let hash=353;
  for(let i=0;i<token.length;i++)hash=Math.imul(hash^token.charCodeAt(i),16777619);
  return (hash>>>0)%250;
}
function assignment(line,slot){
  const random=rng(0x143561+slot*127643);
  const count=Math.floor(random(2,7)),local=line==='local';
  const {x,rows}=seating[line],positions=[];
  // Keep both observation bays, their side windows and the four door
  // landings unoccupied. Seated riders face inward on the Rim Line.
  for(const s of halves)for(const t of halves)for(const row of rows){
    if(row>3)continue;
    positions.push({side:s,z:t*row,angle:local?-s*halfPi:t>0?0:Math.PI});
  }
  const styles=local?randomize([0,1,2,3,4,5,6,7],random):
    randomize([...randomize([1,3,5,7],random).slice(0,3),...randomize([0,2,4,6],random).slice(0,3)],random);
  const used=[];
  for(const seat of randomize(positions,random)){
    if(used.length===count)break;
    // Leave a place between neighbours on transverse benches and avoid
    // two pairs of feet in the same section of the aisle.
    if(local&&used.some(p=>Math.abs(p.z-seat.z)<(p.side===seat.side?.57:.05)))continue;
    used.push(seat);
  }
  return used.map(({angle,side,z},i)=>{
    const attachment=new T.Matrix4().makeRotationY(angle);
    attachment.setPosition(side*x,railcar.floor,z);
    attachment.multiply(new T.Matrix4().makeTranslation(0,0,seatAdvance));
    attachment.scale(new T.Vector3(1,seatHeightScale,1));
    return {attachment,record:{id:1000+slot*8+styles[i],matrix:new T.Matrix4(),seat:1,walk:0,travel:0}};
  });
}
export function riderList(){
  const passengers=[],book=new Map(),ids=new Set();
  function reset(){passengers.length=0}
  function add(car,index){
    const token=car.id||((car.trainId||car.line||'express')+'-'+((car.index??index)+1));
    let entries=book.get(token);
    if(!entries){
      let slot=address(car,String(token),index);
      if(ids.size>=250)return;
      while(ids.has(slot))slot=(slot+1)%250;
      ids.add(slot);
      entries=assignment(car.line==='local'?'local':'express',slot);
      book.set(token,entries);
    }
    for(const {attachment,record} of entries){
      record.matrix.multiplyMatrices(car.matrix,attachment);
      record.bore=T.MathUtils.clamp(car.bore||0,0,1);
      passengers.push(record);
    }
  }
  function dispose(){reset();book.clear();ids.clear()}
  return {passengers,reset,add,dispose};
}
