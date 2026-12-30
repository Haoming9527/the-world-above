import * as T from 'three';
import {probeGrid,relight} from './lobes.js';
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
  uniform highp sampler3D canopyField;
  uniform vec3 canopyCorner,canopyScale;
  vec3 canopy(vec3 point,vec3 N){
    vec3 size=vec3(textureSize(canopyField,0));
    size.y/=6.;
    vec3 offset=clamp((point+.068*N-canopyCorner)*canopyScale,0.,1.);
    vec3 uvw=(offset*(size-1.)+.5)/size;
    vec3 s=step(vec3(0.),-N);
    vec3 sum=vec3(0.);
    for(int j=0;j<3;j++){
      vec3 index=uvw;
      index.y=(index.y+float(j)+3.*s[j])/6.;
      sum+=N[j]*N[j]*texture(canopyField,index).rgb;
    }
    return sum;
  }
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
    giAmbient=canopy(p,n);
    giOpposite=garden.z>0.?canopy(p,-n):giAmbient;
  }
`;

function bind(m,grid,u,height){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.userData.transport=true;
  m.customProgramCacheKey=()=>key+'-gallery';
  const [lo,hi]=grid.box;
  const corner=new T.Vector3(...lo);
  const scale=new T.Vector3(1,1,1).divide(new T.Vector3(...hi).sub(corner));
  corner.y+=height;
  m.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    Object.assign(s.uniforms,u,{canopyField:{value:grid.map},canopyCorner:{value:corner},canopyScale:{value:scale}});
    s.vertexShader=relight+vs+varying+s.vertexShader.replace('#include <project_vertex>',
      field+'\n#include <project_vertex>');
    s.fragmentShader='centroid varying vec3 giAmbient;\n'+varying+s.fragmentShader;
  };
}

export function galleryLight(root,transfer,cache,height){
  const {meta,u}=transfer;
  const spec=meta?.anchors?.field;
  if(!spec)return null;
  const {dims,boxes,count}=spec;
  const rows=dims.reduce((a,b)=>a*b,6);
  if(rows*3!==count||boxes.length!==3)throw Error('Bad gallery light grid');
  const bytes=cache[1],anchors=anchorGardens(root,bytes,meta,true);
  if(!anchors)return null;
  const grids=boxes.map((box,i)=>({box,...probeGrid(bytes,12*(meta.vertexCount+rows*i),...dims)}));
  root.traverse(o=>{
    if(!o.userData.botanical)return;
    const index=o.position.z>6.2?2:o.position.x>0?1:0;
    bind(o.material,grids[index],u,height);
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
    for(const grid of grids)grid.update(a,b,weights,gain);
  }
  update();
  return {update,anchors,grids};
}
