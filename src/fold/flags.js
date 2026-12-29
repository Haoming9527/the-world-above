import {plots,footX,bedWidth,bedDepth,lantern} from './garden.js';
import {pedestal} from './threshold.js';

const centre=({x,seat,bed})=>'vec3('+[x,seat,bed].map(x=>x.toFixed(4)).join(',')+')';
const base=[pedestal.offset,pedestal.radius,pedestal.depth].join(',');

// Local occlusion of two seats, their planting beds and end plinths, plus
// the two short downward-facing lamps fixed under the seat saddles.
export function flagstone(m){
  const mat=m.paving.clone();
  mat.name='North landing • flags';mat.vertexColors=true;
  mat.customProgramCacheKey=()=>'spindle-setts-v1';
  mat.onBeforeCompile=sh=>{
    sh.vertexShader='attribute vec4 millFinish;varying vec2 vCourt;\n'+sh.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvCourt=millFinish.xy;');
    sh.fragmentShader=/*glsl*/`
      varying vec2 vCourt;
      uniform float uWet;
      float floorDist(vec2 p,vec2 extent){
        return length(max(abs(p)-extent,vec2(.0)));
      }
    `+sh.fragmentShader
      .replace('#include <color_fragment>',/*glsl*/`#include <color_fragment>
        vec3 seat=vCourt.x<0.? ${centre(plots[0])} : ${centre(plots[1])};
        vec2 p=vCourt-seat.xy;
        float shade=floorDist(p,vec2(1.34,.27));
        float foot=floorDist(vec2(abs(p.x)-${footX},p.y),vec2(.071,.298));
        float bed=floorDist(vCourt-seat.xz,vec2(${bedWidth/2},${bedDepth/2}));
        vec3 cap=vec3(${base});
        float inlet=floorDist(vec2(abs(vCourt.x)-cap.x,vCourt.y-200.),cap.yz);
        float nearest=min(min(foot,bed),inlet);
        float wall=min(inlet,bed);
        float contact=1.-.73*exp(-32.*nearest);
        float obstruction=(1.-.42*exp(-4.6*shade))*(1.-.328*exp(-6.85*wall));
        float damp=exp(-5.*bed);
        diffuseColor.rgb*=contact*obstruction*(1.-.12*damp);
        diffuseColor.rgb*=1.-uWet*(.24+.11*damp);
      `)
      .replace('#include <roughnessmap_fragment>',/*glsl*/`#include <roughnessmap_fragment>
        roughnessFactor*=(1.-uWet*(.26+.17*damp));
      `)
      .replace('#include <emissivemap_fragment>',/*glsl*/`#include <emissivemap_fragment>
        // Integrate along the diffuser and let the outside leg mask the
        // ends of the pool. All fixture distances are in metres.
        float dy=p.y+.135;
        float radial=dy*dy+.305*.305;
        vec2 halves=.894+vec2(p.x,-p.x);
        float span=.5*dot(halves*inversesqrt(halves*halves+radial),vec2(1.));
        float mask=1.-.693*exp(-8.1*foot);
        float underSeat=.095*max(0.,span)*mask*mask/radial;
        float rails=.13*exp(-1.74*inlet);
        // Opposed lamps on the inner edge of each raised bed. Their
        // shields clip the beam behind the kerb.
        vec2 left=vCourt-vec2(${plots[0].x+lantern},${plots[0].bed});
        vec2 right=vec2(${plots[1].x-lantern},${plots[1].bed})-vCourt;
        vec2 r2=vec2(dot(left,left),dot(right,right))+vec2(.66);
        vec2 strength=smoothstep(vec2(.0),vec2(.86),vec2(left.x,right.x));
        float path=dot(strength,inversesqrt(r2)*1.29/r2);
        totalEmissiveRadiance+=vec3(1.,.659,.365)*diffuseColor.rgb*uNight*(underSeat+rails+path);
      `);
  };
  return mat;
}
