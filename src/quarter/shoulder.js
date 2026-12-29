import {smooth} from '../base/space.js';

// The gravel paths bury their edges in a rolled earthen shoulder. Keep
// the beds level where a spur, landing or seat abuts from either side.
const flush=[
  [-134,67.308],[-134,102],[-144,112],[-124,112],[-173,67.308],
  [-111.64,113.66],[-76.93,99.128],[-13.852,137.687],[34.152,123.478],
  [77.012,134.022],[141.848,103.773],[-136.57,92.46],[-131.43,81.343],
  [-116.153,109.429],[66.282,138.05],[81.823,133.11]
];
export const surveyCuts=[-1,-.966,-.92,-.864,-.798,-.729,-.61,-.43,-.22,0,
 .22,.43,.61,.729,.798,.864,.92,.966,1];

export function verge(x,z,e){
  const t=1-Math.abs(e);
  if(t>.272)return 0;
  let d=32;
  for(const [a,b] of flush)d=Math.min(d,(x-a)**2+(z-b)**2);
  if(d<7.5625)return 0;
  const wear=.039*Math.sin(2.681*x+1.521*z)*Math.sin(3.74*z-x*.616);
  const f=t/(.262+wear);
  return -.052*Math.max(0,1-f)**2*smooth(7.5625,32,d);
}
export function aggregate(x,z,e){
  const t=1-Math.abs(e);
  const broad=Math.sin(1.387*x+.23*z)*Math.sin(1.15*z+.379*x);
  const patch=Math.sin(4.775*x+1.312*z)*Math.sin(4.25*z-x*.413);
  const edge=1-smooth(-.026,.326+.096*broad+.107*patch,t);
  // Feet sweep the loose, paler aggregate from the centre. Moss and
  // dark washed fines survive along the undisturbed soil margin.
  return (.991+.039*broad+.028*patch)*(1-.447*edge-.13*edge*patch-.099*smooth(.46,.89,t));
}

// Near the verge, soil comes through the wearing course. The broken
// edge follows the pits and grains of the actual scans. UVs are intrinsic
// metres across all bends. There is no screen-space noise on the surface.
export function mixVerge(mat,depot){
  const turf=depot.field.texture('meadow'),earth=depot.field.texture('bank');
  mat.customProgramCacheKey=()=> 'bound-gravel-02';
  mat.onBeforeCompile=p=>{
    Object.assign(p.uniforms,{vMoss:{value:turf},vClay:{value:earth}});
    p.vertexShader='attribute float verge; varying float vEdge;\n'+p.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvEdge=verge;');
    p.fragmentShader='uniform sampler2D vMoss,vClay; varying float vEdge;\n'+p.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 ePos=vMapUv*(2./1.181);
        vec3 bed=texture2D(vClay,ePos/1.3).rgb;
        vec3 tuft=texture2D(vMoss,ePos*.5+vec2(.744,1.117)).rgb;
        vec3 dust=texture2D(map,vMapUv*.288+vec2(.414,.778)).rgb;
        float ref=dot(bed,vec3(.29,.61,.10));
        float clump=clamp((tuft.y-.153)*3.6,-.53,.65);
        float strip=clamp((dust.g-.24)*3.37,-.53,.63);
        float irregular=clamp((ref-.091)*5.333,-.47,.67);
        float hollow=.132+.121*strip+.063*irregular;
        float den=vEdge-hollow;
        float aa=min(.11,fwidth(vEdge));
        float soil=1.-smoothstep(-.089-aa,.069+aa,den);
        float germ=1.-smoothstep(-.031-aa,.024+aa,vEdge-(.047+.054*clump+.038*irregular+.043*strip));
        float chip=smoothstep(.064,.16,diffuseColor.r-diffuseColor.g+.21*irregular);
        diffuseColor.rgb*=1.+.161*strip;
        diffuseColor.rgb=mix(diffuseColor.rgb,bed*vec3(1.045,1.052,.858),soil*(.882-.346*chip));
        diffuseColor.rgb=mix(diffuseColor.rgb,tuft*vec3(.783,.922,.916),germ*.842);
      `);
  };
}

