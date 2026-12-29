import * as T from 'three';
import {toXYZ,mix,smooth,clamp,Y} from '../base/space.js';
import {group,material,box,leaf} from '../base/form.js';
import {Frame} from '../quay/works.js';
import {paint,label,line,disk,arrow,plaque,flower} from '../quay/wayfinding.js';
import {sides,squareTurn} from './axis.js';
import {COURT} from '../quay/address.js';
import {join} from '../quay/finish.js';

// The public side of the elevator straddles two terrain samples at some
// stops. Choose an elevation above all corners of the landing, retain the
// hill under the shaft and grade the paving down to its surroundings.
export function stationLevel(app,st,side){
  if(st.primary)return COURT;
  const {height}=app.land;
  const terrain=(u,v)=>{
    const p=st.bearing((st.mouth-u)*side,st.shaft+v);
    return height(p.x,p.z);
  };
  let h=-Infinity;
  for(let u=-.36;u<2.8;u+=.46)for(let v=-1.64;v<=1.7;v+=.303)h=Math.max(h,terrain(u,v));
  if(st.transfer&&!st.rim)return 3.75;
  return h+.112;
}

// A cut-and-fill surface. Render and physics sample the same triangulation
// including the gentle rise to a landing and the cambered approach streets.
function lay(app,root,st,name,x0,x1,t0,t1,calc,tone=1){
  const distance=x1-x0,length=t1-t0;
  const u=Math.ceil(distance/.415),v=Math.ceil(length/.415);
  const n=(u+1)*(v+1);
  const points=new Float32Array(n*3),uv=new Float32Array(n*2),c=new Float32Array(n*3);
  const levels=new Float64Array(n),index=[];
  const q=new T.Vector3();
  for(let iz=0;iz<=v;iz++)for(let ix=0;ix<=u;ix++){
    const x=mix(x0,x1,ix/u),t=mix(t0,t1,iz/v);
    const p=st.bearing(x,t,0,q);
    const i=iz*(u+1)+ix;
    const h=calc(x,t,app.land.height(p.x,p.z),p);
    levels[i]=h;
    toXYZ(p.x,h,p.z,p).toArray(points,3*i);
    const bias=.071*Math.cos(t*1.49+x*.416)*Math.cos(x*.32+t*.591);
    const line=smooth(.41,.24,Math.abs(Math.abs(t-st.shaft)-3.79));
    const jamb=smooth(3.238,1.72,Math.hypot(Math.abs(x)-9.7,t-st.shaft));
    const val=tone*(1+bias-.27*line-.44*jamb);
    c.set([val*.991,val*.942,val*.888],3*i);
    uv[i*2]=x;uv[i*2+1]=-t;
    if(ix<u&&iz<v)index.push(i,i+u+1,i+1,i+u+1,i+u+2,i+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  geo.setAttribute('color',new T.BufferAttribute(c,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mat=app.depot.field('paving',{normalScale:.79});mat.vertexColors=true;
  const mesh=new T.Mesh(geo,mat);
  mesh.name=st.name+' • gradient';
  mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;root.add(mesh);
  const elevation=(x,t)=>{
    const xx=clamp((x-x0)*u/distance,0,u),zz=clamp((t-t0)*v/length,0,v);
    const i=Math.min(u-1,Math.floor(xx)),j=Math.min(v-1,Math.floor(zz));
    const s=xx-i,r=zz-j,k=i+j*(u+1);
    return s+r<1?levels[k]*(1-s-r)+levels[k+1]*s+levels[k+u+1]*r:
      levels[k+u+2]*(s+r-1)+levels[k+1]*(1-r)+levels[k+u+1]*(1-s);
  };
  st.footprint(app.ward.access,x0,x1,t0,t1,elevation,name,'tile',3);
  return elevation;
}

function grade(app,st){
  const xfer=st.transfer,rim=st.rim;
  const t0=st.shaft;
  const blocks=st.sockets;
  const spec={x0:-15.933,x1:13.116,t0:t0-6.104,t1:t0+6.104};
  if(xfer&&rim){spec.x0=-12.83;spec.x1=12.864;spec.t1=24.183;spec.t0=11.172}
  const h=(x,t,alt)=>{
    const a=Math.abs(x),b=Math.abs(t-t0);
    const pad=blocks.get(x<0?-1:1).floor;
    const mixed=xfer&&!rim;
    if(mixed){
      const edge=Math.min(6.104-b,13.116-x);
      const deck=Math.max(3.75,alt+.104);
      const link=x< -11.874&&b<4.376;
      return link?3.75:mix(alt+.092,deck,smooth(0,3.615,edge));
    }
    const radius=Math.max(Math.abs(a-st.mouth)-2.97,b-1.795);
    const floor=Math.max(alt+.087,mix(pad,alt+.087,smooth(.0,3.719,radius)));
    return floor;
  };
  return {...spec,h};
}
function transferSign(app,st,root,K,x,t,h,angle,dir=1){
  const {m}=app.quay;
  const origin=st.at(t,x,h-st.H,angle);
  K.set(origin);
  const holder=origin.align(group(root,'East • junction'));
  const reach=st.rim?'Meridian':'Rim Line';
  K.box(m.steelBlue,0,1.089,0,.927,2.189,.226,{level:1});
  K.box(m.rail,0,.131,0,.986,.243,.299,{level:2});
  K.box(m.lamp,0,2.126,0,.933,.022,.23,{level:2});
  K.block(0,1.055,0,.941,2.205,.263);
  for(const s of sides){
    const front=group(holder,'Transfer directions',[0,1.415,.127*s],s>0?0:Math.PI);
    plaque(front,m,[0,0,0],[.85,1.132],(g,w,h)=>{
      g.fillStyle=paint.enamel;g.fillRect(0,0,w,h);
      flower(g,91,103,113);
      label(g,'East',192,152,144,paint.chalk,'left',489,'Newsreader');
      line(g,'#98a59d',4,52,211,w-52,211);
      label(g,'Transfer',59,312,54,'#95b6ab');
      label(g,reach,56,441,107,paint.ivory,'left',654,'Manrope',495);
      label(g,'East Bridge',56,758,81,paint.ivory,'left',584);
      label(g,'Tamarind Quay',59,849,54,paint.brass,'left',527);
      arrow(g,650,407,106,dir*s>0?0:Math.PI,st.rim?'#f69a70':'#7edac8');
      arrow(g,650,733,103,dir*s>0?0:Math.PI);
      line(g,'#98a59d',3,52,537,w-52,537);
    },0,{emissive:.316,plate:m.guard});
  }
  join(holder);
  app.quay.light.decorate(holder);
}

export function plaza(app,st,root,K){
  if(st.primary)return null;
  const g=group(root,st.name+' station • forecourt');
  const {x0,x1,t0,t1,h}=grade(app,st);
  const {m}=app.quay;
  const name=st.name+' Station';
  const f=lay(app,g,st,name,x0,x1,t0,t1,h,.914);
  // Finish the wing of the pressure bridge at its full 8.60 m width.
  if(st.transfer&&!st.rim){
    const frame=st.at(.046,x0,3.75-st.H);
    K.set(frame);
    K.box(m.concrete,0,-.683,0,.253,1.302,8.64,{level:1});
    for(const s of sides){
      K.box(m.steelBlue,.012,-.364,s*5.211,.244,.636,1.704,{level:1});
      K.box(m.powder,.071,.404,s*5.211,.128,1.429,1.704,{level:2});
      K.block(.02,.568,s*5.211,.137,1.129,1.704);
    }
    transferSign(app,st,g,K,-13.354,1.496,f(-13.354,1.496),-squareTurn,1);
    transferSign(app,st,g,K,-6.791,2.896,f(-6.791,2.896),Math.PI,1);
  }else if(st.transfer){
    // The 24 m exit from the east end of the bridge meets this neck.
    // Its last keyed survey point is at h=3.16856 m.
    // Bring the paving around the end of the ramp guard, leaving a full
    // three metre square in which to turn toward the pedestrian crossing.
    const target=35.998,x=-2.499;
    lay(app,g,st,'East transfer',x-1.499,x+1.501,t1,target+1.51,
      (u,t,alt)=>mix(f(u,t1),3.16856,smooth(t1,target-1.519,t)),.889);
    transferSign(app,st,g,K,-4.621,23.016,f(-4.621,23.016),squareTurn,-1);
  }
  // Continuous aprons for the street-facing pair of sills, with studs set
  // below the sweep of the retracting door leaves.
  for(const d of sides){
    const {frame,floor}=st.sockets.get(d);
    K.set(frame);
    for(const a of sides)K.box(m.rail,.671*a,floor+.004,-.182,.024,.013,.247,{level:3});
    K.box(m.tread,0,floor-.035,-.125,1.523,.069,.256,{level:2});
  }
  app.quay.light.decorate(g);
  return {g,f};
}

