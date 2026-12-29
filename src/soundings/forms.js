import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V=(...a)=>new T.Vector3(...a);
export const paint=(rgb,rough=.46,surface=0)=>[...new T.Color(rgb).toArray(),rough,surface];
export const m={
  pearl:paint(0xdbd5bf,.43,1),fin:paint(0xe3dbc1,.50,2),
  shell:paint(0xcec9b6,.41),chalk:paint(0xe7e4d6,.43),
  teal:paint(0x203d42,.45),red:paint(0x9a432d,.54),gold:paint(0xd5983e,.41),
  dark:paint(0x242c30,.37,3),steel:paint(0x949389,.36,3),nickel:paint(0xbcbba9,.29,3),
  tread:paint(0x292721,.72),wire:paint(0x777670,.45,3),black:paint(0x131a1e,.53),
  redLamp:paint(0xf22412,.24,4),greenLamp:paint(0x0cad81,.24,5),
  whiteLamp:paint(0xe8e4d5,.26,6),dome:paint(0x283938,.153,7),
  guard:paint(0xcec9b6,.41,8),
};

// Each level is one indexed mesh. Attributes retain the material, panel
// coordinates and the small number of independent moving assemblies.
export class Yard {
  constructor(level){
    this.level=level;this.p=[];this.n=[];this.finish=[];this.info=[];this.i=[];
    this.drive=0;this.sides=[4,7,12][level];this.boxes=new Map();
  }
  vert(p,n,mat,u=0,v=0){
    const i=this.p.length/3;
    this.p.push(p.x,p.y,p.z);this.n.push(Math.round(n.x*32767),Math.round(n.y*32767),Math.round(n.z*32767));
    this.finish.push(Math.round(mat[0]*65535),Math.round(mat[1]*65535),Math.round(mat[2]*65535),Math.round(mat[3]*65535));
    this.info.push(u,v,mat[4],this.drive);return i;
  }
  quad(a,b,c,d,mat){
    const n=V().subVectors(b,a).cross(V().subVectors(d,a)).normalize();
    const o=this.vert(a,n,mat);
    this.vert(b,n,mat,1);this.vert(c,n,mat,1,1);this.vert(d,n,mat,0,1);
    this.i.push(o,o+1,o+2,o,o+2,o+3);
  }
  connect(first,along,around,flip=false){
    const row=around+1;
    for(let i=0;i<along;i++){
      for(let j=0;j<around;j++){
        const a=first+i*row+j,b=a+row;
        if(flip)this.i.push(a,b+1,b,a,a+1,b+1);
        else this.i.push(a,b,b+1,a,b+1,a+1);
      }
    }
  }
  // A smooth surface with UV control lines. Joining the first axis around
  // a pole or an edge is optional. Normals may also be supplied explicitly.
  grid(along,around,fn,mat,flip=false){
    const first=this.p.length/3;
    const samples=[];
    for(let i=0;i<=along;i++)for(let j=0;j<=around;j++)samples.push(fn(i/along,j/around,i,j));
    const at=(i,j)=>samples[Math.max(0,Math.min(along,i))*(around+1)+Math.max(0,Math.min(around,j))].p;
    for(let i=0;i<=along;i++)for(let j=0;j<=around;j++){
      const {p,n,u,v}=samples[i*(around+1)+j];
      const normal=n??V().subVectors(at(i+1,j),at(i-1,j)).cross(V().subVectors(at(i,j+1),at(i,j-1))).normalize();
      if(!n&&flip)normal.negate();
      this.vert(p,normal,mat,u??i/along,v??j/around);
    }
    this.connect(first,along,around,flip);
  }
  strut(a,b,r,mat,end=r,count=this.sides,cap=true){
    const axis=V().subVectors(b,a),length=axis.length();
    if(length<.0001)return;
    axis.normalize();
    const z=V().crossVectors(axis,Math.abs(axis.y)>.97?V(0,0,1):V(0,1,0)).normalize();
    const y=V().crossVectors(z,axis);
    const first=this.p.length/3,slope=(r-end)/length;
    for(let j=0;j<2;j++){
      const center=j?b:a,R=j?end:r;
      for(let i=0;i<=count;i++){
        const phi=(i%count)*Math.PI*2/count;
        const dir=y.clone().multiplyScalar(Math.sin(phi)).addScaledVector(z,Math.cos(phi));
        const p=center.clone().addScaledVector(dir,R);
        this.vert(p,dir.addScaledVector(axis,slope).normalize(),mat,j,i/count);
      }
    }
    this.connect(first,1,count);
    if(!cap)return;
    for(let j=0;j<2;j++){
      const normal=axis.clone().multiplyScalar(j?1:-1);
      const start=this.p.length/3;
      for(let i=0;i<count;i++){
        const p=V().fromArray(this.p,3*(first+(count+1)*j+i));
        this.vert(p,normal,mat);
      }
      for(let i=1;i<count-1;i++)this.i.push(start,start+i+j,start+i+1-j);
    }
  }
  box(p,d,mat,bevel=0,q=null){
    const round=bevel&&this.level?bevel:0;
    const key=d.join()+','+round;
    let template=this.boxes.get(key);
    if(!template){
      const g=round?new RoundedBoxGeometry(...d,1,round):new T.BoxGeometry(...d);
      const {position,normal}=g.attributes;
      // Reuse shared corners inside each bevel. Distinct face normals
      // remain separate at sharp folds, including the flat end plates.
      const vertices=[],indices=[],seen=new Map();
      for(let i=0;i<(g.index?.count??position.count);i++){
        const v=g.index?g.index.getX(i):i;
        const a=V().fromBufferAttribute(position,v),n=V().fromBufferAttribute(normal,v);
        const k=[...a.toArray(),...n.toArray()].map(x=>Math.round(x*100000)).join();
        const id=seen.get(k)??vertices.length;
        if(id===vertices.length){vertices.push({a,n});seen.set(k,id)}
        indices.push(id);
      }
      template={vertices,indices};this.boxes.set(key,template);g.dispose();
    }
    const first=this.p.length/3,t=V(...p),point=V(),normal=V();
    for(const corner of template.vertices){
      point.copy(corner.a);normal.copy(corner.n);
      if(q){point.applyQuaternion(q);normal.applyQuaternion(q)}
      this.vert(point.add(t),normal,mat);
    }
    for(const index of template.indices)this.i.push(first+index);
  }
  egg(center,radii,mat,n=this.sides){
    const r=V(...radii);
    this.grid(n,2*n,(u,v)=>{
      const a=u*Math.PI,b=v*2*Math.PI;
      const p=V(-Math.cos(a),Math.sin(a)*Math.sin(b),Math.sin(a)*Math.cos(b));
      const n=p.clone().divide(r).normalize();
      return {p:p.multiply(r).add(center),n};
    },mat);
  }
  finishMesh(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('normal',new T.BufferAttribute(new Int16Array(this.n),3,true));
    g.setAttribute('finish',new T.BufferAttribute(new Uint16Array(this.finish),4,true));
    g.setAttribute('panel',new T.Float32BufferAttribute(this.info,4));
    g.setIndex(this.i);
    g.computeBoundingBox();
    g.boundingSphere=new T.Sphere(V(0,-1,0),15.6);
    return g;
  }
}
