import {Y} from '../base/space.js';
import {leaf,material,group,painted} from '../base/form.js';
import {line,disk,flower,arrow,label,plaque} from '../quay/wayfinding.js';
import {expressRoute} from '../flotilla/navigation.js';
import {COURT} from '../quay/address.js';
import {deck,half,both} from './plan.js';
import {hang} from './shelter.js';

const paperWhite='#efe9d4', field='#203f46', enamel='#245c80', gold='#e0a761',ink='#19373c';
function reed(g,x,y,width,col=paperWhite){
  g.save();g.translate(x,y);g.scale(width/100,width/100);g.fillStyle=col;
  g.beginPath();g.moveTo(-47,3);g.lineTo(48,1);g.lineTo(27,22);g.lineTo(-32,22);g.fill();
  line(g,col,6,-29,-2,-19,-25,19,-25,35,0);
  line(g,col,6,-6,-23,-6,2,12,2,12,-23);
  line(g,col,6,-29,-33,22,-33);
  for(let i=-1;i<=1;i++){
    g.beginPath();g.strokeStyle=col;g.lineWidth=5;
    g.moveTo(30*i-15,33);
    g.bezierCurveTo(30*i+6,23,30*i-6,43,30*i+15,33);g.stroke();
  }
  g.restore();
}
// The local chart is taken from the same survey and sailed track as the
// boat. North is the dawn hub. Stationing is in metres at valley datum.
function chart(app){
  const {river}=app.land.survey;
  const {nodes,length}=expressRoute(river);
  return (g,w,h)=>{
    g.save();g.scale(w/840,h/1450);
    g.fillStyle=paperWhite;g.fillRect(0,0,840,1450);
    label(g,'Reed Line',43,92,75,ink,'left',590,'Newsreader');
    label(g,'T A M A R I N D    /    0 2',794,81,22,enamel,'right',706);
    line(g,ink,3,42,117,798,117);
    const at=(s,z)=>[262+.663*s,416+.663*z];
    g.save();g.beginPath();g.rect(42,143,756,1014);g.clip();
    g.fillStyle='#d9d5b7';g.fillRect(0,0,840,1170);
    // Draw the waterway and the two actual navigated crossings.
    const shore=river.slice(884,1027);
    for(let i=1;i<shore.length;i++){
      const [s,z,r]=shore[i];
      g.lineCap='round';
      line(g,'#8bb6bf',r*1.326,...at(...shore[i-1]),...at(s,z));
    }
    g.lineCap='butt';
    for(const [s,z,x,y] of [[82.667,-350,82.667,-132],[143.1,52.54,462,-6.1]]){
      line(g,ink,12,...at(s,z),...at(x,y));
      line(g,paperWhite,7,...at(s,z),...at(x,y));
    }
    g.beginPath();g.strokeStyle='#134466';g.lineWidth=6;
    for(let i=0;i<nodes.length;i+=3){
      const {s,z}=nodes[i];
      if(i===0)g.moveTo(...at(s,z));else g.lineTo(...at(s,z));
    }
    g.stroke();
    for(const fraction of [.089,.217,.37,.58,.72,.863]){
      const a=nodes[Math.floor(nodes.length*fraction)];
      arrow(g,...at(a.s,a.z),22,a.yaw,'#134466');
    }
    const [u,v]=at(13,-145.15);
    disk(g,u,v,19,ink);disk(g,u,v,13,paperWhite);disk(g,u,v,9,'#bf4327');
    line(g,ink,2,u-3,v+15,u-32,v+61,75,v+61);
    label(g,'Pier 2',73,v+109,39,ink,'left',650);
    label(g,'Spindle Bridge',336,188,23,ink);
    label(g,'East Crossing',93,482,28,ink);
    label(g,'Turning basin',208,1059,31,ink);
    label(g,'RIVER  /  04',713,823,17,enamel,'right',672);
    arrow(g,719,229,46,-half,ink);
    label(g,'Dawn',719,288,23,ink,'center',540);
    line(g,ink,5,77,1103,243,1103);
    for(const s of [77,160,243])line(g,ink,5,s,1091,s,1107);
    label(g,'250 m',260,1113,24,ink);
    g.restore();
    label(g,'Gannet',43,1238,48,ink,'left',620);
    label(g,(length/1000).toFixed(2)+' km    /    6 min 40 s',794,1235,32,ink,'right',600);
    line(g,'#899187',2,42,1262,798,1262);
    label(g,'Board at the blue light. The boat returns to this pier.',43,1317,28,ink,'left',530,'Manrope',746);
    label(g,'Please leave the folding gangway clear.',43,1362,28,ink,'left',530);
    label(g,'Q U A Y    W O R K S     ·     F E R R I E S',43,1419,17,enamel,'left',630);
    flower(g,765,1402,48,enamel);
    g.restore();
  };
}
function pylon(app,K,m,words){
  const f=deck(-2.897,-131.337,0,COURT);
  const post=f.align(group(words,'Reed Line · charter'));
  K.set(f);
  K.block(0,1.352,0,.824,2.704,.28);
  K.box(m.cinder,0,.079,0,.836,.158,.374);
  K.box(m.powder,0,1.386,0,.733,2.518,.181);
  K.box(m.ribbed,0,.337,0,.746,.419,.187,{level:2,tone:.623});
  for(const d of both){
    K.box(m.steelBlue,d*.377,1.417,0,.051,2.556,.233);
    K.box(m.champagne,d*.35,1.365,.096,.016,2.439,.016,{level:2});
    K.box(m.rail,d*.347,.174,0,.082,.119,.234,{level:2});
    for(const s of both){
      K.post(m.satin,d*.327,.169,.154*s,.022,.041,{seg:6,level:3});
      K.peg(m.rail,[d*.378,.993+s*.433,.105],[d*.378,.993+s*.433,.122],.009,{level:4,seg:8});
    }
  }
  K.box(m.steelBlue,0,2.672,.036,.836,.072,.327);
  K.box(m.lamp,0,2.632,.151,.688,.023,.048,{level:2});
  K.box(m.ochre,0,.606,.106,.682,.026,.026,{level:2,tone:.863});
  // A shallow bronze case with a replaceable printed chart below its hood.
  plaque(post,m,[0,1.245,.104],[.666,1.15],chart(app),0,{resolution:840,fullResolution:true,radius:.004,emissive:.175,plate:m.champagne});
  // The large painted numeral can rasterize differently on a new canvas.
  plaque(post,m,[0,2.225,.104],[.677,.73],(g,w,h)=>{
    g.fillStyle=enamel;g.fillRect(0,0,w,h);
    reed(g,184,189,223);
    label(g,'Ferry',657,232,108,paperWhite,'right',541);
    line(g,'#7ba0ac',3,60,336,708,336);
    label(g,'Pier',61,649,180,paperWhite,'left',526,'Newsreader');
    label(g,'2',678,701,354,paperWhite,'right',554);
  },0,{emissive:.46,plate:m.powder,retainCanvas:true});
  app.actions.add({id:'pier-chart',point:f.point(0,1.345,.12),label:'Read the river chart',
    radius:.488,reach:2.42,enabled:()=>app.user.p.z>-131.18,
    inspect:{eye:f.point(0,1.259,1.315),target:f.point(0,1.245,.114),up:Y.clone().applyQuaternion(f.q),vertical:55,horizontal:35,back:'Step back'}});
}
function blade(K,m,words){
  // Read left to right as one walks down the pier, both directions.
  const f=deck(6.327,-138.869,-half);
  const frame=f.align(group(words,'Pier directions'));
  K.set(f);
  K.box(m.powder,0,2.658,0,2.214,.42,.096,{level:1});
  hang(K,m,f,'blade');
  K.box(m.champagne,0,2.454,0,2.221,.033,.112,{level:2});
  plaque(frame,m,[0,2.67,.045],[2.153,.352],(g,w,h)=>{
    g.fillStyle=enamel;g.fillRect(0,0,w,h);
    reed(g,99,98,115);
    label(g,'Gannet',221,138,109,paperWhite,'left',618);
    line(g,'#aac2c4',2,692,38,692,166);
    label(g,'Board',777,129,78,paperWhite,'left',570);
    arrow(g,w-93,104,85,-half);
  },0,{resolution:1280,emissive:.72,plate:m.steelBlue});
  plaque(frame,m,[0,2.67,-.045],[2.153,.352],(g,w,h)=>{
    g.fillStyle=field;g.fillRect(0,0,w,h);
    flower(g,109,107,99);label(g,'Tamarind Station',232,134,81,paperWhite,'left',565);
    arrow(g,w-103,104,85,0);
  },Math.PI,{resolution:1280,emissive:.63,plate:m.steelBlue});
}
function rampArrow(K,m,words,x,main){
  const f=deck(x,-131.722,0,COURT);
  const frame=f.align(group(words,main?'Pier 2 · approach':'Step-free access'));
  K.set(f);
  K.box(m.powder,0,1.401,.081,1.479,.342,.095,{level:1});
  K.box(m.champagne,0,1.227,.081,1.491,.019,.12,{level:2});
  for(const s of both){
    // The wind load on the face runs through the two stanchions to
    // the slab. A saddle ties each one to the top channel of the guard.
    const x=s*.541;
    K.box(m.steelBlue,x,.635,.066,.078,1.252,.056,{level:1});
    K.box(m.rail,x,1.103,.003,.092,.147,.167,{level:1});
    K.box(m.oil,x,.042,.068,.104,.063,.084,{level:2});
    K.box(m.steelBlue,x,.009,.047,.189,.018,.141,{level:2});
    for(const j of both)K.post(m.rail,x+j*.071,.027,.067,.013,.022,{level:3,seg:6});
    for(const j of both)K.peg(m.satin,[x+j*.046,1.104,.021],[x+j*.053,1.104,.021],.014,{level:3,seg:6});
  }
  K.block(0,.75,.051,1.472,1.533,.198);
  plaque(frame,m,[0,1.403,.124],[1.435,.29],(g,w,h)=>{
    g.fillStyle=main?enamel:field;g.fillRect(0,0,w,h);
    if(main)reed(g,74,81,86);else flower(g,78,83,78,gold);
    label(g,main?'Pier 2':'Ramp',164,112,78,paperWhite,'left',583);
    if(!main)label(g,'40 m',w-152,99,46,paperWhite,'right',566);
    arrow(g,w-69,80,63,main?Math.PI:0);
  },0,{emissive:.44,plate:m.powder});
}

function liveBand(app,K,m,words){
  const f=deck(13,-140.309);
  K.set(f);
  const map=painted(1088,126,()=>{}),g=map.image.getContext('2d');
  const face=material(0x263936,.27,.13,{map,emissiveMap:map,emissive:0xfffae9,emissiveIntensity:1.48});
  const frame=f.align(group(words,'Departure flag'));
  K.box(m.powder,0,2.72,0,2.72,.439,.114,{level:1});
  K.box(m.ochre,0,2.93,0,2.726,.029,.123,{level:2,tone:.924});
  K.box(m.rail,0,2.522,0,2.713,.023,.131,{level:2,tone:.694});
  hang(K,m,f,'band');
  leaf(frame,face,[0,2.729,.0576],[2.589,.3]);
  let prev='';
  function update(){
    const {ride}=app.fleet;
    const minutes=Math.floor(app.time.hour*60);
    const clock=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
    const ready=ride.state==='docked',seconds=Math.ceil(ride.remaining);
    const next=ride.state==='arrived'?'Welcome back':ready?'Board now':'Returns in '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    const token=clock+next;if(token===prev)return;
    prev=token;
    g.fillStyle='#071719';g.fillRect(0,0,1088,126);
    reed(g,73,64,73,'#8fc6eb');
    label(g,'Gannet',156,88,69,'#ffe9b3','left',562);
    disk(g,479,64,11,ready?'#81d1a1':'#efb177');
    label(g,next,512,84,53,'#ebecdb','left',511,'Manrope',355);
    line(g,'#394b48',2,908,23,908,102);
    label(g,clock,1052,83,49,'#a8cfd7','right',551);
    map.needsUpdate=true;
  }
  update();
  return update;
}
export function wayfinding(app,K,words){
  const {m}=app.quay;
  pylon(app,K,m,words);
  blade(K,m,words);
  rampArrow(K,m,words,6.458,false);
  rampArrow(K,m,words,47.847,true);
  return liveBand(app,K,m,words);
}
