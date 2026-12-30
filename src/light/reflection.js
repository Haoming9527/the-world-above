import {openingCube} from './opening.js';
import * as T from 'three';
import {HOME} from '../base/space.js';

// This camera belongs to the dwelling. It never replaces the user's camera.
// Its six local scene views are integrated into GGX roughness levels. A box
// projection accounts for parallax against the walls and the window.
export const roomReflection=/*glsl*/`
uniform samplerCube uStudio;
uniform vec3 uStudioCenter;
uniform float uStudioWeight;
vec3 sampleStudio(vec3 ray,vec3 origin,float roughness){
  if(uStudioWeight<.0001)return vec3(0.);
  vec3 wall=uStudioCenter.z>2.85?
    mix(vec3(-4.16,54.012,2.847),vec3(-1.19,56.638,4.16),step(vec3(0.),ray)):
    mix(vec3(-4.19,54.,-3.835),vec3(4.19,57.,4.19),step(vec3(0.),ray));
  vec3 t=(wall-origin)/(ray+vec3(.000001));
  vec3 pos=origin+ray*max(.0,min(t.x,min(t.y,t.z)));
  vec3 projected=normalize(pos-uStudioCenter);
  float angular=smoothstep(.25,.86,roughness);
  // Large roughness lobes depend primarily on direction. Avoid dragging
  // the probe's nearest wall through the rest of the room at the edge.
  vec3 r=mix(projected,ray,max(angular,smoothstep(3.5,4.15,-origin.z)));
  float lod=5.*clamp(2.*roughness-roughness*roughness,0.,1.);
  return textureLod(uStudio,r,lod).rgb*uStudioWeight;
}
`;
// PMREM in Three r188 always allocates floating-point colour attachments.
// A low-capability device can still capture real parallax and changing
// light in a byte cube. Its mip chain approximates the wide gloss lobes.
function byteCube(renderer,scene,near,far,position){
  const face=new T.WebGLCubeRenderTarget(256,{
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter
  });
  const lens=new T.CubeCamera(near,far,face);
  lens.position.copy(position);
  const was=renderer.autoClear;
  try{
    renderer.autoClear=true;
    lens.update(renderer,scene);
    return face;
  }catch(error){
    face.dispose();
    throw error;
  }finally{renderer.autoClear=was}
}
export function studioProbe(renderer,scene,rig,home,camera,time){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const pmrem=hdr?new T.PMREMGenerator(renderer):null;
  const center=new T.Vector3(.02,HOME+1.395,-.85);
  const u={
    uStudio:{value:null},uStudioWeight:{value:0},uStudioCenter:{value:center},
  };
  const bath={
    uStudio:{value:null},uStudioWeight:{value:0},uStudioCenter:{value:new T.Vector3(-2.41,HOME+1.41,3.428)}
  };
  home.room.traverse(o=>{
    if(o.material?.name==='Low-iron glazing'||o.material?.name==='Lens glass')o.material.userData.reflection=u;
    if(o.material?.name==='Shower glazing')o.material.userData.reflection=bath;
  });
  const {state}=home;
  let deck;
  function setAperture(mask){const previous=deck;deck=mask;return previous}
  // The two probes see different rooms. In particular the washroom has
  // a luminous strip even if the apartment is dark. Never substitute one
  // for the other or sample last evening's mirror in a new environment.
  function probe(block,small){
    let rt=null;
    const record={count:0,last:-Infinity,hour:0,lamps:0,gather:0,beam:0,door:0,sky:0};
    const energy=()=>rig.uniforms.uFlux.value.r*(rig.solar??1);
    const artificial=()=>state.lamps==null?rig.uniforms.uNight.value:+state.lamps;
    const daylight=()=>rig.uniforms.uSkylight.value.b;
    function capture(t,progress){
      if(!progress||!pmrem||small)return run(t).next().value;
      const job=run(t,progress);
      return job.next().value.then(result=>job.next(result).value,error=>job.throw(error));
    }
    // Yield only during initialization. Later probe updates stay synchronous.
    function* run(t,progress){
      const previous=rt;
      const shadow=renderer.shadowMap;
      const {autoUpdate,needsUpdate}=shadow;
      const {room}=home,was=room.visible;
      const mirror=home.bath?.mirror,mask=mirror?.visible;
      const hidden=small?scene.children.filter(o=>o.visible&&o!==room&&!o.isLight):[];
      const prior=block.uStudioWeight.value;
      try{
        block.uStudioWeight.value=0;
        shadow.autoUpdate=false;
        shadow.needsUpdate=!small;
        if(mirror)mirror.visible=false;
        room.visible=true;
        for(const o of hidden)o.visible=false;
        const position=block.uStudioCenter.value,near=small?.055:.07,far=small?7:20000;
        if(!small)deck?.restrict(position);
        rt=progress?yield openingCube(renderer,scene,pmrem,position,progress):pmrem?pmrem.fromScene(scene,0,near,far,{position,size:256}):
          byteCube(renderer,scene,near,far,position);
        block.uStudio.value=rt.texture;
      }finally{
        if(!small)deck?.restore();
        if(mirror)mirror.visible=mask;
        for(const o of hidden)o.visible=true;
        room.visible=was;
        shadow.autoUpdate=autoUpdate;shadow.needsUpdate=needsUpdate;
        block.uStudioWeight.value=rt?1:prior;
      }
      previous?.dispose();
      record.count++;record.last=t;record.hour=rig.uniforms.uHour.value;
      record.lamps=artificial();record.gather=state.gather;record.door=state.bath;
      record.beam=energy();record.sky=daylight();
    }
    function need(t,force){
      if(!rt||force||t<record.last)return true;
      if(time?.changing)return false;
      const diff=Math.abs(record.hour-rig.uniforms.uHour.value);
      const hours=Math.min(diff,24-diff);
      const dimmer=Math.abs(artificial()-record.lamps);
      const sun=Math.abs(energy()-record.beam);
      const sky=Math.abs(daylight()-record.sky);
      // Reflect the drape after it has actually cleared the glass. A
      // button event alone is one second too early to see that movement.
      const fabric=Math.abs(state.gather-record.gather)>.055&&
        Math.abs(state.gather-Number(!!state.drawn))<.035;
      const door=small&&Math.abs(state.bath-record.door)>.112&&
        Math.abs(state.bath-Number(!!state.bathOpen))<.046;
      return hours>.28||dimmer>.083||sky>.039||fabric||door||
        sun>.39&&(hours>.016||t-record.last>1.74);
    }
    return {capture,need,record,dispose(){rt?.dispose()}};
  }
  const room=probe(u,false),wash=probe(bath,true);
  function refresh(t=rig.uniforms.uTime.value){room.capture(t)}
  function bathLight(t=rig.uniforms.uTime.value,force=false){
    if(wash.need(t,force))wash.capture(t);
  }
  function update(t,force=false){
    if(!force&&room.record.count>0&&(!home.room.visible||camera&&camera.position.distanceToSquared(center)>156.25))return;
    if(room.need(t,force))room.capture(t);
    const p=camera?.position;
    if(state.bathOpen||state.bath>.02||p&&p.x< -1.05&&p.x> -4.24&&p.z>2.75&&p.z<4.24)bathLight(t,force);
  }
  return {uniforms:u,bath,bathLight,update,refresh,opening:room.capture,setAperture,
    history:{room:room.record,wash:wash.record},
    dispose(){wash.dispose();room.dispose();pmrem?.dispose()}};
}
