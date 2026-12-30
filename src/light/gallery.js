import * as T from 'three';
import {relight} from './lobes.js';
import {canopyGLSL,canopyVolumes} from './canopy.js';
import {anchorGardens} from './vessels.js';

// These plants have a view of a different window than those in the
// apartment. Keep the ceramic on the same diffuse basis as the floor.
// Wind moves the two faces of the tissue through a local irradiance grid.
const varying='centroid varying vec3 giOpposite;\n';
const vs=/*glsl*/`
  attribute vec4 gardenGI0;
  attribute vec4 gardenGI1;
  attribute vec4 gardenGI2;
  centroid varying float gardenRigid;
  ${canopyGLSL}
`;
const field=/*glsl*/`
  gardenRigid=all(equal(garden.xyz,vec3(0.)))?1.:0.;
  if(gardenRigid>.5){
    giAmbient=integrateDiffuse(gardenGI0.xyz,vec3(gardenGI0.w,gardenGI1.xy),
      vec3(gardenGI1.zw,gardenGI2.x),gardenGI2.yzw);
    giOpposite=giAmbient;
  }else{
    vec3 p=(modelMatrix*vec4(transformed,1.)).xyz;
    vec3 n=normalize((vec4(transformedNormal,0.)*viewMatrix).xyz);
    leafField(p,n,giAmbient,giOpposite);
  }
`;

function bind(m,canopy,u){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.userData.transport=true;
  m.customProgramCacheKey=()=>key+'-gallery';
  m.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    Object.assign(s.uniforms,u,canopy);
    s.vertexShader=relight+vs+varying+s.vertexShader.replace('#include <project_vertex>',
      field+'\n#include <project_vertex>');
    s.fragmentShader='centroid varying vec3 giAmbient;\n'+varying+s.fragmentShader;
  };
}

export function galleryLight(root,transfer,cache,height){
  const {meta,u}=transfer;
  if(meta?.anchors?.field?.kind!=='quadratic')return null;
  const bytes=cache[1],anchors=anchorGardens(root,bytes,meta,true);
  if(!anchors)return null;
  const field=canopyVolumes(meta,bytes,height);
  root.traverse(o=>{
    if(o.userData.botanical)bind(o.material,field.select(o),u);
  });
  const a=new T.Color(-1,-1,-1),b=new T.Color(-1,-1,-1);
  const weights=new T.Vector4();
  let lamps=-1;
  function update(){
    const sky=u.skyEnergy.value,sun=u.directEnergy.value,w=u.positionWeights.value,gain=u.lampGain.value;
    if(Math.abs(gain-lamps)<.005&&
       Math.abs(w.x-weights.x)+Math.abs(w.y-weights.y)+Math.abs(w.z-weights.z)+Math.abs(w.w-weights.w)<.012&&
       Math.abs(sky.r-a.r)+Math.abs(sky.g-a.g)+Math.abs(sky.b-a.b)<.006&&
       Math.abs(sun.r-b.r)+Math.abs(sun.g-b.g)+Math.abs(sun.b-b.b)<.048)return;
    a.copy(sky);b.copy(sun);weights.copy(w);lamps=gain;
    field.update(a,b,weights,gain);
  }
  update();
  return {update,anchors,grids:field.grids};
}
