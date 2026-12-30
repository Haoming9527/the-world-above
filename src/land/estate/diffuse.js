import * as T from 'three';
import {relief} from '../survey.js';
import {parcelGLSL} from './lots.js';
import {estateCellGLSL,uplandGLSL} from './upland.js';
import {C,L,R,toSHZ} from '../../base/space.js';
import {GROVE} from '../../grove/index.js';
import {gardensAtTheBend} from './yards/bend.js';

// A single address into the leased plots texture for each occupied 4 × 4
// group of 31.4 × 32 m cells. All addresses are integral float32 values.
// Positive records point to existing triplets (bounds, pose, cladding).
// Negative records point to surveyed trees. See scripts/estate/ground-light.
// Keep the physical trunk radius for the soil footprint. A broad crown
// and a low flare hide different sets of directions. The two squared
// distance limits of the flare depend on the root meshes of each species.
// Fields are peak crown projection, width factor, flare start and end.
export const skyCover={
  trunk:.430506,
  profiles:{
    pear:[.170930,.336613,.918564,4.584616],
    pine:[.131547,.266889,.502454,4.866780],
    plane:[.200886,.360574,.439058,5.110386],
    shrub:[.849245,.849370,0,4.808262],
    willow:[.270662,.473369,.360473,4.806332]
  }
};
const crownNames=Object.keys(skyCover.profiles);
const limbTable=crownNames.map(k=>{
  const [peak,,begin,end]=skyCover.profiles[k];
  return 'vec3('+[peak,begin,end].map(v=>v.toFixed(6)).join(',')+')';
}).join(',\n  ');
const NX=512,NZ=640,W=1024,coarse=NX*NZ/16;
export function register(parcel,trees,species,side=256){
  const start=performance.now();
  const old=parcel.u.uLots.value,head=old.image.data.length;
  const bend=[];
  gardensAtTheBend({plant:(kind,s,z,p)=>bend.push([kind,s,z,p.size])});
  const main=trees.byteLength/6,n=main+bend.length,t=parcel.table,count=parcel.count;
  const root=(head+coarse)/4,blocks=4*(root+n);
  const pages=new Uint32Array(coarse),sizes=new Uint32Array(NX*NZ);
  const bounds=new Int16Array((count+n)*4);
  let span=0,used=0,max=0;
  function broad(index,s,z,rx,rz){
    const x0=Math.floor((.5+(s-rx)/C)*NX),x1=Math.floor((.5+(s+rx)/C)*NX);
    const z0=Math.max(0,Math.floor((.5+(z-rz)/L)*NZ));
    const z1=Math.min(NZ-1,Math.floor((.5+(z+rz)/L)*NZ));
    const j=4*index;
    bounds[j]=x0;bounds[j+1]=z0;bounds[j+2]=x1+1;bounds[j+3]=z1+1;
    for(let y=z0;y<=z1;y++)for(let x=x0;x<=x1;x++){
      const at=(x&511)+NX*y;
      max=Math.max(max,++sizes[at]);span++;
    }
  }
  for(let i=0;i<count;i++){
    const k=12*i;
    if(!t[k+2])continue;
    const c=Math.abs(t[k+4]),a=Math.abs(t[k+5]),width=t[k+2],depth=t[k+3];
    const reach=Math.max(18,Math.min(188,t[k+7]*3.1))+.47;
    broad(i,t[k],t[k+1],(width*c+depth*a+reach)/(1-t[k+6]/R),width*a+depth*c+reach);
  }
  const garden=new Float32Array(n*4);
  function plant(i,kind,s,z,size){
    const r=i*4,spec=GROVE[kind];
    const shape=skyCover.profiles[kind][1],radius=spec.radius*size;
    const reach=2.13*radius/Math.sqrt(shape);
    garden[r]=s;garden[r+1]=z;
    garden[r+2]=crownNames.indexOf(kind)+spec.trunk*size;
    garden[r+3]=shape/(radius*radius);
    broad(count+i,s,z,reach*1.22,reach);
  }
  for(let i=0,j=0;i<main;i++,j+=6)
    plant(i,species[trees.getUint8(j+4)],trees.getInt16(j,true)/3,trees.getInt16(j+2,true)/3,trees.getUint8(j+5)/159);
  for(let i=0;i<bend.length;i++)plant(main+i,...bend[i]);
  for(let i=0;i<sizes.length;i++)if(sizes[i]>=32)span++;
  if(span>=524288)throw Error('Estate diffuse register exceeds exact address range');
  for(let i=0;i<sizes.length;i++){
    if(!sizes[i])continue;
    const group=((i>>2)&127)+128*(i>>11);
    if(!pages[group])pages[group]=blocks+16*used++;
  }
  const begin=blocks+16*used,top=Math.ceil((begin+span)/(4*W)),rows=top+4*side*side/W;
  const data=new Float32Array(rows*4*W);
  data.set(old.image.data);
  data.set(pages,head);
  data.set(garden,root*4);
  let last=0;
  for(let i=0;i<sizes.length;i++){
    const m=sizes[i];if(!m)continue;
    const group=((i>>2)&127)+128*(i>>11);
    // Dense courts keep a separate header so other cells remain compact.
    data[pages[group]+(i&3)+4*((i>>9)&3)]=m<32?32*last+m:-(begin+last);
    if(m>=32)data[begin+last++]=m;
    sizes[i]=begin+last;
    last+=m;
  }
  for(let i=0;i<n+count;i++){
    const k=i*4,code=i>=count?-(root+i-count):81920+3*i;
    for(let z=bounds[k+1];z<bounds[k+3];z++)for(let x=bounds[k];x<bounds[k+2];x++)
      data[sizes[(x&511)+NX*z]++]=code;
  }
  const map=new T.DataTexture(data,W,rows,T.RGBAFormat,T.FloatType);
  map.name=old.name+' · irradiance';map.needsUpdate=true;
  old.dispose();parcel.u.uLots.value=map;
  const bytes=data.byteLength-old.image.data.byteLength;
  return {head,begin,root,top,stats:{span,max,used,top,side,bytes,trees:n,ms:performance.now()-start}};
}

const varying=`
varying vec3 vEstate;
varying vec3 vWall;
varying vec2 vBed;
`;
// Restore the original near-wall treatment outside the registered field,
// inside the central baked quarter and on renderers without float targets.
const weightGLSL=/*glsl*/`
uniform highp vec3 uEstate;
uniform vec4 uGrid;
float estateWeight(vec2 p,float y,float dist){
  if(uGrid.w<.5)return .0;
  vec2 bounds=max(vec2(-224.,-132.)-p,p-vec2(174.,152.));
  return uEstate.z*smoothstep(.0,9.,max(bounds.x,bounds.y))*smoothstep(-.85,-.08,y)
         *(1.-smoothstep(645.,1030.,dist));
}
`;
const integrator=/*glsl*/`
const vec3 branchProfile[${crownNames.length}]=vec3[${crownNames.length}](
  ${limbTable});
// A vertical rectangle projects onto a horizontal receiver. Integrating
// d*y/(d*d+t*t+y*y)^2 over 0..rise and t over the two jambs gives the
// difference of angles below. Infinite frontage at contact occupies 1/2.
float facadeFraction(float setback,float along,float extent,float h2){
  float d=max(.001,setback),r=sqrt(d*d+h2);
  float edge=along*along-extent*extent;
  vec2 angle=atan(vec2(d,r)*(2.*extent),vec2(d*d,r*r)+edge);
  return max(.0,angle.x-d/r*angle.y)*.1591549431;
}
void integrate(vec2 p,float y,inout vec3 sky,inout vec3 beam,inout float stain,inout vec2 firstMoment,inout vec2 secondMoment){
  ivec2 span=uphillCell(p);
  int first=span.x,last=span.y;
  if(first==last)return;
  float radius=worldR-y;
  float wallLuma=.0;
  float total=.0,squares=.0,largest=.0,leaf=1.,trunk=1.,litter=.0;
  vec2 moment=vec2(.0);
  vec3 reflected=vec3(.0);
  for(int i=first;i<last;i++){
    int key=parcelIndex(i);
    vec4 body=parcelAt(abs(key));
    vec2 delta=p-body.xy;
    float arc=(delta.x-16084.95439*round(delta.x/16084.95439))/worldR;
    delta.x=radius*sin(arc);
    if(key<0){
      float d2=dot(delta,delta),x=d2*body.w;
      if(body.w<=.0||x>=4.41)continue;
      // Projected area of a porous crown. The root and trunk occupy a
      // different, much lower angular lobe. The direct leaf shadows come
      // from the moving shadow map, not from this hemispherical coverage.
      float sigma=fract(body.z),root=d2/(sigma*sigma);
      float fraction=1./(1.+x);
      float taper=1.-smoothstep(2.89,4.41,x);
      vec3 lobe=branchProfile[int(body.z)];
      float crown=lobe.x*fraction*fraction;
      float wood=${skyCover.trunk}*inversesqrt(max(.01,root))+1.-smoothstep(lobe.y,lobe.z,root);
      leaf*=1.-.956*taper*crown;
      trunk*=1.-.936*taper*min(1.,wood);
      litter=max(litter,exp2(-.077*root));
      continue;
    }
    vec4 pose=parcelAt(key+1);
    mat2 spin=mat2(pose.x,pose.y,-pose.y,pose.x);
    vec2 st=spin*delta,gap=abs(st)-body.zw;
    vec2 outside=max(vec2(.0),gap);
    float d2=dot(outside,outside);
    float reach=clamp(3.1*pose.w,18.,188.);
    if(d2>=reach*reach)continue;
    float top=pose.z+pose.w;
    float h=max(.05,top-y+.5*(worldR-top)*arc*arc);
    vec2 mask=vec2(.0);
    if(gap.x>.0)mask.x=facadeFraction(gap.x,st.y,body.w,h*h);
    if(gap.y>.0)mask.y=facadeFraction(gap.y,st.x,body.z,h*h);
    if(max(gap.x,gap.y)<=.0)mask=gap.x>gap.y?vec2(.5,.0):vec2(.0,.5);
    mask*=1.-smoothstep(.48*reach*reach,reach*reach,d2);
    float cover=mask.x+mask.y;
    total+=cover;squares+=cover*cover;
    moment+=delta*(cover*inversesqrt(max(.01,dot(delta,delta))));
    largest=max(largest,cover);
    vec3 pigment=parcelAt(key+2).rgb;
    reflected+=cover*pigment;
    float rho=dot(pigment,vec3(.2126,.7152,.0722));
    wallLuma+=rho*cover;
    firstMoment+=rho*(sign(st)*mask)*spin;
    vec2 cs=pose.xy;
    secondMoment+=rho*(mask.x-mask.y)*vec2(cs.x*cs.x-cs.y*cs.y,-2.*cs.x*cs.y);
  }
  if(total>.0001){
    // The first azimuthal moment suppresses stacked rows while keeping
    // both sides of a street canyon. The largest single cut survives.
    float pairs=max(.0,total*total+dot(moment,moment)-2.*squares);
    float block=clamp(max(largest,total-.66*pairs/(1.+.82*pairs)),.0,.96);
    float exposed=block/total;
    vec3 returned=reflected*sky*(.387-.08*block);
    firstMoment/=max(.0001,wallLuma);
    secondMoment/=max(.0001,wallLuma);
    beam=exposed*reflected*leaf*trunk;
    sky+=exposed*returned-sky*block;
  }
  sky*=leaf*trunk;
  stain=litter;
}
`;
const plateGLSL=/*glsl*/`
const float worldR=2560.;
uniform vec4 stamp;
uniform float side;
${relief}
${parcelGLSL}
${estateCellGLSL}
${integrator}
float record(vec3 value){
  return dot(round(clamp(value,.0,1.)*255.),vec3(1.,256.,65536.));
}
void main(){
  float offset=floor(gl_FragCoord.y)*1024.+floor(gl_FragCoord.x);
  vec2 grid=vec2(mod(offset,side),floor(offset/side))-.5*side;
  // The lattice wraps by an integral number of cells. Accumulate
  // integer positions first so two overlapping plates agree bit for bit.
  grid+=stamp.xy;
  float period=round(16084.95439/stamp.z);
  grid.x-=period*floor(.5+grid.x/period);
  vec2 p=grid*stamp.z;
  vec3 sky=vec3(1.),beam=vec3(.0);
  float stain=.0;
  vec2 first=vec2(.0),second=vec2(.0);
  integrate(p,highPoint(p),sky,beam,stain,first,second);
  gl_FragColor=vec4(record(sky),record(beam),record(vec3(.5+.5*first,stain)),record(vec3(.5+.5*second,.0)));
}
`;

export const responseGLSL=/*glsl*/`
${varying}
// Terrain and clouds darken the visible walls too. Local shade at the
// receiver can coexist with a partly sunlit upper storey across the street.
void groundReturn(inout vec3 sky,float daylight,float local){
  sky=sky*vEstate+vWall*uFlux*(.46*daylight+.54*min(local,daylight));
}
`;
export const vertexGLSL=/*glsl*/`
#ifndef SOLAR_DEPTH_PASS
uniform vec3 uAperture;
uniform vec4 uStages[4];
uniform highp sampler2D uLots;
${varying}
${weightGLSL}
vec3 channels(float x){
  int q=int(x);
  return vec3(ivec3(q,q>>8,q>>16)&255)*(1./255.);
}
// E[max(N.L,0)] = (E[N.L]+E[abs(N.L)])/2. The two stored moments
// give E[N.L] and E[(N.L)^2]. Parallel walls are exact in this model.
void fetchEstate(int index,float amount,vec2 L,inout vec3 sky,inout vec3 beam,inout float litter){
  vec4 packet=texelFetch(uLots,ivec2(index&1023,index>>10),0);
  vec3 first=channels(packet.z);
  vec2 second=2.*channels(packet.w).xy-1.;
  vec2 axis=vec2(L.x*L.x-L.y*L.y,2.*L.x*L.y);
  float direct=dot(first.xy*2.-1.,L);
  float width=sqrt(max(.0,.5*(dot(L,L)+dot(second,axis))));
  float cut=.5*max(.0,width+direct);
  sky+=(channels(packet.x)-1.)*amount;
  beam+=channels(packet.y)*(amount*cut*(.53/3.14159265));
  litter+=first.z*amount;
}
void readEstate(vec2 p,int stage,float amount,vec2 sun,inout vec3 sky,inout vec3 beam,inout float litter){
  vec4 origin=uStages[stage];
  vec2 grid=p/origin.z-origin.xy;
  float period=round(16084.95439/origin.z);
  grid.x-=period*round(grid.x/period);
  grid+=uGrid.w*.5;
  ivec2 corner=ivec2(floor(grid));
  int side=int(uGrid.w);
  int k=int(origin.w)+corner.x+side*corner.y;
  vec2 q=fract(grid);
  fetchEstate(k,amount*(1.-q.x)*(1.-q.y),sun,sky,beam,litter);
  fetchEstate(k+1,amount*q.x*(1.-q.y),sun,sky,beam,litter);
  fetchEstate(k+side,amount*(1.-q.x)*q.y,sun,sky,beam,litter);
  fetchEstate(k+side+1,amount*q.x*q.y,sun,sky,beam,litter);
}
void groundPlate(vec2 p,float height,float dist,vec2 tangent,vec3 world,inout vec3 sky,inout vec3 beam,inout vec2 bed){
  float weight=estateWeight(p,height,dist);
  if(weight<=.0001)return;
  vec2 delta=p-uGrid.xy;
  delta.x-=16084.95439*round(delta.x/16084.95439);
  float d=max(max(abs(delta.x),abs(delta.y)),.64*abs(height-uGrid.z));
  if(d>=640.)return;
  vec3 ray=normalize(uAperture-world);
  vec2 L=vec2(dot(ray.xy,tangent),ray.z);
  int stage=d<10.?0:d<40.?1:d<160.?2:3;
  float range=stage==0?10.:stage==1?40.:stage==2?160.:640.;
  float edge=smoothstep(.731,1.,d/range);
  bed.y=stage==3?weight*(1.-edge):weight;
  readEstate(p,stage,weight*(1.-edge),L,sky,beam,bed.x);
  if(stage<3&&edge>.0)readEstate(p,stage+1,weight*edge,L,sky,beam,bed.x);
}
#endif
`;
export const sampleGLSL=/*glsl*/`
#ifndef SOLAR_DEPTH_PASS
  vEstate=vec3(1.);vWall=vec3(.0);vBed=vec2(.0);
  groundPlate(sz,h,length(vRelative),vec2(c,s),vP,vEstate,vWall,vBed);
#endif
`;

// The four fixed grids have 1, 4, 16 and 64 times the finest pitch.
// Move each window only in quarter-width steps. A transition ends at
// 31.84% of the full width, inside the region shared by adjacent windows.
// The final rows of uLots hold all four plates. No additional sampler is
// needed in either the terrain or equal-depth road program.
function cache(ground,parcel,side,top,u,stats){
  const rows=side*side/1024;
  const buffer=new T.WebGLRenderTarget(1024,rows,{
    type:T.FloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter
  });
  buffer.texture.name='Courtyard diffuse · work plate';
  const stamp={value:new T.Vector4()};
  const program=new T.ShaderMaterial({
    name:'Courtyard sky and wall moments',
    uniforms:{...parcel.u,uEstate:u.uEstate,uDEM:ground.uniforms.uDEM,stamp,side:{value:side}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,.0,1.);}',
    fragmentShader:plateGLSL,
    depthTest:false,depthWrite:false,blending:T.NoBlending
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),program);
  quad.frustumCulled=false;
  const frame=new T.OrthographicCamera(-1,1,1,-1,.01,10),point=new T.Vector3(),dest=new T.Vector2();
  stats.refreshes=[0,0,0,0];
  let texture,version;
  return (renderer,camera)=>{
    if(!renderer.extensions.has('EXT_color_buffer_float')){u.uEstate.value.z=0;return}
    const lot=parcel.u.uLots.value;
    const stale=texture!==lot||version!==lot.version;
    texture=lot;version=lot.version;
    toSHZ(camera.position,point);
    u.uGrid.value.set(point.x,point.z,point.y,side);
    const save=renderer.getRenderTarget();
    for(let i=0;i<4;i++){
      const s=C/(512*side)*(1<<(2*i)),snap=s*side*.25;
      const x=Math.round(point.x/snap)*side*.25,z=Math.round(point.z/snap)*side*.25;
      const slot=u.uStages.value[i];
      if(!stale&&slot.x===x&&slot.y===z)continue;
      const y=top+i*rows;
      slot.set(x,z,s,1024*y);
      stamp.value.copy(slot);
      renderer.setRenderTarget(buffer);
      renderer.render(quad,frame);
      renderer.setRenderTarget(save);
      renderer.copyTextureToTexture(buffer.texture,lot,null,dest.set(0,y));
      stats.refreshes[i]++;
    }
  };
}
export function diffuse(ground,parcel,trees,species,stats,quality){
  const compact=quality===0||ground.parts?.[0]?.mesh.material.defines?.BASE_MAP_ONLY;
  const side=compact?128:256;
  const {head,begin,root,top,stats:summary}=register(parcel,trees,species,side);
  stats.diffuse=summary;
  const control={value:new T.Vector3(head,begin,1)};
  const sampler={uEstate:control,uGrid:{value:new T.Vector4()},uStages:{value:Array.from({length:4},()=>new T.Vector4())}};
  const refresh=cache(ground,parcel,side,top,sampler,summary);
  // Split the broad and local shadow terms, leaving primary sun unchanged.
  const sun=src=>src.replace('*localSunVisibility(',
    ';\n  float estateDay=light;\n  light*=localSunVisibility(');
  const street=ground.receiveLeases;
  ground.receiveLeases=mat=>{
    street(mat);
    const anchor='vec3 ambient=uSkylight*.84*canopy.x;';
    if(!mat.fragmentShader.includes(anchor)||mat.fragmentShader.includes('void groundReturn('))return;
    Object.assign(mat.uniforms,sampler);
    mat.fragmentShader=sun(mat.fragmentShader).replace('void main(){',responseGLSL+'\nvoid main(){')
      .replace(anchor,anchor+'\n  groundReturn(ambient,estateDay,light);');
    mat.needsUpdate=true;
  };
  for(const {mesh} of ground.parts??[]){
    const mat=mesh.material;
    mat.vertexShader=mat.vertexShader.replace('void main(){',vertexGLSL+'\nvoid main(){')
      .replace('vRelative=vP-cameraPosition;','vRelative=vP-cameraPosition;'+sampleGLSL);
    Object.assign(mat.uniforms,sampler);
    mat.fragmentShader=sun(mat.fragmentShader).replace('vec2 shelter=forestVisibility',`
        float rayPixel=max(.08,sqrt(length(cross(dFdx(vRelative),dFdy(vRelative)))));
        vec2 district=hills(loc,vHeight,vP,orientation,incident,rayPixel,dist);
        light=max(.0,light-estateDay*district.y);
        sky*=district.x;
        vec2 shelter=forestVisibility`)
      .replace('float apronLine(',responseGLSL+uplandGLSL+'\nfloat apronLine(')
      .replace('vec3 footLamp;footprint','groundReturn(sky,estateDay,light);\n  base*=mix(vec3(1.),vec3(.823,.547,.483),vBed.x);\n  vec3 footLamp;footprint')
      .replace('float amount=.321*cut','float residual=1.-vBed.y;\n  float amount=.321*cut*residual')
      .replace('.063*pool*fade','.063*pool*fade*residual');
    mat.needsUpdate=true;
  }
  // Portable equipment and walls are loaded after the initial register.
  // The planting crew may reject a root in the new clearance envelope.
  function reject(j){
    const map=parcel.u.uLots.value;
    map.image.data[4*(root+j/6)+3]=0;
    map.needsUpdate=true;
  }
  return {refresh,reject};
}

