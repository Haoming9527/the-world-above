import * as T from 'three';
import {pile} from './pile.js';

// Cut layout in scripts/joinery/stock.py. Original UVs are in metres and
// the cut changes at a seam. The chair seat moves by four full repeats of
// the same herringbone so the wool map and its tangent frame stay fixed.
const sheets=new WeakMap();
const pieces={
  chair:`
    return uv.x<.5 ? panel(uv,vec4(0.,0.,224.,128.),vec4(-.35,-.2,.70,.40))
      : panel(uv,vec4(0.,128.,224.,224.),vec4(.7104,-.37,.74,.74));
  `,
  wool:`
    if(uv.y<-.03)return panel(uv,vec4(368.,224.,432.,144.),vec4(-1.26,-.71,2.17,.68));
    if(uv.y<.166)return panel(uv,vec4(0.,368.,800.,32.),vec4(-.045,-.055,5.47,.22));
    return uv.x<.3865 ? panel(uv,vec4(224.,0.,288.,112.),vec4(-.717,.174,1.136,.448))
      : panel(uv,vec4(224.,112.,288.,112.),vec4(.354,.486,1.136,.448));
  `,
  tick:'return panel(uv,vec4(224.,224.,144.,144.),vec4(-.028,-.027,.509,.498));',
  knit:'return panel(uv,vec4(512.,0.,240.,224.),vec4(-.32,-.042,.64,.663));'
};
function stock(loader,compact){
  if(!sheets.has(loader))sheets.set(loader,[]);
  const maps=sheets.get(loader),k=Number(!!compact);
  if(!maps[k]){
    const t=loader.load(compact?'/home/carded-small.webp':'/home/carded.webp');
    t.name='Upholstery fibres';
    t.flipY=false;
    t.anisotropy=compact?2:4;
    maps[k]=t;
  }
  return maps[k];
}
export function carded(m,loader,compact,cut,tint,r){
  const cloth=stock(loader,compact);
  const base=m.customProgramCacheKey();
  const before=m.onBeforeCompile;
  m.customProgramCacheKey=()=>base+'-cuts-'+cut;
  m.onBeforeCompile=function(s,renderer){
    before.call(this,s,renderer);
    if(s.defines?.UNTREATED)return;
    const pigment=cut==='knit'?[.123,.250,.304]:m.userData.albedo;
    s.uniforms.uCarded={value:cloth};
    s.uniforms.uFabricBase={value:new T.Color(...pigment)};
    s.uniforms.uThread={value:1};
    s.vertexShader=/*glsl*/`
      varying vec2 vCut;
      vec2 panel(vec2 p,vec4 pixels,vec4 bounds){
        vec2 t=clamp((p-bounds.xy)/bounds.zw,vec2(.001),vec2(.999));
        return (pixels.xy+t*pixels.zw)/vec2(800.,400.);
      }
      vec2 cutFabric(vec2 uv){${pieces[cut]}}
    `+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvCut=cutFabric(uv);');
    s.fragmentShader=/*glsl*/`
      varying vec2 vCut;
      uniform sampler2D uCarded;
      uniform vec3 uFabricBase;
      uniform float uThread;
    `+s.fragmentShader.replace('#include <normal_fragment_maps>',/*glsl*/`
      #include <normal_fragment_maps>
      // The closure of each crease follows the same tangent frame as
      // the finer wool texture. Light and view never enter the lookup.
      vec4 card=texture2D(uCarded,vCut);
      vec3 ply=(card.rgb-128./255.)*uThread;
      float yarn=dot(ply,vec3(.299,.587,.114));
      vec2 turn=.68*(ply.rb-yarn);
      normal=normalize(normal+tbn*vec3(turn,0.));
      diffuseColor.rgb=min(vec3(1.),diffuseColor.rgb*(1.+1.32*yarn));
      roughnessFactor=clamp(roughnessFactor+.18*yarn,.56,.99);
    `).replace('#include <lights_physical_fragment>',/*glsl*/`
      #include <lights_physical_fragment>
      #ifdef USE_SHEEN
        // Fibres above a purl are sparser than over the face stitch.
        vec3 pileDye=clamp(sqrt(max(diffuseColor.rgb,vec3(.001))/uFabricBase),.28,1.58);
        material.sheenColor*=mix(vec3(1.),pileDye,uThread);
      #endif
    `).replace('#include <aomap_fragment>',/*glsl*/`
      #include <aomap_fragment>
      float napVisibility=mix(1.,card.a,uThread);
      reflectedLight.indirectDiffuse*=napVisibility;
      reflectedLight.indirectSpecular*=napVisibility;
    `);
  };
  return pile(m,tint,r);
}
