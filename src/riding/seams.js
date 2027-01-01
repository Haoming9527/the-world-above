import {Vector3} from 'three';
import {smooth} from '../base/space.js';

// Fit the web once. Solve for the coefficients of the joint transform,
// including its rotation, so the same surface follows every intermediate
// turn. Keep the fingers, the cuff, and the first row around the thumb
// fixed. Treat UV splits as a single point on the material.
export function* fitSeams(entries,index,ring){
  const slot=new Map(),weld=new Map(),points=[],values=[];
  for(const e of entries){
    const {x,y,z,point,root}=e;
    const key=x+' '+y+' '+z;
    const k=slot.set(e.i,weld.get(key)??points.length).get(e.i);
    e.slot=k;
    if(k<points.length)continue;
    weld.set(key,k);
    const a=point.clone();
    a.x+=e.extend;
    a.multiplyScalar(1-root);
    a.y-=4.5*e.heel-1.35*e.lift;
    a.z-=6.5*e.heel-1.3*e.lift;
    a.x+=-2.35*e.bulge;
    a.y+=5*e.bulge;
    a.z+=-7*e.bulge;
    const relative=new Vector3(x-51,y-1.2,z+50.9).multiplyScalar(root);
    values.push(a.x,a.y,a.z,e.grasp*2*(1-root)+8.19*e.bulge,root,relative.x,relative.y,relative.z);
    const edge=Math.hypot(.86*(x-51),z+50.9,.71*(y-1.2));
    const flex=smooth(-6,0,y)*smooth(-12,-27,z)*(1-smooth(35,52,edge))*(1-smooth(29,48,y));
    points.push({x,y,z,flex,neighbours:new Set()});
  }
  for(const {i,depth,side} of ring){
    slot.set(i,points.length);
    const x=-depth,y=-3.2,z=side;
    points.push({x:x+51,y:y+1.2,z:z-50.9,flex:0});
    values.push(0,0,0,0,1,x,y,z);
  }
  const f=index.array;
  for(let j=0;j<f.length;j+=3){
    if(!slot.has(f[j]))continue;
    const a=slot.get(f[j]),b=slot.get(f[j+1]),c=slot.get(f[j+2]);
    if(b===undefined||c===undefined)continue;
    if(points[a].flex)points[a].neighbours.add(b).add(c);
    if(points[b].flex)points[b].neighbours.add(c).add(a);
    if(points[c].flex)points[c].neighbours.add(a).add(b);
  }
  yield;
  const live=[],weights=[],to=[];
  for(let k=0;k<points.length;k++){
    const p=points[k];
    if(!p.flex)continue;
    const first=to.length;
    let sum=0;
    for(const j of p.neighbours){
      const n=points[j];
      const gain=1/Math.sqrt(2+(p.x-n.x)**2+(p.y-n.y)**2+(p.z-n.z)**2);
      weights.push(gain);to.push(8*j);sum+=gain;
    }
    if(!sum)continue;
    const strength=.6*p.flex;
    for(let j=first;j<to.length;j++)weights[j]*=strength/sum;
    live.push({k:8*k,first,last:to.length,strength});
  }
  let a=Float64Array.from(values),b=a.slice();
  for(let j=0;j<36;j++){
    if(j%8===0)yield;
    for(const {k,first,last,strength} of live){
      for(let i=k;i<k+8;i++)b[i]=(1-strength)*a[i];
      for(let m=first;m<last;m++){
        const w=weights[m],offset=to[m]-k;
        for(let i=k;i<k+8;i++)b[i]+=w*a[i+offset];
      }
    }
    [a,b]=[b,a];
  }
  for(const e of entries){
    const k=8*e.slot;
    e.point.fromArray(a,k);
    e.grasp=a[k+3];e.root=a[k+4];e.out=new Vector3().fromArray(a,k+5);
  }
}

// Unroll the leather between the wrist and the cut edge against both
// hand shapes. The boundary is fixed to the metric crochet courses.
// Interior springs seek the mean of their lengths at rest and under load.
export function* cutGusset(attrs,index,entries,ring,pose){
  const {position,uv}=attrs,ids=new Map(),points=[],shared=[];
  function add(i,u,v,fixed){
    const p={i,u,v,fixed,du:0,dv:0,weight:0};
    ids.set(i,p);points.push(p);
    return p;
  }
  for(const {i,x,y,z,slot} of entries){
    if(y<0||y>28||x>=79||z>=-17||z< -88)continue;
    const a=Math.atan2((z+50.9)/15,(51-x)/12.5);
    if(Math.abs(a)>2.39)continue;
    const radius=Math.hypot(.98*(51-x),z+50.9);
    const s=1.45-Math.hypot(y,Math.max(0,radius-14));
    const u=a*(13.24+.33*Math.max(0,radius-14))-.71;
    if(shared[slot])ids.set(i,shared[slot]);
    else shared[slot]=add(i,u,s,false);
  }
  for(const {i} of ring)add(i,(uv.getY(i)-.5)*83.2,3.2,true);
  const f=index.array,edges=[];
  function link(a,b){
    if(a===b||a.fixed&&b.fixed||Math.abs(a.u-b.u)>18)return;
    edges.push({a,b,length:0});
    a.weight++;b.weight++;
  }
  for(let j=0;j<f.length;j+=3){
    const a=ids.get(f[j]);
    if(!a)continue;
    const b=ids.get(f[j+1]),c=ids.get(f[j+2]);
    if(b&&c){link(a,b);link(b,c);link(c,a)}
  }
  yield;
  const v=new Vector3(),d=new Vector3();
  for(const reach of [0,1]){
    pose(reach);
    for(const edge of edges){
      v.fromBufferAttribute(position,edge.a.i);
      d.fromBufferAttribute(position,edge.b.i);
      edge.length+=500*v.distanceTo(d);
    }
    yield;
  }
  for(let step=0;step<32;step++){
    if(step%12===0)yield;
    for(const {a,b,length} of edges){
      const x=b.u-a.u,y=b.v-a.v;
      const gain=1-length/Math.sqrt(.0001+x*x+y*y);
      a.du+=gain*x;a.dv+=gain*y;b.du-=gain*x;b.dv-=gain*y;
    }
    for(const p of points)if(!p.fixed&&p.weight){
      p.u+=.86*p.du/p.weight;p.v+=.86*p.dv/p.weight;
      p.du=p.dv=0;
    }
  }
  for(const [i,{u,v,fixed}] of ids)if(!fixed)uv.setXY(i,.5+v/160,.5+u/160);
}
