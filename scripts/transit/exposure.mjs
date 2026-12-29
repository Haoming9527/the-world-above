import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createLibrary} from '../../src/transit/library.js';
import {installTransfer} from '../../src/transit/transfer.js';
import {probeField} from '../../src/tracks/radiance.js';
import {m} from '../../src/transit/form.js';
import {boreLamp as lamp} from '../../src/transit/bore.js';

// Compare representative receiver classes in the baked cabin. The mean
// incident tunnel field omits moving direct lamps. These measurements set
// the minimum illumination for passengers while under full cover.
const {parts}=createLibrary();
installTransfer(parts,gunzipSync(readFileSync('public/transit/light.bin')));
const q=probeField(),{data,width:w,height:h,depth:d}=q.image;
function mean(a){return a.reduce((p,s)=>p+s,0)/a.length}
let field=[];
for(let y=2;y<5;y++)for(let x of [4,5,10,11])for(let i=0;i<d;i++)field.push((data[4*((i*h+y)*w+x)]/255)**2);
const site=mean(field);
const groups={};
for(const name of ['local','cab','body']){
const item=parts.find(p=>p.key===name&&!p.glass&&p.level===0);
const {position:P,normal:N,room:R,dye:C}=item.geo.attributes;
for(let i=0;i<P.count;i++){
 const y=P.getY(i),up=N.getY(i),x=P.getX(i),z=P.getZ(i);
 const finish=Object.keys(m).find(k=>m[k].rgb.every((v,j)=>v===C.array[4*i+j]));
 let key;
 if(name==='local'&&finish==='fabric'){
   if(up>.65&&y>1.54&&y<1.60)key='cushion';
   if(N.getZ(i)<-.60&&y>1.62)key='back';
 }
 if(name==='cab'){
   if((finish==='glare'||finish==='cork')&&up>.75&&y>1.71&&Math.abs(x)<.865)key='sill';
   if(z< -7.45&&finish==='register'&&N.getZ(i)>.84&&y>1.245&&y<1.498)key='vent';
   if(z< -7.45&&finish==='ash'&&N.getZ(i)>.84&&y>1.245&&y<1.54)key='case';
 }
 if(!key)continue;
 const a=[1.21,.927,.604].map((warm,j)=>.951*(lamp*warm*R.getW(i)**2*.38+R.array[4*i+j]**2/255**2*site*[.962,.967,.938][j])+.049*site*(.65+.29*up));
 (groups[key]??=[]).push(a);
}
}
const summary={};
for(const [key,values] of Object.entries(groups)){
 const component=(j,t)=>{
   const a=values.map(v=>v[j]).sort((a,b)=>a-b);
   return t===undefined?mean(a):a[Math.floor(t*a.length)];
 };
 const rgb=t=>[0,1,2].map(j=>Number(component(j,t).toFixed(4)));
 summary[key]={n:values.length,mean:rgb(),p10:rgb(.1),p50:rgb(.5),p90:rgb(.9)};
}
for(const key of ['back','cushion','case','vent','sill']){
  const group=summary[key];
  assert(group?.n>3,'Missing '+key+' receivers');
  assert(group.p50.every(v=>Number.isFinite(v)&&v>0),'No irradiance on '+key);
}
// The two independent seating surfaces should agree with the resident
// shading model to within the spread of either receiver population.
for(const [key,slope] of [['back',0],['cushion',1]]){
  const seat=summary[key];
  for(const [i,level] of [.110,.090,.065].entries()){
    const value=level*(1+.23*slope);
    assert(value>=seat.p10[i]&&value<=seat.p90[i],'Passenger light outside '+key+' range');
  }
}
q.dispose();
console.log('Mean tunnel diffuse field',site,'lamp',lamp,summary);
