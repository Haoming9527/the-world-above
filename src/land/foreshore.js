import {reachS} from '../riparian/west-shore.js';
import {deposits} from '../riparian/deposits.js';

// Error on a diagonal metre-wide quay is governed by sampling the lip,
// not the projected size of a whole flat pasture behind it.
export function refineBank(s,z,size,eye,level){
  if(size<=1/512||size>1/16)return false;
  const bound=13021*size;
  // A 16 m triangle can bridge the entire shallow shelf, placing
  // surveyed trees in the water. Preserve at least the 8 × 10 m DEM
  // interval, halving it over the port inset and at walking range.
  const halfZ=10240*size;
  if(size>1/256&&z<-450+halfZ&&z>-1420-halfZ&&Math.abs(s+7-reachS(-z))<=bound+11){
    const reach=size>1/128||z> -810-halfZ?1550:430;
    if((s-eye.x)**2+(z-eye.z)**2+eye.y**2<(reach+bound)**2)return true;
  }
  if(size>1/32)return false;
  if(z>bound-85||z<-476-bound||s<-274-bound||s>402+bound)return false;
  let d;
  if(s< -215)d=z< -385?s+268:53-Math.hypot(s+215,z+385);
  else d=s>108?Math.hypot(s-108,z+42)-290:-332-z;
  if(Math.abs(d)>bound+1)return false;
  const radius=size*(level===0?126000:193000);
  return (s-eye.x)**2+(z-eye.z)**2+eye.y**2<radius*radius;
}

export const crestGLSL=/*glsl*/`
void fitCrest(inout vec2 sz,inout vec2 uv,float span){
  // Preserve the two measured break lines where a coarse grid would
  // round the top of the wall and leave roots suspended in the air.
  if(span>=.000244140625&&span<=.001953125&&sz.x> -215.&&sz.x<108.){
    float stepZ=1280.*span;
    float delta=sz.y+332.;
    float falloff=smoothstep(-215.,-210.,sz.x)*(1.-smoothstep(103.,108.,sz.x));
    if(abs(delta)<.5*stepZ)sz.y=mix(sz.y,-332.,falloff);
    else if(stepZ>1.&&delta>=.5*stepZ&&delta<1.5*stepZ)sz.y=mix(sz.y,-331.,falloff);
    uv.y=.5+sz.y/20480.;
  }
}
`;

export const parkGLSL=/*glsl*/`
// Metric chainage along the old river park. The survey is one metre wide
// through the full drop on the straight reach. A sod bank at this angle
// would collapse. The wall gives way to sloping alluvium at the bends.
vec2 shoreCourse(vec2 p,out vec2 face){
  if(p.x<-215.){
    if(p.y< -385.){face=vec2(-1.,0.);return vec2(-298.252+p.y+385.,p.x+268.-.00199*(p.y+385.)*(p.y+385.));}
    vec2 q=p+vec2(215.,385.);
    float r=max(length(q),.001);
    face=q/r;
    return vec2(-215.+53.*atan(q.x,max(.0001,q.y)),53.-r);
  }
  if(p.x>108.){
    vec2 q=p-vec2(108.,-42.);
    float r=max(length(q),.001);
    face=-q/r;
    return vec2(108.+290.*atan(q.x,-q.y),r-290.);
  }
  face=vec2(0.,1.);
  return vec2(p.x,-332.-p.y);
}
struct BankSection{vec2 uv;vec2 face;float weight;};
BankSection parkSection(vec2 p,float h,float d){
  BankSection none=BankSection(vec2(0.),vec2(0.,1.),0.);
  if(p.y> -42.001||p.y< -520.||p.x< -330.||p.x>501.||d>2200.||h>6.||h< -4.2)return none;
  vec2 face;
  vec2 shore=shoreCourse(p,face);
  float u=shore.x,b=shore.y;
  if(b< -4.||b>50.||u< -365.||u>529.)return none;
  float useful=smoothstep(-365.,-316.,u)*(1.-smoothstep(423.,528.,u));
  useful*=smoothstep(-4.,-1.88,b)*(1.-smoothstep(17.,50.,b));
  useful*=smoothstep(-4.2,-2.65,h)*(1.-smoothstep(1.,6.,h))*(1.-smoothstep(1050.,2200.,d));
  return BankSection(shore,face,useful);
}
vec3 turfNormal(BankSection section,float h,vec3 up,vec3 n){
  // A ±1 m slope estimate crosses the coping even for a point entirely
  // on level turf. Keep this ledge in the ground plane before choosing
  // a texture projection. The inland curve follows surveyed chainage.
  if(section.weight<.001||abs(h)>.025)return n;
  float brow=smoothstep(-.08,.02,section.uv.y)*(1.-smoothstep(.92,1.41,section.uv.y));
  float levelGrade=1.-smoothstep(.004,.025,abs(h));
  return normalize(mix(n,up,levelGrade*brow*section.weight));
}
vec3 cutStoneNormal(int layer,vec2 p,vec2 dx,vec2 dy){
  #ifdef NORMAL_LAYERS
    vec3 fine=textureGrad(uSoilNormals,vec3(p,layer),dx,dy).rgb;
  #else
    vec3 fine=layer==1?textureGrad(n_cliff,p,dx,dy).rgb:textureGrad(n_bank,p,dx,dy).rgb;
  #endif
  return normalize(fine*2.-1.);
}
${deposits}
vec3 shoreSurface(BankSection section,vec2 p,float h,float d,vec3 up,inout vec3 n,vec3 base,vec3 atlas,inout float moisture){
  vec3 dx=dFdx(vec3(p,h)),dy=dFdy(vec3(p,h));
  if(section.weight<.001)return base;
  vec2 face=section.face;
  float u=section.uv.x,b=section.uv.y,useful=section.weight;

  // Lateral variation follows the rooting strip and the fall of the land.
  // Runoff stains the courses below the darker humus-rich patches.
  vec2 zone=vec2(u,b+.6*h);
  vec2 broad=alluvium(zone*vec2(.023,.074)+3.2);
  vec2 clump=alluvium(zone*vec2(.135,.361)+5.71);
  vec2 blade=alluvium(zone*vec2(.853,1.41));
  float rise=broad.x+.66*clump.x+.28*blade.x;
  float dry=clamp(.52+broad.y+.37*clump.y+.23*blade.y+.3*rise,0.,1.);
  float bed=smoothstep(-.16,.26,rise+.17);
  float shade=1.-smoothstep(-1.,8.+11.*bed,b);
  vec3 growth=mix(vec3(.67,.758,.641),vec3(1.205,1.091,.86),dry);
  vec3 sod=base*growth*(1.-.34*shade*bed);
  // The whole-valley atlas includes a broad light strip for its towpaths.
  // At the park the real surveyed walk is overlaid by the street pass.
  // Preserve meadow microcontrast but withdraw that broad painted path.
  float lawn=1.-smoothstep(10.,22.,b);
  if(lawn>.001){
    const vec3 hay=vec3(.138,.181,.0577);
    vec3 grain=mix(hay,clamp(atlas,hay*.48,hay*vec3(1.84,1.64,2.64)),.629);
    float cover=(1.-smoothstep(73.,372.,d))*(1.-.52*smoothstep(67.,256.,d));
    vec3 source=mix(atlas,grain,cover);
    vec3 sward=mix(vec3(.058,.103,.038),vec3(.197,.203,.080),dry)*(.95+.33*clump.y+.142*blade.x);
    sward*=1.-.18*shade*bed;
    sod=mix(sod,sward*clamp(base/max(vec3(.018),source),vec3(.247),vec3(2.61)),lawn);
  }
  float turn=smoothstep(205.,485.,u);
  float shelf=smoothstep(-333.,-297.,u)*(1.-smoothstep(369.,484.,u));
  float battered=smoothstep(159.,280.,u);
  float edge=(1.-smoothstep(.213,.362,b-.16*blade.y))*(1.-battered);
  float bottom=h+turn*(.893+.277*clump.y+.153*blade.x);
  float stone=shelf*(1.-smoothstep(-.119-.123*battered,-.012,bottom)*(1.-edge));
  float shingle=(1.-stone)*max(battered,1.-shelf)*(1.-smoothstep(-1.07,-.112,h-.29*rise))*(1.-smoothstep(.22,2.23,b));
  float exposed=stone+shingle;
  float ratio=stone/max(exposed,.001);
  if(exposed<.001){
    float brow=smoothstep(-.08,-.004,h)*shelf*(1.-smoothstep(.491,1.15,b));
    n=normalize(mix(n,up,brow*useful));
    return mix(base,sod,useful);
  }

  vec3 along=vec3(up.y,-up.x,0.),axial=vec3(0.,0.,1.);
  vec3 forward=face.x*along+face.y*axial;
  vec3 right=face.y*along-face.x*axial;
  vec2 tangent=vec2(face.y,-face.x);
  vec2 du=vec2(dot(dx.xy,tangent),dx.z),dv=vec2(dot(dy.xy,tangent),dy.z);
  vec2 fw=max(abs(du)+abs(dv),vec2(.0005));
  float capGrade=b*step(-.015,h);
  vec2 metric=vec2(u,h+capGrade);
  if(h>-.015){du.y=-dot(dx.xy,face);dv.y=-dot(dy.xy,face);}
  float waterline=h+2.5;
  vec2 tumble=alluvium(metric*vec2(.52,.88));
  float trickle=bankGrain(vec2(u*2.85+.07*tumble.x,h*.33));
  float pore=trickle-.5+.49*blade.y+.396*tumble.y;
  float algae=smoothstep(.01,.42,.56*rise+.79*pore+.22*tumble.x);
  float wet=1.-smoothstep(.08,.51,waterline-.224*pore-.28*rise);
  float wash=1.-smoothstep(.27,1.48,waterline-.62*rise-.31*pore);
  float wall=stone*(1.-smoothstep(-.074,-.01,h));
  float nearFace=1.-smoothstep(67.,204.,d);
  vec3 mineral=vec3(.293,.268,.229);
  vec3 slope=vec3(0.);
  float shell=1.-smoothstep(.054,.198,max(fw.x*.44,fw.y));
  float coping=(1.-smoothstep(.135,.185,-h))*(1.-battered);
  float mortar=.0;
  vec3 dressing=vec3(1.);
  if(nearFace>.001&&stone>.001){
    // Dressed limestone stretchers and a thinner cap. Edges are worn
    // and vary by millimetres. Filter each joint over its pixel footprint.
    vec2 nick=alluvium(metric*27.)*.012+alluvium(metric*6.)*.016;
    float line=metric.y+nick.y;
    float course=(-line-.161+.038*sin(line*7.372+1.15))*2.8169;
    float row=floor(course);
    vec2 cut=fieldOffset(vec2(row,13.));
    float span=mix(.726,1.31,cut.x);
    float station=(u+nick.x+.067*sin(u*1.71+cut.y*4.1))/span+cut.y;
    vec2 block=fieldOffset(vec2(floor(station),row));
    vec2 seam=fract(vec2(station,course))-.5;
    vec2 margin=(.5-abs(seam))*vec2(span,.355);
    vec2 joint=1.-smoothstep(vec2(.006)-.37*fw,vec2(.017)+.44*fw,margin);
    mortar=shell*max(joint.x,joint.y);
    vec2 bevel=(1.-smoothstep(.002,.029,margin))*sign(seam);
    slope+=shell*((.61*bevel.x+.125*(block.x-.5))*right-(.5*bevel.y+.13*(block.y-.5))*up);
    dressing=mix(vec3(1.),mix(vec3(.733,.768,.783),vec3(1.204,1.157,1.116),block.x)*(.946+.116*block.y),shell);
    // The quarried courses keep horizontal bedding. Offset per stretcher
    // so veins end at the mortar. Derivatives exclude that discontinuity.
    vec2 tile=metric*.093+3.441*block+vec2(18.5,3.17);
    float amount=nearFace*mix(.331,.765,shell)*mix(.76,1.,1.-smoothstep(4.,16.,d));
    mineral=mix(mineral,.806*textureGrad(t_cliff,tile,du*.093,dv*.093).rgb,amount);
    vec3 st=cutStoneNormal(1,tile,du*.093,dv*.093);
    slope+=nearFace*(right*st.x+up*st.y);
    if(d<22.){
      // Fine-grained aggregate exposed by dressing and spalling.
      vec2 grain=metric*.895+block;
      vec3 grit=textureGrad(t_bank,grain,du*.895,dv*.895).rgb;
      float speck=dot(grit-vec3(.116,.09,.058),vec3(.247,.644,.109));
      float detail=1.-smoothstep(7.,22.,d);
      mineral*=1.+clamp(speck*2.83,-.226,.36)*detail;
      vec3 grainN=cutStoneNormal(2,grain,du*.895,dv*.895);
      slope+=(right*grainN.x+up*grainN.y)*(.21*detail);
    }
  }
  mineral=mix(mineral*dressing,vec3(.117,.108,.093),.821*mortar);
  mineral*=1.-.174*algae-.341*smoothstep(-.006,.458,rise+.143*pore)+.244*tumble.x;
  mineral*=1.+.18*coping-.265*(1.-coping)*smoothstep(-.231,-.172,h);
  mineral*=mix(vec3(1.),vec3(.355,.417,.251),max(algae*.733,bed*.361)*(.69+.31*wash));
  mineral=tideMarks(mineral,metric,h,u,wall,wash,rise,pore,tumble);
  vec3 gravel=vec3(.176,.163,.127);
  if(shingle>.001){
    // The battered stonework ramps into a washed gravel shoulder.
    // Project grains and normal gradients in the circumferential frame
    // of the actual bend. Tilt the grain plane as the batter flattens.
    float grade=.284+.527*smoothstep(260.,490.,u);
    vec3 incline=normalize(forward+grade*up);
    vec3 climb=normalize(up-grade*forward);
    vec3 wave=vec3(0.);
    if(nearFace>.001){
      float frequency=.631*inversesqrt(1.+grade*grade);
      FieldUV silt=fieldUV(vec2(.631*u,(h+grade*b)*frequency));
      silt.dx=vec2(du.x*.631,(dx.z-grade*dot(dx.xy,face))*frequency);
      silt.dy=vec2(dv.x*.631,(dy.z-grade*dot(dy.xy,face))*frequency);
      vec3 grains=fieldColor(t_bank,silt,vec3(.116,.090,.058));
      gravel=mix(gravel,grains*vec3(1.61,1.92,2.35),nearFace*.617);
      vec3 q=soilSlope(2,silt);
      wave=nearFace*(right*q.x+climb*q.y);
    }
    gravel*=mix(vec3(.614,.652,.412),vec3(1.28,1.24,1.08),dry)*(.882+.41*tumble.x);
    gravel*=mix(vec3(1.),vec3(.421,.483,.379),algae*.82);
    n=normalize(mix(n,normalize(incline+wave*.51),shingle*useful*.86));
  }
  vec3 rock=mix(gravel,mineral,ratio);
  rock*=mix(vec3(1.),vec3(.589,.609,.497),wash);
  rock*=mix(vec3(1.),vec3(.377,.399,.405),wet);
  vec3 normal=normalize(forward+(.182+.41*turn)*up+slope*.72);
  float crest=smoothstep(-.08,-.004,h)*shelf*(1.-smoothstep(.491,1.15,b));
  n=normalize(mix(n,normal,wall*useful));
  n=normalize(mix(n,normalize(up+slope*.293),crest*useful));
  moisture=max(moisture,(.25+.24*algae)*wet*useful*(1.-smoothstep(23.,211.,d)));
  return mix(base,mix(sod,rock,exposed),useful);
}
`;
