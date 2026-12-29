import {C,L,R,wrap} from '../../../base/space.js';
import {bridgesFor,topology,nodalUnit} from './topology.js';
import {role,users} from './types.js';
import {catalogue} from './catalogue.js';
import {makeTour} from './tour.js';
export {vehicleTypes} from './types.js';

const column=s=>Math.floor((s/C+.5)*512);
const row=z=>Math.min(639,Math.max(0,Math.floor((z/L+.5)*640)));
const clamp=t=>Math.max(0,Math.min(1,t));
async function index(map,decks,preferred){
  if(preferred&&typeof Worker!=='undefined'){
    let worker;
    try{
      worker=new Worker(new URL('./junctions.worker.js',import.meta.url),{type:'module'});
      const {xy,addresses,count,items,entrances}=map;
      return await new Promise((accept,reject)=>{
        worker.onmessage=e=>accept(e.data);
        worker.onerror=e=>{e.preventDefault();reject(e)};
        worker.postMessage({map:{xy,addresses,count,items,entrances},bridges:decks});
      });
    }catch{
      // Some embedding contexts cannot start a module worker. The original
      // arrays are always held by the street renderer and were not detached.
    }finally{worker?.terminate()}
  }
  const t=performance.now();
  const result=topology(map,decks);
  result.stats.mainMs=performance.now()-t;
  return result;
}

export async function createWaysGraph(app,{worker=true}={}){
  const {routes,roads:{map}}=app.ways;
  const data=await index(map,bridgesFor(routes),worker);
  const graph=useGraph(data,map,routes,app.land.height);
  graph.tour=(id,mode,options)=>makeTour(graph,id,mode,options,app.barriers);
  graph.catalogue=(s,z,range,mode,options)=>catalogue(graph,s,z,range,mode,options);
  return graph;
}

// Width perpendicular to the road is transformed by the determinant of the
// circumferential contraction divided by the length of the transformed axis.
// Compute grades only for requested streets. This avoids copying the entire
// terrain to the worker and avoids measuring distant paths at start-up.
export function useGraph(data,map,routes,height){
  const {nodes,end,source,code,head,links,ranges,stats}=data;
  const edgeCount=source.length;
  const length=new Float32Array(edgeCount),width=new Float32Array(edgeCount);
  const grade=new Float32Array(edgeCount),taper=new Float32Array(edgeCount);
  const masks=new Uint8Array(edgeCount),seen=new Uint32Array(edgeCount);
  const ready=new Uint8Array(edgeCount);
  stats.metricBytes=length.byteLength*4+masks.byteLength*2+seen.byteLength;
  let mark=0;
  function node(id){
    if(id<0||id>=nodes.length/2)throw RangeError('Unknown street node');
    const s=nodes[2*id]/nodalUnit,z=nodes[2*id+1]/nodalUnit;
    return {id,s,z,h:height(s,z),degree:head[id+1]-head[id]};
  }
  function others(e,id){return end[e*2]+end[e*2+1]-id}
  function measure(i){
    if(ready[i])return;
    ready[i]=1;
    const a=end[i*2],b=end[i*2+1],j=source[i];
    const k=code[i]>>8,w=(code[i]&255)*.1;
    const s=nodes[a*2]/nodalUnit,z=nodes[a*2+1]/nodalUnit;
    const dx=nodes[b*2]/nodalUnit-s,dz=nodes[b*2+1]/nodalUnit-z;
    const span=Math.hypot(dx,dz),r=j<0?routes[-j-1]:null;
    const turns=Math.max(1,Math.ceil(span/.923));
    let last=r?r.h(0):height(s,z);
    let maxGrade=0,minWidth=w,run=0;
    for(let u=1;u<=turns;u++){
      const t=u/turns;
      const h=r?r.h(r.length*t):height(s+t*dx,z+t*dz);
      const factor=1-(last+h)*.5/R;
      const flat=Math.hypot(dx*factor,dz);
      minWidth=Math.min(minWidth,w*factor*span/Math.max(1.e-8,flat));
      maxGrade=Math.max(maxGrade,Math.abs(h-last)*turns/Math.max(1.e-8,flat));
      run+=Math.hypot(flat/turns,h-last);
      last=h;
    }
    let usable=minWidth;
    if(k>=5){
      // A snapped private end may use a few centimetres of its allowance.
      const at=4*j,x=map.xy[at],y=map.xy[at+1],u=map.xy[at+2],v=map.xy[at+3];
      const distance=(p,q)=>{
        const t=clamp(((p-x)*u+(q-y)*v)/(u*u+v*v));
        return Math.hypot(p-x-t*u,q-y-t*v);
      };
      usable-=2*Math.max(distance(s,z),distance(s+dx,z+dz));
    }
    length[i]=run;grade[i]=maxGrade;width[i]=minWidth;taper[i]=usable;
    // The last private spur runs under a stoop. Preserve it in the survey,
    // but circulating actors never travel the final metres into a building.
    const leaf=k>=5&&(head[a+1]-head[a]===1||head[b+1]-head[b]===1);
    masks[i]=run>.00024?users(k,minWidth,maxGrade,usable,leaf):0;
  }
  function edge(id){
    if(!Number.isInteger(id)||id<0||id>=edgeCount)throw RangeError('Unknown street edge');
    measure(id);
    return {
      id,a:end[id*2],b:end[id*2+1],width:(code[id]&255)*.1,
      physicalWidth:width[id],usableWidth:taper[id],kind:code[id]>>8,length:length[id],
      grade:grade[id],modes:masks[id],source:source[id]
    };
  }
  function incident(v,mode){
    const edges=[];
    const bit=mode?role(mode).bit:0;
    for(let j=head[v];j<head[v+1];j++){
      const e=links[j];if(bit)measure(e);
      if(bit===0||masks[e]&bit)edges.push(e);
    }
    return edges;
  }
  function nearby(s,z,radius,mode){
    if(!(radius>=0&&radius<1.e5))throw RangeError('Invalid street search radius');
    const bit=mode?role(mode).bit:0;
    const h=height(s,z),scale=1-h/R;
    const left=column(s-(radius+1)/scale),right=column(s+(radius+1)/scale);
    const low=row(z-radius-1),high=row(z+radius+1);
    const matches=[];
    if(++mark>=4294967296){mark=1;seen.fill(0)}
    function consider(i){
      if(seen[i]===mark)return;
      seen[i]=mark;
      const a=2*end[i*2],b=2*end[i*2+1];
      const x=wrap(nodes[a]/nodalUnit-s,C)*scale,y=nodes[a+1]/nodalUnit-z;
      const u=(nodes[b]-nodes[a])*scale/nodalUnit,v=(nodes[b+1]-nodes[a+1])/nodalUnit;
      const t=clamp(-(x*u+y*v)/Math.max(.000001,u*u+v*v));
      const d=(x+t*u)**2+(y+t*v)**2;
      if(d>radius*radius)return;
      if(bit){measure(i);if(!(masks[i]&bit))return}
      matches.push([d,i]);
    }
    for(let y=low;y<=high;y++)for(let x=left;x<=right;x++){
      const bits=map.addresses[(x&511)+512*y],start=bits&0xffffff;
      for(let j=start;j<start+(bits>>>24);j++){
        const k=map.addresses[j]&1048575;
        if(k<map.items)for(let e=ranges[k];e<ranges[k+1];e++)consider(e);
      }
    }
    for(let i=ranges[map.items];i<edgeCount;i++)consider(i);
    matches.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    return matches.map(hit=>hit[1]);
  }
  return {
    node,edge,links:incident,nearby,
    supports(id,mode){measure(id);return !!(masks[id]&role(mode).bit)},
    other:others,stats,nodeCount:nodes.length/2,edgeCount,
    // The itinerary maker uses these exact surface functions for contact.
    height,deck:i=>source[i]<0?routes[-source[i]-1]:null,
    data,map
  };
}

