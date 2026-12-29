// The projected strip filter is tested against polygon clipping without
// raster samples or any film response. Intervals tile the projected beam.
import {strict as assert} from 'node:assert';
const clamp=x=>Math.max(0,Math.min(1,x));
function inside(x,a,b){
 const cap=Math.max(0,.5*(a+b)-Math.abs(x));
 const low=Math.abs(x)<=.5*(a-b)?.5-Math.abs(x)/a:.5*cap*cap/(a*Math.max(b,1e-7));
 return x<0?low:1-low;
}
function tile(q,t,s,n){
 const a=Math.max(...n.map(Math.abs)),b=Math.min(...n.map(Math.abs));
 const center=inside(q,a,b),top=center-inside(q-t,a,b),side=inside(q+s,a,b)-center;
 return [clamp(top/Math.max(1-side,.00001))*(1-side),clamp(side)];
}
function exact(q,n,lo,hi){
 function cut(vtx,c,d){
   const dst=[];
   for(let j=0;j<vtx.length;j++){
     const [x,y]=vtx[j],[u,v]=vtx[(j+1)%vtx.length];
     const a=d*(q+n[0]*x+n[1]*y-c),b=d*(q+n[0]*u+n[1]*v-c);
     if(a<=0)dst.push([x,y]);
     if(Math.sign(a)*Math.sign(b)<0)dst.push([x+a/(a-b)*(u-x),y+a/(a-b)*(v-y)]);
   }
   return dst;
 }
 const v=cut(cut([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]],lo,-1),hi,1);
 let area=0;
 for(let j=0;j<v.length;j++){
   const [x,y]=v[j],[u,w]=v[(j+1)%v.length];
   area+=x*w-y*u;
 }
 return .5*Math.abs(area);
}
let area=0,profile=0,count=0; const dead=1.e-5;
for(let i=0;i<=160;i++){
 const n=[Math.cos(i*.0125*Math.PI),Math.sin(i*.0125*Math.PI)];
 for(const [t,s] of [[.0001,.112],[.015,.05],[.144,.216],[.975,.6],[1.71,1.19],[0,0],[.3,0],[0,.3]]){
  for(let j=-127;j<=127;j++){
    const q=j/48;
    const top=exact(q,n,0,t),side=exact(q,n,-s,0);
    const [y,z]=tile(q,t,s,n);
    area=Math.max(area,Math.abs(y-top),Math.abs(z-side));
    profile=Math.max(profile,Math.abs(y+z-exact(q,n,-s,t)));
    count++;
  }
 }
}
console.log('Exact projected partial coverage', {count,area,profile});
assert(area<dead&&profile<dead);
