import * as T from 'three';
import {toXYZ,TAU,mix,rng,clamp,smooth} from '../base/space.js';
import {COURT} from '../quay/address.js';
import {ribbons} from '../quay/plinth.js';
import {north,south,east,west,both,half,path,walk,lane,centre,title,lastTwig,frame} from './site.js';

const verge=.181,edge=.062;
export function beds(app,K,m,trees){
  // Collars sit proud of the grass around each graft. A shallower face
  // on the lower course meets the mown line without a hard polygon rim.
  const geom=new T.BufferGeometry(),uv=[],color=[],pos=[],indices=[];
  const rand=rng(227255);
  const exclusions=[],verges=[];
  const soil=app.depot.field('bank',{vertexColors:true});
  const mid=new T.Vector3();
  function collar(s,z,r,index){
    const ox=rand(0,3),oy=rand(0,2);
    const steps=index?34:63;
    const a0=rand(0,TAU),aspect=rand(.822,1.074);
    const loops=[0,.19,.29,.68,.927,1,1.029];
    const heights=[.028,.052,.061,.046,.034,.017,-.009];
    const stains=[.375,.596,.75,.892,.674,.717,.56];
    const t=rand(.704,1.09);
    const start=pos.length/3;
    for(let j=0;j<loops.length;j++){
      const k=loops[j],width=r*k;
      for(let i=0;i<steps;i++){
        const a=TAU*i/steps;
        const dist=width*(1+.041*Math.sin(4*a+a0)+.07*Math.cos(3*a-a0)+.022*Math.sin(13*a+a0)+rand(-.033,.028));
        const x=Math.cos(a)*dist,d=Math.sin(a)*dist*aspect;
        const h=heights[j]+(k?rand(-.006,.005):0);
        toXYZ(s+x,h,z+d,mid);
        pos.push(mid.x,mid.y,mid.z);
        uv.push(x+ox,d+oy);
        const val=stains[j]*t*(k?rand(.77,1.12):1);
        color.push(val*1.14,val*.92,val*.773);
        if(j===0)continue;
        const prev=start+(j-1)*steps,c=prev+steps;
        const n=(i+1)%steps;
        if(j>1)indices.push(prev+i,prev+n,c+i);
        indices.push(c+n,c+i,prev+n);
      }
    }
    exclusions.push({s,z,r:r*.873});
    verges.push({s,z,r:r*1.68+.33});
  }
  for(const [i,t] of trees.entries())collar(t.s,t.z,t.mulch,i);
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geom.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geom.setIndex(indices);geom.computeVertexNormals();
  const ground=new T.Mesh(geom,soil);
  ground.receiveShadow=true;
  ground.name='Graft unions · mulch and earth';
  app.scene.add(ground);
  app.quay.light.decorate(ground);
  // The nursery has a single drained bed, deep enough for a spade.
  for(const [base,z] of [[22.024,-83.866],[22.024,-75.043],[lastTwig[0]+2.28,lastTwig[1]]]){
    const width=7.402,y=.053,d=1.057;
    const a=base-width*.5-.01,b=base+width*.5+.01;
    const f=frame(base,z);
    K.set(f);
    K.box(soil,0,y*.5-.069,0,width,.133+y,d,{level:1,color:0xb09280});
    for(const side of both){
      for(const cut of both){
        K.box(m.fumed,cut*width*.25,.028,side*d*.5,width*.5-.005,.12,.048,
          {level:1,tone:rand(.512,.808),swap:true});
      }
      K.box(m.fumed,side*width*.5,.023,0,.049,.139,d-.055,{level:1,tone:.691});
    }
    for(let i=-4;i<=4;i++)for(const side of both){
      const x=i*width*.123;
      K.box(m.steelBlue,x,.052,side*(d*.5+.049),.051,.125,.042,{level:3});
      K.peg(m.rail,[x,.069,side*d*.5],[x,.069,side*(d*.5+.076)],.009,{level:4,seg:6});
    }
    app.ward.access.rect(a,b,z-d*.5,z+d*.5,y,title,'grass',2);
    exclusions.push([a,z-d*.52,b,z+d*.52]);
  }
  for(const d of both){
    const x=d<0?west:east,z=d<0?north:south;
    verges.push({s:x,z:(south+north)*.5,width:2.6,depth:south-north},
      {s:(east+west)*.5,z,width:east-west,depth:2.36});
  }
  return {ground,exclude:exclusions,verge:verges};
}

export function alleys(app,K,m){
  const p=ribbons(app,app.ward.access,title);
  const rand=rng(74945);
  const gravel=app.depot.field('trail',{color:0xcfbfab,normalScale:.7});
  const l=centre-walk,r=centre+walk,t=lane-walk,b=lane+walk;
  // A crossing of compacted paths with shallow masonry drains. The
  // exits meet the river and station paving with no vertical step.
  function pave(a,b,c,d,h,mat=gravel,opts={}){
    p.rect(mat,a,b,c,d,h,{step:1.32,title,finish:'concrete',...opts});
  }
  function ground(x,z){
    const ramp=Math.max(1-smooth(7.064,9,x),1-smooth(-118,north-.074,z),smooth(south+1,-58.275,z));
    return mix(path,COURT,ramp);
  }
  const extent=east+2.807;
  pave(7.064,extent,t+verge,b-verge,ground);
  for(const [lo,hi] of [[-118,t+verge],[b-verge,-58.275]])
    pave(l+verge,r-verge,lo,hi,ground,gravel,{swapped:true,tone:.979,offset:[.731,1.14]});
  function border(axis,a,b,p0,sign){
    const w=p0+sign*verge,u=p0+sign*edge;
    const A=Math.min(p0,w),B=Math.max(p0,w);
    const cross=(m,l,r,top,opt)=>axis?pave(a,b,l,r,top,m,opt):pave(l,r,a,b,top,m,opt);
    const lift=(x,z)=>ground(x,z)+.002;
    cross(m.cinder,A,B,lift,{tone:.847});
    const L=Math.min(u,w),U=Math.max(u,w);
    const start=a+.004,end=b-.004;
    const n=Math.ceil((end-start)/2.307),length=(end-start)/n;
    for(let i=0;i<n;i++){
      const c=start+length*(i+.5),v=(U+L)*.5;
      const s=axis?c:v,z=axis?v:c;
      const y=ground(s,z);
      const low=axis?ground(c-length*.5,v):ground(v,c-length*.5);
      const high=axis?ground(c+length*.5,v):ground(v,c+length*.5);
      const slope=Math.atan2(high-low,length);
      K.set(frame(s,z,axis?0:half,y));
      K.box(m.limestone,0,-.039,0,length-.007,.098,U-L-.009,
        {level:2,tone:rand(.56,.859),rot:[0,0,axis?slope:-slope]});
    }
  }
  for(const [x,s] of [[l,1],[r,-1]])
    for(const [i,j] of [[-118,t+verge],[b-verge,-58.275]])border(false,i,j,x,s);
  for(const [z,s] of [[t,1],[b,-1]])
    for(const [i,j] of [[7.064,l],[r,extent]])border(true,i,j,z,s);
  // A soldier course across each threshold protects the packed fines
  // where the water carts turn onto stone.
  for(const [s,z,angle] of [[west,lane,half],[east,lane,half],[centre,north,0],[centre,south,0]]){
    K.set(frame(s,z,angle,path));
    const span=(walk-verge)*2;
    const count=Math.floor(span/.134);
    K.box(m.oil,0,.001,0,span,.006,.371,{level:2,tone:.7});
    for(let j=0;j<count;j++){
      const x=(j+.5)*span/count-span*.5;
      K.box(m.brick,x,-.023,0,span/count-.005,.061,.358,{level:2,color:0xe9c7a8,tone:rand(.77,1.08)});
    }
  }
  p.commit();
  return {p,extent};
}
