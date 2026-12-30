import * as T from 'three';
import {material} from '../base/form.js';
import {grateGLSL} from './pickets.js';

// The tiny metal joints are a change of surface finish. Their width varies in
// screen space. A filtered edge keeps a 14 mm joint from flashing in flight.
const deckGLSL=/*glsl*/`
varying vec4 vRailLimits;
${grateGLSL}
float seatOcclusion(vec2 offset){
  vec2 p=abs(offset);
  vec2 d=max(p-vec2(.69,.098),0.);
  vec2 foot=max(abs(p-vec2(.618,0.))-vec2(.076,.185),0.);
  return 1.-.43*exp(-dot(d,d)*9.3)-.32*exp(-dot(foot,foot)*153.);
}
float joint(float d,float w,float footprint){
  float a=clamp(footprint*.54,.00045,.28);
  return (1.-smoothstep(w-a,w+a,d))*min(1.,1.72*w/a);
}
float repeatAt(float x,float period){
  return abs(fract(x/period+.5)-.5)*period;
}
`;
const deckWear=/*glsl*/`
  vec2 coord=vWays.xy;
  float edge=vWays.z;
  float kind=vWays.w;
  vec2 footprint=fwidth(coord);
  float nearDetail=1.-smoothstep(.065,.26,max(footprint.x,footprint.y));
  // The expansion bearing sits under paired weather strips. Foot and cycle
  // surfaces both stop at the same joint on their way across each panel.
  float seam=repeatAt(coord.x-.325,24.);
  float lip=joint(seam,.069,footprint.x);
  float seal=joint(seam,.014,footprint.x);
  float scratch=diffuseColor.r;
  if(kind<.5){
    float construction=joint(repeatAt(coord.x-.325,6.),.006,footprint.x);
    diffuseColor.rgb*=1.-.35*construction*nearDetail;
    float distanceMark=joint(abs(coord.y),.026,footprint.y);
    float dash=joint(repeatAt(coord.x-1.9,4.8),.53,footprint.x);
    float paint=distanceMark*dash*(.70+.30*smoothstep(.035,.21,scratch));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.677,.545,.324),paint);
  }
  // The channel between curb and pavers receives the runoff. Its grate is
  // interrupted at the cross joints and has a narrow slot against the curb.
  float lintel=joint(abs(edge-.411),.086,footprint.y);
  float ledge=joint(abs(edge-.412),.063,footprint.y);
  float slit=joint(abs(edge-.31),.014,footprint.y);
  float opening=joint(repeatAt(coord.x,.044),.010,footprint.x);
  float mortise=joint(repeatAt(coord.x-.255,1.2),.022,footprint.x);
  float slots=ledge*opening*(1.-mortise);
  float gutter=max(slit,lintel);
  float liquid=max(slots,slit);
  float cladding=max(lip,gutter)*nearDetail;
  float rubber=max(seal,liquid*(1.-lip))*nearDetail;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.116,.119,.100)*(.80+.55*scratch),cladding);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.011,.012,.010),rubber);
  diffuseColor.rgb*=mix(.52,1.,smoothstep(.22,.82,edge));
  float footStrip=1./(1.+9.2*pow(max(0.,edge-.157),2.));
  float handLight=1./(1.+.92*pow(max(0.,edge-.249),2.));
  float contact=1.;
  if(edge<1.72&&vRailLimits.z>=3.2){
    float q=vRailLimits.z-.669;
    if(vRailLimits.w<0.){
      contact*=seatOcclusion(coord-vec2(66.,q));
      contact*=seatOcclusion(coord-vec2(160.,-q));
      contact*=seatOcclusion(coord-vec2(231.,q));
      contact*=seatOcclusion(coord-vec2(301.,-q));
    }else{
      contact*=seatOcclusion(coord-vec2(.196*vRailLimits.w,q));
      contact*=seatOcclusion(coord-vec2(.771*vRailLimits.w,-q));
    }
  }
`;
const deckLight=/*glsl*/`
  float pole=clamp(floor(coord.x/24.),0.,max(.0,floor((abs(vRailLimits.w)-18.)/24.)));
  float lampSide=1.-2.*mod(pole,2.);
  vec2 fromLight=coord-vec2(12.+pole*24.,lampSide*(vRailLimits.z-.64));
  float pool=pow(1.+.105*dot(fromLight,fromLight),-1.83)*step(2.,vRailLimits.z);
  totalEmissiveRadiance+=uNight*vec3(1.,.526,.229)*diffuseColor.rgb*
    (.813*footStrip+.105*handLight+.021+.76*pool)*contact;
`;

// The sun is not a point. Project its disc through the inclined balusters,
// handrail and return flange, then integrate each repeated shadow. This
// avoids both a sharp cut at the local shadow boundary and aliasing from
// subpixel slats over the entire length of the bridge.
const railShade=/*glsl*/`
  vec3 viewOffset=(vec4(-vViewPosition,0.)*viewMatrix).xyz;
  vec3 footPoint=cameraPosition+viewOffset;
  vec3 curvature=groundUp(footPoint);
  vec3 flatNormal=normalize(cross(dFdx(viewOffset),dFdy(viewOffset)));
  vec3 across=vec3(-curvature.y*vRailLimits.y,curvature.x*vRailLimits.y,vRailLimits.x);
  vec3 along=normalize(cross(flatNormal,across));
  across=normalize(cross(along,flatNormal));
  vec3 toward=normalize(uAperture-footPoint);
  float lateral=dot(toward,across);
  float gradient=dot(toward,flatNormal);
  float parallel=dot(toward,along);
  float railDist=vRailLimits.z-vWays.y*sign(lateral);
  float rate=max(.033,abs(lateral)-.085*max(gradient,0.));
  float reach=max(0.,railDist-.158)/rate;
  float railX=coord.x+parallel*reach;
  float railY=gradient*reach;
  float arc=.004625*reach;
  float sigmaX=arc*(1.+abs(parallel)/rate)+fwidth(railX);
  float sigmaY=arc*(1.+abs(gradient)/rate)+fwidth(railY);
  float steep=abs(parallel)/rate;
  float blades=grating(railX,.12,.015+.027*steep,1.46*sigmaX);
  float upright=grating(railX,2.16,.083+.104*steep,1.46*sigmaX);
  float grill=max(blades,upright);
  float lower=1.-smoothstep(.155-.7*sigmaY,.171+.7*sigmaY,railY);
  float plate=joint(abs(railY-1.161),.055+.07*gradient/rate,sigmaY*1.36);
  float handleY=max(.0,railDist-.263)*gradient/max(.033,abs(lateral));
  float grip=joint(abs(handleY-.945),.034*sqrt(1.+gradient*gradient/(rate*rate)),sigmaY*1.36);
  float fence=grill*(1.-smoothstep(1.094-sigmaY,1.114+sigmaY,railY));
  float shadeRail=max(max(fence,lower),max(grip,plate));
  bool turning=vRailLimits.w<0.&&lateral<0.&&railX>=351.5&&railX<=354.5;
  float reachLimit=abs(vRailLimits.w);
  float sideGate=turning||railX<0.||railX>reachLimit?0.:smoothstep(.024,.064,abs(lateral));
  float railVisibility=1.-clamp(shadeRail*sideGate,0.,1.);
  float localMap=1.-smoothstep(6.1,12.8,length(viewOffset));
`;

function skin(source,name,type,rig){
  const m=source.clone();
  m.vertexColors=true;
  m.name=name;
  m.customProgramCacheKey=()=>'ways-3-'+type;
  m.onBeforeCompile=sh=>{
    sh.uniforms.uWet=rig.uniforms.uWet;
    sh.vertexShader='attribute vec4 worksFinish; varying vec4 vWays;\n'+sh.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvWays=worksFinish;');
    sh.fragmentShader='varying vec4 vWays; uniform float uWet;\n'+sh.fragmentShader;
    const after=(id,code)=>{const tag='#include <'+id+'>';sh.fragmentShader=sh.fragmentShader.replace(tag,tag+'\n'+code)};
    if(type==='deck'){
      sh.vertexShader='attribute vec4 railLimits; varying vec4 vRailLimits;\n'+sh.vertexShader
        .replace('vWays=worksFinish;','vWays=worksFinish;vRailLimits=railLimits;');
      sh.fragmentShader=deckGLSL+sh.fragmentShader;
      after('color_fragment',deckWear);
      after('roughnessmap_fragment',`
        roughnessFactor=mix(clamp(roughnessFactor,.5,1.),.44,cladding*(1.-rubber));
        roughnessFactor*=1.-uWet*(.31+.29*gutter);
      `);
      after('metalnessmap_fragment','metalnessFactor=.62*cladding*(1.-rubber);');
      after('emissivemap_fragment',deckLight);
      after('aomap_fragment','reflectedLight.indirectDiffuse*=contact;reflectedLight.indirectSpecular*=contact;');
      const chunk=T.ShaderChunk.lights_fragment_begin
        .replace('getDirectionalLightInfo( directionalLight, directLight );',
          'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color*=railVisibility;')
        .replace('directionalLightShadow.shadowIntensity,','directionalLightShadow.shadowIntensity*localMap,');
      sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_begin>',railShade+chunk);
    }else{
      after('roughnessmap_fragment',`
        roughnessFactor=clamp(roughnessFactor*vWays.x,.16,1.)*(1.-uWet*.248);
        float patinated=0.;
        if(vWays.w<-.5){
          // Condensation collects at the sleeve edges of a bronze cap.
          // Tarnish increases the roughness and lowers the metallic response.
          float lip=abs(fract((vMapUv.x*.5-.325)/6.+.5)-.5)*6.;
          float stain=1.-smoothstep(.058,.185,lip);
          float fleck=texture2D(map,vec2(vMapUv.x*.37,vMapUv.y*1.84)).r;
          float scale=(.13+.61*stain)*clamp(.88-2.31*(fleck-.45),.01,1.);
          patinated=scale;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.072,.106,.064),scale);
          roughnessFactor=mix(roughnessFactor,.62,scale);
        }
      `);
      after('metalnessmap_fragment','metalnessFactor=vWays.y*(1.-patinated);');
      after('emissivemap_fragment',`
        totalEmissiveRadiance+=vec3(1.,.53,.226)*vWays.z*(.085+uNight*.915);
        totalEmissiveRadiance+=vec3(1.,.53,.226)*max(0.,vWays.w)*diffuseColor.rgb*uNight;
      `);
    }
  };
  return m;
}

export function finishes(app){
  const {quay:{m},depot,rig}=app;
  const steel=depot.surface('steel',{normalScale:.5,metalness:.04,roughness:1});
  const lane=depot.surface('terrazzo',{normalScale:.96,roughness:1.75});
  const lamp=material(0xefe3c4,.46,.04,{emissive:0xffc481,emissiveIntensity:2.55});
  lamp.userData.lantern=.08;
  const finish=(hex,r,m=0)=>depot.surface('steel',{
    color:new T.Color(hex).multiplyScalar(1.81),roughness:r*2.49,metalness:m,normalScale:.81
  });
  return {
    rail:skin(steel,'Enamel and brass','iron',rig),
    foot:skin(m.paving,'Stone footway','deck',rig),
    lane:skin(lane,'Rolled aggregate','deck',rig),
    masonry:m.limestone,
    wash:material(0xffffff,.77,.05,{vertexColors:true}),
    oak:depot.surface('oak',{color:0x9d846b,roughness:1.13,normalScale:1.13}),
    arm:finish(0x987243,.366,.722),
    paint:finish(0x25443b,.447,.12),char:finish(0x182c27,.489,.192),
    gold:finish(0xb68854,.324,.838),copper:finish(0x79573b,.488,.748),
    pad:finish(0x201e1b,.78),grit:finish(0x736b56,.766),
    marker:finish(0xce6d35,.59,.125),chalk:finish(0xddd1af,.622,.035),lamp
  };
}

const C=new T.Color(),P=new T.Vector3();
const number=(value,t)=>typeof value==='function'?value(t):value;
// Deck strips use an indexed triangle list with independent vertices at
// creases. Accumulate the same area-weighted face normals as Three, in
// triangle order. Pack normalized results directly into the final buffer.
function deckNormals(p,index){
  const sums=new Float32Array(p.length),packed=new Int16Array(p.length);
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const ax=p[a]-p[b],ay=p[a+1]-p[b+1],az=p[a+2]-p[b+2];
    const cx=p[c]-p[b],cy=p[c+1]-p[b+1],cz=p[c+2]-p[b+2];
    const x=cy*az-cz*ay,y=cz*ax-cx*az,z=cx*ay-cy*ax;
    sums[a]+=x;sums[a+1]+=y;sums[a+2]+=z;
    sums[b]+=x;sums[b+1]+=y;sums[b+2]+=z;
    sums[c]+=x;sums[c+1]+=y;sums[c+2]+=z;
  }
  for(let i=0;i<sums.length;i+=3){
    const x=sums[i],y=sums[i+1],z=sums[i+2];
    const k=1/(Math.sqrt(x*x+y*y+z*z)||1);
    packed[i]=Math.round(Math.fround(x*k)*32767);
    packed[i+1]=Math.round(Math.fround(y*k)*32767);
    packed[i+2]=Math.round(Math.fround(z*k)*32767);
  }
  return new T.BufferAttribute(packed,3,true);
}

// Cross section coordinates are transverse offset, height above finished
// grade and texture ordinate. Splitting strips at the crease retains crisp
// faces along a rounded edge. The profile itself follows the surveyed curve.
export class Sheets{
  constructor(route){
    this.r=route;this.layers=new Map();
  }
  strip(mat,rows,a,b,tint,{reverse=false,kind=0,rough=1.13,metal=.09,light=0,tone=1,patina=0}={}){
    let layer=this.layers.get(mat);
    if(!layer){
      layer={p:[],uv:[],colors:[],style:[],limit:[],index:[]};
      this.layers.set(mat,layer);
    }
    const {p,uv,colors,style,limit,index}=layer;
    const {r}=this;
    C.set(tint).multiplyScalar(tone);
    const floor=mat.name==='Stone footway'||mat.name==='Rolled aggregate';
    function point(t,s){
      const q=number(s[0],t),y=number(s[1],t);
      r.point(t,q,y,P);
      p.push(P.x,P.y,P.z);
      uv.push(t,number(s[2]??q,t));
      const weight=number(s[3]??1,t);
      colors.push(C.r*weight,C.g*weight,C.b*weight);
      if(floor){
        style.push(t,q,r.radius-Math.abs(q),kind);
        limit.push(r.ds,r.dz,r.radius,r.east?-r.length:r.length);
      }
      else if(mat.name==='Enamel and brass')style.push(rough,metal,light,-patina);
    }
    for(let j=0;j<rows.length;j++){
      const u=rows[j];
      const k=p.length/3;
      point(u,reverse?b:a);
      point(u,reverse?a:b);
      if(j>0)index.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  section(mat,rows,section,tint,options){
    for(let i=1;i<section.length;i++)
      this.strip(mat,rows,section[i-1],section[i],tint,options);
  }
  commit(parent,name,shadows){
    const list=[];
    for(const [mat,{p,uv,colors,style,limit,index}] of this.layers){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      if(mat.map)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      const tint=new Uint16Array(colors.length);
      for(let i=0;i<tint.length;i++)tint[i]=Math.round(Math.min(colors[i],1)*65535);
      g.setAttribute('color',new T.BufferAttribute(tint,3,true));
      g.setIndex(index);
      g.setAttribute('normal',deckNormals(g.attributes.position.array,g.index.array));
      if(style.length)g.setAttribute('worksFinish',new T.Float32BufferAttribute(style,4));
      if(limit.length)g.setAttribute('railLimits',new T.Float32BufferAttribute(limit,4));
      g.computeBoundingSphere();
      const mesh=new T.Mesh(g,mat);
      mesh.name=name+' · '+(mat.name||'long span');
      mesh.matrixAutoUpdate=false;mesh.receiveShadow=true;
      parent.add(mesh);
      if(shadows)shadows.add(mesh);
      list.push(mesh);
    }
    this.layers.clear();
    return list;
  }
}
