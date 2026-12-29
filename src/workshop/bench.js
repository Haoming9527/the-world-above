import * as T from 'three';
import {add,group} from '../base/form.js';
import {B,C,P,Q,R,W,bar,plate,lathe,patch,inkUV,H,PI,AX,AZ,flat,signs,move} from './supply.js';
import {benchTop} from './joinery.js';

export function can(parent,p,pos,style=0,angle=0){
  const g=group(parent,'Lubricant',pos,angle);
  const body=[p.indigo,p.oxide,p.teal,p.deep][style];
  C(g,body,[0,.046,0],.031,.089,20);
  C(g,p.iron,[0,.002,0],.032,.004,20);
  C(g,p.steel,[0,.090,0],.032,.004,20);
  C(g,p.nickel,[0,.094,0],.026,.006,18,null,.021);
  C(g,p.ink,[0,.103,0],.012,.015,14);
  if(style===1||style===2){
    C(g,p.cream,[0,.127,0],.009,.035,12,null,.0026);
    C(g,p.honey,[0,.146,0],.004,.012,10);
  }else{
    C(g,p.oxide,[0,.107,0],.013,.012,12);
  }
  patch(g,{mat:p.paper},14,2,(u,v)=>{
    const a=2.545*(u-.5);
    return [.03113*Math.sin(a),.013+v*.067,.03113*Math.cos(a),...inkUV('tin'+style,u,v)];
  });
  return g;
}

function magneticDish(parent,p,x,z,style){
  const g=group(parent,'Magnetic pan',[x,0,z],style*.71);
  C(g,p.rubber,[0,.003,0],.058,.006,18);
  C(g,p.iron,[0,.007,0],.067,.004,20);
  lathe(g,p.nickel,[0,0,0],[[.063,.005],[.068,.006],[.074,.021],[.076,.023],
    [.076,.026],[.072,.026],[.070,.019],[.065,.009]],24);
  for(let i=0;i<7;i++){
    const pos=[.047*Math.cos(i*1.98),.014,.046*Math.sin(i*1.98)];
    if(i%2){
      C(g,p.steel,pos,.0093,.009,6);
      C(g,p.shadow,move(pos,0,.0046),.005,.0013,8);
    }else{
      const branch=group(g,'Shoulder bolt',pos,-1.98*i-H);
      C(branch,p.dark,[-.01,0,0],.004,.029,7,AX);
      C(branch,p.gold,[.004,0,0],.006,.007,6,AX);
    }
  }
  C(g,p.iron,[0,.017,0],.018,.016,14);
  C(g,p.shadow,[0,.025,0],.009,.0008,11);
}

// A folded shop rag. The pinched upper layer crosses the edge of the lower
// one, and both hems return to rest on the work surface.
function linen(parent,p,pos,angle=0){
  const g=group(parent,'Cotton wipe',pos,angle);
  B(g,p.linen,[0,.006,0],[.262,.012,.195],.005);
  B(g,p.canvas,[.007,.016,-.005],[.255,.011,.174],.005,{rot:[0,.093,0]});
  patch(g,p.canvas,16,12,(u,v)=>{
    const edge=Math.min(1,Math.min(u,1-u,v,1-v)*10);
    const y=.010+.0123*edge+
      edge*(.009+.006*Math.sin(u*23.6+v*4.21)+.004*Math.cos(18*v-3*u));
    return [(u-.5)*.291+.016*Math.cos(v*3.05),y,(.5-v)*.212+.008*Math.sin(11*u),u*.295,v*.218];
  });
}

function cutter(g,p,pos,angle){
  const n=group(g,'Lever and tooth',pos,angle);
  B(n,p.blue,[0,.007,0],[.133,.014,.018],.004);
  bar(n,p.blue,[-.065,.007,0],[-.082,.011,0],.013,.018,.003);
  B(n,p.iron,[.070,.007,0],[.025,.008,.018],.002);
  B(n,p.oxide,[-.055,.015,0],[.008,.003,.015]);
  C(n,p.shadow,[-.058,.016,0],.003,.001,8);
}

function caliper(g,p,pos,angle){
  const c=group(g,'Vernier',pos,angle);
  B(c,p.steel,[0,.005,0],[.236,.006,.017]);
  B(c,p.dark,[0,.0082,0],[.211,.0008,.004]);
  for(let i=0;i<17;i++)B(c,p.iron,[-.101+i*.012,.0086,.005],[.0007,.0006,i%5?.004:.007]);
  B(c,p.iron,[-.039,.007,0],[.049,.014,.028],.001);
  C(c,p.bronze,[-.024,.015,.002],.005,.007,9);
  for(const [x,side] of [[-.112,1],[-.043,-1]]){
    plate(c,p.nickel,[x,.006,0],[[0,0],[0,.028],[side*.009,.052],[side*.009,0],
      [side*.004,-.015],[side*-.002,-.026],[side*-.004,-.013]],.007,[H,0,0]);
  }
}

function spindle(g,p,pos) {
  const unit=group(g,'Hub shell and cones',pos);
  C(unit,p.ink,[0,.013,0],.051,.026,20);
  C(unit,p.steel,[0,.052,0],.040,.093,24);
  C(unit,p.blue,[0,.064,0],.0406,.012,24);
  C(unit,p.bronze,[0,.075,0],.0407,.0034,24);
  for(const y of [.031,.093]){
    C(unit,p.nickel,[0,y,0],.056,.006,28);
    for(let i=0;i<16;i++){
      const a=i*PI/8;
      C(unit,p.shadow,[.050*Math.cos(a),y+.003,.050*Math.sin(a)],.0022,.001,6);
    }
  }
  C(unit,p.iron,[0,.10,0],.036,.011,20);
  C(unit,p.dark,[0,.106,0],.026,.007,20);
  C(unit,p.bronze,[0,.111,0],.014,.006,12);
  C(unit,p.rubber,[0,.114,0],.008,.001,12);
  C(unit,p.steel,[-.118,.008,.033],.008,.166,12,AZ);
  C(unit,p.dark,[-.118,.009,.086],.011,.018,8,AZ);
  for(const [x,z,r] of [[-.172,-.042,.028],[-.205,.035,.022],[-.256,-.046,.019]]){
    lathe(unit,p.iron,[x,0,z],[[r*.5,.001],[r,0],[r,.015],[r*.48,.015],[r*.48,0]],16);
    R(unit,p.nickel,[x,.015,z],r*.763,.0037,flat,14,4);
  }
}

function vise(parent,p,pos){
  const g=group(parent,'Cast bench vise',pos);
  C(g,p.ink,[0,.006,0],.115,.012,24);
  C(g,p.teal,[0,.021,0],.114,.021,24,null,.097);
  C(g,p.iron,[0,.034,0],.091,.009,24);
  C(g,p.indigo,[0,.053,0],.087,.034,22,null,.074);
  for(const s of signs){
    B(g,p.teal,[s*.114,.014,0],[.069,.027,.051],.005);
    C(g,p.nickel,[s*.129,.026,0],.012,.005,10);
    C(g,p.dark,[s*.129,.033,0],.009,.009,6);
  }
  B(g,p.teal,[0,.107,-.014],[.122,.11,.255],.014);
  B(g,p.iron,[0,.16,-.102],[.125,.019,.078],.0025);
  B(g,p.ink,[0,.109,.112],[.096,.074,.010],.005);
  B(g,p.nickel,[0,.107,.124],[.089,.061,.074],.004);
  for(const [z,s] of [[.063,1],[.148,-1]]){
    B(g,p.teal,[0,.145,z],[.105,.144,.058],.011);
    B(g,p.teal,[0,.191,z-s*.005],[.176,.057,.065],.008);
    B(g,p.steel,[0,.207,z+s*.029],[.169,.039,.017],.0017);
    B(g,p.dark,[0,.207,z+s*.036],[.158,.033,.005]);
    for(const x of [-.059,.059]){
      C(g,p.iron,[x,.207,z+s*.039],.006,.003,8,AZ);
      B(g,p.ink,[x,.207,z+s*.041],[.009,.001,.002]);
    }
  }
  C(g,p.ink,[0,.108,.175],.036,.026,18,AZ);
  C(g,p.nickel,[0,.108,.202],.025,.052,20,AZ);
  C(g,p.iron,[0,.108,.23],.021,.008,18,AZ);
  P(g,p.steel,[-.073,-.111,.214],[.017,.159,.214],.0077,10);
  for(const [x,y] of [[-.073,-.111],[.017,.159]]){
    C(g,p.dark,[x,y,.214],.013,.022,14,[0,0,-.322]);
  }
}

function tapes(parent,p,pos){
  const g=group(parent,'Rim tape spindle',pos);
  B(g,p.ink,[0,.008,0],[.309,.016,.161],.005);
  for(const s of signs){
    B(g,p.teal,[s*.14,.054,0],[.013,.112,.067],.005);
    C(g,p.dark,[s*.152,.089,0],.014,.011,12,AX);
  }
  C(g,p.steel,[0,.089,0],.010,.309,12,AX);
  let x=-.127;
  const rolls=[[.028,.060,p.oxide],[.041,.054,p.fog],[.028,.052,p.honey],
    [.042,.039,p.rubber],[.035,.061,p.blue],[.037,.049,p.cream]];
  for(const [w,r,s] of rolls){
    const at=[x+w*.5,.080,0];
    lathe(g,p.card,at,[[.019,-w*.5-.001],[.023,-w*.5-.001],[.023,w*.5+.001],[.019,w*.5+.001],[.019,-w*.5-.001]],16,AX);
    lathe(g,s,at,[[.02,-w*.5],[r,-w*.5],[r,w*.5],[.02,w*.5]],18,AX);
    x+=w+.006;
  }
}

export function brushCup(parent,p,pos){
  const cup=group(parent,'Acid brushes',pos);
  lathe(cup,p.iron,[0,0,0],[[.039,0],[.04,.1],[.041,.102],[.036,.102],[.036,.009]],20);
  C(cup,p.rubber,[0,.01,0],.036,.014,18);
  C(cup,p.bronze,[0,.025,0],.0402,.006,20);
  for(let i=0;i<6;i++){
    const x=.041*Math.sin(i*2.24),z=.041*Math.cos(i*2.24);
    const y=.156+i*.006;
    P(cup,i%2?p.aged:p.cream,[x*.31,.014,z*.31],[x,y,z],.004,7);
    P(cup,p.nickel,[x,y-.01,z],[x,y+.012,z],.005,8);
    P(cup,i%3?p.cork:p.umber,[x,y+.008,z],[x*1.08,y+.031,z*1.08],.005,7,.007);
  }
}

function taskLight(parent,p,pos){
  const g=group(parent,'Bench lamp',pos);
  C(g,p.ink,[0,.011,0],.073,.022,22);
  C(g,p.cream,[0,.026,0],.071,.016,22,null,.061);
  C(g,p.iron,[0,.066,0],.021,.082,16);
  const a=[0,.102,0],b=[-.116,.601,.06],c=[.264,.972,.238],d=move(c,.01,-.021,.03);
  for(const [start,end] of [[a,b],[b,c]]){
    for(const s of signs)bar(g,p.cream,move(start,s*.013),move(end,s*.013),.012,.019,.002);
  }
  for(const at of [a,b,c]){
    C(g,p.ink,at,.026,.031,14,AZ);
    C(g,p.bronze,move(at,0,0,.018),.014,.011,10,AZ);
    C(g,p.iron,move(at,0,0,.025),.006,.005,6,AZ);
  }
  W(g,p.rubber,[move(a,-.005,0,-.012),move(b,-.03,-.022,-.018),move(b,-.017,.021,-.023),
    move(c,-.012,.012,-.016),move(d,.016,0,-.029)],.004,6,14);
  W(g,p.rubber,[[0,.014,-.048],[-.073,.007,-.122],[-.097,.007,-.162],
    [-.095,-.021,-.173],[-.096,-.208,-.177]],.004,6,13);
  B(g,p.dark,[-.096,-.21,-.177],[.039,.034,.031]);
  const head=group(g,'Lamp bell',d);
  head.rotation.z=.329;head.rotation.x=.062;
  const profile=[ [.106,-.147],[.108,-.141],[.105,-.134],[.064,-.079],
    [.052,-.066],[.046,-.056],[.039,-.031],[.039,-.004],[.03,.003],[.02,.003]];
  lathe(head,p.teal,[0,0,0],profile,28);
  C(head,p.indigo,[0,.003,0],.032,.021,18);
  C(head,p.nickel,[0,-.143,0],.106,.0114,28);
  const shade=new T.CircleGeometry(.099,28);
  add(head,shade,p.lamp.mat,[0,-.149,0],[H,0,0]);
}

export function worktops({left,back},p) {
  const wheel=group(left,'Validation bench',[0,.913,0]);
  taskLight(wheel,p,[-.61,0,-.252]);
  tapes(wheel,p,[.628,0,-.155]);
  can(wheel,p,[-.792,0,.011],2);
  can(wheel,p,[-.717,0,.026],3,.21);
  brushCup(wheel,p,[-.558,0,-.093]);
  magneticDish(wheel,p,-.611,.207,1);
  cutter(wheel,p,[.644,0,.204],.282);
  cutter(wheel,p,[.627,0,.157],.097);
  linen(wheel,p,[.269,0,-.248],.04);
  const repair=group(back,'Main worktop',[0,benchTop,0]);
  vise(repair,p,[1.346,0,.232]);
  B(repair,p.rubber,[.012,.003,.123],[.896,.006,.408],.003);
  Q(repair,p.tread,[.012,.00615,.123],[.867,.388],flat);
  const mat=group(repair,'Drive service',[.01,.0062,.137]);
  spindle(mat,p,[.068,0,0]);
  caliper(mat,p,[-.269,0,.092],-.11);
  magneticDish(mat,p,.257,-.044,0);
  linen(repair,p,[.776,0,.213],-.128);
  combinationOnBench(repair,p);
  for(let i=0;i<4;i++){
    can(repair,p,[1.73+i*.093,0,-.198+.035*Math.sin(i*3.72)],i,[-.21,.33,.015,-.13][i]);
  }
  brushCup(repair,p,[1.897,0,-.078]);
  magneticDish(repair,p,1.716,.211,1);
  return {repair,wheel};
}

function combinationOnBench(g,p){
  const n=group(g,'14 mm spanner',[.75,.004,-.032],.161);
  R(n,p.steel,[.097,0,0],.012,.004,flat,16,5);
  B(n,p.nickel,[0,0,0],[.174,.007,.017]);
  plate(n,p.nickel,[0,0,0],[[-.086,.008],[-.103,.019],[-.121,.017],[-.12,.007],
    [-.1,.007],[-.1,-.007],[-.12,-.007],[-.121,-.017],[-.103,-.019],[-.086,-.008]],.008,flat);
}
