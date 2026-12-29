import {R,C,wrap} from '../../../base/space.js';

const min=Math.min,max=Math.max,abs=Math.abs;
function streetMargin(map,x,z,bit){
  const xi=(Math.floor((x/C+.5)*512)&511);
  const zi=min(639,max(0,Math.floor(z/32+320)));
  const bits=map.addresses[xi+512*zi],start=bits&0xffffff;
  let result=-Infinity;
  for(let j=start;j<start+(bits>>>24);j++){
    const code=map.addresses[j],kind=code>>>28;
    if(kind===4||kind>6||bit>=4&&kind!==1||bit===2&&kind>3)continue;
    const i=(code&1048575)*4;
    const dx=wrap(x-map.xy[i],C),dz=z-map.xy[i+1];
    const u=map.xy[i+2],v=map.xy[i+3];
    const t=min(1,max(0,(dx*u+dz*v)/(u*u+v*v)));
    const m=((code>>>20)&255)*.05-Math.hypot(dx-u*t,dz-v*t);
    result=max(result,m);
  }
  return result;
}
function bridgeMargin(route,s,z){
  const [u,q]=route.from(s,z);
  return min(u,route.length-u,route.radius-.26-abs(q));
}

// A road centreline can pass under an elevated alignment. Test the actual
// yawed rectangle and headroom against active solids at the same height.
function blocked(list,x,z,k,ax,az,u,v,front,back,h,top,extra){
  const shift=(front-back)*.5;
  const a=extra,b=.5*(front+back);
  const sx=x+shift*u/k,sz=z+shift*v;
  for(const o of list){
    if(h+.084>o.high||top<o.low||o.active&&!o.active())continue;
    const dx=o.x-sx,dz=o.z-sz;
    if(o.r!==undefined){
      const p=max(0.,abs(dx*k*ax+dz*az)-a),q=max(0.,abs(dx*k*u+dz*v)-b);
      if(p*p+q*q<o.r*o.r)return true;
      continue;
    }
    if(abs(dx)>o.a+o.b+5||abs(dz)>o.a+o.b+5)continue;
    const A=o.c,B=-o.s,C0=o.s,D=o.c;
    if(abs(dx*k*ax+dz*az)>a+abs(k*ax*A+az*B)*o.a+abs(k*ax*C0+az*D)*o.b)continue;
    if(abs(dx*k*u+dz*v)>b+abs(k*u*A+v*B)*o.a+abs(k*u*C0+v*D)*o.b)continue;
    if(abs(dx*A+dz*B)>o.a+abs(ax*A/k+az*B)*a+abs(u*A/k+v*B)*b)continue;
    if(abs(dx*C0+dz*D)>o.b+abs(ax*C0/k+az*D)*a+abs(u*C0/k+v*D)*b)continue;
    return true;
  }
  return false;
}

export function clearance(graph,barriers,mode,poses,loop){
  const {front,back,height,half,bit}=mode;
  const routes=graph.data.stats.bridges;
  let spare=Infinity,maximum=0,diagonal=0;
  const extent=Math.hypot(half,front);
  if(routes)for(const p of poses)if(p.bridge){diagonal++;break}
  const decks=diagonal?Array.from(new Set(poses.flatMap(p=>p.bridge?[p.bridge]:[]))):[];
  for(let i=0;i<poses.length;i++){
    const p=poses[i],q=poses[i+1]??(loop?poses[0]:null);
    const x=p.s,z=p.z,h=p.h,ax=Math.cos(p.yaw),az=-Math.sin(p.yaw),u=-az,v=ax;
    const k=1-h/R;
    for(const r of decks){
      const [ station,qSide ]=r.from(x,z);
      if(station<-half||station>r.length+half)continue;
      if(Math.abs(Math.abs(qSide)-r.radius+.14)<half+.174){
        return {bad:p.edge,reason:'railing'};
      }
    }
    let lip=Infinity;
    function width(cx,cz){
      let m=streetMargin(graph.map,cx,cz,bit);
      for(const r of decks)if(m<1.)m=max(m,bridgeMargin(r,cx,cz));
      return m*k;
    }
    if(bit===1)lip=width(x,z)-half;
    else{
      for(const d of [-back,.0,front])for(const f of [-half,half]){
        const m=width(x+(d*u+f*ax)/k,z+d*v+f*az);
        lip=min(lip,m);
      }
    }
    if(lip<-.018)return {bad:p.edge,reason:'road',value:lip};
    spare=min(spare,lip);
    if(barriers?.grid){
      const left=Math.floor((x-extent/k)/8),right=Math.floor((x+extent/k)/8);
      const start=Math.floor((z-extent)/8),end=Math.floor((z+extent)/8);
      const high=h+height;
      for(let j=left;j<=right;j++)for(let t=start;t<=end;t++){
        const list=barriers.grid.get(j*65536+t);
        if(list&&blocked(list,x,z,k,ax,az,u,v,front,back,h,high,half+.031)){
          return {bad:p.edge,reason:'obstacle'};
        }
      }
      if(barriers.huge.length&&blocked(barriers.huge,x,z,k,ax,az,u,v,front,back,h,high,half+.031)){
        return {bad:p.edge,reason:'envelope'};
      }
    }
    if(q){
      const horizontal=Math.hypot((q.s-x)*k,q.z-z);
      if(horizontal>.14){
        const grade=abs(q.h-h)/horizontal;
        if(grade>mode.grade+.012)return {bad:p.edge,reason:'slope',value:grade};
        maximum=max(maximum,grade);
      }
    }
  }
  return {spare:max(0.,spare-.039),maximum};
}

