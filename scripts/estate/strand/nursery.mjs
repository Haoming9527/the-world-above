import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {district,pathDistance,gateways} from '../../../src/land/estate/yards/strand/plan.js';
import {placeCourts} from '../../../src/land/estate/yards/strand/courts.js';
import {civicFootprints} from '../../../src/civic/sites.js';
import {gardensAtTheBend} from '../../../src/land/estate/yards/bend.js';
import {trees,species} from '../../../src/land/estate/trees.js';
import {edgeDepth} from '../../../src/land/estate/yards/grid.js';
import {estate} from '../../../src/land/estate/plans.js';
import {GROVE} from '../../../src/grove/index.js';
import {measure} from '../survey.mjs';
import {rng,TAU} from '../../../src/base/space.js';

const survey=measure(),plan=district(survey,false),random=rng(741601);
const stock=['pear','plane','pine','shrub'];
const here=(x,z)=>x> -306&&x<384&&z> -478&&z< -163;
const pick=(file)=>new URL('../../../'+file,import.meta.url);
const blocks=[],crowns=[],roots=[];
function box(s,z,w,d,yaw,zone,allowance=0,r=0){
 blocks.push({s,z,c:Math.cos(yaw),si:Math.sin(yaw),w,d,zone,allowance,r});
}
function line(s,z,x,y,width,kind){
 if(!here(s,z)&&!here(x,y))return;
 box(.5*(x+s),.5*(z+y),Math.hypot(x-s,y-z)+width,width,-Math.atan2(y-z,x-s),kind,.163,width*.5);
}
for(const record of plan.surface)if(record.kind<=3)blocks.push({...record,zone:'walk',allowance:.117});
for(const {x,z,w,d,a} of plan.figures)box(x,z,w,d,a,'roof',.577);
const {places,parasols,market,banks}=placeCourts(survey,plan);
function patio(frame,w,d){
 const p=frame.intrinsic(0,0,0);
 box(p.x,p.z,w,d,frame.a,'roof',.35);
}
patio(market,6.73,10.62);
for(const row of banks)patio(row.frame,row.width,row.depth);
for(const {s,z,kind,yaw} of places){
 const [w,d]=civicFootprints[kind];box(s,z,w,d,yaw,'seat',.451);
}
for(const {s,z,r} of parasols)box(s,z,2*r,2*r,0,'roof',.18,r);
for(let i=0;i<survey.homeCount;i++){
 const {x,z}=survey.home(i);
 if(survey.excludes.has(i)||!here(x,z))continue;
 const {sw,sd,yaw}=estate(survey,i);
 box(x,z,sw,sd,yaw,'roof',.487);
}
const file=readFileSync(pick('public/estate/plots.bin'));
const cuts=Buffer.from(gateways(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength)));
const n=cuts.readUInt32LE(4),pads=cuts.readUInt32LE(8),items=cuts.readUInt32LE(12);
const q=j=>cuts.readInt16LE(j)/3;
for(let i=0,j=16;i<n+pads+items;i++){
 const x=q(j),z=q(j+2);
 if(here(x,z)){
  if(i<n)line(x,z,q(j+4),q(j+6),edgeDepth[cuts[j+8]],'wall');
  else{
    const angle=cuts.readInt16LE(j+4)*Math.PI/32768;
    const roof=i<n+pads;
    const [w,d]=roof?[cuts[j+7]*.1,cuts[j+8]*.1]:Object.values(civicFootprints)[cuts[j+6]];
    box(x,z,w,d,angle,roof?'roof':'seat',.536);
  }
 }
 j+=i<n+pads?12:8;
}
const roads=readFileSync(pick('public/network/streets.bin'));
for(let j=0;j<roads.length;){
 const n=roads.readUInt16LE(j),width=roads[j+2]*.1;
 j+=4;let s,z;
 for(let i=0;i<n;i++,j+=6){
  const u=roads.readInt16LE(j)/3,v=roads.readInt16LE(j+2)/3;
  if(i)line(s,z,u,v,width+.808,'street');
  s=u;z=v;
 }
}
const ways=readFileSync(pick('public/estate/steps.bin'));
for(let i=0;i<ways.length;i+=10)
 line(ways.readInt16LE(i+2)/3,ways.readInt16LE(i+4)/3,ways.readInt16LE(i+6)/3,ways.readInt16LE(i+8)/3,ways[i+1]*.1,'path');
function root(kind,s,z,{size}){
 if(!here(s,z))return;
 crowns.push({s,z,r:GROVE[kind].radius*size,tree:kind!=='shrub'});
}
for(let i=0;i<trees.byteLength;i+=6)root(species[trees.getUint8(i+4)],trees.getInt16(i,true)/3,trees.getInt16(i+2,true)/3,{size:trees.getUint8(i+5)/159});
gardensAtTheBend({plant:root},false);

const shore=(s,z)=>s< -215?(z< -385?s+268-.00199*(z+385)**2:53-Math.hypot(s+215,z+385)):
  s>108?Math.hypot(s-108,z+42)-290:-332-z;
function add(x,z,id,size,variant=-1){
 const tree=id!==3,radius=GROVE[stock[id]].radius*size;
 const fixed=blocks.filter(p=>Math.hypot(p.s-x,p.z-z)<.5*(p.w+p.d)+radius+9.23);
 const tries=tree?73:12;
 for(let k=0;k<tries;k++){
  const turn=k*TAU*.38196601;
  const r=k*(tree?.084:.101);
  const s=Math.round((x+Math.cos(turn)*r)*3)/3,v=Math.round((z+Math.sin(turn)*r)*3)/3;
  if(shore(s,v)<(tree?8.61:6.82+radius)||Math.abs(s-82.667)<10||survey.height(s,v)<-.001)continue;
  let ok=true;
  for(const item of fixed){
    const clearance=tree?(item.zone==='roof'?radius*.879:item.zone==='wall'?.592:.791):radius*.897;
    if(pathDistance(item,s,v)<clearance+item.allowance){ok=false;break}
  }
  if(!ok)continue;
  for(const item of crowns){
   const need=tree&&item.tree?(item.r+radius)*.735:
    tree?item.r*.897+.473:item.tree?radius*.59+.318:(item.r+radius)*.647;
   if(Math.hypot(s-item.s,v-item.z)<need){ok=false;break}
  }
  if(!ok)continue;
  root(stock[id],s,v,{size});
  const row=[Math.round(s*3),Math.round(v*3),id,Math.round(size*100),variant];
  roots.push(row);
  return row;
 }
}
// Garden clusters concentrate where a route broadens, an open terrace
// needs shade or an older wall can shelter a fruit tree.
const plots=[
 [-253,-441,1,.78],[-247,-415,0,.93],[-251,-401,1,.65],[-250,-382,1,.763],
 [-238,-390,2,.697],[-235,-374,0,.983],[-228,-367,1,.783],[-223,-349,0,.859],
 [-210,-349,1,.689],[-214,-360,0,.759],[-213,-367,0,.671],[-221,-381,1,.657],
 [-194,-379,1,.84],[-190,-387,0,1.02],[-183,-399,2,.718],[-174,-397,1,.69],
 [-187,-346,0,.814],[-175,-366,0,.783],[-174,-352,1,.86],[-156,-352,1,.74],
 [-147,-357,0,.924],[-145,-375,0,.799],[-154,-367,2,.627],[-158,-385,1,.668],
 [66,-354,0,.881],[94,-355,0,.86],[105,-351,1,.763],[119,-353,1,.777],
 [157,-352,0,.853],[154,-364,1,.693],[169,-361,0,.92],[192,-346,0,.712],
 [200,-366,1,.763],[210,-345,0,.881],[215,-352,2,.69],[218,-347,0,.82],
 [225,-336,0,.689],[229,-355,1,.71],[235,-342,0,.82],[234,-315,0,.73],
 [218,-318,1,.636],[261,-307,0,.832],[269,-314,1,.731],[271,-334,0,.947],
 [274,-340,2,.625],[282,-304,0,.854],[295,-308,0,.753],[303,-295,1,.687],
 [308,-277,1,.841],[317,-285,0,.791],[311,-304,0,.815],[332,-296,1,.693],
 [253,-340,0,.758],[262,-350,0,.828],[264,-359,1,.793],[288,-363,0,.859],
 [277,-374,1,.91],[287,-332,0,.806],[298,-328,1,.684],[320,-319,0,.848]
];
const trained=new Map([[-250,3],[-210,2],[234,2]]);
const groves=plots.map(([s,z,i,size])=>add(s,z,i,Math.round(size*100)/100,trained.get(s)??-1)).filter(Boolean);
for(const [x,z,id,size] of groves){
 const n=id===0?5:8,theta=random(0,TAU);
 for(let j=0;j<n;j++){
   const a=theta+random(-1.45,1.41),r=random(.96,id===0?2.972:4.249);
   add(x/3+Math.cos(a)*r,z/3+Math.sin(a)*r,3,Math.round(random(31,106))/100);
 }
}
for(const [x,z,a,n] of [[-235,-393,-.19,9],[-229,-380,.15,8],[-207,-354,.81,11],[-184,-355,-.72,9],[-170,-360,.16,9],
  [157,-339,.29,8],[190,-359,-.91,7],[198,-344,-.37,7],[221,-344,.91,8],[276,-309,.91,13],[290,-311,-.35,11],[308,-296,.45,8]]){
 for(let j=0;j<n;j++){
  const u=j-n*.5;
  add(x+u*Math.cos(a)+random(-.39,.39),z+u*Math.sin(a)+random(-.53,.53),3,Math.round(random(41,102))/100);
 }
}
const packed=[];
for(let j=0;j<roots.length;j+=5)packed.push('  '+roots.slice(j,j+5).map(o=>o.join(',')).join(',')+',');
const target=pick('src/land/estate/yards/strand/flora.js');
const text=`// Planted stock by the river, on the same survey grid as the garden
// routes. Regenerate with scripts/estate/strand/nursery.mjs.
import {rng} from '../../../../base/space.js';
const stock=['pear','plane','pine','shrub'];
const plants=new Int16Array([
${packed.join('\n')}
]);

export function frontage(woods){
  const random=rng(574911);
  for(let i=0;i<plants.length;i+=5){
    const kind=stock[plants[i+2]];
    woods.plant(kind,plants[i]/3,plants[i+1]/3,{
      size:plants[i+3]*.01,variant:plants[i+4],
      theta:random(-Math.PI,Math.PI),shade:random(.726,1.011)
    });
  }
  return plants.length/5;
}
`;
if(process.argv.includes('--check'))assert.equal(text,readFileSync(target,'utf8'));
else writeFileSync(target,text);
console.log(groves.length,'trees,',roots.length-groves.length,'shrubs');
