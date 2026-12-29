import { Sphere } from 'three';
import { mod, smooth, wrap, toSHZ, toXYZ, R } from '../base/space.js';
import { stationFrame } from './mesh.js';
import { supports } from './supports.js';

export const halfStop=57.51;
export const spacing=.65;
// Nominal platform length is measured in the unrolled land survey. At
// high elevation the ends are closer in world space by up to 2.65 m.
export function stationHalf(stop){
  const [ds,dz]=stop.tangent;
  return (stop.length||115)*.5*Math.hypot(ds*(1-stop.point[2]/R),dz);
}
export function fixtureClear(course,d,margin=.25){
  return Math.abs(stationDistance(course.line,d))>halfStop+margin;
}
export function depthAt(course,d) {
  if(!course.line.closed)return 2.21;
  // A shallower steel box clears the step-free route under East.
  return 2.21-.47*smooth(450,466,d)*(1-smooth(504,520,d));
}

export function stationDistance(line,d){
  let best=1e9;
  for(const stop of line.stations){
    const v=line.closed?wrap(d-stop.d,line.length):d-stop.d;
    if(Math.abs(v)<Math.abs(best))best=v;
  }
  return best;
}

export function sampleSpan(course,a,b,step){
  const n=Math.max(1,Math.ceil((b-a)/step)),out=new Array(n+1);
  for(let i=0;i<=n;i++)out[i]=stationFrame(course,i===n?b:a+(b-a)*i/n);
  return out;
}
export function eachStation(a,b,step,offset,cb) {
  const j=Math.ceil((a-offset)/step),end=(b-offset)/step;
  for(let i=j;i<end;i++)cb(i*step+offset,i);
}
export function makeCourse(line,portals,height){
  const plan=supports[line.route];
  const end=line.length;
  const count=Math.ceil(end/92);
  const breaks=[];
  const cuts=line.closed?portals.cuts:[];
  const bores=line.closed?portals.bores:[];
  const course={line,height,portals,bores,cuts,boreAt:portals.boreAt,pages:[]};
  for(const s of line.stations)for(const dir of [-1,1]) {
    const d=s.d+dir*halfStop;
    breaks.push(line.closed?mod(d,end):d);
  }
  for (const cut of cuts)breaks.push(cut.start,cut.mouth,...cut.knees);
  for (const turn of line.crossovers)breaks.push(turn.d0,turn.d1);
  breaks.sort((a,b)=>a-b);
  const piers=plan.piers.map(row=>{
    const [raw,x=0,other]=Array.isArray(row)?row:[row];
    const d=line.closed?mod(raw,end):raw;
    const station=Math.abs(stationDistance(line,d))<halfStop;
    const slim=other===0;
    const legs=other?[x,other]:[x];
    const foot=(x,axis)=>{
      const p=toSHZ(line.point(axis,x));
      const ground=height(p.x,p.z);
      return {x,p,ground,low:ground-p.y,wet:ground<-2.5,axis};
    };
    const support=legs.map(x=>foot(x,d));
    const extra=plan.struts.find(entry=>entry[0]===raw);
    const struts=extra?[foot(extra[1],d-3.2),foot(extra[2],d+3.2)]:[];
    return {d,support,struts,slim,station,arch:plan.arches.some(pair=>pair.includes(raw))};
  });
  course.piers=piers;
  for(let i=0;i<count;i++){
    const a=end*i/count,b=end*(i+1)/count,mid=(a+b)/2;
    const mark=[a,...breaks.filter(d=>d>a+.001&&d<b-.001),b],segments=[];
    for(let j=1;j<mark.length;j++){
      const a=mark[j-1],b=mark[j],d=(a+b)/2;
      const station=Math.abs(stationDistance(line,d))<halfStop;
      const bore=bores.find(t=>d>=t.start&&d<=t.end);
      const cut=cuts.find(t=>(d-t.start)*t.sign>=0&&(t.mouth-d)*t.sign>=0);
      const turn=line.crossovers.find(t=>d>=t.d0&&d<=t.d1);
      segments.push({a,b,station,bore,cut,turn});
    }
    const owns=d=>d>=a&&d<b;
    const p=line.point(mid);
    const page={
      course,a,b,i,segments,center:p,sphere:new Sphere(p,Math.hypot((b-a)*.5,32)),
      starts:line.stations.flatMap(s=>[-1,1].map(sign=>({
        sign,half:stationHalf(s),stop:s,d:line.closed?mod(s.d+sign*halfStop,end):s.d+sign*halfStop
      }))).filter(x=>owns(x.d)),
      piers:piers.filter(item=>owns(item.d)),
      arches:plan.arches.filter(([lo,hi])=>lo<b&&hi>a),
      mouths:cuts.filter(c=>owns(c.mouth)),
      ends:line.closed?[]:[...(i===0?[-1]:[]),...(i===count-1?[1]:[])],
      km:Math.floor(mid/1000),
      current:0,wanted:0,cache:[null,null,null],distance:0
    };
    // The skyline arches are above the grade and the tallest bents are
    // below it. Include both before allocating any close geometry.
    if(page.arches.length)page.sphere.radius+=11;
    for(const bent of page.piers)for(const leg of bent.support.concat(bent.struts)){
      const foot=toXYZ(leg.p.x,leg.ground-2.29,leg.p.z);
      page.sphere.radius=Math.max(page.sphere.radius,foot.distanceTo(p)+2.26);
    }
    course.pages.push(page);
  }
  return course;
}
