import {toXYZ,mix} from '../../../base/space.js';
import {servicePlanting} from './planting.js';
import {cabinetFootings} from './boxes.js';
import {crossing,half,crossSupport} from './steps.js';
import {buildWalk} from './cut.js';
import {bedding,breaks,west,east} from './threshold.js';

// The low streets are separated by the steep side of the railway cutting.
// Chainage runs up the first ramp, across an existing 3.7 m terrace and
// back down toward the private gardens. Survey axes here are turned by
// 45 degrees about (289,-417). The third ordinate is finished elevation.
const survey=[
  [-142.787,3.335,0.083],
  [-140.65,2.697,0.214],
  [-136,3.105,0.463],
  [-126,3.23,0.945],
  [-98,3.18,2.625],
  [-75.52,2.51,3.968],
  [-60,3.26,3.97],
  [-28.7,4.69,3.942],
  [68,17.04,3.956],
  [71,17.58,3.98],
  [73.5,19.55,3.98],
  [74.61,22.04,3.98],
  [74,24.3,3.98],
  [71,26,3.98],
  [49.9,24.1,3.41],
  [38,23.483,2.82],
  [25,21.594,2.204],
  [17.2,22.78,1.751],
  [9.21,24.65,1.358],
  [5.08,26.86,1.192],
  [4.478,28.852,1.155]
];
export const radius=1.197;
const W=radius;
export const tankDoor={start:100.839,end:102.763,count:1,drop:.123};
export const openings=[
  tankDoor,
  {start:107.91,end:109.78,count:1,drop:.124},
  {start:145.02,end:146.89,count:1,drop:.123},
  {start:183.43,end:185.30,count:2,drop:.117}
];
const step=.367;
const ortho=Math.SQRT1_2;

function grades(){
  const profile=[survey[0]];
  for(let i=1;i<survey.length-1;i++){
    const a=survey[i-1],p=survey[i],b=survey[i+1];
    const trim=i===1?.967:i>=9&&i<=13?1.06:i===19?.832:i===18?1.637:0;
    if(!trim){profile.push(p);continue}
    const before=trim/Math.hypot(a[0]-p[0],a[1]-p[1]);
    const after=trim/Math.hypot(b[0]-p[0],b[1]-p[1]);
    for(let k=0;k<=5;k++){
      const v=k/5,u=1-v;
      profile.push(p.map((x,j)=>x+before*u*u*(a[j]-x)+after*v*v*(b[j]-x)));
    }
  }
  profile.push(survey[survey.length-1]);
  return profile;
}

function join(p,q){return (p.x*q.y-p.y*q.x)/(1+p.x*q.x+p.y*q.y)}

// Mitred sections meet exactly at each bend. The same section parameter
// drives the cut stone, walking support, hand stops and plant clearance.
export function alignment(){
  let length=0;
  const spans=[];
  let prev;
  for(const [u,v,h] of grades()){
    const next={s:289+(u-v)*ortho,z:-417+(u+v)*ortho,h};
    if(prev){
      const x=next.s-prev.s,y=next.z-prev.z,L=Math.hypot(x,y);
      const line={u:length,...prev,x:x/L,y:y/L,L,delta:h-prev.h,a:0,b:0};
      const old=spans[spans.length-1];
      if(old){line.a=join(old,line);old.b=-line.a}
      spans.push(line);length+=L;
    }
    prev=next;
  }
  let index=0;
  function at(t){
    while(index>0&&t<spans[index].u)index--;
    while(index+1<spans.length&&t>=spans[index+1].u)index++;
    return spans[index];
  }
  function shz(t,q=0,y=0){
    const line=at(t),d=t-line.u,f=d/line.L,x=d+q*mix(line.a,line.b,f);
    return {s:line.s+x*line.x-q*line.y,z:line.z+x*line.y+q*line.x,h:line.h+line.delta*f+y};
  }
  function bed(t,q=0,y=0){return shz(t,q,y+bedding(t,length))}
  function point(t,q,y,p){
    const {s,h,z}=bed(t,q,y);
    return toXYZ(s,h,z,p);
  }
  function rows(a,b,max=1.54){
    const out=[a];
    let last=a;
    function add(k){
      const n=Math.max(1,Math.ceil((k-last)/max));
      for(let j=1;j<n;j++)out.push(mix(last,k,j/n));
      out.push(k);last=k;
    }
    for(const span of spans)if(span.u>a+.0001&&span.u<b-.0001)add(span.u);
    add(b);
    for(const t of breaks(length)){
      if(t>a+.0001&&t<b-.0001&&!out.some(x=>Math.abs(x-t)<.0001))out.push(t);
    }
    return out.sort((x,y)=>x-y);
  }
  const rails=[];
  for(const side of [-1,1]){
    rails.push({side,a:.38,b:85.19,tall:true});
    const gaps=[{start:crossing-half,end:crossing+half}];
    if(side<0)gaps.push(...openings);
    let cursor=85.19;
    for(const {start,end} of gaps.sort((a,b)=>a.start-b.start)){
      rails.push({side,a:cursor,b:start});cursor=end;
    }
    rails.push({side,a:cursor,b:208.38});
    rails.push({side,a:208.38,b:length-.35,tall:true});
  }
  return {shz,bed,point,spans,rows,length,rails};
}

function register(app,r){
  const {barriers,ward:{access}}=app;
  const exclude=[];
  function floor(a,b,q1,q2,y,type){
    const points=[r.shz(a,q1),r.shz(a,q2),r.shz(b,q1),r.shz(b,q2)];
    const s=points.map(v=>v.s),z=points.map(v=>v.z);
    const mid=r.shz((a+b)*.5,(q1+q2)*.5);
    const line=r.spans.find(i=>i.u<=(a+b)*.5&&i.u+i.L>=(a+b)*.5);
    const angle=-Math.atan2(line.y,line.x);
    const overlap=Math.max(Math.abs(line.a),Math.abs(line.b))*Math.max(Math.abs(q1),Math.abs(q2));
    exclude.push({s:mid.s,z:mid.z,width:b-a+2*overlap,depth:q2-q1,angle,pad:.041});
    access.register(Math.min(...s)-.001,Math.max(...s)+.001,Math.min(...z)-.001,Math.max(...z)+.001,
      (x,z)=>{
        const ds=x-line.s,dz=z-line.z;
        const u=ds*line.x+dz*line.y,q=dz*line.x-ds*line.y;
        if(q<q1-.001||q>q2+.001)return -Infinity;
        const f=(u-q*line.a)/(line.L+q*(line.b-line.a));
        const t=line.u+f*line.L;
        if(t<a-.001||t>b+.001)return -Infinity;
        const deck=line.h+f*line.delta+y+bedding(t,r.length);
        return t<=.0||t>=r.length?Math.max(deck,app.land.height(x,z)):deck;
      },'Viaduct walk',type,2);
  }
  for(const {u,L} of r.spans)
    floor(u===0?-west:u,u+L>=r.length-.001?r.length+east:u+L,-W,W,0,'gravel');
  for(const {start:a,end:b,count,drop} of openings){
    for(let i=0;i<count;i++){
      const q=-W-step*i;
      floor(a,b,q-step,q,-drop*(i+1),'concrete');
    }
  }
  for(const {a,b,side,tall} of r.rails){
    const rows=r.rows(a,b,13.03),q=side*(W-.108);
    for(let j=1;j<rows.length;j++){
      const p=r.bed(rows[j-1],q),v=r.bed(rows[j],q);
      const x=v.s-p.s,z=v.z-p.z;
      barriers.box(.5*(p.s+v.s),.5*(p.z+v.z),Math.hypot(x,z)+.007,.22,
        Math.min(p.h,v.h)-3.5,Math.max(p.h,v.h)+(tall?1.148:.437),-Math.atan2(z,x));
    }
  }
  crossSupport(app,r,exclude);
  cabinetFootings(app,r,exclude);
  return exclude;
}

export function servicePath(app){
  const r=alignment();
  const mask=register(app,r);
  const service=buildWalk(app,r,W,openings,step);
  const planting=servicePlanting(app,r);
  app.land.city.service={...service,route:r,planting};
  return mask;
}

