import {R,rng} from '../../../base/space.js';

// Search over directed approaches. Reaching a junction on a different arm
// can make a previously impossible turn physically usable.
class Frontier{
  constructor(){this.q=[]}
  push(x){
    const q=this.q;
    let i=q.length;
    q.push(x);
    while(i){
      const p=(i-1)>>1;
      if(q[p].score<=x.score)break;
      q[i]=q[p];i=p;
    }
    q[i]=x;
  }
  pop(){
    const q=this.q,min=q[0],tail=q.pop();
    if(q.length){
      let i=0;
      while(i*2+1<q.length){
        let k=i*2+1;
        if(k+1<q.length&&q[k+1].score<q[k].score)k++;
        if(q[k].score>=tail.score)break;
        q[i]=q[k];i=k;
      }
      q[i]=tail;
    }
    return min;
  }
}

function orient(g,e,from){
  const to=e.a===from?e.b:e.a;
  const a=g.node(from),b=g.node(to);
  const dx=(b.s-a.s)*(1-(a.h+b.h)*.5/R),dz=b.z-a.z;
  const heading=Math.atan2(dx,dz);
  return {id:e.id,e,a,b,heading};
}
function preference(edge,bit){
  const k=edge.kind;
  if(bit===1)return k===0||k===3?.786:k===1&&edge.width>=5.1?1.329:.973;
  if(bit===2)return k===2?.649:k===0?1.147:.947;
  return .77+1.013/edge.physicalWidth;
}

function turn(a,b,user){
  const cos=Math.cos(b.heading-a.heading);
  if(cos<-.766)return Infinity;
  const deflection=1.-Math.sqrt(.5+.5*cos);
  const clearance=.5*Math.min(a.e.usableWidth,b.e.usableWidth)-user.half;
  if(deflection*user.radius>clearance+.072)return Infinity;
  return (1.-cos)*user.radius*1.723;
}

function closed(g,first,mode,user,options,random){
  const {distance,avoid,limit}=options;
  const end=first.a.id;
  const existing=new Map(),queue=new Frontier();
  const scale=1-first.a.h/R;
  const reach=Math.max(380,distance*3.147+first.e.length*2.1);
  const phase=random(0,Math.PI*2);
  const costBias=.313;
  const start=first.e.length;
  queue.push({step:first,d:start,cost:0,score:0,parent:null});
  const result=[];
  let inspected=0;
  while(queue.q.length&&++inspected<=limit){
    const pick=queue.pop(),prev=pick.step;
    if(pick.key!==undefined&&existing.get(pick.key)<pick.cost)continue;
    if(prev.b.id===end){
      const ordered=[];
      for(let p=pick;p;p=p.parent)ordered.push(p.step);
      if(ordered.length<3)continue;
      ordered.reverse();
      result.push({steps:ordered,penalty:Math.abs(distance-pick.d)});
      if(result.length>=3||pick.d>distance*.648)break;
      continue;
    }
    for(const id of g.links(prev.b.id,mode)){
      if(id===first.id||id===prev.id||avoid.has(id))continue;
      const step=orient(g,g.edge(id),prev.b.id),target=step.b;
      if(target.id===first.b.id)continue;
      const arriving=target.id===end;
      const extra=turn(prev,step,user)+(arriving?turn(step,first,user):0);
      if(!Number.isFinite(extra))continue;
      const d=pick.d+step.e.length;
      const remaining=Math.hypot((target.s-first.a.s)*scale,target.z-first.a.z);
      if(d+remaining>reach)continue;
      let loop=false;
      for(let p=pick.parent;p;p=p.parent)if(p.step.b.id===target.id){loop=true;break}
      if(loop)continue;
      const key=id*2+(target.id===step.e.a?1:0);
      const price=preference(step.e,user.bit);
      const bend=1.-costBias*Math.cos(step.heading-phase);
      const cost=pick.cost+extra+step.e.length*price*(bend+random(-.193,.217));
      if(existing.get(key)<=cost)continue;
      existing.set(key,cost);
      const regret=Math.max(0.,.51*distance-d-remaining);
      const score=cost+.861*remaining+.93*regret;
      queue.push({step,d,cost,score,key,parent:pick});
    }
  }
  result.sort((a,b)=>a.penalty-b.penalty);
  return result.map(q=>q.steps);
}

function onward(g,first,mode,user,options,random){
  const steps=[first],history=new Set([first.a.id,first.b.id]);
  let prev=first,d=first.e.length;
  while(d<options.distance&&steps.length<options.limit){
    let next,best=-Infinity;
    for(const id of g.links(prev.b.id,mode)){
      if(id===prev.id||options.avoid.has(id))continue;
      const step=orient(g,g.edge(id),prev.b.id);
      if(history.has(step.b.id))continue;
      const delta=turn(prev,step,user);
      if(!Number.isFinite(delta))continue;
      const score=random(.17,1.334)-preference(step.e,user.bit)*.77-delta*.211;
      if(score>best){best=score;next=step}
    }
    if(!next)break;
    history.add(next.b.id);
    d+=next.e.length;steps.push(next);prev=next;
  }
  return d<Math.min(15.,options.distance*.29)?[]:[steps];
}

export function itinerary(g,edge,mode,user,options,attempt){
  const random=rng(options.seed+attempt*112349);
  const flip=options.reverse??((attempt&1)!==(options.seed&1));
  const first=orient(g,edge,flip?edge.b:edge.a);
  const search=options.loop?closed:onward;
  return search(g,first,mode,user,options,random);
}

