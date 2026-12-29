// Ferry walk tree pits. Each fits the original service opening over the
// cistern. The timber walk, the rolled basins and the older precast kerbs
// have different amounts of surface area available for companion plants.
import {Matrix4} from 'three';
import {rng} from '../base/space.js';

const sides=[-1,1],pi=Math.PI;
const steel=[1,5,9,11,16];
const timber=[4,6,10,13,15];

function sleepers(K,m,w,d,y,rand){
  const n=Math.ceil(w/.182);
  const pitch=w/n;
  for(let i=0;i<n;i++){
    const x=pitch*(i-.5*(n-1));
    K.box(m.walnut,x,y-.032,0,pitch-.006,.064,d,{tone:rand(.66,.91),level:1});
    for(const s of sides)K.post(m.rail,x,y+.0004,s*(d*.5-.061),.007,.002,{seg:6,level:4});
  }
}

function rolled(K,m,soil,w,d,h,rand,id){
  // The small plinth keeps the rectangular access hatch concealed. A
  // rolled edge stands proud of the mulch, seated on a dark steel skirt.
  const a=w*.5-.117,b=d*.5-.139;
  K.box(m.cinder,0,.063,0,w-.018,.107,d-.018,{tone:.576,level:1});
  sleepers(K,m,w,d,.177,rand);
  const top=h-.049;
  const wall=new Matrix4().makeScale(2*a,top-.162,2*b).setPosition(0,(.162+top)/2,0);
  K.item('t48:1',id===11?m.bloodstone:m.powder,wall.premultiply(K.frame.mat),{level:1});
  const ax=a-.073,az=b-.073;
  const fill=new Matrix4().makeScale(ax*2,.071,az*2).setPosition(0,h-.076,0);
  K.item('soil',soil,fill.premultiply(K.frame.mat),{level:1,tone:.79});
  const centre=t=>[(a-.047)*Math.sin(t),h-.033,(b-.047)*Math.cos(t)];
  for(let i=0;i<48;i++){
    const p=centre(2*pi*(i-.032)/48),q=centre(2*pi*(i+1.032)/48);
    K.peg(id===11?m.guard:m.steelBlue,p,q,.034,{level:2,seg:8});
    if(i%8===0)K.post(m.sable,p[0],h-.041,p[2],.041,.051,{level:3,seg:10});
  }
  return {cx:0,cz:0,rx:ax,rz:az,oval:true};
}

function pontoon(K,m,soil,w,d,h,rand,id){
  // Wide ledge towards the lawn. The end plate closest to the standpipe
  // lifts out independently for cleaning the rainwater strainer below.
  const s=id===10||id===15?1:-1;
  const front=.531,rear=.153,short=.208,long=Math.min(1.32,w*.239);
  const cx=-s*(long-short)*.5,cz=(rear-front)*.5;
  const rx=(w-long-short)*.5,rz=(d-front-rear)*.5;
  K.box(m.cinder,0,(h-.067)/2,0,w-.04,h-.063,d-.055,{tone:.668});
  K.box(m.powder,0,h-.069,0,w-.017,.014,d-.027,{level:1});
  K.box(soil,cx,h-.066,cz,2*rx,.053,2*rz,{level:1,tone:.819});
  K.box(m.fumed,0,h-.032,-(d-rear)/2,w,.064,rear-.004,{swap:true,tone:.663,level:1});
  K.box(m.fumed,-s*(w-short)/2,h-.032,cz,short-.004,.064,rz*2-.006,{tone:.694,level:1});
  const end=K.frame.offset(s*(w-long)/2,0,cz);
  const frontEdge=K.frame.offset(0,0,(d-front)/2);
  const frame=K.frame;
  K.set(end);
  sleepers(K,m,long,rz*2-.007,h,rand);
  for(const z of sides){
    K.box(m.guard,0,h+.001,z*(rz-.127),.129,.004,.024,{level:3});
    K.box(m.sable,0,h+.003,z*(rz-.127),.093,.003,.016,{level:4});
  }
  K.set(frontEdge);
  sleepers(K,m,w,front-.004,h,rand);
  K.set(frame);
  for(const side of sides)for(const x of [-.38,-.29,.29,.38]){
    K.box(m.sable,w*x,.094,side*(d*.5-.027),.095,.027,.006,{level:3});
  }
  return {cx,cz,rx,rz};
}

function kerb(K,m,soil,w,d,h,color,id){
  const coping=id<17?.165:.203;
  const tone=id===8||id===3?.62:.91;
  K.box(m.cinder,0,.078,0,w-.085,.141,d-.083,{tone:.52});
  K.box(m.concrete,0,(h+.019)*.5,0,w,h-.146,d,{color,tone:.791});
  K.box(m.cinder,0,h-.062,0,w-.023,.026,d-.029,{level:1,tone:.653});
  for(const s of sides){
    const n=Math.ceil(w/2.12);
    for(let i=0;i<n;i++){
      K.box(m.limestone,(i+.5)*w/n-w*.5,h-.029,s*(d*.5-coping*.5+.026),
        w/n-.004,.058,coping+.052,{level:1,tone:tone*(.961+.037*i)});
    }
    K.box(m.limestone,s*(w*.5-coping*.5+.013),h-.029,0,coping+.026,.058,
      d-2*coping-.006,{level:1,tone});
  }
  const rx=w*.5-coping,rz=d*.5-coping;
  K.box(soil,0,h-.064,0,2*rx,.051,2*rz,{tone:.832,level:1});
  return {cx:0,cz:0,rx,rz};
}

export function rainBed(K,m,w,d,h,color,soil,id,type,scale){
  const rand=rng(19231+971*id);
  // The old dye-house drain straddles the exposed lawn and the raised
  // paving. Take the shoe below both finished levels.
  K.box(m.cinder,0,-.057,0,w-.102,.19,d-.094,{tone:.341});
  const {cx,cz,rx,rz,oval}=steel.includes(id)?rolled(K,m,soil,w,d,h,rand,id):
    timber.includes(id)?pontoon(K,m,soil,w,d,h,rand,id):kerb(K,m,soil,w,d,h,color,id);
  const sign=id%3===2?1:-1;
  const middle=rand(-.58,.58);
  const opening=type==='plane'?.803*scale:.464*scale;
  const mass=id===9||id===13||id===17?.49:id===10||id===12||id===1?.79:.618;
  const exposed=rand(-.818,.812);
  const grassBank=id===9||id===4||id===8||id===20;
  return (x,z,isGrass,size,turn,variant,shade)=>{
    // Reallocate the nursery spacing to the available soil. Rushes run
    // along one side of the overflow. Shrubs fill the sheltered corners.
    const u=x/(w*.5-.316),v=z/(d*.5-.329);
    const X=cx+u*(rx-.074),Z=cz+v*(rz-.09);
    if(Math.abs(X-cx)>rx-.062||Math.abs(Z-cz)>rz-.064||
       (oval&&((X-cx)/(rx-.061))**2+((Z-cz)/(rz-.061))**2>1))return null;
    if(Math.hypot(X,Z-.049)<opening)return null;
    const wet=Math.exp(-2.8*(u*sign-.69)**2-1.71*(v-exposed)**2);
    const lee=Math.exp(-5.3*(u*sign+.784)**2-1.39*(v-middle)**2);
    const group=Math.max(wet,lee);
    if(group+mass+rand(-.26,.19)<.741)return null;
    const grass=wet>.43||grassBank&&wet>.13?true:lee>.45?false:isGrass;
    const vigour=.53+.65*group+.23*(mass-.58);
    const k=grass===isGrass?size:grass?rand(.61,.82):rand(.312,.498);
    const bronze=!grass&&[2,5,9,11,15,17,20].includes(id)&&lee>.31;
    return {x:X,z:Z,type:grass?'grass':'shrub',size:k*vigour,
      turn,variant:bronze?2:wet>.6?id%2:variant,shade:shade*(.81+.127*wet)};
  };
}
