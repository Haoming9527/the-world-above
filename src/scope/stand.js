import * as T from 'three';
import {add,group,wire} from '../base/form.js';
import {metric,at,roll,disc,block,rod,screw,flutes,band,gauge} from './machine.js';

const foot=497,ankle=31,hinge=1233,throat=80;
const tilt=Math.atan2(throat-foot,hinge-ankle),span=Math.hypot(hinge-ankle,throat-foot);
const radials=[Math.PI,-Math.PI/3,Math.PI/3];
const shelf=642;
const centerAt=h=>foot+(h-ankle)*Math.tan(tilt);
const innerAt=h=>centerAt(h)-19.5/Math.cos(tilt);

// Both ends of every stave are buried inside metal sockets. Place cross
// sections on either side of each socket as well as in the lit spans, so
// indirect irradiance at an occluded end never fills the entire stave.
function stave(g,m,x,w,d,yLevels,u,v){
  const r=2.2;
  const pts=[],nrm=[],uv=[],indices=[];
  let arc=0,X=0,Z=0;
  for(let k=0;k<=12;k++){
    const i=k%12,c=Math.floor(i/3),t=(c+i%3*.5)*Math.PI*.5;
    const s=Math.sin(t),z=Math.cos(t);
    const a=(w*.5-r)*(c<2?1:-1)+s*r,b=(d*.5-r)*(c===0||c===3?1:-1)+z*r;
    if(k)arc+=Math.hypot(a-X,b-Z);
    X=a;Z=b;
    for(const [j,y] of yLevels.entries()){
      const l=pts.length/3,h=l+yLevels.length;
      pts.push(.001*a,.001*y,.001*b);nrm.push(s,0,z);
      uv.push(u+arc*.001,v+y*.001);
      if(k<12&&j<yLevels.length-1)indices.push(l,h,l+1,h+1,l+1,h);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  return add(g,geo,m.heart,[x*.001,0,0],null,'Ash stile');
}

function fork(stand,m,angle,index){
  const g=group(stand,'Fork '+(index+1),[0,0,0],angle);
  const pad=at(g,'Level foot',[0,0,foot]);
  roll(pad,m.grip,[[.2,0],[24.7,0],[26,1.2],[26,5],[24,6],[24,11],[22.8,12.5],[15,12.5]],24,'Ground pad');
  roll(pad,m.gold,[[18,11],[19.6,13],[19.6,16],[17,18],[13,19],[13,26],[10,29]],22);
  disc(pad,m.oil,[0,28,0],10.2,11,18);
  // Both local end points are pivots. The slide stays centred between the
  // two upper stiles, with a millimetre of clearance on each side.
  const leg=at(g,'Splayed slide',[0,ankle,foot]);leg.rotation.x=tilt;
  disc(leg,m.brass,[0,4,0],9.2,21,16);
  block(leg,m.blue,[0,21.5,0],[31,26,35],2.3);
  stave(leg,m,0,28,32,[28,35,68,243,394,418,458,573,737,804,818],.048+.28*index,.134);
  block(leg,m.metal,[0,813,0],[29,18,34],.9);
  screw(leg,m,[0,19,17.5],[0,0,1],3.7,.21+index*.46);
  // Inlaid millimetre rule. Its long axis follows the moving timber.
  block(leg,m.gold,[0,269,16.48],[13.1,274,1.26],.49);
  gauge(leg,m,[0,269,17.19]);
  for(const y of [137,401])screw(leg,m,[0,y,17.13],[0,0,1],2.4,index*1.1+y*.007,m.brass);
  for(const sign of [-1,1]){
    const x=26*sign;
    stave(leg,m,x,22,39,[420,457,492,615,679,745,771,809,845,1003,1172,span-60,span-16],
      .021+index*.28+.064*(sign+1),.431+.051*sign);
    block(leg,m.blue,[x,span-29,0],[25,60,42],3.6);
    // Bearing sleeve transitions from squared socket to round boss.
    rod(leg,m.blue,[x-12.5,span,0],[x+12.5,span,0],20.89,24);
    rod(leg,m.oil,[sign*38,span,0],[sign*41,span,0],14,18,12.6);
    screw(leg,m,[sign*41,span,0],[sign,0,0],9,sign*1.72+index);
    screw(leg,m,[x,span-41,21],[0,0,1],3,.73*(index+sign));
  }
  rod(leg,m.satin,[-40.6,span,0],[40.6,span,0],8.1,16);
  // Full-width guide shoes encircle the rails at two heights.
  for(const y of [438,790]){
    block(leg,m.blue,[0,y,0],[79,36,43],2.2);
    block(leg,m.grip,[0,y-17.2,0],[78,3.3,42],1);
    for(const side of [-1,1])screw(leg,m,[side*26,y,21.5],[0,0,1],3.9,index*.6+side*.43,m.brass);
    if(y===438){
      const clamp=at(leg,'Travel lock',[0,y,21.3],[0,0,1]);
      disc(clamp,m.gold,[0,3,0],12,6,20);
      disc(clamp,m.metal,[0,8,0],6.8,9,14);
      flutes(clamp,m.grip,15.8,11,22,24,1.1);
      disc(clamp,m.grip,[0,16.4,0],14.7,11.4,26);
      screw(clamp,m,[0,22.1,0],[0,1,0],5,(index-1)*1.26);
    }
  }
  block(g,m.blue,[0,1240,63],[24,38,49],3.6);
  // Triangulate the spread and clamp both rails to the tray.
  const face=innerAt(shelf);
  const y=(shelf-ankle)/Math.cos(tilt)-19.5*Math.tan(tilt);
  block(leg,m.gold,[0,y,-21],[70,38,5],1.5);
  for(const side of [-1,1])
    screw(leg,m,[26*side,y,-23.5],[0,0,-1],4,.85*side,m.oil);
  block(g,m.blue,[0,shelf-9,(face+171)/2],[41,9,face-163],2);
  disc(g,m.brass,[0,shelf-2,190],5.5,26,14);
  screw(g,m,[0,shelf+11,190],[0,1,0],7.2,angle*.7);
  return [.001*foot*Math.sin(angle),.001*foot*Math.cos(angle),.043];
}

function tray(p,m){
  const g=at(p,'Spread stop and accessory tray',[0,shelf,0]);
  const shape=new T.Shape();
  const points=radials.map(a=>new T.Vector2(.241*Math.sin(a),-.241*Math.cos(a)));
  for(let j=0;j<3;j++){
    const q=points[j],a=q.clone().lerp(points[(j+2)%3],.082),b=q.clone().lerp(points[(j+1)%3],.082);
    if(!j)shape.moveTo(a.x,a.y);else shape.lineTo(a.x,a.y);
    shape.quadraticCurveTo(q.x,q.y,b.x,b.y);
  }
  shape.closePath();
  const geometry=new T.ExtrudeGeometry(shape,{depth:.010,bevelEnabled:true,bevelSegments:2,bevelSize:.0017,bevelThickness:.0017,curveSegments:8});
  geometry.clearGroups();
  add(g,geometry,m.fumed,[0,-.0029,0],[-Math.PI/2,0,0],'Spreader');
  // Three rolled rails at the long edges keep small parts on the shelf.
  for(const a of radials){
    const s=group(g,'Keeper',[0,0,0],a+Math.PI);
    block(s,m.heart,[0,12,116],[334,14,8.4],1.6,{swap:'x'});
  }
  // The front cap sits face down, protecting its finish against the timber.
  // Small opposed spring tabs release it from the lip of the shade.
  const cap=at(g,'Push-on dust cap',[22,8.8,17]);cap.rotation.y=.41;
  roll(cap,m.grip,[[.15,0],[59,0],[61,1.6],[61.5,3],[61.5,12],[60.1,13],[57,13],[57,3],[.15,3]],40);
  for(const s of [-1,1])block(cap,m.metal,[s*48,6.8,0],[11,9,30],2.1);
  disc(cap,m.blue,[0,3.2,0],22,1.2,22);
  disc(cap,m.brass,[0,4.05,0],7,.9,16);
}

function cheek(head,m,x,pivot){
  // Tapered uprights with cast radii on the outer edges. In this sketch X
  // becomes the front/back direction and extrusion depth is left/right.
  const shape=new T.Shape();
  shape.moveTo(-.034,0);shape.lineTo(-.024,.063);shape.lineTo(-.026,.120);
  shape.bezierCurveTo(-.027,.158,.027,.158,.026,.120);
  shape.lineTo(.024,.063);shape.lineTo(.034,0);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:.014,bevelSize:.002,bevelThickness:.002,bevelSegments:2,curveSegments:12});
  geo.clearGroups();geo.translate(0,0,-.007);
  add(head,geo,m.blue,metric([x,pivot-124,0]),[0,Math.PI/2,0],'Trunnion fork');
  const sign=Math.sign(x);
  const a=at(head,'Altitude bearing',[sign*61,pivot,0],[sign,0,0]);
  disc(a,m.blue,[0,11,0],29.6,22,36);
  roll(a,m.gold,[[25,20],[27.1,22],[27.1,25],[25.7,26.3],[17.1,26.3],[16,26]],32);
  disc(a,m.metal,[0,25.1,0],17,4.6,28);
  if(sign===1){
    disc(a,m.blue,[0,31,0],20,10.4,24);
    screw(a,m,[0,36.2,0],[0,1,0],10.6,.91);
  }else{
    disc(a,m.gold,[0,29,0],10.4,9,24);
    disc(a,m.blue,[0,37.3,0],21,11.7,32);
    flutes(a,m.grip,22,31.8,42.3,36,1.1);
    screw(a,m,[0,43.1,0],[0,1,0],6.3,-.41);
  }
}

function pan(head,m,pivot){
  const g=at(head,'Pan arm',[92,pivot,0]);
  const start=[0,-11,10],mid=[17,-38,63],elbow=[30,-79,147],end=[42,-121,226];
  wire(g,m.gold,[start,mid,elbow,end].map(metric),.0063,12,14);
  rod(g,m.blue,[0,-11,10],[5,-22,29],9.4,18);
  const a=end.map((x,k)=>x-elbow[k]);
  const grip=at(g,'Ash handpiece',end,a);
  roll(grip,m.metal,[[5,-9],[10,-8],[11,-6],[11,4],[12,5]],22);
  roll(grip,m.oak,[
    [10,2],[12,4],[14,12],[14.6,26],[13.3,70],[14.6,88],[15,92],[13.4,95],[7,95]
  ],22);
  disc(grip,m.gold,[0,95.4,0],7.6,1.6,18);
}
function mount(stand,m,pivot){
  const g=group(stand,'Altazimuth head');
  roll(g,m.blue,[
    [.2,1219],[49,1219],[55,1224],[55,1257],[68,1264],[69.6,1266],
    [69.6,1272],[67.5,1274],[57,1274]
  ],44);
  disc(g,m.metal,[0,1275,0],59,5,44);
  // The calibrated annulus is fixed to the base. A fine index turns with
  // the fork and sits 0.5 mm above the rotating clearance.
  roll(g,m.gold,[[55,1277],[62,1277],[63,1278],[63,1278.8]],54);
  band(g,m,'azimuth',63,1286,14.4,54);
  roll(g,m.gold,[[63,1293.2],[63,1294],[62,1295],[56,1295]],54);
  disc(g,m.oil,[0,1295,0],56,4,32);
  roll(g,m.blue,[
    [52,1296],[61,1296],[62,1297],[62,1307],[60,1309],[47,1313],
    [43,1317],[43,1331],[45,1335],[47,1336]
  ],48);
  block(g,m.ivory,[0,1301.5,62],[1.6,10,.54]);
  const lock=at(g,'Azimuth drag',[-41,1321,0],[-1,0,0]);
  disc(lock,m.metal,[0,7,0],7.7,19.8,14);
  disc(lock,m.gold,[0,19,0],11.9,11.4,24);
  flutes(lock,m.gold,12.8,13.5,24.4,23,.94);
  block(g,m.blue,[0,pivot-131,0],[165,22,84],4.2);
  disc(g,m.metal,[0,pivot-120,0],24,2.7,30);
  screw(g,m,[0,pivot-118.65,0],[0,1,0],9.3,.49);
  for(const x of [-71,71])cheek(g,m,x,pivot);
  pan(g,m,pivot);
}

export function support(room,m,pivot){
  const legs=group(room,'Field stand · ash and brass');
  const sockets=radials.map((a,j)=>fork(legs,m,a,j));
  tray(legs,m);
  mount(legs,m,pivot*1000);
  sockets.push([0,0,.159]);
  return sockets;
}
