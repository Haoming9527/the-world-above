import * as T from 'three';
import {rng} from '../base/space.js';
import {sides,squareTurn} from './axis.js';

// The rain collectors stand outside the loading gauge. Each pair of
// columns branches to a three-hinged steel rib. The glazed strips above
// the boarding edge reveal both the next platform and the fields overhead.
const slope=.166;
const rise=x=>6.431-slope*x;
const incline=Math.atan(slope),slopeScale=Math.hypot(1,slope);
const column=7.671,span=8.76;
export function bayPlan(st){
  const n=st.rim?7:11;
  return Array.from({length:n+1},(_,i)=>span*(i-.5*n));
}
function brace(K,m,side,x0,y0,x1,y1,w,z,t,depth,paint={},level=1){
  const x=(x0+x1)*side*.5,dy=y1-y0,dx=x1-x0;
  const pitch=Math.atan2(dy,dx);
  K.box(w,x,(y0+y1)*.5,z,Math.hypot(dx,dy)+.025,t,depth,
    {level,rot:[0,0,side*pitch],...paint});
}
function arch(K,m,st,z,index,coarse=false){
  K.set(st.at(z));
  const pi=Math.PI;
  const grow=coarse?.416:.309;
  for(const x of sides){
    const U=column*x;
    if(!coarse){
      K.box(m.tread,U,.125,0,.606,.264,.746,{level:2});
      K.box(m.steelBlue,U,.269,0,.593,.038,.712,{level:2});
      for(const a of sides)for(const b of sides)K.post(m.rail,U+.206*a,.294,.286*b,.034,.052,{level:3,seg:6});
      K.block(U,1.464,0,.542,2.842,.649);
      K.peg(m.steelBlue,[U,.276,0],[U,3.303,0],.168,{taper:.894,seg:24,level:1});
      K.post(m.satin,U,.514,0,.179,.429,{level:2,seg:24});
      K.post(m.champagne,U,.784,0,.172,.029,{level:3,seg:24});
      K.post(m.rail,U,2.937,0,.181,.277,{level:2,seg:24});
      for(const a of sides){
        K.peg(m.rail,[U,2.693,0],[x*(column-.377),4.619,1.36*a],.067,{level:2,taper:.872});
        K.box(m.steelBlue,x*(column-.362),4.645,1.353*a,.238,.142,.124,{level:2});
      }
      K.peg(m.steelBlue,[U,2.954,0],[x*5.262,5.221,0],.123,{level:1,taper:.712,seg:20});
      K.peg(m.steelBlue,[U,3.068,0],[x*8.488,4.568,0],.112,{level:1,taper:.764});
      K.peg(m.rail,[U,3.121,-.196],[U,3.121,.196],.118,{level:2,seg:24});
      for(const a of sides)K.peg(m.oil,[U,3.121,a*.182],[U,3.121,a*.223],.083,{level:3,seg:6});
      // Slender tension rods return the long unsupported end of the rib
      // to the plate over the adjacent column.
      K.peg(m.satin,[x*.168,5.906,0],[x*7.493,4.246,0],.031,{level:2});
      K.peg(m.rail,[x*7.457,4.252,0],[U,3.232,0],.065,{level:2});
      for(const y of [-.139,.139])brace(K,m,x,0,6.107+y,8.855,rise(8.855)-.323+y,m.powder,0,.043,.268,{},2);
      for(const d of [1.2,4.874,8.307])K.box(m.satin,d*x,rise(d)-.325,0,.077,.37,.319,{level:2,rot:[0,0,-x*incline]});
      // The hollow outer column carries the drain. Two clips secure the
      // exposed elbow connecting it to the edge channel.
      K.peg(m.metal,[U,3.22,0],[x*7.606,4.902,0],.066,{level:3});
      K.peg(m.metal,[x*7.606,4.902,0],[x*8.855,4.768,0],.059,{level:3});
    }else K.box(m.powder,U,2.334,0,.336,4.668,.335);
    brace(K,m,x,-.004,6.109,8.891,rise(8.891)-.321,m.steelBlue,0,grow,coarse?.317:.105,{},coarse?0:1);
  }
  if(!coarse){
    K.peg(m.powder,[0,6.117,-.27],[0,6.117,.27],.145,{level:2,seg:20});
    K.box(m.satin,0,6.325,0,.202,.19,.318,{level:2});
  }
}

function skin(K,m,st,z,len,x,id,rand,far){
  K.set(st.at(z));
  const rot=[0,0,-x*incline];
  const plate=(mat,a,b,dy,t,d=len,z=0,opts={})=>{
    const c=(a+b)*.5;
    K.box(mat,x*c,rise(c)+dy,z,(b-a)*slopeScale,t,d,{rot,swap:true,...opts});
  };
  if(far){
    plate(m.ribbed,1.104,8.84,-.043,.266,len+.026,0,{color:0x8b997c});
    plate(m.oak,1.162,8.77,-.195,.077,len+.026);
    return;
  }
  const tone=rand(.923,1.038);
  // Expansion gaps, rising seams and exposed end grain on the warm side.
  for(const [a,b] of [[1.112,6.149],[7.37,8.85]]){
    plate(m.steelBlue,a,b,-.042,.196,len+.005,0,{tone});
    plate(m.ribbed,a-.019,b+.023,.059,.042,len-.002,0,{tone,color:st.rim?0x89a8a0:0xad8871});
    plate(m.oak,a+.012,b-.012,-.149,.042,len-.003,0,{color:0xc9976b,tone:.749});
    for(const c of [a,b])plate(m.rail,c-.029,c+.029,-.026,.273,len-.005,0,{level:2});
    const slots=Math.ceil((b-a)/.129);
    for(let j=0;j<slots;j++){
      const width=(b-a)/slots,c=a+j*width;
      plate(m.oak,c+.006,c+width-.007,-.179,.036,len-.007,0,
        {level:3,color:0xf5bd90,tone:rand(.748,1.182)});
      if(j%3===0)plate(m.rail,c+.018,c+.041,.094,.046,len-.009,0,{level:3,tone:.797});
    }
  }
  // Standing seam drainage gutter and folded fascia.
  K.box(m.steelBlue,x*8.949,4.808,0,.291,.097,len+.012);
  K.box(m.cream,x*9.095,4.933,0,.069,.348,len+.008);
  K.box(m.powder,x*9.081,4.843,0,.154,.163,len+.013,{level:1});
  K.box(m.champagne,x*9.127,5.113,0,.04,.026,len-.01,{level:2});
  // Glazing rests above the top flanges, between drained pressure bars.
  for(const [a,b] of [[0,1.103],[6.165,7.353]]){
    const c=(a+b)*.5;
    K.pane(m.glass,x*c,rise(c)+.059,0,(b-a)*slopeScale,len-.01,0,
      {level:1,rot:[-squareTurn+incline,x*squareTurn,-x*squareTurn]});
    for(let j=0;j<3;j++){
      const at=j*len/3-len/2;
      plate(m.steelBlue,a-.014,b+.014,-.034,.161,.066,at,{level:2});
      plate(m.satin,a-.017,b+.017,.067,.028,.089,at,{level:2});
    }
    for(const edge of [a,b])plate(m.steelBlue,edge-.04,edge+.04,-.017,.204,len+.006,0,{level:1});
  }
  // Continuously supported stringers and recessed platform task lighting.
  for(const c of [.903,3.003,5.768,7.309,8.625]){
    plate(m.powder,c-.068,c+.068,-.411,.147,len+.023,0,{level:1});
    plate(m.steelBlue,c-.119,c+.119,-.449,.034,len+.026,0,{level:2});
  }
  const xLight=x*5.677;
  K.box(m.sable,xLight,4.962,0,.171,.173,len-.048,{level:2});
  K.box(m.lamp,xLight,4.872,0,.123,.024,len-.267,{level:2});
  for(const side of sides)K.peg(m.rail,[x*5.781,5.101,side*len*.37],[xLight,5.003,side*len*.37],.022,{level:2});
}

export function canopy(K,m,st,coarse=false){
  const Z=bayPlan(st);
  const rand=rng(Math.floor(st.d)+728);
  for(const [i,z] of Z.entries())arch(K,m,st,z,i,coarse);
  const n=coarse?1:2;
  for(let i=1;i<Z.length;i++)for(let j=0;j<n;j++){
    const width=(Z[i]-Z[i-1])/n;
    const center=Z[i-1]+(j+.5)*width;
    for(const x of sides)skin(K,m,st,center,width,x,i,rand,coarse);
  }
}

