import {windowGLSL} from '../windows/index.js';

const span=/*glsl*/`
centroid varying vec4 apertureCoord;
flat varying vec3 paneU;
flat varying vec3 paneV;
flat varying float unitNo;
`;
const mapped=/*glsl*/`
  vec3 paneX=(modelMatrix*vec4(instanceMatrix[0].xyz,0.)).xyz;
  vec3 paneY=(modelMatrix*vec4(instanceMatrix[1].xyz,0.)).xyz;
  paneU=normalize(paneX);paneV=normalize(paneY);
  apertureCoord=vec4(uv,length(paneX),length(paneY));
  // Position is stable across LOD lists, shadow proxies and pose changes.
  unitNo=dot(instanceMatrix[3].xyz,vec3(11.1831,17.17863,.01698));
`;
const occupied=/*glsl*/`
  vec2 blockUV=apertureCoord.xy;
  vec2 extent=apertureCoord.zw;
  float planNo=unitNo;
  vec2 pixel=fwidth(blockUV)*extent;
  if(extent.x>7.91){
    // A ventilating light separates the living bay from a second room.
    planNo+=floor(blockUV.x*2.)*19.4;
    blockUV.x=fract(blockUV.x*2.);
    extent.x*=.5;
  }
  mat3 toRoom=transpose(mat3(paneU,paneV,cross(paneU,paneV)));
  vec3 origin=toRoom*(cameraPosition-place);
  vec3 solar=toRoom*dirLight(place);
  vec3 trans=behindWindow(blockUV,extent,origin,uSkylight,uFlux*available*getShadowMask(),
                          solar,uNight,planNo,pixel,
                          extent.y>3.1?vec2(.933,1.):extent.x<3.28?vec2(.72,0.):vec2(.027,0.));
  float g=clamp(dot(wNor,-wEye),0.,1.);
  float cover=.071+.72*pow(1.-g,5.);
  vec2 inset=min(blockUV,1.-blockUV)*extent;
  // A subpixel pane may cover an MSAA sample outside the pixel centre.
  // Evaluate the salt line only at a physical distance from the gasket.
  float edgeDeposit=exp(-max(0.,min(inset.x,inset.y))*136.);
  vec3 edgeDust=vec3(.26,.187,.124)*uSkylight*(.043+.27*edgeDeposit);
  vec3 glazing=vec3(.845,.908,.885)*trans;
  outgoingLight=mix(glazing,reflected,cover)+edgeDust+reflectedLight.directSpecular;
`;

export function tenancy(s){
  s.vertexShader=span+s.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n'+mapped);
  s.fragmentShader=span+windowGLSL+s.fragmentShader
    .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
    .replace('outgoingLight=lightThroughAir(outgoingLight,place);', occupied+'\n  outgoingLight=lightThroughAir(outgoingLight,place);');
}

