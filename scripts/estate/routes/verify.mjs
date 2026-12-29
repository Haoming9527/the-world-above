import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {writeFile} from 'node:fs/promises';
import {routeSurvey} from './survey.mjs';
import {toXYZ} from '../../../src/base/space.js';
import {streetAt} from '../../../src/ways/survey.js';
import {createWaysGraph,vehicleTypes} from '../../../src/land/estate/routes/index.js';

const {values:q}=parseArgs({options:{
  plan:{type:'string',default:'public/estate'},
  report:{type:'string'},count:{type:'string',default:'6'},
  inspect:{type:'boolean'}
}});
const app=routeSurvey(q.plan);
const g=await createWaysGraph(app);
const {end,head,links,nodes,code}=g.data;
const report={stats:g.stats,tours:{},examples:[]};
assert.equal(head[head.length-1],g.edgeCount*2);
function topology(){
  const observed=new Set(),visited=new Uint8Array(g.nodeCount),stack=[0];
  let sum=0,low=Infinity,big=0;
  while(stack.length){
    const k=stack.pop();
    if(visited[k])continue;
    visited[k]=1;
    assert.ok(head[k]<head[k+1]);
    for(let j=head[k];j<head[k+1];j++){
      const i=links[j];
      assert.ok(end[2*i]===k||end[2*i+1]===k);
      const next=g.other(i,k);
      if(!visited[next])stack.push(next);
    }
  }
  const disconnected=visited.reduce((a,b)=>a+1-b,0);
  assert.equal(disconnected,0);
  const classes={};
  for(let i=0;i<g.edgeCount;i++){
    const e=g.edge(i),a=e.a,b=e.b;
    const key=Math.min(a,b)*1048576+Math.max(a,b);
    assert.ok(a!==b&&!observed.has(key));
    assert.ok(Number.isFinite(nodes[2*a]+nodes[2*b+1]+e.length+e.grade+e.usableWidth));
    assert.ok(e.width>0&&e.physicalWidth>0&&e.length>0);
    assert.ok(e.kind===4?e.source<0:e.source>=0);
    assert.ok(!(e.modes&12)||e.kind===1);
    assert.ok(!(e.modes&8)||e.physicalWidth>=vehicleTypes.bus.minWidth);
    assert.ok(!(e.modes&2)||e.kind<=4);
    assert.equal(e.modes&1,g.supports(i,'walk')?1:0);
    assert.equal(e.kind,code[i]>>8);
    classes[e.modes]=(classes[e.modes]||0)+1;
    sum+=e.length;low=Math.min(low,e.length);big=Math.max(big,e.length);
    observed.add(key);
  }
  report.topology={disconnected,classes,lengthKm:sum*.001,minSpan:low,maxSpan:big};
}
const delta=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const regions=[
  ['Tamarind',0,0,1260],['Market',3240,-984,985],['Mills',-78,-4250,1021],
  ['Weir',569,-9510,964],['Harbour',-910,126,1003],['South',687,8975,1132],
  ['Inner bend',-3380,1056,1026],['Ring farms',5185,-262,947]
];
const issues=[];
function inspect(r,report,site){
  const m=vehicleTypes[r.mode],step=.317;
  const start=r.sample(0),end=r.sample(r.length);
  if(r.loop){
    const seam=Math.hypot(start.s-end.s,start.h-end.h,start.z-end.z,delta(start.yaw,end.yaw));
    assert.ok(seam<1.e-5);
  }
  const deck=r.edges.some(id=>g.deck(id));
  let prev=null,old=null;
  for(let d=0;d<r.length;d+=step){
    const p=r.sample(d),{s,z,h,yaw,pitch,curvature,steering,speedLimit}=p;
    assert.ok(Number.isFinite(s+z+h+yaw+pitch+curvature+steering+speedLimit));
    assert.ok(speedLimit<=m.fast+.0001);
    assert.ok(g.supports(p.edge,r.mode));
    report.samples++;
    const actual=toXYZ(s,h,z);
    const point={x:s,y:h,z};
    app.barriers.resolve(point);
    if(Math.hypot(point.x-s,point.z-z)>.001)report.contacts++;
    if(!deck&&streetAt(g.map,s,z)===-1)report.offRoad++;
    if(prev){
      const travel=actual.distanceTo(old),k=delta(yaw,prev.yaw)/step;
      const err=Math.abs(travel-step);
      report.maxLengthError=Math.max(report.maxLengthError,err);
      report.maxRelativeTurn=Math.max(report.maxRelativeTurn,k*m.radius);
      if(err>.025||k*m.radius>1.14){
        if(issues.length<18)issues.push({site,...r.request,d,err,k});
        report.drifts++;
      }
    }
    old=actual;prev=p;
  }
}
topology();
for(const mode of Object.keys(vehicleTypes)){
  const stats=report.tours[mode]={routes:0,metres:0,samples:0,maxLengthError:0,maxRelativeTurn:0,
    contacts:0,offRoad:0,drifts:0};
  for(const [name,s,z,reach] of regions){
    const options={count:+q.count,seed:87,candidates:127};
    for(const route of g.catalogue(s,z,reach,mode,options)){
      const e=g.tour(route.request.id,mode,route.request);
      assert.deepEqual(e.edges,route.edges);
      assert.equal(e.length,route.length);
      inspect(route,stats,name);
      stats.routes++;stats.metres+=route.length;
      report.examples.push({site:name,...route.request,length:route.length,degree:route.edges.length,
        grade:route.maxGrade,offset:route.maxOffset,bytes:route.bytes});
    }
  }
  console.log(mode,stats);
}
report.issues=issues;
if(q.report)await writeFile(q.report,JSON.stringify(report,null,2));
console.log('Topology',report.topology,'examples',report.examples.length);
if(!q.inspect){
  assert.ok(!issues.length,JSON.stringify(issues.slice(0,3)));
  for(const q of Object.values(report.tours)){
    assert.ok(q.routes>0);assert.equal(q.drifts+q.contacts+q.offRoad,0);
  }
}

