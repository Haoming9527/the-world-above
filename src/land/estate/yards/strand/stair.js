import {Euler,Matrix4} from 'three';
import {Frame} from '../../../../quay/works.js';
import {plateFloor} from './drainage.js';
import {cutting} from './scarp.js';

// A flight is set out from its upper nosing, in the survey axes of
// the rail cutting. The lower nosing is one going short of the point
// where the inclined coping becomes horizontal.
const gate={u:3.12,v:-.875,w:2.08,h:5.793,low:3.863,n:14,d:.36};
const upper={u:116.6,v:13.57,w:3.28,h:6.862,low:3.746,n:22,d:.32};
const lower={u:106.65,v:31.305,w:3.28,h:upper.low,low:1.494,n:16,d:.336};
const offset=98.83,returnAt=lower.v-lower.d-lower.w*.5;
const railEnd=flight=>flight.v+flight.n*flight.d;
const end=flight=>railEnd(flight)-flight.d;
const edge=.126;
const bend=railEnd(upper)+upper.w*.5-edge;
const side=[-1,1];

// The small longitudinal fall carries water to the transverse drains.
// One frame for each staircase keeps even the mitred turns on a shared
// plane. Finished elevations below are tangent levels, not radial ones.
function datum(u,v,crossfall){
  const [s,z]=cutting(u,v);
  const f=new Frame(s,4,z,-Math.PI*.25);
  const fall=new Matrix4().makeRotationFromEuler(new Euler(.0061,0,-crossfall));
  return Frame.matrix(f.mat.multiply(fall),f.a).offset(-u,-4,-v);
}

const green=0x507865,shade=0x3b594e,bright=0x7b9b83;
const stone=[.683,.755,.702,.658,.729,.759,.677,.722,.738];
const nose=.008;

// The riser is behind the eased leading edge of the cap, with the
// darker bedding visible through the joints. Select a clean region of
// the metre-square limestone scan for each of the two or three stones.
function tread(b,m,w,d,index){
  const count=w>2.4?3:2;
  const width=w-.412,span=width/count;
  b.box(m.limestone,0,-.836,-.019,w-.021,1.648,d,{tone:.304+.056*Math.cos(index*5.71)});
  // Inset a band of rough aggregate along the wet edge. The quiet
  // double line remains legible when looking down over all the steps.
  b.box(m.limestone,0,-.004,d*.5-.048,width-.127,.0107,.029,
    {color:0x998c72,tone:.583,level:3});
  b.box(m.limestone,0,-.004,d*.5-.081,width-.131,.0104,.008,
    {color:0x928b79,tone:.535,level:3});
  const shift=.072*Math.sin(index*4.207);
  let left=-width*.5;
  for(let i=0;i<count;i++){
    const right=-width*.5+span*(i+1)+(i===count-1?0:shift);
    const x=(left+right)*.5,len=right-left-.005;
    left=right;
    const k=(7*index+3*i)%stone.length;
    const opts={u:(k%3)+.035-.041*Math.cos(index+i),v:.29+Math.floor(k/3)+.206*Math.sin(1.522*index+i),
      tone:stone[k]-.086+.052*Math.sin(index*6.031+2*i)};
    b.box(m.limestone,x,-.031,-.5*nose,len,.062,d-nose,opts);
    const z=d*.5-nose;
    b.box(m.limestone,x,-.034,z+.5*nose,len,.052,nose,{...opts,level:3});
    b.box(m.limestone,x,-nose,z,len,nose*Math.SQRT2,nose*Math.SQRT2,
      {...opts,rot:[Math.PI*.25,0,0],tone:opts.tone*1.23,level:3});
  }
}

// Recess the channel below the paving, then seat short removable iron
// grates in the two lips. The shared support bridges the actual slots.
function channel(b,m,w,d){
  const width=w-.43,sections=w<2.4?3:5,span=width/sections;
  b.box(m.limestone,0,-.871,0,w-.019,1.65,d,{tone:.468});
  b.box(m.seal,0,-.051,0,width,.052,d-.007,{level:2,tone:.397});
  for(const s of side)b.box(m.rail,0,-.018,s*(.5*d-.013),width,.036,.026,{level:2,tone:.533});
  for(let j=0;j<sections;j++){
    const mid=(j+.5-sections/2)*span;
    for(const s of side){
      const x=mid+s*(.5*span-.019);
      b.box(m.rail,x,-.013,0,.033,.026,d-.05,{level:3,tone:.532});
      b.post(m.oil,x,-.003,0,.008,.008,{level:3,seg:6});
    }
    const count=Math.round((span-.076)/.032);
    for(let k=0;k<count;k++){
      const x=mid+((k+.5)/count-.5)*(span-.076);
      b.box(m.rail,x,-.013,0,.014,.026,d-.051,{level:3,tone:.529+.061*Math.sin(k+8*j)});
    }
  }
}

function path(app,b,f,exclude){
  const {m}=app.quay;
  function reserve(x,w,a,z){
    const [s,t]=cutting(x,(a+z)*.5);
    exclude.push({s,z:t,width:w,depth:z-a,angle:-Math.PI*.25,pad:.089});
  }
  function support(slab,w,d,finish){
    const {x,z}=slab.intrinsic(0,0,0),q=.514*Math.hypot(w,d);
    const floor=plateFloor({f:slab,w,d,top:0});
    app.ward.access.register(x-q,x+q,z-q,z+q,floor,'Conduit steps',finish,2);
  }
  function slab(u,w,a,z,h,k=h,kind='flag',index=0){
    const pitch=-Math.atan2(k-h,z-a),d=Math.hypot(z-a,k-h);
    const base=f.offset(u,(k+h)*.5,(z+a)*.5);
    const bed=pitch===0?base:Frame.matrix(base.mat.multiply(new Matrix4().makeRotationX(pitch)),f.a);
    b.set(bed).detail(1);
    if(kind==='step'){
      tread(b,m,w,d,index);
      support(bed.offset(0,0,-.5*nose),w,d-nose,'concrete');
      const face=bed.offset(0,-.5*nose,(d-nose)*.5);
      support(Frame.matrix(face.mat.multiply(new Matrix4().makeRotationX(Math.PI*.25)),f.a),
        w,nose*Math.SQRT2,'concrete');
    }else if(kind==='grate'){
      channel(b,m,w,d);
      support(bed,w,d,'metal');
    }else{
      b.box(m.limestone,0,-.905,0,w-.021,1.784,d,{tone:.466});
      const apron=kind==='apron',n=Math.ceil(w/3.9),panel=w/n;
      for(let i=0;i<n;i++){
        const x=(i+(1-n)*.5)*panel;
        b.box(m.limestone,x,-.076,0,panel-.005,.152,apron?d:d-.005,
          {tone:(apron?.493:.673)+.037*Math.cos(2.31*i+z+u),u:apron?u*.941:.135*i,v:.631*a});
      }
      support(bed,w,d,'concrete');
    }
  }
  function flight(p){
    const {u,v,w,n,h,low,d}=p;
    reserve(u,w,v-d,end(p));
    const rise=(h-low)/n;
    for(let i=0;i<n;i++){
      const t=v+d*i;
      slab(u,w,t-d,t,h-rise*i,h-rise*i,'step',i);
    }
  }
  function deck(p,a,z,h,k=h,kind='flag'){
    reserve(p.u,p.w,a,z);
    slab(p.u,p.w,a,z,h,k,kind);
  }
  function crossing(a,z,start,finish){
    const x=.5*(a+z),w=z-a;
    reserve(x,w,start,finish);
    slab(x,w,start,finish,upper.low);
  }
  // The brick and limestone paths meet cleanly on a line of setts.
  // Measure each stone at its outer edge, allowing for the cross slope
  // of the real ground and for the radial drop off the tangent plane.
  function apron(p,a,z,h,n,top){
    reserve(p.u,p.w,a,z);
    const w=p.w/n;
    for(let i=0;i<n;i++){
      const u=p.u+(i+.5-n*.5)*w;
      let sill=-Infinity;
      for(let j=-4;j<=4;j++){
        const tip=f.intrinsic(u+w*j/8,h,top?a:z);
        sill=Math.max(sill,h-tip.y+app.land.height(tip.x,tip.z));
      }
      sill+=.006;
      slab(u,w,a,z,top?sill:h,top?h:sill,'apron');
    }
  }
  return {flight,deck,crossing,apron};
}


// Each run is in its own frame looking along the coping. Full-size
// standards share a centre with every spring and turn. The grip then
// continues over two rows of bolted flats without a break in its pitch.
function guardRun(app,b,f,a,z,outside){
  const {m}=app.quay;
  const [u,v,h]=a,[x,y,k]=z;
  const d=Math.hypot(x-u,y-v),rise=k-h;
  const angle=Math.atan2(x-u,y-v);
  const profile=f.offset(u,h,v,angle);
  const pitch=-Math.atan2(rise,d),length=Math.hypot(rise,d);
  const rot=[pitch,0,0],c=Math.cos(pitch);
  const slope=rise/d;
  const at=t=>slope*t;
  const s=f.intrinsic(u,h,v),t=f.intrinsic(x,k,y);
  const dx=t.x-s.x,dz=t.z-s.z;
  app.barriers.box(.5*(s.x+t.x),.5*(s.z+t.z),Math.hypot(dx,dz)+.29,.288,
    Math.min(s.y,t.y)-1.713,Math.max(s.y,t.y)+1.184,-Math.atan2(dz,dx));

  b.set(profile).detail(1);
  // Dark backing visible through the open mortar joints. The shoulder
  // below the projecting weather cap receives the drip instead of the
  // face of the retaining wall.
  b.box(m.limestone,0,rise*.5+.041,d*.5,.217,.466*c,length-.074,{rot,tone:.496});
  b.box(m.limestone,0,rise*.5+.277,d*.5,.237,.091*c,length-.077,{rot,tone:.317});
  const units=Math.ceil(length/1.036);
  const span=(length-.24)/units;
  for(let j=0;j<units;j++){
    const p=(.12+(j+.5)*span)*c;
    b.box(m.limestone,0,at(p)+.281,p,.253,.108*c,span-.008,
      {rot,tone:stone[(j+units)%stone.length],swap:true,u:.029+(j%4),v:1.007+.217*(j%3)});
  }
  if(rise<0){
    // Follow the rake on the outside cheek. The headers alternate with
    // longer stones, shortening as the soil rises to meet the string.
    const blocks=Math.ceil(length/.914);
    for(let row=0;row<3;row++){
      const n=blocks+row%2,thickness=.302*c;
      const span=(length-.056)/n;
      for(let j=0;j<n;j++){
        const p=(.028+(j+.5)*span)*c;
        b.box(m.limestone,outside*.112,at(p)-.106-row*.302,p,.079,thickness-.009,span-.011,{
          rot,level:3,tone:(.807-.147*row)*stone[(j+4*row)%stone.length],u:.113+row,v:.261+.743*(j%4)});
      }
    }
  }
  for(const [level,w,tint] of [[.428,.033,shade],[.89,.046,green]]){
    b.box(m.steel,0,rise*.5+level,d*.5,w,.033,length-.029,{rot,color:tint,level:2});
  }
  b.peg(m.steel,[0,1.018,0],[0,1.018+rise,d],.026,{seg:12,color:bright});
  const bays=Math.ceil(d/1.42);
  const spacing=d/bays;
  for(let j=0;j<bays;j++){
    const p=spacing*j;
    const n=Math.ceil(spacing/.112);
    if(j){
      const y=at(p);
      b.box(m.steel,0,y+.626,p,.045,.764,.052,{color:green});
      b.box(m.rail,0,y+.349,p,.116,.032*c,.106,{rot,color:shade,level:2});
      b.box(m.steel,0,y+.386,p,.071,.079,.074,{color:shade,level:3});
      for(const s of side)b.post(m.oil,s*.046,y+.368,p,.009,.011,{rot,seg:6,level:3});
      b.box(m.steel,0,y+.953,p,.065,.026,.068,{color:bright,level:3});
      b.peg(m.rail,[0,y+1.018-slope*.034,p-.034],[0,y+1.018+slope*.034,p+.034],.032,
        {level:3,seg:12,color:green});
    }
    for(let q=1;q<n;q++){
      const pos=p+spacing*q/n;
      const wide=q===1||q===n-1;
      b.box(m.steel,0,at(pos)+.66,pos,.027,.46,wide?.023:.016,
        {color:wide?shade:green,tone:1+.058*Math.cos(q*5.73+j),level:2});
    }
  }
}

// Opal diffusers in shallow green cast shades. The light collector
// reads the downward area from these same lamps.
function lantern(b,m,turn){
  const start=b.frame;
  b.set(start.offset(0,0,0,turn));
  b.post(m.steel,0,1.838,0,.05,1.714,{color:green,seg:12});
  for(const y of [1.276,2.384,2.679]){
    b.post(m.steel,0,y,0,.066,.056,{color:shade,seg:12});
    b.post(m.brass,0,y+.027,0,.061,.013,{tone:.697,level:3,seg:12});
  }
  b.box(m.steel,0,2.611,.265,.08,.101,.607,{color:green});
  b.peg(m.steel,[0,2.253,0],[0,2.595,.416],.024,{color:shade,seg:12});
  b.box(m.steel,0,2.501,.52,.073,.127,.079,{color:shade});
  b.box(m.steel,0,2.418,.52,.334,.061,.232,{color:green});
  b.box(m.steel,0,2.381,.52,.386,.034,.283,{color:bright});
  b.box(m.lamp,0,2.348,.52,.307,.041,.207);
  for(const s of side)b.box(m.rail,0,2.325,.52+s*.106,.318,.012,.012,{level:3,color:shade});
  for(const x of [-.148,-.05,.05,.148])b.box(m.steel,x,2.351,.52,.008,.059,.222,{level:3,color:shade});
  b.set(start);
}

function newel(b,m,f,[x,z,h,lamp],terminal){
  b.set(f.offset(x,h,z)).detail(1);
  b.box(m.limestone,0,.031,0,.277,.628,.277,{tone:.582});
  b.box(m.limestone,0,.276,0,.311,.107,.311,{tone:.76});
  b.box(m.limestone,0,.339,0,.292,.035,.292,{tone:.701,level:3});
  b.post(m.steel,0,.649,0,.047,.819,{seg:12,color:green});
  b.post(m.steel,0,.386,0,.092,.078,{seg:12,color:shade});
  b.box(m.rail,0,.366,0,.224,.026,.224,{color:shade,level:3});
  for(const i of side)for(const j of side)
    b.post(m.oil,.083*i,.384,.083*j,.013,.014,{seg:6,level:3});
  b.post(m.steel,0,.449,0,.066,.068,{seg:12,color:green,level:3});
  for(const y of [.468,.862,1.051]){
    b.post(m.rail,0,y,0,.061,.027,{level:3,seg:12,color:green});
    b.post(m.brass,0,y+.013,0,.057,.007,{level:3,seg:12,tone:.67});
  }
  if(lamp!==undefined)lantern(b,m,lamp);
  else{
    b.post(m.steel,0,1.079,0,.061,.047,{color:bright,seg:12});
    b.post(m.brass,0,1.106,0,.052,.013,{tone:terminal?.89:.65,seg:12,level:3});
  }
}

function guards(app,b,f,outside,line){
  for(let i=1;i<line.length;i++)guardRun(app,b,f,line[i-1],line[i],outside);
  line.forEach((node,j)=>newel(b,app.quay.m,f,node,j===0||j===line.length-1));
}

function balustrades(app,b,west,east){
  const inset=p=>p.w*.5-edge;
  for(const s of side){
    const x=gate.u+s*inset(gate);
    guards(app,b,west,s,[[x,-3.27,gate.h],[x,gate.v,gate.h],[x,railEnd(gate),gate.low],[x,5.087,gate.low]]);
    const r=inset(upper),a=upper.u+s*r,c=offset+s*r,l=lower.u+s*r;
    const z=bend+s*r,v=returnAt-s*r,middle=upper.low;
    const first=[a,railEnd(upper),middle],end=[l,railEnd(lower),lower.low];
    const line=[[a,8.319,upper.h],[a,upper.v,upper.h],first];
    if(s===1)line.push([a,z,middle,-Math.PI*.5]);
    line.push([c,z,middle,s<0?Math.PI*.5:undefined],[c,v,middle,s<0?Math.PI*.5:undefined],
      [l,v,middle,s>0?-Math.PI*.5:undefined],[l,lower.v,lower.h],end,[l,37.354,lower.low]);
    guards(app,b,east,s,line);
  }
}

// The valley side of the return is a deep section of exposed work.
// Stagger the stretchers across the corner, leaving open sockets with
// green iron vermin grilles where the filter bed drains to the bank.
function retainingWall(b,m,east){
  const left=offset-lower.w*.5,right=lower.u-lower.w*.5;
  const face=returnAt+lower.w*.5;
  b.detail(3);
  for(const turn of [false,true]){
    const span=turn?6.56:right-left,dir=turn?-1:1;
    b.set(east.offset(left,upper.low,face,turn?-Math.PI*.5:0));
    const h=.263;
    for(let row=0;row<6;row++){
      const y=-.102-h*(row+.5),step=span/(turn?8:10);
      const shifted=turn?row%2===0:row%2===1;
      const count=shifted?Math.round(span/step)+1:Math.round(span/step);
      let a=0;
      for(let j=0;j<count;j++){
        const z=j===count-1?span:(j+(shifted?.5:1))*step;
        const d=.098+.006*Math.cos(3*row+j*4.13);
        const tone=stone[(j+row*4)%stone.length]*(.873-.072*row);
        const block=(s,e)=>b.box(m.limestone,dir*.5*(s+e),y,-.021,e-s-.012,h-.011,d,
          {tone,u:.109+(j%3),v:.223+.891*(row%4)});
        if(!turn&&row===2&&(j===2||j===7)){
          const x=(z+a)*.5;
          block(a,x-.131);block(x+.131,z);
          b.box(m.seal,x,y,.002,.284,h,.018,{tone:.186});
          for(const q of side)b.box(m.steel,x,y+.116*q,.024,.271,.023,.061,{color:shade});
          for(let k=-3;k<=3;k++)b.box(m.steel,x+.039*k,y,.031,.016,.219,.027,{color:green});
        }else block(a,z);
        a=z;
      }
    }
  }
  b.set(east.offset(left,upper.low,face));
  for(const x of [edge,right-left-.11]){
    b.box(m.limestone,x,-.769,-.12,.368,1.637,.365,{tone:.503});
    b.box(m.limestone,x,-.123,-.12,.394,.111,.387,{tone:.599});
  }
}

export function conduitStairs(app,b){
  const exclude=[];
  const west=datum(gate.u,1,.0017);
  const east=datum(107.27,22,.0042);
  const short=path(app,b,west,exclude),long=path(app,b,east,exclude);
  const throat=gate.v-gate.d;
  short.apron(gate,-4.27,-3.3,gate.h,10,true);
  short.deck(gate,-3.3,throat-.139,gate.h);
  short.deck(gate,throat-.139,throat,gate.h,gate.h,'grate');
  short.flight(gate);
  short.deck(gate,end(gate),4.189,gate.low);
  short.deck(gate,4.189,4.328,gate.low,gate.low,'grate');
  short.deck(gate,4.328,5.562,gate.low,3.843);
  short.apron(gate,5.562,6.647,3.843,6,false);

  const approach=upper.v-upper.d;
  long.apron(upper,7.025,8.072,upper.h,8,true);
  long.deck(upper,8.072,approach-.139,upper.h);
  long.deck(upper,approach-.139,approach,upper.h,upper.h,'grate');
  long.flight(upper);
  const r=.5*upper.w;
  long.deck(upper,end(upper),bend-r,upper.low,upper.low,'grate');
  long.crossing(offset-r,upper.u+r,bend-r,bend+r);
  long.deck({u:offset,w:upper.w},bend+r,returnAt-r,upper.low);
  long.crossing(offset-r,lower.u-r,returnAt-r,returnAt+r);
  long.deck(lower,returnAt-r,returnAt+r-.139,lower.h);
  long.deck(lower,returnAt+r-.139,returnAt+r,lower.h,lower.h,'grate');
  long.flight(lower);
  long.deck(lower,end(lower),36.708,lower.low);
  long.deck(lower,36.708,36.847,lower.low,lower.low,'grate');
  long.apron(lower,36.847,38.635,lower.low,6,false);
  retainingWall(b,app.quay.m,east);
  balustrades(app,b,west,east);
  return exclude;
}

// A separate keeper's stair to the toe of the emergency channel. The
// service alley and the public stair on the east side stay in use. The
// new flight fits between the last privet and the pear above the sill.
export function spillwaySteps(app,b){
  const p={u:94.071,v:10.824,w:2.216,h:6.881,low:3.864,n:20,d:.317};
  const frame=datum(p.u,12.95,.0026),exclude=[];
  const stair=path(app,b,frame,exclude);
  const lip=p.v-p.d;
  stair.apron(p,8.887,9.814,p.h,7,true);
  stair.deck(p,9.814,lip-.139,p.h);
  stair.deck(p,lip-.139,lip,p.h,p.h,'grate');
  stair.flight(p);
  stair.deck(p,end(p),17.795,p.low);
  stair.deck(p,17.795,17.934,p.low,p.low,'grate');
  stair.apron(p,17.934,19.067,p.low,6,false);
  for(const sign of side){
    const x=p.u+sign*(p.w*.5-edge);
    guards(app,b,frame,sign,[[x,9.816,p.h],[x,p.v,p.h],[x,railEnd(p),p.low],[x,17.971,p.low]]);
  }
  return exclude;
}
