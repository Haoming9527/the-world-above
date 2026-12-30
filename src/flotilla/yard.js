// Metric parts for lofted hulls and equipment. Y is height above the load
// waterline, +X forward, +Z starboard. A completed shell is one draw.
import * as T from 'three';
import { clamp, mix, TAU } from '../base/space.js';

const paint=(color,rough=.38,metal=0,finish=0,ao=1)=>({
  pigment:new T.Color(color).toArray(), coat:[rough,metal,finish,ao]
});
export const m={
  porcelain:paint(0xede4d1,.337),chalk:paint(0xd6d6c6,.38),white:paint(0xfaf2da,.38),
  marine:paint(0x1b4e49,.305,0,1),stripe:paint(0x82374c,.354,0,2),
  brass:paint(0xd9ae79,.324,.84),bright:paint(0xdbdcd9,.222,.91),
  alloy:paint(0xa5a8a0,.407,.72),iron:paint(0x525b5a,.51,.39),
  charcoal:paint(0x262e2e,.49,.12),rubber:paint(0x232626,.674,0,3,.88),
  gasket:paint(0x191d1e,.635,0,0,.72),vent:paint(0x111819,.558,0,0,.55),
  wood:paint(0xbb875c,.515,0,4),plank:paint(0xb08663,.569,0,5),
  carpet:paint(0x60615a,.81,0,6,.8),teal:paint(0x375856,.745,0,6,.8),
  madder:paint(0x813649,.784,0,6,.85),leather:paint(0x9b6444,.558,0,6,.82),
  cloth:paint(0xc8c0a6,.84,0,6),paint:paint(0xb76732,.383),
  ochre:paint(0xdf9834,.409),oxide:paint(0xb0442d,.411),seal:paint(0x543e38,.62),
  bilge:paint(0x1f2e30,.625),deck:paint(0x55685e,.669,0,15),
  rope:paint(0xae9676,.803,0,7),line:paint(0x514b42,.808,0,7),
  // Laminated panes share a batch. Channel four encodes normal-incidence
  // transmittance on the commuter's grey side glass and clear bridge screen.
  glass:paint(0xb1d6d2,.086,0,8),grey:paint(0xb7c1c6,.086,0,8,.44),
  screen:paint(0xdce5e1,.086,0,8,.80),opaqueGlass:paint(0x203536,.166,.31,9,.76),
  sidelight:paint(0xffe5af,.354,.03,10),port:paint(0xff4631,.216,.02,11),
  starboard:paint(0x73ffc2,.216,.02,11),headlight:paint(0xfff4cf,.196,.03,11),
  telltale:paint(0xffb746,.27,0,12),ring:paint(0xf04922,.482),tape:paint(0xffecc7,.378,.17),
  ink:paint(0xf8e7c5,.375,0,13),letter:paint(0x224942,.385,0,13),
  banner:paint(0xede4d1,.337,0,14)
};
export const sides=[-1,1],tau=TAU,halfPi=Math.PI*.5;
const p=new T.Vector3(),n=new T.Vector3(),q=new T.Quaternion();
const u=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
const up=new T.Vector3(0,1,0);
const rot=new T.Euler();
const arc=(count)=>Array.from({length:count+1},(_,i)=>i/count);

export class Yard {
  constructor(lod=0){
    this.lod=lod;
    this.fine=lod===0;
    this.close=lod<=1;
    this.solid=new Batch();
    this.glass=new Batch();
  }
  leaf(direction){
    this.solid.offset=this.glass.offset=direction;
  }
  batch(mat){
    return mat.coat[2]===8?this.glass:this.solid;
  }
  // Width parameter followed by height parameter. Explicit edge normals
  // let adjacent painted bands share a tangent while retaining hard chines.
  grid(mat,nx,ny,point,flip=false,normal=null,uv=null){
    const batch=this.batch(mat);
    const base=batch.vertexCount;
    const du=Math.min(.004,.05/nx),dv=Math.min(.004,.05/ny);
    for(let j=0;j<=ny;j++){
      for(let i=0;i<=nx;i++){
        const x=i/nx,y=j/ny;
        p.fromArray(point(x,y));
        if(normal)n.fromArray(normal(x,y)).normalize();
        else{
          u.fromArray(point(Math.min(1,x+du),y));
          v.fromArray(point(Math.max(0,x-du),y));
          a.subVectors(u,v);
          u.fromArray(point(x,Math.min(1,y+dv)));
          v.fromArray(point(x,Math.max(0,y-dv)));
          b.subVectors(u,v);
          n.crossVectors(a,b).normalize();
          if(n.lengthSq()<.1){
            u.fromArray(point(Math.min(1,x+du),Math.min(1,y+dv)));
            v.fromArray(point(Math.max(0,x-du),Math.max(0,y-dv)));
            w.subVectors(u,v);
            if(a.lengthSq()<b.lengthSq())n.crossVectors(w,b).normalize();
            else n.crossVectors(a,w).normalize();
            if(n.lengthSq()<.1)n.set(0,1,0);
          }
          if(flip)n.negate();
        }
        batch.add(p,n,mat,uv?uv(x,y):null);
      }
    }
    batch.connect(base,nx,ny,flip);
  }
  box(mat,center,size,radius=0,angles=null,spacing=0){
    const batch=this.batch(mat);
    const corner=this.fine?Math.min(radius,...size.map(v=>v*.49)):0;
    const half=size.map(v=>v*.5),subdiv=[];
    for(let i=0;i<3;i++){
      const count=this.fine&&spacing?Math.max(1,Math.ceil(size[i]/spacing)):1;
      const axis=arc(count).map(t=>(2*t-1)*(half[i]-corner));
      if(corner>0){
        if(corner>.045){
          axis.unshift(-half[i],-half[i]+corner*.42);
          axis.push(half[i]-corner*.42,half[i]);
        }else{
          axis.unshift(-half[i]);
          axis.push(half[i]);
        }
      }
      subdiv.push(axis);
    }
    // A fillet has continuous normals around all six faces, so share
    // every edge sample. A sharp corner needs distinct face normals.
    const stride=corner?[1,subdiv[0].length,subdiv[0].length*subdiv[1].length]:null;
    const shell=corner?new Uint32Array(stride[2]*subdiv[2].length):null;
    if(angles)q.setFromEuler(rot.set(...angles));
    for(let k=0;k<3;k++)for(const side of sides){
      const ix=(k+1)%3,iy=(k+2)%3,bx=subdiv[ix],by=subdiv[iy],base=batch.vertexCount;
      const face=corner?[]:null;
      const layer=corner&&side>0?(subdiv[k].length-1)*stride[k]:0;
      for(let j=0;j<by.length;j++)for(let i=0;i<bx.length;i++){
        const x=bx[i],y=by[j];
        if(corner){
          const id=layer+i*stride[ix]+j*stride[iy];
          if(shell[id]){face.push(shell[id]-1);continue}
          face.push(batch.vertexCount);
          shell[id]=batch.vertexCount+1;
        }
        p.setComponent(k,half[k]*side);
        p.setComponent(ix,x);
        p.setComponent(iy,y);
        if(corner){
          n.set(clamp(p.x,-half[0]+corner,half[0]-corner),
            clamp(p.y,-half[1]+corner,half[1]-corner),
            clamp(p.z,-half[2]+corner,half[2]-corner));
          w.copy(n);
          n.subVectors(p,w).normalize();
          p.copy(w).addScaledVector(n,corner);
        }else n.set(0,0,0).setComponent(k,side);
        if(angles){p.applyQuaternion(q);n.applyQuaternion(q)}
        p.x+=center[0];p.y+=center[1];p.z+=center[2];
        batch.add(p,n,mat);
      }
      batch.connect(base,bx.length-1,by.length-1,side<0,face);
    }
  }
  rod(mat,start,end,radius,segments=0,top=radius,cap=true){
    const count=segments||(!this.fine?6:radius<.016?7:radius<.055?10:16);
    const target=this.batch(mat);
    const base=target.vertexCount;
    a.fromArray(start);b.fromArray(end);
    w.subVectors(b,a);
    const h=w.length();
    q.setFromUnitVectors(up,w.normalize());
    for(let i=0;i<2;i++){
      for(let j=0;j<count;j++){
        const t=j/count*TAU,x=Math.sin(t),z=Math.cos(t),r=i?top:radius;
        n.set(x,(radius-top)/h,z).normalize().applyQuaternion(q);
        p.set(r*x,0,r*z).applyQuaternion(q).add(i?b:a);
        target.add(p,n,mat);
      }
    }
    // The tube has no UV discontinuity. Wrap back to its first samples.
    for(let j=0;j<count;j++){
      const a=base+j,b=base+(j+1)%count;
      target.index.push(a,b,a+count,b,b+count,a+count);
    }
    if(!cap)return;
    for(let i=0;i<2;i++){
      const offset=target.vertexCount;
      n.copy(w).multiplyScalar(i?1:-1);
      for(let j=0;j<count;j++){
        const t=j/count*TAU,r=i?top:radius;
        p.set(r*Math.sin(t),0,r*Math.cos(t)).applyQuaternion(q).add(i?b:a);
        target.add(p,n,mat);
        if(j>=2)target.index.push(offset,offset+j-(i?1:0),offset+j-(i?0:1));
      }
    }
  }
  wire(mat,points,radius,count=0,segments=7,closed=false){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed);
    const steps=count||Math.max(8,points.length*3);
    const geo=new T.TubeGeometry(path,steps,radius,segments,closed);
    const target=this.batch(mat),base=target.vertexCount;
    const {position,normal}=geo.attributes;
    for(let i=0;i<position.count;i++){
      target.add(p.fromBufferAttribute(position,i),n.fromBufferAttribute(normal,i),mat);
    }
    for(const i of geo.index.array)target.index.push(base+i);
    geo.dispose();
  }
  ring(mat,center,radius,gauge,angle=[0,0,0],start=0,length=TAU,steps=32,sides=9){
    const vec=new T.Vector3(),orient=new T.Quaternion().setFromEuler(new T.Euler(...angle));
    const radial=(x,y)=>[Math.cos(start+x*length)*(radius+gauge*Math.cos(y*TAU)),
      Math.sin(start+x*length)*(radius+gauge*Math.cos(y*TAU)),gauge*Math.sin(y*TAU)];
    const offset=new T.Vector3(...center);
    this.grid(mat,steps,sides,(x,y)=>vec.fromArray(radial(x,y)).applyQuaternion(orient).add(offset).toArray(),false,
      (x,y)=>vec.set(Math.cos(start+x*length)*Math.cos(y*TAU),
        Math.sin(start+x*length)*Math.cos(y*TAU),Math.sin(y*TAU)).applyQuaternion(orient).toArray());
  }
  // Decals face local +Z or -Z. Quantised UVs address the letterpress
  // atlas, leaving all physical material coordinates in vessel space.
  sign(mat,center,width,height,side,row,offset=.002){
    const [x,y,z]=center;
    this.grid(mat,1,1,(s,t)=>[x+side*width*(s-.5),y+height*(t-.5),z+side*offset],false,null,
      (s,t)=>[s,(row+1-t)/16]);
  }
  finish(){
    return {solid:this.solid.finish(),glass:this.glass.finish()};
  }
}

class Batch {
  constructor(){
    this.offset=0;this.leaves=[];
    this.p=[];this.n=[];this.pigment=[];this.coat=[];this.uv=[];this.index=[];
  }
  get vertexCount(){return this.p.length/3}
  add(p,n,mat,uv=null){
    this.p.push(p.x,p.y,p.z);
    this.leaves.push(this.offset);
    this.n.push(n.x,n.y,n.z);
    this.pigment.push(...mat.pigment);
    this.coat.push(...mat.coat);
    this.uv.push(uv?uv[0]:0,uv?uv[1]:0);
  }
  connect(base,nx,ny,flip,face=null){
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const u=j*(nx+1)+i,v=u+nx+1;
      const a=face?face[u]:base+u,b=face?face[u+1]:base+u+1;
      const c=face?face[v]:base+v,d=face?face[v+1]:base+v+1;
      if(flip)this.index.push(a,c,b,b,c,d);
      else this.index.push(a,b,c,b,d,c);
    }
  }
  finish(){
    if(!this.p.length)return null;
    const g=new T.BufferGeometry();
    g.setAttribute('leaf',new T.Int8BufferAttribute(this.leaves,1));
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('normal',new T.Int16BufferAttribute(this.n.map(v=>Math.round(v*32767)),3,true));
    g.setAttribute('pigment',new T.Uint8BufferAttribute(this.pigment.map(v=>Math.round(Math.sqrt(v)*255)),3,true));
    g.setAttribute('coat',new T.Uint8BufferAttribute(this.coat.map((v,i)=>Math.round(v*(i%4===2?1:255))),4,true));
    g.setAttribute('uv',new T.Uint16BufferAttribute(this.uv.map(v=>Math.round(v*65535)),2,true));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    return g;
  }
}
