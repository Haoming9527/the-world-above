// Longitudinal datum is the centre of the car. Y=0 is the running surface
// of the rail head. The leading observation car looks along local −Z.
import * as T from 'three';
import {boxGeo} from '../base/form.js';

export const railcar=Object.freeze({
  pitch:18,length:17.4,width:2.90,height:3.78,floor:1.10,
  doorZ:Object.freeze([-4.25,4.25]),doorWidth:1.50,doorHeight:2.16,
  bogieZ:Object.freeze([-5.8,5.8]),wheelbase:2.1,wheelRadius:.355,
  gauge:1.435,eye:Object.freeze([0,2.72,-7.32])
});

export const signs={
  company:[10,9,1030,211],
  lookout:[1072,8,966,212],
  route:[16,251,2016,188],
  chart:[10,475,1032,794],
  builder:[1074,475,967,262],
  express:[1078,763,959,199],
  local:[1078,994,959,199],
  edge:[1078,1219,956,54],
  car:[18,1562,190,242],
  heron:[1073,1545,971,499]
};
export const halves=[-1,1];
export const halfPi=Math.PI/2,tau=Math.PI*2;

// Tiling is in metres. Labels use the last entry and a fixed atlas crop.
const repeat=[.22,1,.37,.2701,.39,.23,.87,.217,.61,1];
const byte=x=>Math.min(255,Math.max(0,Math.round(x*255)));
function coat(rgb,map=0,rough=.44,metal=0,feature=0,exposure=1){
  return {rgb:[rgb>>16,(rgb>>8)&255,rgb&255,map],
    surface:[byte(rough),byte(metal),feature,byte(exposure)],gain:1/repeat[map]};
}
export const m={
  cream:coat(0xf0e4ca,0,.335,.04),
  green:coat(0x17463d,0,.31,.14),
  skirt:coat(0x23443f,6,.52,.13,0,.83),
  door:coat(0x732e47,0,.37,.04,1),
  accent:coat(0x913f55,0,.38,.06,1),
  sage:coat(0x647568,0,.4),
  enamel:coat(0xe1dccb,0,.42,.01),
  porcelain:coat(0xf3efe1,0,.49),
  glass:coat(0xa7c9c5,8,.045),
  darkGlass:coat(0x20383b,8,.16,.17,2),
  rubber:coat(0x252624,5,.73,.01,0,.76),
  black:coat(0x161e1c,0,.52,.17,0,.89),
  glare:coat(0x282924,5,.78,.004),
  cork:coat(0x535650,5,.76,.008),
  register:coat(0xad9c79,7,.502,.473),
  copper:coat(0xec9f65,2,.34,.81),
  bronze:coat(0xb49264,2,.405,.78),
  bright:coat(0xd8d5ca,2,.32,.89),
  silver:coat(0xb5b3a7,2,.47,.5),
  smoke:coat(0x565a52,2,.38,.61),
  steel:coat(0x5e5e5b,6,.54,.51,0,.76),
  frame:coat(0x393f3f,6,.63,.41,0,.66),
  bellows:coat(0x262526,5,.84,.02,0,.58),
  blackSteel:coat(0x282728,6,.54,.38,0,.74),
  ash:coat(0xe8bf98,1,.465),
  walnut:coat(0xad856c,1,.37),
  seat:coat(0x823953,3,.86,.004,1),
  stripe:coat(0xbf755a,3,.85),
  fabric:coat(0x586963,3,.89),
  leather:coat(0x4c3530,5,.56),
  floor:coat(0x8c8070,4,.59),
  mat:coat(0x595953,4,.68),
  grate:coat(0x635946,7,.44,.49),
  trace:coat(0xcd9663,2,.39,.41),
  print:coat(0xffffff,9,.51,.08),
  litPrint:coat(0xffffff,9,.43,.035,3),
  route:coat(0xffffff,9,.43,.035,9),
  car:coat(0xffffff,9,.39,.035,10),
  line:coat(0xffffff,9,.39,.065,4),
  strip:coat(0xffdfac,0,.46,.01,5),
  head:coat(0xfff1c9,0,.21,.09,6),
  floorLamp:coat(0xffd993,0,.31,.01,7),
  lock:coat(0xf9bc5e,0,.35,.04,8)
};

const p=new T.Vector3(),n=new T.Vector3(),axis=new T.Vector3(),Y=new T.Vector3(0,1,0);
const q=new T.Quaternion(),unit=new T.Vector3(1,1,1),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3();
const matrix=new T.Matrix4(),basis=new T.Matrix3();
const identity=new T.Quaternion();
const zero=[0,0,0];

export function seq(n,lo=0,hi=1){
  return Array.from({length:n+1},(_,i)=>lo+(hi-lo)*i/n);
}

// Flatten once at load. Draw calls scale with visible detail levels, not
// with the number of repeated fittings, axles or upholstered seat shells.
export class Shop{
  constructor(){
    this.verts=[];this.norms=[];this.uv=[];this.rgb=[];this.surface=[];this.index=[];
    this.blocks=new Map();this.rods=new Map();
  }
  vertex(x,y,z,nx,ny,nz,u,v,mat){
    this.verts.push(x,y,z);
    this.norms.push(Math.round(nx*32767),Math.round(ny*32767),Math.round(nz*32767));
    this.uv.push(u*mat.gain,v*mat.gain);
    const tint=mat.rgb,surface=mat.surface;
    this.rgb.push(tint[0],tint[1],tint[2],tint[3]);
    this.surface.push(surface[0],surface[1],surface[2],surface[3]);
  }
  grid(mat,us,vs,point,outward,tex){
    const k=this.verts.length/3,M=us.length,N=vs.length;
    const pts=[];
    for(let j=0;j<N;j++)for(let i=0;i<M;i++)pts.push(point(us[i],vs[j],i,j));
    let reverse=false;
    for(let j=0,r=0;j<N;j++)for(let i=0;i<M;i++,r++){
      a.fromArray(pts[i===0?r:r-1]);b.fromArray(pts[i===M-1?r:r+1]);
      c.fromArray(pts[j===0?r:r-M]);d.fromArray(pts[j===N-1?r:r+M]);
      n.subVectors(b,a).cross(d.sub(c)).normalize();
      if(!r&&outward)reverse=n.dot(axis.fromArray(outward))<0;
      if(reverse)n.negate();
      const [x,y,z]=pts[r],st=tex?tex(us[i],vs[j],i,j):[us[i],vs[j]];
      this.vertex(x,y,z,n.x,n.y,n.z,st[0],st[1],mat);
      if(i>=M-1||j>=N-1)continue;
      const f=k+r;
      if(reverse)this.index.push(f,f+M,f+1,f+1,f+M,f+M+1);
      else this.index.push(f,f+1,f+M,f+1,f+M+1,f+M);
    }
    return this;
  }
  // Two full-length tangent vectors. The normal points along their cross product.
  plane(mat,o,right,up,nu=1,nv=1,tex){
    const w=Math.hypot(...right),h=Math.hypot(...up);
    return this.grid(mat,seq(nu),seq(nv),(u,v)=>[
      o[0]+right[0]*(u-.5)+up[0]*(v-.5),
      o[1]+right[1]*(u-.5)+up[1]*(v-.5),
      o[2]+right[2]*(u-.5)+up[2]*(v-.5)
    ],null,tex??((u,v)=>[w*u,h*v]));
  }
  label(name,o,right,up,finish=m.print){
    const [x,y,w,h]=signs[name];
    return this.plane(finish,o,right,up,name==='chart'?5:3,name==='chart'?4:2,(u,v)=>[(x+u*w)/2048,1-(y+h-v*h)/2048]);
  }
  use(geo,mat,origin=zero,rotation=identity,du=0,dv=0){
    const start=this.verts.length/3;
    matrix.compose(p.fromArray(origin),rotation,unit);basis.setFromMatrix4(matrix);
    const {position,normal,uv}=geo.attributes;
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal,i).applyMatrix3(basis).normalize();
      this.vertex(p.x,p.y,p.z,n.x,n.y,n.z,uv.getX(i)+du,uv.getY(i)+dv,mat);
    }
    if(geo.index)for(const i of geo.index.array)this.index.push(i+start);
    else for(let i=0;i<position.count;i++)this.index.push(i+start);
    return this;
  }
  box(mat,o,dim,r=0,rotate=null,swap=false){
    const rot=rotate?q.setFromEuler(new T.Euler(...rotate)):identity;
    const key=dim.join(',')+','+r+','+swap;
    let geo=this.blocks.get(key);
    if(!geo){geo=boxGeo(dim,r,{swap,detail:1});this.blocks.set(key,geo)}
    return this.use(geo,mat,o,rot,o[0]*.19+o[2]*.315,o[1]*.76);
  }
  rod(mat,from,to,r,segments=12,rEnd=r){
    const length=Math.hypot(...from.map((x,i)=>x-to[i]));
    const key=[rEnd,r,length.toFixed(7),segments].join(',');
    let geo=this.rods.get(key);
    if(!geo){
      geo=new T.CylinderGeometry(rEnd,r,length,segments);
      const {position,normal,uv}=geo.attributes;
      for(let i=0;i<uv.count;i++){
        if(Math.abs(normal.getY(i))>.99)uv.setXY(i,position.getX(i),position.getZ(i));
        else uv.setXY(i,uv.getX(i)*tau*r,uv.getY(i)*length);
      }
      this.rods.set(key,geo);
    }
    q.setFromUnitVectors(Y,axis.fromArray(to).sub(p.fromArray(from)).normalize());
    return this.use(geo,mat,from.map((x,i)=>(x+to[i])*.5),q);
  }
  bend(mat,path,r,n=8,steps=16,closed=false){
    const spline=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)),closed);
    const g=new T.TubeGeometry(spline,steps,r,n,closed),uv=g.attributes.uv;
    const length=spline.getLength();
    for(let j=0;j<uv.count;j++)uv.setXY(j,length*uv.getX(j),tau*r*uv.getY(j));
    return this.use(g,mat);
  }
  // X is the common axle direction. A negative sign mirrors a turned end.
  axle(mat,section,sign=1,res=32){
    const geo=new T.LatheGeometry(section.map(([x,r])=>new T.Vector2(r,x)),res);
    const uv=geo.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*tau*.33,uv.getY(j)*.125);
    return this.use(geo,mat,zero,q.setFromAxisAngle(axis.set(0,0,1),-halfPi*sign));
  }
  geometry(name){
    const g=new T.BufferGeometry();g.name=name;
    g.setAttribute('position',new T.Float32BufferAttribute(this.verts,3));
    g.setAttribute('normal',new T.Int16BufferAttribute(this.norms,3,true));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setAttribute('dye',new T.Uint8BufferAttribute(this.rgb,4,true));
    g.setAttribute('coat',new T.Uint8BufferAttribute(this.surface,4,true));
    g.setIndex(this.index);g.computeBoundingBox();g.computeBoundingSphere();
    return g;
  }
}
