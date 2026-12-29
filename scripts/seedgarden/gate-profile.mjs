// Compare disjoint visible sections of the fitted timber over the steel
// bearer against the first geometric intersection of a ray with the union.
// Project every vertex, then integrate the exact single-hit intervals.
import {strict as assert} from 'node:assert';
const clamp=x=>Math.min(1,Math.max(0,x));
function cdf(q,a,b){
 const r=Math.max(0,(a+b)*.5-Math.abs(q));
 const f=Math.abs(q)<=(a-b)*.5?.5-Math.abs(q)/a:.5*r*r/(a*Math.max(b,1e-7));
 return q<0?f:1-f;
}
function stock(C,q,t,s,above,steel){
 const centre=C(q);
 let top=centre-C(q-t),side=C(q+s)-centre,later=0;
 if(steel){
  const lip=t*(6.5/52),exposed=s*(37.5/44);
  const edgeY=above?lip+s-exposed:exposed;
  const stem=C(q+edgeY);
  if(above){
   side=Math.max(0,C(q+s)-stem);
   const cover=35/44*s+65/52*t;
   later=stem-C(q+edgeY-cover);
   top=0;
  }else{
   side=stem-centre;
   const back=Math.max(0,lip-exposed);
   later=C(q+edgeY+lip+s*(35/44))-stem+C(q-t)-C(q-t-back);
  }
 }else if(!above){
  const lip=.1*t,back=Math.max(0,lip-s*(37.5/35));
  top=centre-C(q-lip)+C(q-t+back)-C(q-t);
 }
 return [clamp(top/Math.max(1-later-side,1e-5)),clamp(side/Math.max(1-later,1e-5))];
}
function section(slope,scale){
 const a=Math.sin(slope),b=Math.cos(slope),sign=slope>0?1:-1;
 const projected=(y,z)=>[(b*y-a*z)*scale*sign,a*y+b*z];
 const profile=[[-22,-26],[15.5,-26],[15.5,-32.5],[50.5,-32.5],
               [50.5,32.5],[15.5,32.5],[15.5,26],[-22,26]].map(([y,z])=>projected(y,z));
 const faces=[1,2,3,2,3,2,1,0],heights=profile.map(p=>p[0]).sort((u,v)=>u-v);
 const intervals=[];
 for(let i=1;i<heights.length;i++){
   const lo=heights[i-1],hi=heights[i],q=(lo+hi)*.5;
   if(hi-lo<1e-10)continue;
   let furthest=-Infinity,face;
   for(let j=0;j<profile.length;j++){
     const [u,s]=profile[j],[v,t]=profile[(j+1)%profile.length];
     if((u-q)*(v-q)>0)continue;
     const d=s+(t-s)*(q-u)/(v-u);
     if(d>furthest){furthest=d;face=faces[j]}
   }
   assert.ok(face!==undefined);
   intervals.push({lo,hi,face});
 }
 const bar=projected(sign*22,26)[0],timber=projected(33+sign*17.5,32.5)[0];
 return function compare(c,roll){
   const x=Math.cos(roll),y=Math.sin(roll),C=q=>cdf(q,Math.max(x,y),Math.min(x,y));
   const expected=[0,0,0,0];
   for(const {lo,hi,face} of intervals)expected[face]+=C(c-lo)-C(c-hi);
   const paint=stock(C,c-bar,Math.abs(a)*52*scale,b*44*scale,slope>0,true);
   const wood=stock(C,c-timber,Math.abs(a)*65*scale,b*35*scale,slope>0,false);
   const actual=[...paint,...wood];
   let transmission=1;
   for(let j=actual.length-1;j>=0;j--){
     const alpha=actual[j];
     actual[j]*=transmission;transmission*=1-alpha;
   }
   return Math.max(...expected.map((v,k)=>Math.abs(v-actual[k])));
 };
}
let high=0,count=0,where;
for(const scale of [.0004,.002,.006,.011,.021,.057]){
 for(const roll of [0,.153,.381,.617,Math.PI/4]){
  for(let j=-89;j<=89;j+=2){
   const compare=section(j*Math.PI/180,scale);
   for(let k=-64;k<=64;k++){
    const e=compare(k/25,roll);
    if(e>high){high=e;where=[scale,roll,j,k/25]}
    count++;
   }
  }
 }
}
console.log('Visible timber and bearer intervals',{count,high,where});
assert(high<.000011);

