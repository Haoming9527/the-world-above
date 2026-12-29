import * as T from 'three';
import {depthLayer} from '../../light/rigid.js';
import {solid} from './blocks.js';

// The close shadow map resolves the sash and the railing. A primary
// volume must fill the space behind each of them. The longer-range
// municipal atlas is sampled for blockers beyond 16 to 26 m.
// 14.4 m receiver + 26 m blocker + 2.85 m of motion + 0.8 m of trim.
export const radius=44.1;
export const capacity=[20,36,2048,56,8,96];
const fields=['iSeat','iTurn','iShell'];

const attributes=/*glsl*/`
attribute vec4 iSeat;
attribute vec4 iTurn;
attribute vec4 iShell;
attribute float overhang;
`;
const point=/*glsl*/`
vec3 local=position*iShell.xyz;
if(position.y<.5)local.y=-iSeat.w;
// Negative values from -2 down are oval cladding facets, not eaves.
if(abs(overhang)>.5&&overhang>-1.5){
  float rise=abs(iShell.w);
  float retreat=iShell.w<.0?min(.364*iShell.x,.534*iShell.z):0.;
  if(position.y>1.5)local.y=iShell.y+rise;
  local.x+=sign(local.x)*(position.y>1.5&&iShell.w<.0?-retreat:.263);
  local.z+=sign(local.z)*.296;
  float crown=overhang>1.5?uv.y:step(0.,overhang);
  local.y+=-.018+crown*.146-abs(sign(local.z))*.592*rise/iShell.z;
}else if(position.y>1.5)local.y=iShell.y+abs(iShell.w);
vec2 across=mat2(iTurn.z,-iTurn.w,iTurn.w,iTurn.z)*local.xz;
vec2 radial=mat2(iTurn.x,iTurn.y,-iTurn.y,iTurn.x)*vec2(across.x,local.y);
vec3 transformed=iSeat.xyz+vec3(radial,across.y);
`;

export function castings(group,packet,stats){
  // The exterior coat is already a receiver. A solid's exit face
  // establishes full umbra without imprinting the depth grid on its
  // own grazing surface. Pitched roofs include the separate soffit.
  const material=new T.MeshBasicMaterial({shadowSide:T.BackSide});
  const depth=new T.MeshDepthMaterial();
  depth.customProgramCacheKey=()=> 'lease-compact-depth';
  depth.onBeforeCompile=shader=>{
    shader.vertexShader=attributes+shader.vertexShader.replace('#include <begin_vertex>',point);
  };
  const sets=capacity.map((limit,j)=>{
    const g=new T.InstancedBufferGeometry();
    const base=solid(j-2);
    g.setIndex(base.index);
    for(const k of ['position','normal','overhang','uv'])g.setAttribute(k,base.getAttribute(k));
    const part=packet(group,'Sun · '+(j-2),limit,g,material,depth,fields);
    part.mesh.layers.set(depthLayer);
    return part;
  });
  const cast=stats.shells={submitted:0,skipped:0,draws:0};
  const slot=new Float32Array(12);
  return function push(eye,rank){
    for(const p of sets)p.n=0;
    cast.submitted=cast.skipped=cast.draws=0;
    for(const e of rank){
      if(e.distance>(radius+2.)**2)break;
      const {origin,X,Y,c,s}=e;
      const dx=eye.x-origin.x,dy=eye.y-origin.y,dz=eye.z-origin.z;
      const vertical=dy*X-dx*Y;
      const across=dx*X+dy*Y;
      const u=across*c-dz*s,v=across*s+dz*c;
      for(const k of e.details){
        const y=Math.max(0,k.lift-k.foundation-vertical,vertical-k.lift-k.h-k.roof);
        if(y>radius)continue;
        const turn=k.options.turn??0;
        const a=turn?Math.cos(turn):1,b=turn?Math.sin(turn):0;
        const du=u-k.x,dv=v-k.z;
        const x=Math.max(0,Math.abs(du*a-dv*b)-k.w*.5);
        const z=Math.max(0,Math.abs(du*b+dv*a)-k.d*.5);
        if(x*x+y*y+z*z>radius*radius)continue;
        const target=sets[k.profile+2];
        if(target.n>=target.capacity){cast.skipped++;continue}
        const off=k.x*c+k.z*s;
        slot[0]=origin.x+X*off-Y*k.lift;
        slot[1]=origin.y+Y*off+X*k.lift;
        slot[2]=origin.z+c*k.z-s*k.x;
        slot[3]=k.foundation;
        slot[4]=X;slot[5]=Y;slot[6]=a*c-b*s;slot[7]=a*s+b*c;
        slot[8]=k.w;slot[9]=k.h;slot[10]=k.d;slot[11]=k.profile===-2?-k.roof:k.roof;
        target.push(slot);cast.submitted++;
      }
    }
    for(const p of sets){p.flush();if(p.n)cast.draws++}
  };
}

