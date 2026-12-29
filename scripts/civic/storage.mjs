/** Count unique emitted vertex, instance and index buffers. No renderer required. */
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {createCycles} from '../../src/cycles/index.js';
import {createRide} from '../../src/civic/ride.js';
import {createCivic,civicFootprints} from '../../src/civic/index.js';

const loader={load:()=>new T.Texture()};
const cached=file=>readFile(new URL('../../public/'+file+'/indirect.bin',import.meta.url));
const [civicOcclusion,cycleOcclusion]=await Promise.all(['civic','cycles'].map(cached));
const depot={loader,civicOcclusion,cycleOcclusion};
const m=await createCycles(depot);
const sites=Object.keys(civicFootprints).map((kind,k)=>({kind,s:k*70,z:0,load:true,vehicles:[0,1,2]}));
sites.push({kind:'rack',s:0,z:-33,vehicles:[3,4,5]});
const unique=new Map();
function account(group){
  const record=a=>{
    if(!a||unique.has(a))return;
    unique.set(a,a.array.byteLength);
  };
  group.traverse(o=>{
    if(!o.geometry)return;
    record(o.geometry.index);
    for(const a of Object.values(o.geometry.attributes))record(a);
    record(o.instanceMatrix);record(o.instanceColor);
  });
}
function subtotal(){return [...unique.values()].reduce((a,b)=>a+b,0);}
let end=0;
function report(key){
  const total=subtotal();
  console.log(key,total-end,'bytes added',total,'total');
  end=total;
}
for(let i=0;i<6;i++)account(m.bicycle(i));
account(m.rack(1));
report('Shared cycle and charging geometry');
const c=await createCivic({depot},{cycles:m,sites});
account(c.group);
report('Static urban objects and full detail pool');
for(const trike of [false,true]){
  for(let i=0;i<6;i++){
    const ride=await createRide(m,{depot,index:i,trike});
    account(ride.body);
    ride.dispose();
  }
  report(trike?'All trike variants':'All moving bicycle variants');
}
