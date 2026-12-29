import * as T from 'three';
import {Frame} from '../../../../quay/works.js';

// A light wind sleeve on the terrace of the chandlery. The horizontal
// datum is the direction of the grove's current on the local tangent.
// Align +X downwind. +Y follows the local radial, not world vertical.
export const mast={s:250.46,z:-306.67,yaw:Math.atan2(.64,.75),hub:5.89,reach:.391};
export const length=2.5,throat=.2,tail=.065;
const rings=25,around=24;
const band=5;

// Integrate the sleeve along the material coordinate. A passing gust
// raises the outlet after the inlet. Local heading and drop vary, while
// the meridional seam retains its full developed length. The heading at
// the locked pivot and all the vertices along its rim remain fixed.
export function followGust(time,station,phase=0){
  const u=station/rings,s=length*u;
  const t=time-.389*s;
  const air=Math.sin(phase+1.126*t)+.47*Math.sin(1.66*phase+.84*t)+.22*Math.sin(2.32*phase+2.03*t);
  const lift=.187*air+.042*Math.sin(4.872*t+phase*.518);
  const drop=(1-Math.exp(-4.3*u))*(.751-lift)+.146*u*u*Math.sin(7.34*t-s*2.46);
  const swing=u*(.093*Math.sin(3.43*t+phase*.717)+.104*Math.sin(5.375*t+phase*.633));
  return {drop,swing,air};
}

const paint=[new T.Color(0xd65b30),new T.Color(0xf5e7cf)];
const az=Array.from({length:around+1},(_,k)=>Math.PI*2*k/around);
export function windSleeve(phase){
  const uv=[],rgb=[],index=[];
  const stride=around+1;
  for(let i=0;i<band;i++){
    const n=rings/band;
    for(let j=0;j<=n;j++){
      const first=rgb.length/3;
      const step=i*n+j;
      for(let k=0;k<=around;k++){
        const t=k/around;
        const hem=j===0||j===n?.891:1.;
        const tint=paint[i&1];
        uv.push(length*(step/rings),t*1.256);
        rgb.push(tint.r*hem,tint.g*hem,tint.b*hem);
        if(k<around&&j<n){
          const a=first+k,b=a+stride;
          index.push(a,a+1,b,b,a+1,b+1);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  const vertices=new Float32Array(rgb.length),vectors=vertices.slice();
  const position=new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
  const normal=new T.BufferAttribute(vectors,3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);
  geometry.setAttribute('normal',normal);
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.setIndex(index);
  // Bounds include a fully extended sleeve and the complete sag volume.
  const {reach,hub}=mast;
  geometry.boundingBox=new T.Box3(new T.Vector3(reach-.22,hub-length-.21,-.87),new T.Vector3(reach+length+.21,hub+.22,.87));
  geometry.boundingSphere=geometry.boundingBox.getBoundingSphere(new T.Sphere());
  const st=Array.from({length:rings+1},()=>new T.Vector3());
  let last=NaN;
  function settle(time){
    if(last===time)return;
    last=time;
    let at=0;
    let x=reach,y=hub,z=0;
    for(let i=0;i<=rings;i++){
      const {drop,swing}=followGust(time,i,phase);
      const su=Math.sin(drop),cu=Math.cos(drop),sv=Math.sin(swing),cv=Math.cos(swing);
      const u=i/rings;
      if(i>0){x+=length/rings*cu*cv;y-=length/rings*su;z+=length/rings*cu*sv}
      st[i].set(x,y,z);
      const radius=throat+(tail-throat)*u;
      for(let k=0;k<=around;k++){
        const theta=az[k],c=Math.cos(theta),s=Math.sin(theta);
        const flick=.076*radius*u*Math.sin(3*theta-13.4*u+6.216*time);
        const r=radius+flick;
        const dx=(su*cv*c-sv*s),dy=cu*c,dz=(su*sv*c+cv*s);
        vertices[at]=x+r*dx;vertices[at+1]=y+r*dy;vertices[at+2]=z+r*dz;
        vectors[at]=dx+.054*cu*cv;vectors[at+1]=dy-.054*su;vectors[at+2]=dz+.054*cu*sv;
        at+=3;
      }
      if(i>0&&i<rings&&i%(rings/band)===0){
        vertices.copyWithin(at,at-3*stride,at);
        vectors.copyWithin(at,at-3*stride,at);
        at+=3*stride;
      }
    }
    position.needsUpdate=true;normal.needsUpdate=true;
  }
  settle(0);
  return {geometry,settle,centres:st};
}

export function currentMarker(app,b){
  const {s,z,yaw,reach,hub}=mast;
  const m=app.quay.m;
  const f=new Frame(s,app.land.height(s,z),z,yaw);
  b.set(f).detail(1);
  const enamel=0xddd8c1,green=0x48635a;
  b.box(m.limestone,0,-.097,0,.47,.351,.47,{tone:.764});
  b.box(m.rail,0,.095,0,.376,.043,.376);
  b.post(m.steel,0,.368,0,.091,.526,{color:green,seg:12});
  b.post(m.rail,0,.606,0,.096,.041,{seg:12});
  for(const x of [-.146,.146])for(const t of [-.146,.146]){
    b.post(m.rail,x,.137,t,.017,.052,{level:3,seg:8});
    b.post(m.satin,x,.134,t,.023,.023,{level:3,seg:8});
  }
  b.solidPost(0,hub*.5,0,.202,hub);
  b.post(m.steel,0,1.823,0,.045,2.481,{color:enamel,seg:12});
  b.post(m.steel,0,4.421,0,.034,2.825,{color:enamel,seg:12});
  for(const y of [1.03,3.013,5.717])b.post(m.steel,0,y,0,.053,.102,{color:green,seg:12});
  b.post(m.rail,0,hub,0,.041,.267,{seg:12});
  b.post(m.brass,0,hub+.124,0,.052,.049,{seg:12,level:2});
  // Two bridle planes keep the wire ring perpendicular to the arm.
  for(let k=0;k<around;k++){
    const point=j=>[reach,hub+Math.cos(az[j])*throat,Math.sin(az[j])*throat];
    b.peg(m.rail,point(k),point(k+1),.008,{level:2,seg:8});
    if(k%(around/4)===0){
      if(k!==around/2)b.peg(m.rail,[0,hub,0],point(k),.009,{level:2,seg:8});
      b.post(m.brass,...point(k),.011,.029,{level:3,seg:8});
    }
  }
  b.peg(m.steel,[0,hub-.008,0],[reach,hub-throat+.003,0],.019,{color:green,seg:12});
  const origin=f.point(0,hub,0);
  const phase=.138*origin.x+.071*origin.y-.174*origin.z;
  const {geometry,settle}=windSleeve(phase);
  const cloth=app.depot.surface('linen',{roughness:.903,side:T.DoubleSide,vertexColors:true});
  const mesh=f.align(new T.Mesh(geometry,cloth));
  mesh.name='Reef & Line · lee sleeve';
  mesh.boundingBox=geometry.boundingBox.clone().applyMatrix4(f.mat);
  mesh.castShadow=mesh.receiveShadow=true;
  b.group.add(mesh);b.parts.push({mesh,limit:1160,level:1});
  app.shadows?.add(mesh,{side:T.DoubleSide});
  return ()=>{if(mesh.visible)settle(app.time.elapsed)};
}

