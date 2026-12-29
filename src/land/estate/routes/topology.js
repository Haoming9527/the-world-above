// Compact undirected graph built from the same strokes the ground draws.
// Topology alone is a worker job. Physical width, grade and travel distance
// are evaluated against live terrain only for the corridors a caller uses.
const columns=512,rows=640;
// Signed fixed point keeps adjacent submillimetre projected junctions
// distinct even beyond z = 8 km. Float32 would collapse six short links.
export const nodalUnit=131072;
const circumference=Math.PI*5120;
const cell=(x,z)=>((Math.floor((x/circumference+.5)*columns)&511)+
  512*Math.min(639,Math.max(0,Math.floor((z/20480+.5)*rows))));
const unit=t=>Math.min(1,Math.max(0,t));
const EPS=1.e-8;
const key=(x,z)=>Math.round((x+9000)*1000)*24000000+Math.round((z+11000)*1000);
const third=x=>Math.round(3*x)/3;

export function bridgesFor(routes){
  const list=[];
  for(let id=0;id<routes.length;id++){
    const r=routes[id];
    // The East deck feeds a separate authored complex. Keep the eight
    // ordinary bank crossings. Their two centreline ends are public gates.
    if(r.ramp||r.east)continue;
    list.push([id,r.width,r.S(0),r.Z(0),r.S(r.length),r.Z(r.length)]);
  }
  return list;
}

export function topology({xy,addresses,count,items,entrances},bridges){
  const firstPrivate=items-entrances;
  const coords=new Float64Array(items*4),code=new Uint16Array(items);
  const one=new Uint32Array(items),two=new Uint32Array(items);
  const nodes=[],keys=new Map(),alias=new Map();
  let publicEnd=0;
  const cuts=new Array(items);
  let intersections=0,joins=0,omitted=0;
  function vertex(x,z){
    const k=key(x,z);
    const old=keys.get(k);if(old!==undefined)return old;
    const id=nodes.length/2;
    nodes.push(x,z);keys.set(k,id);
    return id;
  }
  for(let i=columns*rows;i<addresses.length;i++){
    const a=addresses[i],id=a&1048575;
    if(id<items&&a)code[id]=a>>>20;
  }
  for(let i=0;i<items;i++){
    if(i>=count&&i<firstPrivate)continue;
    if(!code[i])throw Error('Street index is missing width information');
    const j=i*4;
    const x=third(xy[j]),z=third(xy[j+1]);
    const ex=third(xy[j]+xy[j+2]),ez=third(xy[j+1]+xy[j+3]);
    coords[j]=x;coords[j+1]=z;coords[j+2]=ex-x;coords[j+3]=ez-z;
    one[i]=vertex(x,z);two[i]=vertex(ex,ez);
    if(i<count)publicEnd=nodes.length/2;
  }
  const nearest=new Float32Array(2*entrances).fill(.2367**2);
  const owner=new Int32Array(2*entrances).fill(-1);
  const param=new Float64Array(2*entrances);
  function divide(i,id,t){
    if(id===one[i]||id===two[i]||t<=EPS||t>=1.-EPS)return;
    const points=cuts[i]??(cuts[i]=[]);
    points.push([t,id]);
  }
  // A short approach ends on a previously surveyed centreline, rounded
  // independently to the nearest third of a metre in s and z. Project a
  // free end back by at most half the diagonal of that quantisation cell.
  function project(i,j,tile){
    const p=i*4,q=j*4;
    const dx=coords[q+2],dz=coords[q+3];
    const den=dx*dx+dz*dz;
    for(let a=0;a<2;a++){
      const id=a?two[i]:one[i],k=(i-firstPrivate)*2+a;
      if(id<publicEnd||nearest[k]===0)continue;
      const sx=coords[p]+coords[p+2]*a,sz=coords[p+1]+coords[p+3]*a;
      if(cell(sx,sz)!==tile)continue;
      const u=unit(((sx-coords[q])*dx+(sz-coords[q+1])*dz)/den);
      const x=coords[q]+u*dx,z=coords[q+1]+u*dz;
      const d=(sx-x)**2+(sz-z)**2;
      if(d<nearest[k]){nearest[k]=d;owner[k]=j;param[k]=u}
    }
  }
  function match(i,j,tile){
    if(one[i]===one[j]||one[i]===two[j]||two[i]===one[j]||two[i]===two[j])return;
    const p=i*4,q=j*4;
    const x=coords[p],z=coords[p+1],a=coords[p+2],b=coords[p+3];
    const dx=coords[q]-x,dz=coords[q+1]-z,c=coords[q+2],d=coords[q+3];
    const cross=a*d-b*c;
    if(Math.abs(cross)>EPS){
      const t=(dx*d-dz*c)/cross,u=(dx*b-dz*a)/cross;
      if(t>=-EPS&&t<=1.+EPS&&u>=-EPS&&u<=1.+EPS){
        const s=x+t*a,y=z+t*b;
        if(cell(s,y)===tile){
          const id=vertex(s,y);
          divide(i,id,t);divide(j,id,u);
          intersections++;
          if(i>=firstPrivate){
            const k=(i-firstPrivate)*2+(t<.5?0:1);
            if(Math.min(t,1.-t)*Math.hypot(a,b)<.237){nearest[k]=0;owner[k]=-1}
          }
        }
        return;
      }
    }
    if(i>=firstPrivate)project(i,j,tile);
  }
  for(let key=0;key<columns*rows;key++){
    const word=addresses[key],n=word>>>24;
    if(n<2)continue;
    const head=word&0xffffff;
    for(let j=head;j<head+n;j++){
      const a=addresses[j]&1048575;
      if(a>=items||a>=count&&a<firstPrivate)continue;
      for(let k=j+1;k<head+n;k++){
        const b=addresses[k]&1048575;
        if(b>=items||b>=count&&b<firstPrivate)continue;
        match(Math.max(a,b),Math.min(a,b),key);
      }
    }
  }
  for(let k=0;k<owner.length;k++){
    const dest=owner[k];if(dest<0)continue;
    const i=firstPrivate+(k>>1),j=dest*4;
    const t=param[k];
    const join=vertex(coords[j]+t*coords[j+2],coords[j+1]+t*coords[j+3]);
    divide(dest,join,t);
    const old=k&1?two[i]:one[i];
    if(old!==join&&!alias.has(old)){alias.set(old,join);joins++}
  }

  // A single compressed sparse row table addresses both directions. The
  // source ranges let the loaded street grid cull edges around a camera.
  const distinct=new Set(),compact=new Int32Array(nodes.length/2).fill(-1);
  const points=[],ends=[],flags=[],source=[];
  const ranges=new Uint32Array(items+1);
  function dense(i){
    if(compact[i]===-1){
      compact[i]=points.length/2;
      points.push(Math.round(nodes[i*2]*nodalUnit),Math.round(nodes[i*2+1]*nodalUnit));
    }
    return compact[i];
  }
  function endpoint(id){
    for(let k=0;k<16;k++){
      const next=alias.get(id);
      if(next===undefined)return id;
      id=next;
    }
    throw Error('Cyclic endpoint attachment');
  }
  function link(u,v,attr,index){
    u=endpoint(u);v=endpoint(v);
    if(u===v)return;
    const a=dense(u),b=dense(v);
    const k=Math.min(a,b)*1048576+Math.max(a,b);
    if(distinct.has(k)){omitted++;return}
    distinct.add(k);
    ends.push(a,b);flags.push(attr);source.push(index);
  }
  for(let i=0;i<items;i++){
    ranges[i]=source.length;
    if(i>=count&&i<firstPrivate)continue;
    let a=one[i];
    if(cuts[i]){
      cuts[i].sort((a,b)=>a[0]-b[0]);
      for(const [t,b] of cuts[i]){link(a,b,code[i],i);a=b}
    }
    link(a,two[i],code[i],i);
  }
  ranges[items]=source.length;
  for(const [id,w,x,z,ex,ez] of bridges){
    const a=keys.get(key(third(x),third(z))),b=keys.get(key(third(ex),third(ez)));
    if(a===undefined||b===undefined)throw Error('Missing regional deck gate '+id);
    link(a,b,1024+Math.round(w*10),-id-1);
  }
  const head=new Uint32Array(points.length/2+1);
  const degree=new Uint16Array(points.length/2);
  for(const j of ends)degree[j]++;
  for(let j=0;j<degree.length;j++)head[j+1]=head[j]+degree[j];
  const links=new Uint32Array(ends.length);
  for(let i=0;i<ends.length;i++){
    const node=ends[i];
    links[head[node]+(--degree[node])]=i>>>1;
  }
  const result={
    nodes:Int32Array.from(points),end:Uint32Array.from(ends),code:Uint16Array.from(flags),
    source:Int32Array.from(source),head,links,ranges
  };
  const bytes=Object.values(result).reduce((sum,a)=>sum+a.byteLength,0);
  result.stats={vertices:degree.length,edges:source.length,publicStrokes:count,
    privateStrokes:entrances,intersections,joins,omitted,bridges:bridges.length,bytes};
  return result;
}

