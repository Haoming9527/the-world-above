import * as T from 'three';
import {group} from '../base/form.js';
import {R,C,wrap,clamp,mix,smooth,toXYZ,toSHZ,groundQuat} from '../base/space.js';
import {Frame} from './works.js';

// The deck and collision mesh share a height function and a plan. Public
// paving tracks the cylindrical datum. Buildings use short tangent slabs
// and flush transition plates. Indexed by a grid so only reachable floors
// are considered for each swept step.
export function decks(app){
  const surface=new Map(),spaces=[];
  const vertex=new T.Vector3(),axis=new T.Vector3(),left=new T.Vector3();
  const bins=new Map();
  const W=12;
  let order=0;
  function register(a,b,c,d,solution,title='',material='concrete',priority=0){
    const rec={a,b,c,d,solution,title,material,priority,i:++order};spaces.push(rec);
    for(let i=Math.floor(a/W);i<=Math.floor(b/W);i++){
      for(let j=Math.floor(c/W);j<=Math.floor(d/W);j++){
        const key=i*8192+j;
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push(rec);
      }
    }
    return rec;
  }
  const check={h:-Infinity,zone:'street',surface:'concrete',title:'Tamarind Quay',key:0};
  function floor(x,z,y,landing=false){
    const nearby=bins.get(Math.floor(x/W)*8192+Math.floor(z/W));
    if(!nearby)return null;
    let best=-Infinity,choice;
    for(const rec of nearby){
      if(x<rec.a||x>rec.b||z<rec.c||z>rec.d)continue;
      const f=rec.solution(x,z);
      if(!Number.isFinite(f)||f>y+.17||(!landing&&f<y-.217))continue;
      if(f>best+.002||(!choice||f>best-.005&&rec.priority>=choice.priority)){best=f;choice=rec}
    }
    if(choice){
      check.h=best;check.title=choice.title||'Tamarind Quay';
      check.surface=choice.material;check.key=choice.i;return check;
    }
    return null;
  }
  const access={
    spaces,floor,register,
    support(p,y){
      const loc=floor(p.x,p.z,y);
      if(!loc)return false;
      p.y=loc.h;return true;
    },
    describe(p){return floor(p.x,p.z,p.y)},
    rect(x0,x1,z0,z1,h,title,finish,weight){
      return register(x0,x1,z0,z1,typeof h==='function'?h:()=>h,title,finish,weight);
    },
    slab(frame,x,y,z,w,d,title,material='tile',weight=0){
      const center=frame.intrinsic(x,y,z),rad=.528*Math.hypot(w,d)/(1-center.y/R);
      const inverse=frame.mat.clone().invert();
      const foot=new T.Vector3(),s=frame.intrinsic(0,0,0).x,base=frame.intrinsic(0,y,0).y;
      // Project the local vertical through the candidate to the tangent plane.
      const sample=(a,b)=>{
        const cosine=Math.cos(wrap(a-s,C)/R);
        const h=base+(R-base)*(1.-1./cosine);
        toXYZ(a,h,b,foot).applyMatrix4(inverse);
        return Math.abs(foot.x-x)<=w*.5+.001&&Math.abs(foot.z-z)<=d*.5+.001?h:-Infinity;
      };
      register(center.x-rad,center.x+rad,center.z-rad,center.z+rad,sample,title,material,weight);
    }
  };
  app.world.places.push(access);
  return access;
}

// Ground tracks use the same intrinsic positions and elevations at every
// joint, including the asphalt wearing course on an inclined bridge.
// The scan covers 15 courses. Lay adjacent strips from different
// starting stones along the bed joints. Shifting only the albedo or
// using implicit mip levels at the breaks would leave raised seams.
function staggerPaving(mat){
  const sample=(chunk,map,uv)=>T.ShaderChunk[chunk].replaceAll(
    'texture2D( '+map+', '+uv+' )','textureGrad('+map+',settUV,settDx,settDy)');
  mat.customProgramCacheKey=()=>'quay-courses-1';
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 settDx=dFdx(vMapUv),settDy=dFdy(vMapUv);
      float row=fract(vMapUv.y)*640.;
      float strip=floor(vMapUv.y)*5.+step(126.5,row)+step(252.,row)+step(421.,row)+step(554.,row);
      float along=fract(.381966*strip+.09627*mod(strip*strip,17.));
      vec2 settUV=vMapUv+vec2(along,0.);
      ${sample('map_fragment','map','vMapUv')}`)
      .replace('#include <roughnessmap_fragment>',sample('roughnessmap_fragment','roughnessMap','vRoughnessMapUv'))
      .replace('#include <normal_fragment_maps>',sample('normal_fragment_maps','normalMap','vNormalMapUv'));
  };
}

export function ribbons(app,access,title='Paving'){
  const bins=new Map();
  const root=group(app.scene,title);
  const point=new T.Vector3(),n=new T.Vector3(),p0=new T.Vector3(),p1=new T.Vector3(),p2=new T.Vector3();
  const color=new T.Color();
  const envelope=new T.Box3();
  function pick(m,tile){
    const k=m.id*16384+tile;
    let b=bins.get(k);
    if(!b){b={pos:[],uv:[],c:[],e:[],m};bins.set(k,b)}
    return b;
  }
  function rect(m,x0,x1,z0,z1,y,{tone=1,swapped=false,color:tint=0xffffff,offset=[0,0],step=2,title='',walk=true,finish='concrete',order=0,angle=0,wear=null,profile=null,depthStep=Math.max(4,step)}={}){
    if(!(x1>x0&&z1>z0))throw new Error('Negative paving area');
    const height=typeof y==='function'?y:()=>y;
    const C0=Math.cos(angle),S0=Math.sin(angle);
    const b=pick(m,0);
    const nx=profile?profile.x.length-1:Math.ceil((x1-x0)/step),nz=profile?profile.z.length-1:Math.ceil((z1-z0)/depthStep);
    color.set(tint).multiplyScalar(tone);
    for(let j=0;j<=nz;j++){
      const z=profile?z0+profile.z[j]:mix(z0,z1,j/nz);
      for(let i=0;i<=nx;i++){
        const x=profile?x0+profile.x[i]:mix(x0,x1,i/nx);
        const relief=profile?profile.relief(x-x0,z-z0):0;
        const h=height(x,z)+relief;
        toXYZ(x,h,z,point);
        const index=b.pos.length/3;
        b.pos.push(...point.toArray());
        const u=x*C0-z*S0+offset[0],v=x*S0+z*C0+offset[1];
        b.uv.push(swapped?v:u,swapped?u:v);
        const k=wear?wear(x,z):1;
        b.c.push(color.r*k,color.g*k,color.b*k);
        if(i>0&&j>0){
          const a=index-nx-2,c=index-nx-1;
          b.e.push(a,index-1,c,c,index-1,index);
        }
      }
    }
    if(walk)access.rect(x0,x1,z0,z1,height,title,finish,order);
    return api;
  }
  function commit(){
    for(const b of bins.values()){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
      g.setIndex(b.e);g.computeVertexNormals();g.computeBoundingSphere();
      const mat=b.m.clone();mat.vertexColors=true;mat.userData.pavingYard=true;
      if(mat.userData.surface==='paving')staggerPaving(mat);
      const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;mesh.name=title+' · '+mat.name;
      root.add(mesh);
    }
    bins.clear();app.quay.light.decorate(root);
  }
  const api={root,rect,commit,access};
  return api;
}
