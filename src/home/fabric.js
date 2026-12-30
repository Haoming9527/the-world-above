import * as T from 'three';
import {group,boxGeo,add,mobile} from '../base/form.js';
import {hemContact} from './fabric-touch.js';
import {loadFlax} from './fabric-strip.js';

const motion=/*glsl*/`
attribute vec3 positionHalf,positionClose;
uniform float uOpen,uGather,uTime;
vec3 folded(vec3 a,vec3 b,vec3 c) {
  return mix(a,c,uGather)+(4.*uGather*(1.-uGather))*(b-.5*(a+c));
}
vec3 breeze(vec3 p) {
  // Pressure decays from the moving gap. Slow, asymmetric pulses drive the
  // bellying fabric, followed by a shorter travelling ripple. The weighted
  // lower edge slips much less than the loose portion above it.
  float drop=clamp((2.792-p.y)/2.792,0.,1.);
  float belly=drop*drop*(2.16-1.16*drop);
  float freeEdge=abs(p.x);
  float gap=1.-smoothstep(1.26,3.76,freeEdge);
  float pressure=(.151+.849*gap)*(.179+.821*uOpen);
  float a=sin(1.088*uTime+.932*p.x-1.893*p.y);
  float b=sin(1.617*uTime-1.858*freeEdge+1.406*p.y);
  float pulse=.64+.22*sin(.421*uTime+.391*p.x)+.14*sin(.762*uTime-1.219*p.x+.415*p.y);
  float flutter=sin(2.781*uTime-4.082*freeEdge+4.036*p.y+.55*a);
  float gust=(.61*a+.39*b)*pulse;
  float drag=smoothstep(.008,.717,p.y);
  float free=belly*pressure*(.078+.922*drag);
  p.x+=.027*free*(.78*a-.45*b+.22*flutter*drag)*pulse;
  p.y+=free*(.0035+.003*gust)*(.63+.37*pulse);
  p.z+=free*(.046*uOpen+.061*gust+.014*flutter*pulse);
  return p;
}
`;

const threads=/*glsl*/`
attribute vec3 normalHalf,normalClose;
attribute vec4 reveal,revealHalf,revealClose;
uniform float uWidth;
centroid varying vec4 sight;
centroid varying vec3 clothUV;
`;
const weave=/*glsl*/`
  vec3 still=folded(position,positionHalf,positionClose);
  vec3 wind=breeze(still);
  vec3 warpN=folded(normal,normalHalf,normalClose);
  // Inverse transpose of the deformation, including the change in attitude
  // of the low, windward edge. Depth and colour evaluate the same movement.
  vec3 dx=breeze(still+vec3(.005,0.,0.))-wind;
  vec3 dy=breeze(still+vec3(0.,.005,0.))-wind;
  vec3 dz=vec3(0.,0.,.005);
  vec3 objectNormal=normalize(cross(dy,dz)*warpN.x+cross(dz,dx)*warpN.y+cross(dx,dy)*warpN.z);
  clothUV=vec3(min(uv.x,uWidth-uv.x),uv.y,uv.x);
  sight=clamp(mix(reveal,revealClose,uGather)+(4.*uGather*(1.-uGather))*
              (revealHalf-.5*(reveal+revealClose)),0.,1.);
`;

const incoming=/*glsl*/`
centroid varying vec4 sight;
centroid varying vec3 clothUV;
uniform vec3 uSun,uFlux,uSkylight;
uniform float uLamps,uGather,uWidth;
uniform sampler2D uSlubs;
float belowEdge(float t,float x) {
  float halfPixel=.00044+.5*fwidth(x);
  return 1.-smoothstep(t-halfPixel,t+halfPixel,x);
}
float seamLine(float d,float along) {
  float footprint=.0004+fwidth(d);
  float resolved=1.-smoothstep(.0008,.0035,fwidth(along));
  return max(0.,1.-abs(d)/footprint)*(.00042/footprint)*
    (1.+resolved*.39*sin(1597.*along));
}
`;
const absorption=/*glsl*/`
  // Each panel is a surface of woven fibres. Coverage is controlled by yarn
  // density, doubled seams, line of sight through the weave and folded layers.
  vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);
  vec3 toCloth=(vec4(-vViewPosition,0.)*viewMatrix).xyz;
  #ifdef FLAX_SHADOW
    vec3 ray=uSun;
  #else
    vec3 ray=normalize(toCloth);
  #endif
  vec3 p=cameraPosition+toCloth;
  p.y-=54.;
  vec2 border=clothUV.xy;
  vec2 weaveUV=clothUV.zy;
  float depth=2.938-border.y;
  float pull=.0017*sin(34.*weaveUV.x)+.00061*sin(152.*weaveUV.x+1.31);
  border.x+=.00042*sin(128.*border.y+weaveUV.x)+.0007*sin(29.*border.y);
  float roll=depth+pull;
  float head=belowEdge(.081,border.y);
  float cuff=belowEdge(.084,roll)+.48*belowEdge(.012,roll);
  float turn=belowEdge(.021,border.x);
  float edge=belowEdge(.0032,border.x)+belowEdge(.0073,depth);
  float seam=seamLine(roll-.080,weaveUV.x)+seamLine(roll-.072,weaveUV.x)+
    seamLine(border.x-.018,border.y)+seamLine(border.y-.078,border.x);
  // Correlated fibre content at the scale of a thread and of the
  // surrounding bundle. The second sample keeps adjacent swatches distinct.
  vec2 lineUV=weaveUV+.00044*sin(weaveUV.yx*vec2(31.8,46.3)+weaveUV*vec2(12.,9.1));
  float grain=texture2D(uSlubs,lineUV/vec2(.478,.441)).r-.492;
  float bundle=texture2D(uSlubs,lineUV*vec2(1.014,.877)+uWidth*vec2(.32,.57)).r-.492;
  float slub=.87*grain+.38*bundle;
  float lint=clamp(roughnessFactor-.815,-.16,.13);
  float yarn=clamp(dot(diffuseColor.rgb,vec3(.25,.56,.19))-.74,-.27,.24);
  float plies=1.+.81*turn+.97*cuff+1.23*head+.67*edge+.53*seam;
  float thickness=plies*clamp(1.+1.12*yarn+.95*slub-.67*lint,.49,1.84);
  float mu=max(.035,abs(dot(N,ray)));
  float incidence=abs(dot(N,uSun));
  float towardsGlass=1.-smoothstep(-.11,.11,ray.z);
  float horizontal=abs(ray.x)/max(.0001,length(ray.xz));
  vec2 across=mix(sight.zw,sight.xy,towardsGlass);
  float aperture=mix(across.x,across.y,step(0.,ray.x));
  float more=smoothstep(aperture-.075,aperture+.075,horizontal);
  more=mix(1.,more,smoothstep(.0,.054,aperture));
  // At normal incidence one layer passes about 16% of a collimated beam
  // before the angle and density distribution are integrated.
  float tau=1.84*thickness;
  float directTransmission=exp(-tau/mu-(1.74+.54*uGather)*more);
  diffuseColor.a=clamp(1.-directTransmission,.43,.998);

`;
const diffusion=absorption+/*glsl*/`
  // Horizontal visibility limits for both faces were measured on the relaxed
  // drape. External occlusion still comes from Three's moving solar shadow map.
  float sky=dot(sight.xy,vec2(.5)),room=dot(sight.zw,vec2(.5));
  float side=3.861-abs(p.x);
  float headroom=smoothstep(.035,.61,2.884-p.y);
  float altitude=smoothstep(.014,.41,p.y);
  float jamb=smoothstep(.011,.53,side);
  float window=.21+.79*headroom*(.49+.51*altitude)*(.42+.58*jamb);
  float sunAngle=abs(uSun.x)/max(.0001,length(uSun.xz));
  float sunGap=mix(sight.x,sight.y,step(0.,uSun.x));
  // The shadow map already integrates the angular width of the sun.
  // Short paths between threads spread the penumbra a little further.
  // Widen it symmetrically, keeping both complete shadow and full sun.
  float penumbra=getShadowMask();
  penumbra+=mix(.19,.42,min(1.,plies-1.))*(.5-penumbra)*penumbra*(1.-penumbra);
  float lit=penumbra*smoothstep(.08,.38,-uSun.z)*
      (.18+.82*smoothstep(sunAngle-.052,sunAngle+.055,sunGap));
  float back=smoothstep(-.15,.15,-dot(N,uSun));
  vec3 power=uFlux;
  #if NUM_DIR_LIGHTS > 0
    power=directionalLights[0].color;
  #endif
  // A broad forward lobe in addition to diffuse reflection and
  // transmission. Both traversals of the weave lengthen at grazing angles.
  float axis=max(0.,dot(ray,uSun));
  float lobe=axis*axis;
  float forwardScatter=.086*lobe+.237*lobe*lobe*lobe*lobe;
  float path=1./max(.07,incidence)+1./mu-2.;
  float gates=exp(-.56*path*sqrt(thickness));
  float capture=incidence*(1.-exp(-tau/max(.05,incidence)));
  float overlap=1.-.61*more*(.47+.53*towardsGlass);
  float bright=smoothstep(.54,4.45,power.r)*smoothstep(.1,.5,-uSun.z);
  float scatter=mix(.211,.047+forwardScatter*gates,back);
  float multi=1./(1.+.73*(plies-1.));
  float exposure=window*(.27+.73*sky);
  float wrap=.16+.84*sqrt(max(.00001,sky*room));
  float cover=1.-.42*uGather;
  float facing=.38+.62*abs(N.z);
  float cavity=.19+.81*sky;
  float roomAccess=.26+.74*room;
  vec3 solar=power*lit*(.008*wrap*incidence+capture*scatter)*mix(1.,multi,back)*
      (.49+.51*window)*(.25+.75*cavity)*overlap;
  // Sun caught by the flanks, reveal and floor is returned as warm light.
  // The shadowed regions retain that bath, with less at a sewn overlap.
  float boards=1./(1.+1.92*max(0.,p.y));
  float recess=.42+.58*smoothstep(.061,.55,side);
  float exchange=.021*window*wrap*(1.-.72*room);
  vec3 bounce=power*vec3(1.,.88,.75)*(.004+exchange+
    (.016*window+.025*boards*recess)*roomAccess);
  vec3 ambient=uSkylight*(.568*exposure+.092*wrap+.022*room)*
      mix(vec3(1.),vec3(.88,.66,.53),bright)*facing;
  ambient*=.54+.46*overlap;
  vec3 dist=vec3(1.352,2.167,-1.08)-p;
  vec3 lamps=uLamps*vec3(.079,.047,.029)*(.49+4.5/dot(dist,dist))*
      roomAccess*(.67+.33*abs(dot(N,normalize(dist))));
  // The pendant is on the room side, so a visitor on the loggia sees
  // its transmitted lobe in place of diffuse reflection.
  lamps*=mix(.58+.18*max(0.,dot(ray,normalize(dist))),1.,towardsGlass);
  float finish=mix(.38,1.,multi)*(1.-.53*seam);
  float floorShade=.31+.69*smoothstep(.0004,.029,p.y);
  // Concentrated tow, turned edges and stitching absorb the shorter
  // wavelengths on a longer path through the flax.
  float tow=.85*slub+.48*yarn+.19*lint;
  float knot=smoothstep(.238,.49,slub);
  float load=.094*(plies-1.)+.105*more+.23*knot;
  vec3 colour=diffuseColor.rgb*exp(-vec3(.93,1.05,1.26)*max(-.36,tow)
    -vec3(.35,.88,1.48)*load);
  outgoingLight=colour*finish*floorShade*cover*(solar+ambient+bounce+lamps)+
      outgoingLight*.031*wrap;
  #include <opaque_fragment>
`;

function mount(g,panel,mat,open,gather,day,lamps,slubs){
  const {geo,side,width}=panel;
  const uniforms={...day,uOpen:open,uGather:gather,uWidth:{value:width},uLamps:lamps,uSlubs:{value:slubs}};
  mat.name='Washed flax';
  mat.forceSinglePass=true;
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=motion+threads+s.vertexShader.replace('#include <beginnormal_vertex>',weave)
      .replace('#include <begin_vertex>','vec3 transformed=wind;');
    if(s.defines?.FLAX_SHADOW){
      // Orthographic view from inside. Shear only the raster coordinates,
      // keeping physical positions intact for surface and depth derivatives.
      s.vertexShader='uniform vec3 uSun;\n'+s.vertexShader.replace('#include <project_vertex>', /*glsl*/`
        #include <project_vertex>
        vec3 plane=transformed;
        plane.xy-=(plane.z+3.512)*uSun.xy/uSun.z;
        gl_Position=projectionMatrix*vec4(plane,1.);
      `);
      s.fragmentShader=incoming+s.fragmentShader.replace('#include <opaque_fragment>',absorption+/*glsl*/`
        // Store the lost fraction and its depth moment. The white threads
        // reflect and scatter separately in the off-line transport solve.
        gl_FragColor=vec4(diffuseColor.a,diffuseColor.a*(p.z+3.875),0.,1.);
      `);
      return;
    }
    s.fragmentShader=incoming+s.fragmentShader.replace('#include <shadowmap_pars_fragment>',
      '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
      .replace('#include <opaque_fragment>',diffusion);
  };
  const drape=add(g,geo,mat);
  drape.name=side<0?'West curtain':'East curtain';
  drape.renderOrder=9;
  const nearest=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:true,colorWrite:false});
  nearest.forceSinglePass=true;
  nearest.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=motion+s.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=breeze(folded(position,positionHalf,positionClose));');
  };
  const cover=add(g,geo,nearest);
  cover.renderOrder=8;
  return {cover,drape};
}

function runners(g,mat,{geo,hooks,track,top}){
  const hardware=new T.InstancedMesh(boxGeo([.013,.021,.011],.002),mat,hooks.length);
  hardware.name='Slider tabs';
  hardware.instanceMatrix.setUsage(T.DynamicDrawUsage);
  g.add(hardware);
  const M=new T.Matrix4();
  const {position:a,positionHalf:b,positionClose:c}=geo.attributes;
  let previous=-1;
  return g=>{
    if(Math.abs(g-previous)<.000001)return;
    previous=g;
    for(let j=0;j<hooks.length;j++){
      const i=hooks[j],x=a.getX(i),z=c.getX(i);
      const offset=x+(z-x)*g+(4*g*(1-g))*(b.getX(i)-.5*(x+z));
      hardware.setMatrixAt(j,M.makeTranslation(offset,top+.0084,track));
    }
    hardware.instanceMatrix.needsUpdate=true;
  };
}

export function sheers(room,assets,m,day,state){
  const g=mobile(group(room,'Flax • four-stitch hem'));
  const open={value:state.slide},gather={value:state.gather},lamps={value:0};
  const sliders=[],faces=[];
  const flax=assets.surface('linen',{color:0xfffef9,side:T.DoubleSide,transparent:true,
    opacity:.89,roughness:.99,normalScale:.82,depthWrite:true});
  const slubs=assets.loader.load('/linen/slubs.webp');
  slubs.format=T.RedFormat;
  slubs.wrapS=slubs.wrapT=T.RepeatWrapping;
  slubs.anisotropy=assets.compact?2:4;
  let contact;
  // Keep the loading manager active through decompression while letting all
  // other home work run in parallel. No dynamic triangles enter the GI solve.
  const id='Flax assembly';
  assets.manager.itemStart(id);
  loadFlax(assets).then(panels=>{
    contact=hemContact(g,panels,day,open,gather,motion);
    for(const panel of panels){
      faces.push(mount(g,panel,flax.clone(),open,gather,day,lamps,slubs));
      const shift=runners(g,m.satin,panel);
      shift(gather.value);
      sliders.push(shift);
    }
  }).catch(error=>{
    console.error(error);
    assets.manager.itemError(id);
  }).finally(()=>assets.manager.itemEnd(id));
  let exterior=false;
  function update(eyeZ=0){
    // The low-iron panes use transparent order 4. From the balcony they
    // must be drawn over the sheers. From the room they lie behind them.
    const outside=eyeZ< -3.747;
    if(exterior!==outside&&contact){
      exterior=outside;
      contact.renderOrder=outside?1:6;
      for(const {cover,drape} of faces){
        cover.renderOrder=outside?2:8;
        drape.renderOrder=outside?3:9;
      }
    }
    open.value=state.slide;gather.value=state.gather;
    lamps.value=state.lamps==null?day.uNight.value:+state.lamps;
    for(const move of sliders)move(gather.value);
  }
  return {update,faces};
}
