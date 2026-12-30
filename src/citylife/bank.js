import {promenade} from '../land/estate/routes/promenade.js';
import {Y,rng} from '../base/space.js';
import {onDuty} from './hours.js';
import {riverShifts} from './commute.js';
import {circuit} from './route.js';

// The passages through the former cooperage are narrow. On the sections
// which are shared in both directions, offset the centre line with a
// bounded miter. Keep right at the forks so both directions join their
// own lane, without asking the returning traffic to cross the outward lane.
// A round turn at each end keeps the two sides connected.
function side(points,offset){
  const next=(a,b)=>{
    const x=b.s-a.s,z=b.z-a.z;
    const n=Math.hypot(x,z);
    if(n<.01)throw Error('Coincident points on the garden walk');
    return [-z/n,x/n];
  };
  const segments=points.slice(1).map((b,i)=>next(points[i],b));
  return points.map((p,i)=>{
    const a=segments[Math.max(0,i-1)],b=segments[Math.min(i,segments.length-1)];
    const m=offset/Math.max(1.34,1+a[0]*b[0]+a[1]*b[1]);
    return [p.s+(a[0]+b[0])*m,p.z+(a[1]+b[1])*m,1.083];
  });
}
function turn(p,q){
  const [x,z]=p[p.length-1],[u,v]=q[0];
  const dx=u-x,dz=v-z;
  const diameter=Math.hypot(dx,dz);
  if(diameter<.52||diameter>1.13)throw Error('Disjoint walking paths');
  return Array.from({length:7},(_,j)=>{
    const t=(j+1)*Math.PI/8,c=.5*Math.cos(t),s=-.5*Math.sin(t);
    return [(x+u)*.5-dx*c+dz*s,(z+v)*.5-dz*c-dx*s,.16];
  });
}
function loop(go,back,width=.391){
  const a=side(go,width),b=side(back,width);
  return [...a,...turn(a,b),...b,...turn(b,a)];
}
const backwards=a=>a.slice().reverse();
export function bankPaths(w){
  if(!w.west)return [];
  const {west,garden,bridgeWest,bypass,bridgeEast,eastYard,avenue,east,school,ramp}=w;
  // The western walk leaves the towpath at the shelter. On the return
  // it comes back through the old grove. Two independent loops to the
  // east visit the tea tables and the school above the flood doors.
  const toMill=[...garden.slice(1,-1),...west.slice(7),...bridgeWest.slice(1,-1)];
  const fromMill=backwards([...garden.slice(1,-1),...west.slice(7,19),...bypass,...west.slice(24),...bridgeWest.slice(1,-1)]);
  const tea=[...bridgeEast.slice(1),...eastYard.slice(1,3)];
  const returnTea=[...eastYard.slice(3),avenue[1],...backwards(bridgeEast.slice(1,13))];
  // The tea walk is a circuit with just one shared section. Keep the
  // corner at the cafe facing the entrance, with room for its two chairs.
  const right=side(tea,.363),left=side(returnTea,.363);
  left[eastYard.length-4][2]=1.635;
  const westGate=turn(left,right);
  const toSchool=east.slice(1,-1);
  const fromSchool=backwards([...east.slice(1,18),...school.slice(0,10),
    ...backwards(ramp.slice(1,-1)),...east.slice(22,-1)]);
  return [
    ['Mill gardens',1.203,13,loop(toMill,fromMill)],
    ['Net makers',1.37,5,[...right,...left,...westGate]],
    ['Flood doors',1.14,8,loop(toSchool,fromSchool,.357)]
  ];
}

// Seat numbers are contact positions, in the same order as the district
// survey. Each pair of cafe chairs faces the other across a table.
const visits=[
  [1,326,486],[2,329,501],[3,333,476],[4,919,1260],[6,577,772],
  [7,352,461],[8,355,504],[9,362,509],[10,672,802],[11,687,824],
  [13,880,1035],[14,389,535],[16,372,434],[17,383,453],[18,334,455],
  [20,771,908],[23,1059,1271],[24,887,1285],[26,340,517],[28,317,493],
  [30,327,507],[32,604,891],[34,725,938],[37,506,698],[38,913,1186],
  [41,804,1067],[43,328,448],[45,1075,1255]
];
function places(app,seats){
  const roster=new Map(visits.map(([index,a,b])=>[index,[a,b]]));
  const count=new Map();
  for(const [n,p] of seats.entries()){
    const {site,frame}=p;
    const slot=count.get(site)??0;
    count.set(site,slot+1);
    const id=app.civic.seatKeys.get(site)?.[slot];
    const neighbours=site.neighbours??=[];
    const key=p.key=id??'bank-rest-'+n;
    if(!id){
      const up=Y.clone().applyQuaternion(frame.q);
      const front=frame.point(0,0,1).sub(frame.p);
      const cutoff=front.dot(frame.p)+.08;
      app.actions.add({
        id:key,label:site.kind==='bower'?'Sit under the copper roof':'Sit by the river',
        point:frame.point(0,.127,.077),fixed:true,reach:2.27,radius:.38,weight:.9,
        enabled:()=>!neighbours[slot]?.present&&front.dot(app.camera.position)>cutoff,
        inspect:{eye:frame.point(0,.769,.012),target:frame.point(.139,.898,4.676),
          up,seatKey:key,turn:2.06,lean:1.03,vertical:60,horizontal:51,back:'Stand up'}
      });
    }
    if(!roster.has(n))continue;
    const person=app.crowd.settle(2710+n,frame,[0,0,0,0],true,
      {seatKey:key,hours:roster.get(n),converse:site.kind==='cafe'});
    neighbours[slot]=person;
    p.person=person;
  }
}
export function bankJobs(walks){
  const rand=rng(38425);
  let first=2800;
  const jobs=bankPaths(walks).map(([name,speed,n,knots])=>{
    const slots=Array.from({length:n},(_,i)=>[first++,(i+rand(.15,.78))/n]);
    const schedule=slots.map((slot,i)=>i%5===3?[rand(975,1112),rand(1350,1564)%1440]:
      i%5===2?[rand(681,816),rand(1066,1248)]:
      i%5===1?[rand(316,372),rand(918,1174)]:[rand(267,347),rand(553,856)]);
    return {name,speed,knots,slots,schedule,length:circuit(knots).length};
  });
  return riverShifts(jobs,rand);
}
export function gardenWalks(app){
  const survey=promenade(app);
  places(app,survey.seats);
  const groups=[];
  for(const {name,speed,knots,slots,schedule} of bankJobs(survey.walks)){
    const items=app.crowd.circuitGroup(knots,slots,speed);
    const path=items[0].path;path.name=name;
    for(const [i,w] of items.entries()){
      const a=w.actor;
      a.hours=schedule[i];a.local=true;a.present=onDuty(app.time.hour,a.hours);
    }
    groups.push({name,items,path});
  }
  return {...survey,groups};
}
