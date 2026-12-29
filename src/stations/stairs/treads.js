import {BufferGeometry,Float32BufferAttribute,Mesh} from 'three';
import {rng} from '../../base/space.js';
import {back} from '../axis.js';
import {axis,fascia} from './plan.js';

// The public light field is coarser than a tread. For the visible finish
// resolve two local terms in metres, after the station's own sky, shadow
// and reflection pass. A perpendicular upstand clips the sky by the view
// factor 0.5(1 - d/sqrt(d² + h²)). The downward luminous strip integrates
// along an infinite line to w h² / 2(d² + h²)^1.5. Both are approximations
// near corners. Occlusion is only applied to the indirect light.
function wear(source){
  const m=source.clone();
  m.name='Platform stairs • honed terrazzo';
  m.vertexColors=true;
  m.customProgramCacheKey=()=> 'station-tread-02';
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 stairCell;varying vec4 vStair;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvStair=stairCell;');
    shader.fragmentShader='varying vec4 vStair;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float kindStep=abs(vStair.w);
        float sideStep=kindStep>2.5?vStair.x*sign(vStair.w):abs(vStair.x);
        float edgeStep=max(.0,1.021-sideStep);
        float heelStep=max(.0,vStair.y);
        float pathStep=1.-smoothstep(.06,.347,abs(abs(vStair.x)-.413));
        float polish=pathStep*smoothstep(.018,.106,heelStep)*step(.5,kindStep);
        roughnessFactor=clamp(roughnessFactor-.105*polish,.27,1.);
        diffuseColor.rgb*=1.-.099*exp(-edgeStep*39.)-.068*exp(-heelStep*65.);
      `)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        float coverStep=max(.116,vStair.z-.044);
        float returnStep=kindStep<.5?.281:.16635;
        float leftStep=.5+.5*edgeStep*inversesqrt(edgeStep*edgeStep+coverStep*coverStep);
        float backStep=.5+.5*heelStep*inversesqrt(heelStep*heelStep+returnStep*returnStep);
        float visStep=mix(.14,1.,leftStep*backStep);
        reflectedLight.indirectDiffuse*=visStep;
        reflectedLight.indirectSpecular*=mix(.63,1.,visStep);
        float heightStep=vStair.z;
        float invStep=inversesqrt(heightStep*heightStep+edgeStep*edgeStep);
        float spillStep=.009*heightStep*heightStep*invStep*invStep*invStep;
        spillStep*=kindStep<.5?.24:1.;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.546,.232)*spillStep
          *3.25*mix(.144,1.,uNight);
      `);
  };
  return m;
}

export function treads(app,root,m,plans){
  const pos=[],uv=[],tint=[],cells=[],index=[];
  const rand=rng(91647+plans[0].side);
  function quad(f,verts,type,weight){
    const n=pos.length/3;
    const a=rand(-2.8,2.8),b=rand(-2.8,2.8);
    for(const [x,y,z,d,h] of verts){
      pos.push(...f.point(x,y,z).toArray());
      uv.push(x+a,b-y-z);
      tint.push(weight,weight,weight);
      cells.push(x,d,h,type);
    }
    index.push(n,n+1,n+2,n,n+2,n+3);
  }
  for(const p of plans){
    const r=p.rise;
    for(const leg of p.legs){
      for(const e of leg.edges){
        const f=p.frame(e.t,e.y);
        const landing=e===leg.edges.at(-1),top=landing&&leg===p.legs.at(-1);
        const s=.162,a=1.034;
        quad(f,[[-a,-r-.001,-.0003,0,s+r],[-a,0,-.0003,r,s],
          [a,0,-.0003,r,s],[a,-r-.001,-.0003,0,s+r]],0,rand(.783,.833));
        const l=top&&p.q>0?back-axis:landing?-fascia+.011:-a;
        const b=top&&p.q<0?axis-back:landing?fascia-.011:a;
        const len=landing?leg.landing:e.dt*p.scale(e.y);
        const end=len+.0006,h=landing?s:s+r;
        // A final landing is faced in one piece across the bridge wing.
        quad(f,[[l,0,0,len,s],[l,0,end,0,h],[b,0,end,0,h],[b,0,0,len,s]],
          top?3*p.q:landing?2:1,rand(.822,.871));
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setAttribute('color',new Float32BufferAttribute(tint,3));
  g.setAttribute('stairCell',new Float32BufferAttribute(cells,4));
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingBox();
  const surface=new Mesh(g,wear(m.tread));
  surface.name='Stair wearing courses';
  surface.receiveShadow=true;
  root.add(surface);
  app.quay.light.decorate(surface);
}
