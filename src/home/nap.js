// Each pale cotton strand is thinner than a directional shadow texel.
// Bake the near-field transfer of their actual meshes to the boards.
// The normal room lighting and its long shadows stay in place.
import * as T from 'three';
import {fabrics} from './loom.js';
import {HOME} from '../base/space.js';

export const atlas={width:2048,rows:104,span:2.88,strip:.14,inside:.022,first:.978,last:5.434,angles:5};

function tab({x,z,yaw}){
  return 'vec4('+[x,z,Math.cos(yaw),Math.sin(yaw)].map(v=>v.toFixed(9)).join(',')+')';
}

function patch(trim){
  const [large,small]=fabrics;
  const {span,strip,inside,first,last,angles,rows}=atlas;
  const field=rows*3*(angles+1);
  const height=field+4*angles*8;
  return /*glsl*/`
    uniform sampler2D rugTransfer;
    // Store the changing projected position of the whole binding,
    // separate from the integrated coverage of the tiny cotton ends.
    float hemReach(float x,float item,float layer,float f){
      vec2 uv=vec2(x,(${field+4}.+8.*(item*${angles}.+layer))/${height}.);
      float a=textureLod(rugTransfer,uv,0.).r;
      float b=textureLod(rugTransfer,uv+vec2(0.,8./${height}.),0.).r;
      return mix(a,b,f);
    }
    void yarnTransfer(inout ReflectedLight c,vec3 point,vec3 sunlight){
      // The rugs are separate in x, so at most one end can affect p.
      const bool thread=${trim?'true':'false'};
      bool small=point.x<-.21;
      vec4 f=small?${tab(small)}:${tab(large)};
      mat2 turn=mat2(f.z,f.w,-f.w,f.z);
      vec2 ray=-sunlight.xz/max(.01,sunlight.y);
      // On a cord, follow the ray down to the same chart as the floor.
      vec2 p=point.xz-f.xy;
      if(thread)p+=ray*max(0.,point.y-${HOME}.);
      vec2 local=turn*p;
      vec2 dx=turn*dFdx(p),dy=turn*dFdy(p);
      vec2 ext=small?vec2(${small.w*.5},${small.h*.5}):vec2(${large.w*.5},${large.h*.5});
      vec2 q=abs(local)-ext;
      if(q.x>.056||q.y>.15||max(q.x,q.y)<-.022)return;
      float pixel=max(length(dx),length(dy));
      if(thread)pixel=min(.0035,pixel);
      float fade=1.-smoothstep(.011,.029,pixel);
      if(fade<=0.)return;
      float key=clamp((ray.y-${first})*${(angles-1)/(last-first)},0.,${angles-1}.);
      float layer=min(floor(key),${angles-2}.);
      bool beam=ray.y>.34&&any(greaterThan(c.directDiffuse+c.directSpecular,vec3(0.)));
      float cover=0.;
      float reach=min(q.y+.019,.108-q.y);
      if(!thread&&reach>0.){
        float pos=step(0.,local.y);
        float row=small?2.:pos;
        float x=(small?.25+.5*pos:.5)+local.x/${span};
        float y=(row+(q.y+${inside})/${strip})*${rows/height};
        vec2 spacing=vec2(1./${span},sign(local.y)*${rows/(height*strip)});
        vec2 gu=spacing*dx,gv=spacing*dy;
        const float band=${3*rows/height};
        float vis=textureGrad(rugTransfer,vec2(x,y+band*${angles}.),gu,gv).r;
        float joint=smoothstep(0.,.010,min(reach,.051-q.x));
        // The room bake already contains the broad reduction near the
        // binding. Recover only the sub-texel change in visibility.
        float bounce=1.+joint*fade*(vis*255.-128.)/224.;
        c.indirectDiffuse*=bounce;
        c.indirectSpecular*=min(1.,bounce);
        if(beam){
          vec2 st=vec2(x,y+band*layer);
          float a=textureGrad(rugTransfer,st,gu,gv).r;
          float b=textureGrad(rugTransfer,st+vec2(0.,band),gu,gv).r;
          cover=mix(a,b,key-layer)*joint;
        }
      }
      if(!beam)return;
      float delta=key-layer;
      float y=local.y-ext.y,x=-local.x-ext.x;
      float plate=small?2.:0.;
      // A displaced western selvedge and the back row of knots are
      // the two boundaries facing away from the morning aperture.
      if(y>-.019||x>-.019){
        float width=.00074+.51*pixel;
        float occluded=1.;
        if(y>-.019){
          float u=.5+local.x/(2.*ext.x+.16);
          float where=hemReach(u,plate,layer,delta)*.157-.012;
          float soft=width+.028*max(.0,y);
          occluded*=1.-smoothstep(where-soft,where+soft,y);
        }
        if(x>-.019){
          float u=.5+local.y/(2.*ext.y+.36);
          float where=hemReach(u,plate+1.,layer,delta)*.065-.022;
          occluded*=1.-smoothstep(where-width,where+width,x);
        }
        cover=max(cover,occluded);
      }
      float shade=cover*fade*smoothstep(.34,.98,ray.y);
      c.directDiffuse*=1.-.96*shade;
      c.directSpecular*=1.-shade;
    }
  `;
}

function apply(mat,tex,trim){
  const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-yarn-transfer';
  mat.onBeforeCompile=function(s,renderer){
    prior.call(this,s,renderer);
    // Respect the room materials on a constrained texture unit budget.
    if(!renderer||renderer.capabilities.maxTextures<13)return;
    s.uniforms.rugTransfer={value:tex};
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>'+'\n'+patch(trim))
      .replace('#include <aomap_fragment>',/*glsl*/`
        #include <aomap_fragment>
        #if NUM_DIR_LIGHTS > 0
          vec3 yarnSun=(vec4(directionalLights[0].direction,0.)*viewMatrix).xyz;
          vec3 boardPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
          yarnTransfer(reflectedLight,boardPoint,yarnSun);
        #endif
      `);
  };
}

export function fringeFinish(assets,mat,cords){
  const tex=assets.loader.load(assets.compact?'/loom/ends-s.jpg':'/loom/ends.jpg');
  tex.flipY=false;tex.format=T.RedFormat;tex.anisotropy=4;
  tex.name='Warp ends on oak';
  apply(mat,tex,false);
  apply(cords,tex,true);
}
