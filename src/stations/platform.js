import * as T from 'three';
import {smooth,rng} from '../base/space.js';
import {material,group} from '../base/form.js';
import {works} from '../quay/works.js';
import {edge,back,level,tactile,sides,platformId,squareTurn} from './axis.js';

export const SHOE=.914;

const finish=new WeakMap();
function accessStrip(m){
  if(finish.has(m))return finish.get(m);
  // Cast warning tiles are 360 mm wide. The brass-coloured domes have
  // 22 mm stems and a rounded shoulder. Integrate their normal field
  // down through the mip chain instead of drawing forty thousand caps.
  const n=256,bump=new Uint8Array(n*n*4),base=new Uint8Array(n*n*4);
  const rand=rng(138326);
  for(let i=0;i<n*n;i++){
    const u=((i%n+.5)/n*6)%1-.5,v=((Math.floor(i/n)+.5)/n*6)%1-.5;
    const r=Math.hypot(u,v),slope=smooth(.072,.139,r)*smooth(.208,.133,r)*.814;
    const norm=1/Math.hypot(1,slope);
    const color=.79+.1*smooth(.188,.135,r)-.265*smooth(.145,.19,r)*smooth(.254,.195,r)+rand(-.06,.06);
    bump.set([127.5+127*slope*norm*u/r,127.5+127*slope*norm*v/r,128+127*norm,255],4*i);
    base.set([251*color,190*color,89*color,255],4*i);
  }
  const wrap=bytes=>{
    const t=new T.DataTexture(bytes,n,n);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1/.36,1/.36);
    t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
    t.needsUpdate=true;t.anisotropy=4;
    return t;
  };
  const normalMap=wrap(bump),map=wrap(base);map.colorSpace=T.SRGBColorSpace;
  const surface=material(0xffffff,.72,.112,{normalMap,map});
  surface.name='Embossed warning tiles';
  finish.set(m,surface);return surface;
}

export function intervals(a,b,split=[],max=4.18){
  const seq=[a,...split.filter(t=>t>a+.001&&t<b-.001).sort((a,b)=>a-b),b];
  const spans=[];
  for(let j=1;j<seq.length;j++){
    const start=seq[j-1],len=seq[j]-start,n=Math.ceil(len/max);
    for(let i=0;i<n;i++)spans.push([start+(i+.5)*len/n,len/n]);
  }
  return spans;
}

export function support(app,st,side){
  const {access}=app.ward;
  const number=side<0?1:2,title=st.name+'  ·  Platform '+number;
  const s=side;
  st.footprint(access,Math.min(s*edge,s*back),Math.max(s*edge,s*back),-st.half,st.half,
    (x,t)=>Math.abs(t-st.shaft)<1.599&&Math.abs(x)>st.mouth+.018?-Infinity:st.H,title);
  // Across the platform lip and beneath the sliding gates. The walkthrough
  // to the train is a separately supported path through a timed opening.
  for(const [t,length] of intervals(-st.half,st.half,[],9.2)){
    const f=st.at(t),p=f.intrinsic(s*3.8,0,0);
    app.barriers.box(p.x,p.z,.137,length+.284,st.H-.12,st.H+1.352,st.angle);
  }
  for(const sign of sides){
    const p=st.at(sign*(st.half-.08),s*6.05).intrinsic(0,0,0);
    app.barriers.box(p.x,p.z,4.94,.114,st.H-.14,st.H+1.27,st.angle);
  }
}

// A hollow, post-tensioned precast edge beam bears on the wing of each
// station crosshead. The actual rail top is 1.10 m below the cap tiles.
export function castDeck(K,m,st,side,far=false){
  const x=side,L=st.half;
  const {shaft,mouth}=st;
  for(const [t,d] of intervals(-L,L,[shaft-1.592,shaft+1.592],far?16:3.87)){
    const radius=Math.abs(t-shaft)<1.587?mouth-.009:back;
    const w=radius-edge;
    K.set(st.at(t));
    if(far){
      K.box(m.concrete,x*(radius+edge)*.5,-.772,0,w,1.527,d+.035);
      K.box(m.cream,x*8.496,-.271,0,.142,.502,d+.022);
      continue;
    }
    const near=x*(edge+.694),cap=x*radius;
    K.box(m.concrete,x*(radius+edge)*.5,-.845,0,w,1.386,d+.007,{tone:.874,swap:true});
    K.box(m.concrete,cap-x*.068,-1.265,0,.172,.527,d+.002,{tone:.811});
    K.box(m.cinder,x*4.56,-1.554,0,.212,.034,d+.001,{level:2});
    K.box(m.ribbed,x*4.567,-1.609,0,.53,.106,d-.006,{level:2});
    K.box(m.rail,x*4.575,-1.651,0,.638,.044,d+.001,{level:2});
    K.box(m.paving,x*6.029,-1.548,0,.086,.147,d+.002,{level:2});
    K.box(m.cinder,cap-x*.024,-.377,0,.164,.515,d+.003,{tone:.656});
    K.box(m.cream,cap-x*.045,-.26,0,.189,.413,d-.004);
    K.box(m.steelBlue,cap-x*.015,-.515,0,.137,.063,d-.004,{level:2});
    K.box(m.steelBlue,cap-x*.015,-.13,0,.137,.071,d+.001,{level:2,tone:.79});
    K.box(m.rail,cap-x*.006,-.658,0,.109,.046,d+.003,{level:3});
    // Continuous levelling bed beneath replaceable stone setts.
    K.box(m.cinder,x*(radius+edge)*.5,-.115,0,w,.091,d+.001,{tone:.531});
    K.box(m.limestone,x*3.905,-.046,0,.515,.09,d-.002,{swap:true,tone:1.084});
    K.box(accessStrip(m),near,-.046,0,.36,.097,d-.001,{level:2,u:0,v:-t-.5*d});
    const run=radius-4.526;
    K.box(m.tread,x*(4.526+run*.5),-.046,0,run-.002,.092,d-.003,{tone:.832,swap:true});
    K.box(m.rail,x*(radius-.069),-.012,0,.135,.036,d-.004,{level:2});
    for(const z of [-d*.5+.021]){
      K.box(m.rail,cap+x*.002,-.398,z,.111,.388,.027,{level:3});
      K.box(m.seal,x*(radius+edge)*.5,-.04,z-.02,w-.024,.07,.004,{level:3});
    }
    for(const v of [.138,.246]){
      K.box(m.rail,x*(edge+v),-.003,0,.014,.009,d-.004,{level:3});
    }
  }
}

export function portalsFor(st){
  const list=[];
  for(let i=0;i<st.count;i++)for(const a of sides){
    const middle=(i-(st.count-1)*.5)*18;
    list.push({i,sign:a,t:middle+a*4.25,center:middle});
  }
  return list;
}
function partition(K,st,m,x,t,len,zone,solid=false){
  K.set(st.at(t));
  const z=len;
  const h=zone==='lip'?1.306:1.343;
  const width=solid?.106:.064;
  K.box(m.steelBlue,x,.115,0,width+.033,.211,z,{tone:.895});
  K.box(m.rail,x,.226,0,width+.004,.03,z,{level:3});
  K.box(solid?m.cream:m.powder,x,h-.062,0,width,.102,z,{tone:.86,level:1});
  K.box(m.rail,x,h-.004,0,width+.019,.025,z,{level:2});
  K.pane(m.glass,x,(h+.124)*.5,0,z,h-.316,squareTurn,{level:2});
  K.box(solid?m.ochre:m.cream,x,.965,0,.021,.023,z,{level:2});
  const n=Math.ceil(len/1.956);
  for(let k=0;k<=n;k++){
    const t=-len*.5+k*len/n;
    if(!k&&zone==='lip')continue;
    K.box(m.steelBlue,x,.674,t,.092,1.265,.048,{level:2});
    K.box(m.rail,x,.129,t,.144,.248,.135,{level:3});
  }
}

// Rigid single-track half gates. Each leaf slides past a fixed pane
// parallel to the tangent where the doorway meets the platform.
export function platformGates(app,root,K,st,m,s,ports){
  const fixedX=s*3.761,axis=s*3.858;
  const leaves=sides.map(z=>works(app,{parent:root,name:st.name+' • screen '+z,depth:true}));
  let prev=-st.half;
  const pocket=(a,b)=>{
    for(const [t,len] of intervals(a,b,[],4.25))partition(K,st,m,fixedX,t,len+.004,'lip');
  };
  for(const {t} of ports){
    pocket(prev,t-SHOE);
    prev=t+SHOE;
    K.set(st.at(t));
    for(const dir of sides){
      const offset=dir*SHOE,h=1.304;
      K.box(m.sable,s*3.816,h*.5,offset,.213,h,.174);
      K.box(m.rail,s*3.812,h+.014,offset,.212,.045,.173,{level:3});
      K.box(m.lamp,s*3.914,h-.173,offset,.035,.036,.134,{level:3});
      K.box(m.ochre,s*3.932,h-.353,offset,.012,.265,.124,{level:3});
      const leaf=leaves[dir<0?0:1],z=dir*.4475;
      leaf.set(st.at(t));
      leaf.box(m.steelBlue,axis,.088,z,.051,.165,.894);
      leaf.box(m.powder,axis,1.204,z,.041,.055,.894);
      leaf.box(m.rail,axis,1.241,z,.069,.031,.896);
      leaf.box(m.cream,axis,.963,z,.02,.027,.866);
      leaf.pane(m.glass,axis,.66,z,.853,1.025,squareTurn);
      leaf.box(m.powder,axis,.662,dir*.026,.052,1.319,.046);
      leaf.box(m.ochre,axis,.812,dir*.041,.058,.551,.032);
      leaf.box(m.seal,axis,.662,dir*.003,.052,1.318,.0058);
      K.box(m.cream,s*4.037,.001,dir*.828,.182,.006,.039,{level:3});
      // A pair of brass chevrons indicate which way passengers queue.
      for(const turn of sides){
        K.box(m.cream,s*4.861,.002,dir*.956+.049*turn,.214,.005,.052,
          {yaw:turn*s*.543,level:3});
      }
    }
  }
  pocket(prev,st.half);
  const meshes=[];
  for(let k=0;k<2;k++){
    const leaf=leaves[k].commit(),dir=sides[k];
    for(const mesh of leaf.stock){
      const positions=mesh.instanceMatrix,original=positions.array.slice(),drift=[];
      for(let i=0;i<mesh.count;i++){
        const ix=16*i;
        const u=new T.Vector3().fromArray(original,ix+12);
        const ship=st.at(0);
        // Unit tangent at the actual leaf position, including shell curvature.
        const delta=u.clone().sub(ship.p),z=delta.dot(new T.Vector3().setFromMatrixColumn(ship.mat,2));
        drift.push(new T.Vector3().setFromMatrixColumn(st.at(z).mat,2).multiplyScalar(dir*.866));
      }
      positions.setUsage(T.DynamicDrawUsage);
      mesh.computeBoundingSphere();mesh.boundingSphere.radius+=1;
      meshes.push({positions,original,drift});
    }
  }
  let prior=-1;
  const move=f=>{
    if(f===prior)return;
    prior=f;
    for(const {positions,original,drift} of meshes){
      const out=positions.array;
      for(let i=0;i<drift.length;i++){
        const offset=16*i+12,v=drift[i];
        out[offset]=original[offset]+v.x*f;
        out[offset+1]=original[offset+1]+v.y*f;
        out[offset+2]=original[offset+2]+v.z*f;
      }
      positions.needsUpdate=true;
    }
  };
  return {move,leaves,get fraction(){return prior}};
}

export function balustrades(K,st,m,s,stairways=[]){
  const holes=[[st.shaft-1.615,st.shaft+1.615],...stairways].sort((a,b)=>a[0]-b[0]);
  let t=-st.half;
  function rail(a,b){
    if(b<=a+.01)return;
    for(const [c,len] of intervals(a,b,[],3.42)){
      partition(K,st,m,s*8.399,c,len+.004,'edge');
      K.block(s*8.403,.673,0,.132,1.394,len+.003);
    }
  }
  for(const [a,b] of holes){rail(t,a);t=b}
  rail(t,st.half);
  for(const a of sides){
    K.set(st.at(a*(st.half-.082)));
    const z=s*6.148;
    K.box(m.steelBlue,z,.124,0,4.58,.215,.132);
    K.box(m.cream,z,1.246,0,4.595,.097,.103);
    K.pane(m.glass,z,.687,0,4.576,1.102);
    for(let i=0;i<=3;i++)K.box(m.steelBlue,z+(i-1.5)*1.509,.674,0,.061,1.296,.083);
  }
}

