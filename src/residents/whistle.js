import {BufferAttribute} from 'three';
import {smooth} from '../base/space.js';

// The simplified interior chart skips some vertices on the rim of
// the lips. Find its long edges and retrace the full exterior boundary
// on the inside, keeping the two sets of UVs independent.
function lipSeams({attributes:{position:p,finish,ids},indices},points){
  const ix=indices[0].array,canonical=new Map(),boundary=new Map();
  const close=i=>ids.getX(i)===5&&finish.getX(i)%16===0&&Math.abs(p.getX(i))<.026&&
    Math.abs(p.getY(i)-1.51675)<.005&&p.getZ(i)>.114;
  function weld(i){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].join();
    if(!canonical.has(key))canonical.set(key,i);
    return canonical.get(key);
  }
  for(let k=0;k<ix.length;k+=3){
    if(!close(ix[k])&&!close(ix[k+1]))continue;
    for(let j=0;j<3;j++){
      const a=ix[k+j],b=ix[k+(j+1)%3];
      if(!close(a)||!close(b))continue;
      const x=weld(a),y=weld(b);
      if(!boundary.delete(y*65536+x))boundary.set(x*65536+y,{a,b,x,y,k,c:ix[k+(j+2)%3]});
    }
  }
  // The exterior is the first skin chart in each fitted vertex stream.
  const rim=new Map(),replace=new Map();
  for(const {a,x,y} of boundary.values())if(a===x)rim.set(x,y);
  for(const {a,b,c,x,y,k} of boundary.values()){
    if(a===x)continue;
    const arc=[];
    let v=y;
    while(rim.has(v)&&v!==x&&arc.length<=rim.size){
      v=rim.get(v);
      if(v!==x)arc.push(v);
    }
    if(v!==x||!arc.length)continue;
    const chain=[b];
    for(const source of arc){
      chain.push(p.count+points.length);
      points.push({a:b,b:a,source});
    }
    chain.push(a);
    replace.set(k,{chain,c});
  }
  return replace;
}

// The lower lip spans 5.5 mm between samples. Bisect long edges crossing
// the small opening. The test depends only on the edge so the two incident
// triangles always agree on all subdivisions, even across the UV cut.
function lipDetail(model){
  const {position:p,ids,finish}=model.attributes;
  const base=p.count,points=[],edges=new Map();
  const replace=lipSeams(model,points);
  const indices=[],ix=model.indices[0].array;
  const read=(i,k)=>i<base?p.getComponent(i,k):points[i-base].xyz[k];
  const near=i=>(i>=base||ids.getX(i)===5&&finish.getX(i)%16===0)&&read(i,2)>.122&&
    Math.abs(read(i,0))<.0085&&Math.abs(read(i,1)-1.51675)<.0057;
  for(const pt of points){
    pt.xyz=[0,1,2].map(k=>read(pt.source,k));
    const distance=i=>Math.hypot(...pt.xyz.map((x,k)=>x-read(i,k)));
    pt.t=distance(pt.a)/(distance(pt.a)+distance(pt.b));
  }
  const span=(a,b)=>near(a)&&near(b)?Math.abs(read(a,0)-read(b,0)):0;
  function split(a,b,c){
    const u=span(a,b),v=span(b,c),w=span(c,a);
    if(Math.max(u,v,w)<.00147){indices.push(a,b,c);return}
    if(v>u&&v>=w)return split(b,c,a);
    if(w>u&&w>v)return split(c,a,b);
    const key=Math.min(a,b)*65536+Math.max(a,b);
    if(!edges.has(key)){
      edges.set(key,base+points.length);
      points.push({a,b,t:.5,xyz:[0,1,2].map(k=>.5*(read(a,k)+read(b,k)))});
    }
    const mid=edges.get(key);
    split(a,mid,c);split(mid,b,c);
  }
  for(let i=0;i<ix.length;i+=3){
    if(replace.has(i)){
      const {chain,c}=replace.get(i);
      for(let j=1;j<chain.length;j++)split(chain[j],chain[j-1],c);
    }else if(near(ix[i])||near(ix[i+1]))split(ix[i],ix[i+1],ix[i+2]);
    else indices.push(ix[i],ix[i+1],ix[i+2]);
  }
  for(const [name,attr] of Object.entries(model.attributes)){
    const n=attr.itemSize,raw=new attr.array.constructor((base+points.length)*n);
    raw.set(attr.array);
    for(let i=0;i<points.length;i++){
      const {a,b,source,t}=points[i];
      for(let k=0;k<n;k++){
        const x=raw[n*a+k],y=raw[n*b+k];
        const discrete=name==='ids'||(name==='finish'&&k===0);
        let value=discrete?Math.max(x,y):x+t*(y-x);
        if(source!==undefined&&name!=='uv')value=raw[source*n+k];
        raw[(base+i)*n+k]=raw instanceof Float32Array?value:Math.round(value);
      }
    }
    model.attributes[name]=new BufferAttribute(raw,n,attr.normalized);
  }
  return new BufferAttribute(Uint16Array.from(indices),1);
}

// The lips meet the air a little before each note. Hold the embouchure
// through the brief break, then ease back into the smile.
export function whistle(age){
  if(!(age>0&&age<1.689))return 0;
  const held=smooth(0,.086,age)*(1-smooth(1.543,1.689,age));
  const first=(1-smooth(.579,.724,age))*(.321-.041*smooth(.26,.579,age));
  const second=smooth(.727,.843,age)*(.277+.032*smooth(.843,1.075,age)-.051*smooth(1.27,1.543,age));
  return held*(.679+first+second);
}

// Rest coordinates on the fitted head, in mm. The lip seam starts at
// y=1516.75 and rises towards each corner. Use the same field on both
// copies of the inner lip along the UV cut.
function shape(x,y,z){
  const u=Math.abs(x),v=Math.abs(y);
  const mouth=(1-smooth(16,44,u))*(1-smooth(4,26,v))*smooth(79,108,z);
  const cheek=(1-smooth(0,21,Math.abs(u-39)))*(1-smooth(2,25,Math.abs(y-6)))*smooth(72,104,z);
  const lip=(1-smooth(1,33,u))*(1-smooth(4,24,v));
  const slit=(1-smooth(1.53,7.84,u))*(1-smooth(.93,8.9,v));
  const upper=smooth(-.103,.103,y-.083*u);
  return [
    -.416*x*mouth+.64*Math.sign(x)*cheek,
    mouth*(-.73-2.7*smooth(1,25,u)+slit*(-1.58+3.17*upper-.069*u))+.38*cheek,
    mouth*lip*(7.55-1.34*(2*smooth(-6,7,y)-1))+.91*cheek
  ];
}

// Build one local displacement and normal target from the decoded mesh.
// Store the small vertex range in the same two-texel format as the grip,
// ahead of the final saddle survey. No new vertex stream or texture unit.
export function whistleTarget(model){
  const base=model.attributes.position.count;
  const detail=lipDetail(model);
  const {position:p,ids,finish}=model.attributes;
  const targets=new Map(),points=new Map();
  let start=p.count,end=0;
  for(let i=0;i<p.count;i++){
    if(ids.getX(i)!==5||finish.getX(i)%16)continue;
    const x=1000*p.getX(i),y=1000*p.getY(i)-1516.75,z=1000*p.getZ(i);
    if(Math.abs(x)>=60||Math.abs(y)>=32||z<=72)continue;
    const displacement=shape(x,y,z).map(d=>Math.round(d*48));
    if(displacement.every(v=>v===0))continue;
    const point=[x,y,z],key=point.join(',');
    if(!points.has(key))points.set(key,{displacement,n:[0,0,0]});
    targets.set(i,points.get(key));
    if(i<base){start=Math.min(start,i);end=Math.max(end,i)}
  }
  // Put the extra samples immediately after the face range in the atlas.
  const range=end-start+1;
  const data=new Uint8Array(2048*Math.ceil((range+p.count-base)/256));
  const ix=detail.array;
  function get(i,k){
    return p.getComponent(i,k)*1000+(targets.get(i)?.displacement[k]||0)/48;
  }
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2];
    if(!targets.has(a)&&!targets.has(b)&&!targets.has(c))continue;
    const u=[0,1,2].map(k=>get(b,k)-get(a,k));
    const v=[0,1,2].map(k=>get(c,k)-get(a,k));
    for(const j of [a,b,c]){
      const entry=targets.get(j);
      if(!entry)continue;
      const {n}=entry;
      n[0]+=u[1]*v[2]-u[2]*v[1];
      n[1]+=u[2]*v[0]-u[0]*v[2];
      n[2]+=u[0]*v[1]-u[1]*v[0];
    }
  }
  for(const [i,{displacement,n}] of targets){
    const offset=8*(i<base?i-start:i-base+range);
    const scale=127/Math.max(1e-8,Math.hypot(...n));
    const [x,y,z]=displacement;
    const packed=(512+x)|((512+y)<<10)|((512+z)<<20);
    for(let k=0;k<3;k++){
      data[offset+k]=packed>>>(8*k);
      data[offset+4+k]=128+Math.round(n[k]*scale);
    }
    data[offset+3]=128+(packed>>>24);
  }
  return {data,start,base,range,detail};
}
