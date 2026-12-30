import * as T from 'three';
import {group,peg,cyl,wire,ring,ball,box as plain,boxGeo,add,quad,mobile,leaf,material,luminary} from '../base/form.js';
import {rng} from '../base/space.js';
import {paint,label,flower,line,arrow,plaque,gardenAddress,statusBand,callSwitch} from './wayfinding.js';
import {join,sides} from './finish.js';
import {stations} from '../railtime/names.js';

const half=Math.PI*.5;
// Rigid batches take their own transformed copies. Reuse the small
// source profiles instead of tessellating identical rounded edges.
const castings=new Map();
function box(parent,mat,pos,size,r,opts={}){
  if(!r)return plain(parent,mat,pos,size,r,opts);
  const key=JSON.stringify([size,r,opts]);
  let g=castings.get(key);
  if(!g)castings.set(key,g=boxGeo(size,r,opts));
  return add(parent,g,mat,pos,opts.rot,opts.name);
}
const leavesByFinish=new WeakMap();

// The two pockets of each pair stay within a fixed return. The outer leaf
// is linked only to the cabin present at its own landing.
function leaves(frame,m,z,light=1){
  const set=[];
  let patterns=leavesByFinish.get(m);
  if(!patterns)leavesByFinish.set(m,patterns=[]);
  for(const side of sides){
    const key=2*light+(side===1?1:0);
    if(patterns[key]){
      const door=patterns[key].clone();
      door.position.set(0,0,z);frame.add(door);set.push({door,side});
      continue;
    }
    const door=group(frame,'Return-folded steel leaf',[0,0,z]);
    box(door,m.sable,[0,1.151,0],[.630,2.294,.048],.0037);
    for(const k of sides){
      box(door,light?m.steel:m.fumed,[0,1.145,k*.024],[.622,2.271,.006],.002,{v:.532*(side+1)});
      // The pressure strip and two short ribs occupy the meeting stile.
      box(door,m.rail,[-.297*side,1.146,k*.027],[.026,2.263,.004],.0012);
      box(door,m.guard,[-.277*side,1.138,k*.027],[.006,2.248,.004],.0012);
      box(door,m.champagne,[0,.098,k*.027],[.576,.131,.006],.002);
      for(const i of sides)cyl(door,m.sable,[i*.261,.073,.031*k],.0041,.002,14,undefined,[half,0,0]);
    }
    box(door,m.seal,[-.315*side,1.151,0],[.0036,2.277,.055]);
    join(door);mobile(door);patterns[key]=door;set.push({door,side});
  }
  return a=>{for(const {door,side} of set)door.position.x=(.3167+.629*a)*side};
}

function sill(root,m,z,side=1){
  box(root,m.metal,[0,-.019,z],[1.477,.036,.173],.002);
  for(let i=0;i<8;i++)box(root,i===2?m.seal:m.rail,[0,-.003,(i-3.5)*.022*side+z],[1.391,.008,.0175],.001,{swap:true});
}
function station(m,root,motor,index,titles,levels,keep=false,place){
  const fixed=group(root,'Access portal',[0,motor.stops[index],0]);
  const door=leaves(fixed,m,.0108);
  const display=statusBand(fixed,m,[0,2.488,-.129],motor,{rot:Math.PI,target:index,titles,levels});
  const signal=callSwitch(fixed,m,[-.886,1.158,-.146],Math.PI,1-index*2);
  for(const side of sides){
    const a=side;
    box(fixed,m.limestone,[side*1.114,1.462,-.072],[.924,2.928,.113],.004,{u:1.73*side});
    box(fixed,m.sable,[side*1.101,1.422,.0695],[.916,2.938,.032],.005);
    box(fixed,m.rail,[side*.641,1.15,-.073],[.043,2.31,.125],.003);
    box(fixed,m.champagne,[side*.679,1.153,-.135],[.036,2.307,.016],.002);
    box(fixed,m.powder,[side*1.489,1.516,.023],[.152,3.042,.417],.008);
    box(fixed,m.cinder,[side*1.085,.073,-.132],[.767,.144,.026],.003);
    for(let i=0;i<5;i++){
      box(fixed,m.walnut,[side*(1.211+.052*i),1.544,-.139],[.033,2.797,.027],.003,{u:.49*i,v:.61*i});
    }
    for(const h of [.19,2.841])cyl(fixed,m.rail,[side*1.491,h,-.188],.0091,.008,6,undefined,[half,0,0]);
  }
  box(fixed,m.limestone,[0,2.624,-.041],[1.334,.645,.172],.003);
  box(fixed,m.rail,[0,2.311,-.062],[1.334,.036,.164],.002);
  box(fixed,m.walnut,[0,2.83,-.141],[2.227,.195,.039],.005,{swap:true});
  box(fixed,m.lamp,[0,2.733,-.142],[2.159,.017,.019],.003);
  sill(fixed,m,-.016);
  gardenAddress(fixed,m,[.942,1.698,-.142],levels[index],titles[index],Math.PI,place);
  plaque(fixed,m,[.944,1.29,-.139],[.342,.173],(g,w,h)=>{
    g.fillStyle=paint.enamel;g.fillRect(0,0,w,h);
    arrow(g,110,h*.5,87,index===1?half:-half,paint.brass);
    label(g,titles[1-index],226,h*.452,64,paint.ivory,'left',548,'Manrope',463);
    label(g,'Level   '+levels[1-index],226,h*.71,42,paint.brass);
  },Math.PI,{thick:.019,resolution:512,emissive:.18,plate:m.champagne});
  if(!keep)join(fixed);
  return {fixed,update(){
    door(motor.dock===index?motor.gap:0);
    signal(motor.target===index&&(motor.busy||motor.phase==='opening'));display();
  }};
}

// Only the guides and cable extensions depend on the stop heights.
// Share immutable rigid batches, keeping the changing transforms and
// per-lift material decoration separate from their original assembly.
const drives=new WeakMap();
function drive(m){
  if(drives.has(m))return drives.get(m).map(part=>part.clone());
  const ballast=group(null,'Counterweight');
  box(ballast,m.sable,[-1.425,0,1.818],[.144,2.899,.91],.007);
  for(let i=0;i<15;i++)box(ballast,m.concrete,[-1.425,-1.221+i*.174,1.818],[.161,.167,.849],.003);
  for(const side of sides)box(ballast,m.ochre,[-1.425,0,1.818+side*.408],[.191,2.98,.047]);
  // Steel ropes share a suspension plate at the balance point of the car.
  // A pair of deflectors below the housing leads them back to the weight.
  const rope=group(null,'Hoist cables'),returning=group(null,'Return cables');
  for(let i=0;i<6;i++){
    const dz=(i-2.5)*.029;
    cyl(rope,m.seal,[0,.5,1.321+dz],.0101,1,10);
    cyl(returning,m.seal,[-1.425,.5,1.817+dz],.0101,1,10);
  }
  const machinery=group(null,'Drive and transfer sheaves');
  box(machinery,m.powder,[.55,0,.881],[.453,.454,.781],.035);
  for(const [x,z] of [[.224,1.32],[-1.188,1.817]]){
    cyl(machinery,m.steelBlue,[x,0,z],.234,.33,32,undefined,[half,0,0]);
    for(let i=0;i<6;i++)ring(machinery,m.seal,[x,0,z+(i-2.5)*.029],.222,.015,[0,0,0]);
    cyl(machinery,m.sable,[x,0,z],.057,.563,20,undefined,[half,0,0]);
  }
  box(machinery,m.rail,[-.474,.004,1.575],[.355,.656,1.103],.017);
  join(machinery);join(rope);join(returning);join(ballast);
  const parts=[ballast,rope,returning,machinery];
  drives.set(m,parts.map(part=>part.clone()));
  return parts;
}

function service(root,m,motor){
  const [a,b]=motor.stops,h=b-a,mid=(a+b)*.5;
  const posts=group(root,'Type 6 · external guide tower');
  // The plot above the plant deck is high enough to hide a buffer beyond
  // each landing, the return drum, the ropes and the driven counterweight.
  const head=b+4.31;
  const pit=a-1.19;
  const ym=(pit+head)/2,len=head-pit;
  const pieces=Math.ceil((head-pit)/3.42);
  for(const side of sides){
    for(const z of [.09,2.655]){
      box(posts,m.powder,[side*1.505,ym,z],[.146,len,.174],.009);
      box(posts,m.steelBlue,[side*1.502,ym,z+.087],[.199,len,.032],.006);
    }
    // T-section guide and milled face on each surface of the car.
    box(posts,m.rubber,[side*1.446,ym,1.134],[.034,len,.193]);
    box(posts,m.rail,[side*1.399,ym,1.134],[.061,len,.028]);
    box(posts,m.metal,[side*1.52,ym,1.134],[.093,len,.167]);
    for(let i=0;i<=pieces;i++){
      const y=pit+len*i/pieces;
      box(posts,m.powder,[side*1.471,y,1.356],[.106,.142,2.474]);
      box(posts,m.rail,[side*1.53,y+.032,1.353],[.03,.063,2.477]);
      box(posts,m.steelBlue,[side*1.54,y,1.134],[.166,.301,.277],.005);
      for(const sign of sides)cyl(posts,m.rail,[side*1.631,y+sign*.111,1.134],.021,.022,6,undefined,[0,0,half]);
    }
  }
  // Inner firewall clad in ribbed oxide panels between the access portals.
  box(posts,m.ribbed,[0,mid+1.455,-.048],[2.957,h-2.915,.178],.007);
  box(posts,m.sable,[0,mid+1.463,.071],[2.8,h-2.93,.041]);
  for(let i=0;i<=pieces;i++){
    const y=pit+i*len/pieces;
    box(posts,m.steelBlue,[0,y,2.663],[2.97,.082,.073]);
    box(posts,m.champagne,[0,y+.041,2.654],[2.884,.009,.083]);
    for(const side of sides)box(posts,m.powder,[side*1.441,y,2.631],[.209,.249,.154]);
  }
  // Single sheets for each bank of wind guards, split by a row of shims.
  for(const side of sides)quad(posts,m.glass,[side*1.526,ym,1.324],[2.475,len],[0,half,0]);
  quad(posts,m.glass,[0,ym,2.673],[2.90,len]);
  box(posts,m.rail,[0,head,1.346],[3.294,.253,3.083],.019);
  box(posts,m.concrete,[0,pit,1.349],[3.296,.463,3.077],.022);
  box(posts,m.sable,[0,b+3.27,.021],[2.922,.897,.233]);
  box(posts,m.metal,[0,b+3.26,1.394],[2.95,.145,2.542]);
  box(posts,m.ribbed,[0,b+3.79,2.686],[2.975,.979,.094],.006);
  for(const side of sides)box(posts,m.ribbed,[side*1.511,b+3.789,1.402],[.107,.982,2.48],.007);
  join(posts);
  const [ballast,rope,returning,machinery]=drive(m);
  machinery.position.y=b+3.741;
  root.add(ballast,rope,returning,machinery);
  function update(){
    ballast.position.y=b-motor.h+a+1.011;
    rope.position.y=motor.h+2.712;rope.scale.y=machinery.position.y-rope.position.y;
    returning.position.y=ballast.position.y+1.45;returning.scale.y=machinery.position.y-returning.position.y;
  }
  update();return {posts,ballast,rope,returning,machinery,update};
}

// The casting is shared by residential and station cabins. Set the
// destination lettering from the same names as the landing indicators.
function cabinPlate(cab,m,titles,place){
  const name=place?Object.values(stations).find(v=>v.toUpperCase()===place)||place:stations.tamarind;
  const route=(titles[1]+'   /   '+titles[0]).toUpperCase();
  const maker=place?'GARDEN LIFTS    /    TYPE 6':'GARDEN LIFTS    /    61–29B';
  // The 768 px design becomes a 512 px texture on touch. The smallest
  // lettering still has a 20 px em after that reduction.
  plaque(cab,m,[.883,1.632,.239],[.294,.374],g=>{
    g.fillStyle=paint.enamel;g.fillRect(0,0,768,977);
    flower(g,384,149,134);
    g.font='517 116px Newsreader, sans-serif';
    const size=Math.min(116,Math.floor(116*640/g.measureText(name).width));
    label(g,name,384,323+.343*size,size,paint.ivory,'center',517,'Newsreader');
    line(g,paint.brass,3,76,413,692,413);
    label(g,route,384,529,53,paint.chalk,'center',642,'Manrope',638);
    label(g,'20  persons    ·    1 600 kg',384,624,40,paint.ivory,'center');
    label(g,'In case of fire, use the stairs.',384,715,38,paint.ivory,'center',437);
    label(g,maker,384,888,30,paint.brass,'center');
  },0,{resolution:768,plate:m.champagne,emissive:.149});
}

function car(root,m,motor,levels,titles,keep=false,place){
  const h=2.571;
  const cab=group(root,'Passenger cabin');
  const door=leaves(cab,m,.124,0);
  sill(cab,m,.159,-1);
  const display=statusBand(cab,m,[0,2.415,.227],motor,{levels,titles});
  const call=callSwitch(cab,m,[-.871,1.158,.246],0);
  const light=luminary(0xffe0b3,2.88,0xfcf2e1);
  light.userData.bakePower=1.71;
  // Terrazzo rides in a shallow tray. Anti-slip channels and the cabin sill
  // are separate from the fixed sill, with a 9 mm movement joint.
  box(cab,m.sable,[0,-.104,1.317],[2.621,.194,2.431],.015);
  box(cab,m.tread,[0,-.018,1.33],[2.461,.036,2.308],.002);
  for(const y of [-.168,2.64]){
    for(const z of [.41,1.378,2.31])box(cab,m.powder,[0,y,z],[2.768,.129,.163],.003);
    for(const side of sides)box(cab,m.steelBlue,[side*1.311,y,1.37],[.083,.155,2.357],.004);
  }
  box(cab,m.sable,[0,2.699,1.32],[.381,.131,.512],.012);
  box(cab,m.powder,[0,2.592,1.318],[2.604,.114,2.433],.009);
  box(cab,m.ash,[0,2.531,1.322],[2.358,.028,2.282],.006,{swap:true});
  box(cab,m.champagne,[0,2.506,1.369],[1.463,.036,1.566],.01);
  box(cab,light,[0,2.486,1.369],[1.427,.022,1.529],.009);
  box(cab,m.cinder,[0,.001,1.358],[1.995,.003,1.84],.001);
  for(const side of sides){
    box(cab,m.steelBlue,[side*1.253,h*.5,1.134],[.099,2.578,.186],.008);
    for(const y of [-.112,2.651])box(cab,m.rail,[side*1.351,y,1.134],[.11,.187,.109],.006);
    for(const z of [.243,2.449]){
      box(cab,m.powder,[side*1.203,h*.5,z],[.166,2.568,.151],.007);
      box(cab,m.champagne,[side*1.139,h*.5,z],[.047,2.559,.163],.004);
    }
    for(const y of [.115,2.466]){
      box(cab,m.steelBlue,[side*1.208,y,1.339],[.084,.185,2.198],.005);
      box(cab,m.walnut,[side*1.169,y,1.336],[.029,.176,2.191],.003,{swap:true});
      box(cab,m.powder,[side*1.19,y<1?.211:2.36,1.294],[.061,.027,2.246],.002);
    }
    box(cab,m.rail,[side*1.159,.061,1.311],[.014,.107,2.129],.002);
    box(cab,m.champagne,[side*1.082,.0013,1.322],[.01,.003,2.152]);
    for(let i=0;i<7;i++)box(cab,m.oil,[side*.882,2.502,.681+.035*i],[.188,.021,.015],.002);
    box(cab,m.dark,[side*.917,1.158,.196],[.59,2.304,.053],.005);
    box(cab,m.ash,[side*.917,1.164,.22],[.515,2.264,.026],.004,{u:.24*side+.28,v:.371});
    box(cab,m.champagne,[side*.643,1.151,.202],[.047,2.309,.072],.003);
    box(cab,m.steel,[side*.961,.096,.237],[.495,.171,.009],.002);
    box(cab,m.champagne,[side*1.166,h/2,1.134],[.021,2.502,.127],.003);
    box(cab,m.seal,[side*1.176,h/2,1.134],[.039,2.522,.15],.003);
    box(cab,m.lamp,[side*1.151,h/2,1.134],[.007,2.478,.019],.0016);
    const pane=quad(cab,m.glass,[side*1.204,1.286,1.361],[2.22,2.249],[0,half,0]);
    pane.renderOrder=1;
    for(const z of [.417,1.133,2.236]){
      cyl(cab,m.champagne,[side*1.117,.881,z],.018,.11,20,undefined,[0,0,half]);
      cyl(cab,m.rail,[side*1.183,.881,z],.039,.018,32,undefined,[0,0,half]);
    }
    peg(cab,m.walnut,[side*1.065,.91,.421],[side*1.065,.91,2.23],.034,28);
    for(const z of [.419,2.236])cyl(cab,m.brass,[side*1.065,.91,z],.034,.026,24,undefined,[half,0,0]);
  }
  for(const y of [.106,2.459]){
    box(cab,m.powder,[0,y,2.452],[2.419,.173,.094],.004);
    box(cab,m.walnut,[0,y,2.399],[2.372,.159,.028],.003,{swap:true});
    box(cab,m.rail,[0,y<1?.202:2.36,2.44],[2.313,.031,.094],.004);
  }
  box(cab,m.rail,[0,.053,2.377],[2.352,.079,.015],.0016);
  box(cab,m.walnut,[0,2.405,.187],[2.323,.211,.084],.004,{swap:true});
  box(cab,m.rail,[0,2.304,.182],[2.315,.032,.11],.002);
  for(const x of [-1.039,0,1.039]){
    const angle=half;
    cyl(cab,m.champagne,[x,.886,2.374],.019,.14,28,undefined,[angle,0,0]);
    cyl(cab,m.satin,[x,.886,2.425],.041,.021,32,undefined,[angle,0,0]);
  }
  peg(cab,m.walnut,[-1.055,.916,2.304],[1.055,.916,2.304],.039,32);
  for(const d of sides)cyl(cab,m.brass,[d*1.069,.916,2.304],.039,.038,36,undefined,[0,0,half]);
  quad(cab,m.glass,[0,1.289,2.455],[2.279,2.213]).renderOrder=1;
  cabinPlate(cab,m,titles,place);
  if(!keep)join(cab);
  const update=()=>{
    cab.position.y=motor.h;
    door(motor.gap);display();call(motor.phase==='closing'||motor.phase==='locking'||motor.phase==='moving',motor.from===1?-1:1);
  };
  update();
  return {cab,update};
}

export function cabins(parent,m,motor,options={}){
  const {titles=['Quay','Gallery 17'],levels=['G','17']}=options;
  const shaft=group(parent,'Duplex express');
  const plant=service(shaft,m,motor);
  const stops=[0,1].map(i=>station(m,shaft,motor,i,titles,levels,options.keep&&i===1,options.place));
  const moving=car(shaft,m,motor,levels,titles,options.keep,options.place);
  const update=()=>{
    plant.update();moving.update();
    for(const s of stops)s.update();
  };
  return {group:shaft,stops,plant,moving,update};
}
