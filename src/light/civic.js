import * as T from 'three';
import {lightOnQuay} from './quay.js';
import {yardGLSL} from './yard.js';
import {tenancy} from '../quay/tenancy.js';
import {normalHorizon,leafIncidence} from './lobes.js';
import {airGLSL} from '../land/haze.js';
import {shadowGLSL} from './blocks.js';
import {cycleGLSL,cycleShadow,cycleReceivers} from './cycle-shadow.js';
import {HOME,clamp} from '../base/space.js';

const lighting=/*glsl*/`
uniform samplerCube uMews;
uniform float uMewsWeight,uMewsConvolved;
uniform vec3 uMewsCenter;
uniform float uLiftH;
uniform vec3 uLocalKey;
vec3 gallerySky(vec3 p,vec3 n){
  float up=dot(n,groundUp(p));
  float ambient=.53+.416*up;
  vec3 sky=uSkylight*ambient;
  vec3 bounce=vec3(.94,.72,.51)*(.043*max(.0,uLocalKey.y))*uFlux*(1.-up);
  return sky+bounce;
}
vec3 sampleLane(vec3 p,vec3 N,vec3 R,float roughness) {
  float slope=dot(R,groundUp(p));
  float k=smoothstep(-.25,.38,slope);
  vec3 ambient=uSkylight*mix(vec3(.215,.154,.089),vec3(.87,.916,.955),k);
  if(uMewsWeight<.0001)return ambient;
  vec3 ray=R;
  float level=mix(5.5*sqrt(roughness),5.*(2.-roughness)*roughness,uMewsConvolved);
  vec3 direct=textureLod(uMews,ray,level).rgb;
  float weight=uMewsWeight*(1.-smoothstep(5.,29.,distance(p,uMewsCenter)));
  return mix(ambient,direct,weight);
}
vec3 aroundLift(vec3 p,vec3 n){
  vec3 q=p-vec3(.23,uLiftH,9.64);
  vec3 a=vec3(1.19,1.354,1.11);
  vec3 d=abs(q-vec3(.0,1.354,.0))-a;
  float inner=1.-smoothstep(-.012,.076,max(d.x,max(d.y,d.z)));
  vec3 sky=gallerySky(p,n);
  vec3 lower=uSkylight*(.192+.142*n.y+.189*n.z);
  vec3 pool=vec3(1.,.739,.478)*(.134+.092*n.y)*(.31+.69*uNight);
  return mix(sky,lower+pool,inner);
}
vec3 ambientAt(vec3 p,vec3 n){
  vec3 ai=aroundLift(p,n);
  vec3 g=p-vec3(.23,54.,4.38);
  float hall=step(-.31,g.y)*step(g.y,3.08)*step(-.15,g.z)*step(g.z,3.9)*step(abs(p.x),5.58);
  vec3 s=vec3(1.,.634,.352)*(.015+.079*uNight);
  if(hall>.5){
    float wall=1.-smoothstep(.15,2.55,g.z);
    float window=smoothstep(1.,3.5,g.z)*smoothstep(.56,2.94,abs(g.x));
    vec3 r=uSkylight*(.166+.091*n.z+.021*n.y+.493*window)*(.93-.366*wall);
    return r+s*(.68+.41*n.y);
  }
  float under=step(-9.,p.z)*step(p.z,8.42)*step(p.y,5.45)*step(abs(p.x),31.);
  if(under>.5){
    float access=smoothstep(.0,6.,abs(p.z-.63));
    return ai*(.17+access*.68)+s*(.413+.44*n.y);
  }
  return ai;
}
`;

function hook(material,u){
  const key=material.customProgramCacheKey(),before=material.onBeforeCompile;
  const window=!!material.userData.civicGlass;
  const fx=material.userData.transport;
  const plant=material.defines?.GALLERY_LIGHTS;
  const pad=!!material.userData.pavingYard;
  const lane=!!material.userData.cycleLane||pad;
  const close=!!u.uCycleDepth&&(lane||!!material.userData.cycleDetail);
  const cloth=!!material.userData.cycleCloth;
  const occupied=!!material.userData.inhabited&&!!u.uDwLayout;
  // Glazing supplies its own outgoing light. Unused volume samplers can
  // otherwise alias the sun's comparison texture on the first unit.
  const yard=!fx&&!window&&!occupied&&!!u.uYardA;
  const pier=!!u.sBerth&&yard&&!window&&!occupied;
  material.customProgramCacheKey=()=>key+'-quay08-'+Number(window)+'-'+Number(!!fx)+'-'+Number(occupied)+'-'+Number(yard)+Number(pad)+(close?lane?'L':'C':'');
  material.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    Object.assign(s.uniforms,u);
    if(close)s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_begin>',cycleReceivers(lane,cloth));
    s.fragmentShader=s.fragmentShader.replace('#include <lights_pars_begin>',`
      #include <lights_pars_begin>
      ${airGLSL}
      ${shadowGLSL}
      ${pier?lightOnQuay:''}
      ${lighting}
      ${yard?yardGLSL(pad):''}
      ${close?cycleGLSL:''}
    `).replace('#include <lights_fragment_end>',`
      vec3 wEye=normalize((vec4(-geometryViewDir,0.)*viewMatrix).xyz);
      vec3 wNor=normalize((vec4(geometryNormal,0.)*viewMatrix).xyz);
      vec3 place=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 ray=reflect(wEye,wNor);
      vec3 reflected=sampleLane(place,wNor,ray,material.roughness);
      float available=${pier?(pad?'crossingLight(place,groundUp(place))':'crossingLight(place,wNor)'):'shadowVisibility(place,wNor)'};
      radiance=reflected;
      #ifdef CYCLE_MIRROR
        radiance=reflectBars(reflected,ray,uFlux*available,material.roughness);
        vec4 fittings=tubeReflection(finishTile,ray,uFlux*available,material.roughness);
        float contrast=1.-smoothstep(.13,.56,material.roughness);
        radiance+=contrast*(fittings.rgb-radiance*fittings.a);
      #endif
      ${plant?leafIncidence:`irradiance=PI*${fx?'irradianceAt()':yard?'receiveYard(place,wNor,ambientAt(place,wNor))':'ambientAt(place,wNor)'};`}
      ${normalHorizon('uLocalKey')}
      #include <lights_fragment_end>
      reflectedLight.directDiffuse*=available;
      reflectedLight.directSpecular*=available;
    `).replace('#include <opaque_fragment>',`
      ${window?`
      float ci=min(1.,abs(dot(wEye,wNor)));
      float F=.059+.941*pow(1.-ci,5.);
      float dyed=.017+.035*(1.-ci);
      diffuseColor.a=min(.999,F+dyed);
      vec3 interfaces=reflected*F+.6*min(vec3(2.),reflectedLight.directSpecular);
      outgoingLight=(interfaces+dyed*diffuseColor.rgb*ambientAt(place,wNor))/diffuseColor.a;
      `:''}
      outgoingLight=lightThroughAir(outgoingLight,place);
      #include <opaque_fragment>
    `);
    if(occupied)tenancy(s);
    for(const id of ['vertexShader','fragmentShader'])s[id]=s[id]
      .replace('varying vec3 vViewPosition;', 'centroid varying vec3 vViewPosition;');
  };
  // A finish shared by another chart group must start from its original shader.
  material.onBeforeCompile.beforeCivic={before,key,occupied};
  material.needsUpdate=true;
}

export function civicLight(scene,rig,shadows,renderer,sun,quality){
  const {uniforms:f}=rig;
  // Borrowed cycles can leave the loaded district and release their finishes.
  const hooked=new WeakSet();
  const detail=renderer.capabilities.maxTextures>=16?cycleShadow(renderer,sun):null;
  const u={...f,...shadows.uniforms,...detail?.u,
    uMews:{value:null},uMewsConvolved:{value:0},uMewsWeight:{value:0},uMewsCenter:{value:new T.Vector3()},
    uLiftH:{value:HOME},uLocalKey:{value:new T.Vector3()}
  };
  const lamps=[];
  let extend;
  const decorate=group=>group.traverse(o=>{
    const mat=o.material;
    if(!mat?.isMeshStandardMaterial||hooked.has(mat)||mat.userData.noCivic)return;
    if(mat.userData.lantern)lamps.push([mat,mat.emissiveIntensity,mat.userData.lantern]);
    hook(mat,u);hooked.add(mat);
    if(!o.userData.depthOnly&&!o.userData.peninsulaIgnore)extend?.(mat);
  });

  const camera=new T.CubeCamera(.067,18000,null);
  const centre=new T.Vector3(),probeEye=new T.Vector3(),hidden=[];
  let well;
  let src=null,dst=null,last=-44,phase=6,hour=-48,paused=false;
  let convolve=null,ggx=null;
  function prepare(){
    if(quality>=2&&renderer.extensions.has('EXT_color_buffer_float')){
      convolve??=new T.PMREMGenerator(renderer);
      convolve.compileCubemapShader();
    }
  }
  const pixels=()=>quality<1?64:quality<3?128:256;
  function target(){
    return new T.WebGLCubeRenderTarget(pixels(),{
      type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
      generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter
    });
  }
  function next(view,force=false,cycle,arms){
    if(paused)return;
    const t=f.uTime.value,h=f.uHour.value;
    // Only adjacent objects use this glossy component. Six equal cube
    // facets are captured over successive frames and swapped as one unit.
    const p=probeEye.copy(view.position);
    // The courtyard, including its paving, uses this one outdoor probe.
    // At the bottom stop keep it just outside the moving doors. Capturing
    // the car's lit ceiling here would put its reflection over the whole
    // square until the visitor walks another 1.7 m and the probe refreshes.
    if(well&&p.y<well.stops[0]+3&&Math.abs(p.x-well.x)<1.15&&
       p.z>well.z-.48&&p.z<well.z+2.45)p.z=well.z-.48;
    if(!force&&phase>=6&&(p.y>100||Math.abs(p.x)>480||
      Math.abs(p.z)>480||p.z<4.24&&p.z>-8&&Math.abs(p.x)<5&&p.y>53.7))return;
    if(!force&&phase>=6&&t>=last&&t-last<.24)return;
    if(phase>=6||force){
      if(!force&&t>=last&&t-last<4.1&&Math.abs(h-hour)<.24&&centre.distanceToSquared(p)<1.7**2)return;
      if(!dst)dst=target();
      if(!camera.renderTarget){
        camera.renderTarget=dst;
        camera.coordinateSystem=renderer.coordinateSystem;
        camera.updateCoordinateSystem();
      }
      centre.copy(p);
      camera.position.copy(centre);camera.updateMatrixWorld(true);
      phase=0;
    }
    const old=renderer.getRenderTarget(),a=renderer.shadowMap.autoUpdate;
    const oldFace=renderer.getActiveCubeFace(),oldMip=renderer.getActiveMipmapLevel();
    const w=u.uMewsWeight.value;
    renderer.shadowMap.autoUpdate=false;u.uMewsWeight.value=0;
    const removed=hidden.filter(g=>g.visible);
    // The probe takes six frames. In first person the previous hand
    // position and pieces of the bike would be reflected back into the
    // same surfaces. Those close reflections follow the live fork.
    if(cycle?.visible)removed.push(cycle);
    if(arms?.visible)removed.push(arms);
    for(const g of removed)g.visible=false;
    try{
      do {
        dst.texture.mipmapsAutoUpdate=phase===5;
        renderer.setRenderTarget(dst,phase);
        renderer.render(scene,camera.children[phase++]);
      }while(force&&phase<6);
    }finally{
      for(const g of removed)g.visible=true;
      renderer.setRenderTarget(old,oldFace,oldMip);
      renderer.shadowMap.autoUpdate=a;
      u.uMewsWeight.value=w;
    }
    if(phase===6){
      const keep=src;src=dst;dst=keep;
      // Integrate the illuminant over the GGX lobe. A box-filtered
      // mip can contain a hard highlight on a very rough worktop.
      if(quality>=2&&src.texture.type===T.HalfFloatType){
        convolve??=new T.PMREMGenerator(renderer);
        ggx=convolve.fromCubemap(src.texture,ggx);
      }
      u.uMewsWeight.value=1;u.uMews.value=ggx?.texture??src.texture;
      u.uMewsConvolved.value=ggx?1:0;
      u.uMewsCenter.value.copy(centre);
      last=t;hour=h;
    }
  }
  function update(shaft){
    well=shaft;
    u.uLiftH.value=shaft.motor.h;
    u.uLocalKey.value.subVectors(sun.key.position,sun.key.target.position).normalize();
    for(const [m,g,start] of lamps)m.emissiveIntensity=g*(start+(1-start)*f.uNight.value);
  }
  function dispose(){
    detail?.dispose();
    convolve?.dispose();ggx?.dispose();convolve=ggx=null;
    src?.dispose();dst?.dispose();src=dst=null;phase=6;
    u.uMews.value=null;u.uMewsWeight.value=0;
  }
  return {u,decorate,update,next,hidden,dispose,prepare,detail,extend(fn){extend=fn},setQuality(n){
    if(n===quality)return;quality=n;dispose();
  },pause(v=true){paused=v}};
}

export function clearPane(color=0x94afa8){
  const mat=new T.MeshStandardMaterial({name:'Laminated windscreen',color,transparent:true,side:T.DoubleSide,
    roughness:.041,opacity:.083,depthWrite:false});
  mat.userData.civicGlass=true;mat.forceSinglePass=true;
  return mat;
}
