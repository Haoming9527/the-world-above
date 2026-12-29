import * as T from 'three';
import {add} from '../base/form.js';
import {TAU,Y,X} from '../base/space.js';
import {v} from './common.js';

const cross=(a,b)=>new T.Vector3().crossVectors(a,b).normalize();
const step=(o,d,length)=>o.clone().addScaledVector(d,length);
const shade=(hex,k=1)=>new T.Color(hex).multiplyScalar(k);

// Each shoot has a backbone with flowers and leaves attached in its local frame.
// Store many rigid parts in a single draw while retaining both face normals.
export function canopy(parent,p,rand){
  const xyz=[],color=[],uv=[],idx=[];
  const axis=d=>cross(d,Math.abs(d.y)>.91?X:Y);
  function vertex(q,c,cell=3,u=.5,t=.5){
    const k=xyz.length/3;
    xyz.push(q.x,q.y,q.z);color.push(c.r,c.g,c.b);
    uv.push((cell%2)*.5+.006+.488*u,(cell>>1)*.5+.006+.488*t);
    return k;
  }
  function rod(a,b,r,s,c){
    const n=b.clone().sub(a).normalize(),x=axis(n),y=cross(n,x);
    const start=xyz.length/3;
    for(let j=0;j<3;j++){
      const t=TAU*j/3,d=x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y,Math.sin(t));
      const k=vertex(step(a,d,r),c),l=j===2?start:k+2;
      vertex(step(b,d,s),c);
      idx.push(k,l,l+1,k,l+1,k+1);
    }
  }

  function leaf(base,d,L,young){
    const w=L*rand(.241,.342),camber=rand(.09,.32)*w,droop=rand(.07,.205)*L;
    const ref=v(rand(-.4,.4),rand(.46,1),rand(-.21,.84)).normalize();
    if(Math.abs(d.dot(ref))>.965)ref.set(0,0,1);
    const x=cross(d,ref),n=cross(x,d);
    const col=shade(young?0xfde69b:rand()>.47?0xe7f0cb:0xcbdbcb,rand(.61,1.15));
    const base2=step(base,d,.163*L);
    const point=(u,t)=>{
      const q=step(base2,d,L*.837*t).addScaledVector(x,w*u);
      q.y-=droop*t*t;
      return q.addScaledVector(n,camber*(u*u+.43*Math.sin(t*Math.PI)));
    };
    const stem=shade(0x858646);
    rod(base,base2,.00089,.00064,stem);
    const k=vertex(base2,col,0,.5,0);
    const rows=[[.079,.434],[.186,.737],[.341,.936],[.521,1],[.699,.783],[.836,.489],[.937,.242]];
    for(const [t,a] of rows){
      vertex(point(-a,t),col,0,.5-.5*a,t);
      vertex(point(0,t),col,0,.5,t);
      vertex(point(a,t),col,0,.5+.5*a,t);
    }
    const last=vertex(point(.017,1),col,0,.5,1);
    idx.push(k,k+2,k+1,k,k+3,k+2);
    for(let j=k+1;j<last-3;j+=3)idx.push(j,j+1,j+4,j,j+4,j+3,j+1,j+2,j+5,j+1,j+5,j+4);
    idx.push(last-3,last-2,last,last-2,last-1,last);
  }

  function blossom(base,n,r,close){
    const ex=axis(n),ey=cross(n,ex),begin=rand(0,TAU);
    const detailed=base.y>1.259&&base.y<1.895&&base.z> -4.839;
    const tint=shade(rand()>.28?0xfffdf9:0xfff7f1,rand(.93,1.07));
    for(let i=0;i<5;i++){
      const a=begin+TAU*(i+rand(-.069,.075))/5;
      const x=ex.clone().multiplyScalar(Math.cos(a)).addScaledVector(ey,Math.sin(a));
      const y=cross(n,x);
      const length=r*rand(.855,1.127),cup=rand(.059,.616);
      const add=(u,t,h)=>vertex(step(base,x,t*length).addScaledVector(y,r*u)
        .addScaledVector(n,r*(h+cup*t*t)),tint,1,.5+u,t);
      const k=add(0,.021,0);
      add(-.253,.362,.064);
      if(detailed)add(-.397,.501,.121);
      add(-.438,.636,.147);add(-.418,.826,.176);
      if(detailed)add(-.359,.921,.162);
      add(-.25,.969,.166);
      if(detailed)add(-.14,.995,.152);
      add(.011,.982,.111);add(.193,1,.128);
      if(detailed)add(.299,.953,.183);
      add(.361,.871,.193);
      if(detailed)add(.427,.753,.182);
      add(.449,.619,.156);
      if(detailed)add(.399,.492,.111);
      add(.271,.344,.029);
      const middle=add(.014,.677,.036),count=middle-k;
      for(let z=0;z<count;z++)idx.push(middle,k+z,k+(z+1)%count);
    }
    const core=vertex(step(base,n,r*.245),tint,2,.5,.5);
    const segments=detailed?14:8;
    for(let i=0;i<segments;i++){
      const t=TAU*i/segments,x=Math.cos(t),y=Math.sin(t);
      vertex(step(base,n,r*.187).addScaledVector(ex,.361*r*x)
        .addScaledVector(ey,.361*r*y),tint,2,x*.499+.5,y*.499+.5);
      idx.push(core,core+i+1,core+(i+1)%segments+1);
    }
    if(close||detailed){
      const anther=shade(0x742327),filament=shade(0xe4cb76);
      for(let i=0;i<5;i++){
        const t=begin+1.257*i;
        const axis=ex.clone().multiplyScalar(Math.cos(t)).addScaledVector(ey,Math.sin(t));
        const c=step(base,n,(.00673+.000811*Math.cos(18*t))).addScaledVector(axis,r*.276);
        const k=vertex(step(base,n,.0031).addScaledVector(axis,r*.141),filament);
        vertex(step(c,axis,-.00071),anther);
        vertex(step(c,ex,.00061),anther);
        vertex(step(c,n,.00132),anther);
        vertex(step(c,ey,.00081),anther);
        idx.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4,k+4,k+3,k+1);
      }
    }
  }

  function bud(base,n,r){
    const x=axis(n),y=cross(n,x),col=shade(0xf2e9ca);
    const k=vertex(base,shade(0x758536));
    for(let j=0;j<5;j++){
      const a=j*TAU/5;
      vertex(step(base,n,r*1.13).addScaledVector(x,r*Math.cos(a)).addScaledVector(y,r*Math.sin(a)),col);
      idx.push(k,k+(j+1)%5+1,k+j+1,k+6,k+j+1,k+(j+1)%5+1);
    }
    vertex(step(base,n,r*2.63),col);
  }
  function cluster(q,leafCount,flowerCount,size=1,front=false){
    const start=rand(0,TAU);
    for(let j=0;j<leafCount;j++){
      const a=start+2.391*j;
      const d=v(Math.cos(a),rand(-.219,1.191),Math.sin(a)).normalize();
      leaf(q,d,size*rand(.044,.101),j===0);
    }
    const phase=start+rand(-1.5,.873);
    for(let j=0;j<flowerCount;j++){
      const a=phase+2.39996*j,width=j===0?.116:rand(.573,1.249);
      const d=v(width*Math.cos(a),rand(.504,1.157),width*Math.sin(a)+.192).normalize();
      const n=d.clone().add(v(rand(-.21,.21),rand(-.483,.094),.449)).normalize();
      const base=step(q,d,rand(.027,.051)*size);
      rod(q,base,.0012,.00076,shade(0x868241));
      if(j===flowerCount-1&&rand()<.62)bud(base,n,.0044*size);
      else blossom(base,n,rand(.0151,.0204)*size,front&&j%2===1);
    }
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    return add(parent,g,p.growth,null,null,'Leaves and flowers');
  }
  return {rod,cluster,finish};
}
