import {R,mod} from '../../../base/space.js';

const clamp=t=>Math.max(0,Math.min(1,t));
const difference=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

// Exact circular tangents in a local metric frame. Stations on the output
// path are separated by at most 83 cm and no more than 2.5° of steering.
export function stations(g,chain,count,loop){
  const out=[];
  const decks=[];
  for(const item of chain)for(const {id} of item.refs){
    const r=g.deck(id);
    if(r&&!decks.includes(r))decks.push(r);
  }
  let run=0;
  function push(s,z,yaw,edge,radius){
    const bridge=g.deck(edge);
    const h=heightAt(g,decks,s,z);
    if(out.length){
      const b=out.at(-1);
      const d=Math.hypot((s-b.s)*(1-(h+b.h)*.5/R),z-b.z,h-b.h);
      if(d<1.e-5)return;
      run+=d;
    }
    out.push({s,z,h,yaw,edge,radius,bridge,d:run});
  }
  const n=chain.length;
  for(let i=0;i<count;i++){
    const A=chain[i],B=chain[(i+1)%n];
    const dx=B.ax-A.ex,dz=B.az-A.ez;
    const length=Math.hypot(dx*A.scale,dz);
    const turns=Math.max(1,Math.ceil(length/.823));
    let m=0;
    for(let j=0;j<turns;j++){
      const u=j/turns;
      const s=A.ex+dx*u,z=A.ez+dz*u;
      const distance=clamp((A.t+u*length)/Math.max(.0001,A.span))*A.run;
      while(m+1<A.refs.length&&distance>A.refs[m].end)m++;
      const level=g.height(s,z);
      const a=Math.atan2(dx*(1-level/R),dz);
      push(s,z,a,A.refs[m].id,Infinity);
    }
    if(B.t){
      const curve=Math.max(2,Math.ceil(Math.abs(B.theta)/.0427),Math.ceil(Math.abs(B.theta)*B.r/.319));
      for(let j=0;j<curve;j++){
        const u=j/curve;
        const yaw=B.before+u*B.theta;
        push(B.cx-B.signed*Math.cos(yaw)/B.scale,B.cz+B.signed*Math.sin(yaw),yaw,
          u<.5?A.refs.at(-1).id:B.refs[0].id,B.r);
      }
    }
    if(!loop&&i===count-1){
      push(B.ax,B.az,Math.atan2(dx*B.scale,dz),A.refs.at(-1).id,Infinity);
    }
  }
  if(loop&&out.length){
    const a=out[0];push(a.s,a.z,a.yaw,a.edge,a.radius);
  }
  return out;
}

function heightAt(g,decks,s,z){
  for(const r of decks){
    const [u,q]=r.from(s,z);
    if(u<=-1.47||u>=r.length+1.47||Math.abs(q)>=r.radius)continue;
    if(u>=0&&u<=r.length)return r.h(u,q);
    // An 80 mm expansion sill is exposed on the approach. A stride and
    // a wheelbase are longer than that step. Begin blending its surveyed
    // transverse height over the last approach rather than snapping when
    // the projected point switches to the deck edge.
    const station=u<0?0:r.length;
    const rise=r.h(station,q)-r.surveyed(station,q);
    const d=Math.abs(u-station)/1.47;
    return g.height(s,z)+rise*(1.-d*d*(3.-2.*d));
  }
  return g.height(s,z);
}

export function movement(g,path,refs,mode,user,loop,envelope){
  const n=path.length,length=path.at(-1).d;
  const frames=new Float32Array(n*4),edges=new Uint32Array(n);
  const decks=Array.from(new Set(path.flatMap(v=>v.bridge?[v.bridge]:[])));
  let minRadius=Infinity;
  for(let j=0;j<n;j++){
    const {s,z,yaw,d,edge,radius}=path[j];
    frames[j*4]=s;frames[j*4+1]=z;frames[j*4+2]=yaw;frames[j*4+3]=d;
    edges[j]=edge;minRadius=Math.min(minRadius,radius);
  }
  const wrapDistance=d=>loop?mod(d,length):Math.max(0,Math.min(length,d));
  const maxOffset=Math.max(.0,Math.min(envelope.spare,minRadius-user.radius));
  const side=(d,value,point)=>{
    const distance=wrapDistance(d);
    let left=0,right=n-1;
    while(left+1<right){
      const mid=(left+right)>>>1;
      if(frames[mid*4+3]<=distance)left=mid;else right=mid;
    }
    const i=left*4,d0=frames[i+3],d1=frames[i+7];
    const t=clamp((distance-d0)/Math.max(.00001,d1-d0));
    const yaw=frames[i+2]+difference(frames[i+2],frames[i+6])*t;
    const e=edges[t<.5?left:right];
    const x=frames[i]+t*(frames[i+4]-frames[i]);
    const z=frames[i+1]+t*(frames[i+5]-frames[i+1]);
    const h=heightAt(g,decks,x,z);
    point.s=x+value*Math.cos(yaw)/(1-h/R);
    point.z=z-value*Math.sin(yaw);
    point.h=value===0?h:heightAt(g,decks,point.s,point.z);
    point.yaw=yaw;point.edge=e;point.distance=distance;
    return point;
  };
  const a={},b={};
  function sample(distance,lateral=0,out={}){
    const offset=Math.max(-maxOffset,Math.min(maxOffset,lateral));
    side(distance,offset,out);
    side(distance-.65,offset,a);side(distance+.65,offset,b);
    const flat=Math.hypot((b.s-a.s)*(1-(a.h+b.h)*.5/R),b.z-a.z);
    const pitch=Math.atan2(b.h-a.h,flat);
    const d=loop?1.3:Math.max(.001,b.distance-a.distance);
    const raw=difference(a.yaw,b.yaw)/d;
    const curvature=raw/(1.-offset*raw);
    const code=g.data.code[out.edge];
    out.yaw=Math.atan2(Math.sin(out.yaw),Math.cos(out.yaw));
    out.pitch=pitch;out.curvature=curvature;
    out.width=(code&255)*.1;out.kind=code>>8;
    out.steering=Math.atan(user.base*curvature);
    out.speedLimit=Math.min(user.fast,Math.sqrt(user.acceleration/Math.max(.0001,Math.abs(curvature))));
    out.lateral=offset;
    return out;
  }
  return {
    mode,loop,length,sample,maxOffset,minRadius,maxGrade:envelope.maximum,
    bytes:frames.byteLength+edges.byteLength,edges:Uint32Array.from(refs,p=>p.id)
  };
}

