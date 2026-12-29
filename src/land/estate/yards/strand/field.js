import * as T from 'three';
import {buildGrid} from './page.js';

// Metres in the cylindrical chart. The floor register is an extension
// of the court atlas, retaining the compact device sampler count. At a
// junction the distance to the union of all connected runs sets the
// position of the drain, including through the change in heading.
const lookup=/*glsl*/`
uniform highp ivec2 uStrand;
int strandChart(vec2 p,float dist,out vec2 uv){
  uv=vec2(.0);
  if(uStrand.x==0||dist>993.||p.y< -456.||p.y>= -176.||p.x< -288.||p.x>=384.)return 0;
  vec2 q=(p+vec2(288.,456.))*.125;
  ivec2 i=ivec2(q);
  uv=fract(q)*24.;
  return parcelIndex(uStrand.x+i.x+84*i.y);
}
float stoneMargin(int at,int j){
  return float(parcelIndex(at+2*j)&4095)/1024.-2.;
}
`;

// The earlier pedestrian decal is only a receiver for its local lamps
// inside the replacement paving. Retain the through road at its actual
// edge and ease the old sidewalk back in at the joints.
const transfer=/*glsl*/`
${lookup}
float strandCoverage(vec2 p,float dist,float size){
  vec2 uv;
  int at=strandChart(p,dist,uv);
  if(at==0)return 0.;
  ivec2 cell=ivec2(uv);
  int j=25*cell.y+cell.x;
  vec2 f=fract(uv);
  float a=mix(stoneMargin(at,j),stoneMargin(at,j+1),f.x);
  float b=mix(stoneMargin(at,j+25),stoneMargin(at,j+26),f.x);
  float px=clamp(.53*size,.0003,1.69)+.012;
  float visible=1.-smoothstep(-px,px,mix(a,b,f.y));
  return visible*(1.-smoothstep(727.,993.,dist));
}
`;

const datum=/*glsl*/`
${lookup}
// Skip soil layers only within solid paving. The conservative interior
// margin exceeds the grid diagonal and the entire edge-filter radius.
bool sealedGround(vec2 p,float dist,float pixel){
  if(dist>117.)return false;
  vec2 uv;
  int at=strandChart(p,dist,uv);
  if(at==0)return false;
  ivec2 i=ivec2(uv+.5);
  return stoneMargin(at,i.y*25+i.x)<-.513-clamp(pixel,.0,1.69);
}
float pavingKey(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.1073,.1179));a+=dot(a,a.yzx+33.37);
  return fract((a.x+a.y)*a.z);
}
float pavingMist(vec2 p){
  vec2 k=floor(p),s=fract(p);
  s*=s*(3.-2.*s);
  return mix(mix(pavingKey(k),pavingKey(k+vec2(1,0)),s.x),
   mix(pavingKey(k+vec2(0,1)),pavingKey(k+1.),s.x),s.y);
}
float groove(float d,float w,float pixel){
  return (1.-smoothstep(w-pixel,w+pixel,abs(d)))*min(1.,w*1.74/pixel);
}
vec4 limestoneTile(int start,int j,out vec3 garden){
  vec4 pack=parcelAt((start>>2)+(j>>1));
  ivec2 pair=ivec2((j&1)==0?pack.xy:pack.zw);
  vec2 distance=vec2(pair.x&4095,pair.x>>12)/1024.-2.;
  garden=vec3((pair.y>>12)&15,(pair.y>>16)&15,pair.y>>20)*(1./15.);
  return vec4(distance,float(pair.y&127)*(1./127.),float((pair.y>>7)&31)*(1./31.));
}
void strandFloor(vec2 p,vec2 dx,vec2 dy,float distance,vec3 up,vec3 sun,
                 inout vec3 soil,inout vec3 sky,inout float direct,inout vec3 normal){
  if(uStrand.x==0||distance>993.||p.y< -456.||p.y>= -176.||p.x< -288.||p.x>=384.)return;
  vec2 chart=(p+vec2(288.,456.))*.125;
  ivec2 cell=ivec2(chart);
  int index=cell.x+84*cell.y;
  int tileHead=parcelIndex(uStrand.x+index);
  float porch=0.;
  float pixel=clamp(.53*max(length(dx),length(dy)),.0003,1.69);
  float fade=1.-smoothstep(727.,993.,distance);
  // Near the audience the cascaded shadow maps already resolve the
  // overhangs. Add long-distance building coverage only after the
  // observer moves outside the high-resolution map.
  if(distance>32.){
    int header=parcelIndex(uStrand.y+index);
    int begin=(uStrand.x>>2)+(header>>4),last=begin+2*(header&15);
    if(header!=0){
      vec2 groundRay=vec2(dot(sun.xy,vec2(up.y,-up.x)),sun.z);
      float cosine=max(.055,dot(up,sun));
      for(int j=begin;j<last;j+=2){
        vec4 pose=parcelAt(j),box=parcelAt(j+1);
        mat2 turn=mat2(pose.z,pose.w,-pose.w,pose.z);
        vec2 q=turn*(p-pose.xy);
        bool roof=box.w>=100.;
        float height=box.w-(roof?100.:8.);
        vec2 delta=max(vec2(0.),abs(q)-box.xy);
        float range=length(delta);
        if(range>=min(18.,height/cosine+1.2))continue;
        vec2 axis=turn*groundRay;
        vec2 inv=(2.*step(vec2(.0),axis)-1.)/max(abs(axis),vec2(.0001));
        vec2 centre=-q*inv,extent=box.xy*abs(inv);
        vec2 entry=centre-extent,exitEdge=centre+extent;
        float top=height/cosine,base=roof?(height-.296)/cosine:0.;
        float a=max(base,max(entry.x,entry.y));
        float b=min(top,min(exitEdge.x,exitEdge.y));
        float blur=.033+.245*pixel+.0285*top;
        float returns=roof?smoothstep(-blur,min(blur,.241),b-a):smoothstep(-blur,blur,b-a);
        if(box.w<10.)returns*=box.z;
        porch=max(porch,returns*(1.-smoothstep(14.,18.,range)));
      }
      direct*=1.-porch*fade*.987*smoothstep(32.,58.,distance);
    }
  }
  if(tileHead==0)return;
  vec2 uv=fract(chart)*24.;
  ivec2 ij=ivec2(uv);
  int j=ij.y*25+ij.x;
  vec2 blend=fract(uv);
  vec3 aa,ab,ba,bb;
  vec4 p00=limestoneTile(tileHead,j,aa),p10=limestoneTile(tileHead,j+1,ab);
  vec4 p01=limestoneTile(tileHead,j+25,ba),p11=limestoneTile(tileHead,j+26,bb);
  vec4 smp=mix(mix(p00,p10,blend.x),mix(p01,p11,blend.x),blend.y);
  vec3 weights=mix(mix(aa,ab,blend.x),mix(ba,bb,blend.x),blend.y);
  float edge=smp.x,soilLine=smp.y,central=smp.w;
  float home=weights.x,turning=weights.y;
  sky*=1.-fade*smp.z;
  if(min(edge,soilLine)>pixel+.581)return;
  float near=1.-smoothstep(.017,.22,pixel);
  float stains=pavingMist(p*.249);
  float sand=pavingMist(p*.914);
  float ripple=mix(sand,pavingMist(p*2.286),.49);
  float sunDry=.785+.208*stains+.218*ripple;
  float grain=.0,pepper=.0;
  vec2 bump=vec2(.0);
  if(pixel<.082){
    float fadeG=1.-smoothstep(.01,.082,pixel);
    #ifdef SOIL
      grain=clamp((textureGrad(t_bank,p*.541,dx*.541,dy*.541).g-.085)*1.825,-.247,.37)*fadeG;
      pepper=clamp((textureGrad(t_cliff,p*.493,dx*.493,dy*.493).g-.333)*.57,-.229,.219)*fadeG;
      #ifdef NORMAL_LAYERS
        bump=(textureGrad(uSoilNormals,vec3(p*.541,2.),dx*.541,dy*.541).xy-.5)*(.179*fadeG);
      #else
        bump=(textureGrad(n_bank,p*.541,dx*.541,dy*.541).xy-.5)*(.179*fadeG);
      #endif
    #endif
  }
  float damp=1.-smoothstep(.011,.473,abs(edge));
  if(edge<pixel+.58){
    // Sawn quartzitic strips, a brushed lime court and reused basalt
    // loading aprons. Course widths and the frame survive in plan view.
    vec2 tx=(p.x<0.?mat2(.9063,.4226,-.4226,.9063):mat2(.9397,.3420,-.3420,.9397))*p;
    

    vec2 pitch=vec2(.974,.448);
    vec2 tile=tx/pitch;
    tile.x+=mod(floor(tile.y),2.)*.5;
    float swatch=pavingKey(floor(tile))-.5;
    vec2 line=abs(fract(tile+.5)-.5)*pitch;
    float grout=max(groove(line.x,.0043,pixel),groove(line.y,.0037,pixel));
    float mottling=1.+near*(.209*swatch+.15*(pavingKey(floor(p*98.))-.5)-.489*grout);
    mottling*=1.+grain*.79+pepper;
    vec2 cir=sin(6.283185*tile);
    bump+=near*.123*sign(cir)*vec2(groove(line.x-.007,.003,pixel),groove(line.y-.006,.003,pixel));
    float joint=groove(edge+.283,.0063,pixel);
    float channel=groove(edge+.14,.037,pixel);
    float stain=1.-smoothstep(.038,.203+pixel,abs(edge+.14));
    float strip=1.-smoothstep(-.336-pixel,-.336+pixel,edge);
    vec3 aggregate=mix(vec3(.204,.197,.181),vec3(.351,.299,.229),home);
    aggregate=mix(aggregate,vec3(.467,.426,.348),central);
    vec3 frame=mix(vec3(.394,.373,.307),vec3(.611,.557,.472),central);
    aggregate=mix(frame,aggregate,strip);
    float leafLitter=smoothstep(.477,.696,ripple+grain*.436);
    float grille=1.-smoothstep(-pixel,.014+pixel,abs(fract(.041*(p.x+p.y))-.5)-.403);
    float lineCut=groove(edge+.044,.009,pixel);
    float grime=1.-.43*joint-(.419+.084*grille)*channel-.103*stain-(.084+.131*leafLitter)*damp-.232*lineCut;
    vec3 quartz=aggregate*sunDry*mottling*grime;
    if(turning>.001){
      // Free-draining compacted gravel runs right to the frame. The
      // timber stop replaces the slot drain used on hard public walks.

      float loam=pavingKey(floor(p*56.))-.5;
      float earth=.828+.308*grain+.557*pepper+.154*ripple+.357*loam*near;
      vec3 path=mix(vec3(.232,.174,.113),vec3(.398,.349,.276),sunDry*.743);
      path*=1.-.174*stain-.383*groove(edge+.075,.048,pixel)-.107*damp;
      quartz=mix(quartz,path*sunDry*earth,turning);
    }
    // A passing boot removes the moss and leaves the aggregate clean.
    // The surveyed travel axis can cross the middle of an older court.
    float cleared=clamp(weights.z*(.623+.694*ripple+grain*.383),0.,1.);
    quartz*=mix(vec3(.826,.859,.829),vec3(1.192,1.185,1.14),cleared);
    bump*=1.-.43*cleared;
    // Use the signed-margin gradient to project the pixel footprint
    // onto the actual stone edge. A view along a path foreshortens its
    // length much more than its width.
    vec2 slope=3.*vec2(mix(p10.x-p00.x,p11.x-p01.x,blend.y),mix(p01.x-p00.x,p11.x-p10.x,blend.x));
    float crossPixel=.53*max(abs(dot(dx,slope)),abs(dot(dy,slope)));
    float edgeWidth=min(pixel,crossPixel+pixel*clamp(1.-length(slope),0.,1.));
    float material=1.-smoothstep(-edgeWidth-.012,edgeWidth+.012,edge);
    soil=mix(soil,quartz,material*fade);
    vec3 gradient=vec3(bump.x*up.y,-bump.x*up.x,bump.y);
    normal=normalize(mix(normal,normalize(vN)+gradient,material*fade));
    float moss=1.-smoothstep(-.17,.67+pixel,edge);
    soil*=1.-moss*(1.-material)*.136;
  }
  if(soilLine<pixel+.39){
    float ruffle=soilLine+(ripple-.46)*.129;
    float bark=pavingMist(p*7.92);
    vec3 colour=mix(vec3(.065,.052,.029),vec3(.104,.138,.049),smoothstep(.35,.68,stains));
    colour*=.517+.369*sunDry+.795*(bark-.5)+grain+pepper;
    float cutJoint=groove(soilLine-.057,.027,pixel);
    vec3 edging=mix(vec3(.064,.051,.033),vec3(.225,.218,.174),near*sunDry*(.756+grain));
    soil=mix(soil,edging,cutJoint*fade);
    float bed=1.-smoothstep(-pixel-.032,pixel+.029,ruffle);
    soil=mix(soil,colour,fade*bed);
  }
}
`;
export function layStones(ground,plan){
  const tables=buildGrid(plan.surface),uniform={value:new T.Vector2()};
  const street=ground.receiveLeases;
  const insert=(mat,original,add)=>{
    if(!mat.fragmentShader.includes(original))throw Error('Missing river ground anchor');
    mat.uniforms.uStrand=uniform;
    mat.fragmentShader=mat.fragmentShader.replace('void main(){',datum+'\nvoid main(){').replace(original,original+'\n'+add);
    mat.needsUpdate=true;
  };
  ground.receiveLeases=mat=>{
    street(mat);
    const early='if(core<-.388-aa&&max(shade,pool)<.0001)discard;';
    const join='vec3 scatter=vec3(.0);';
    if(!mat.fragmentShader.includes(early)||!mat.fragmentShader.includes(join))return;
    mat.uniforms.uStrand=uniform;
    mat.fragmentShader=mat.fragmentShader
      .replace('void main(){',transfer+'\nvoid main(){')
      .replace(early,early+`
        float replaced=tar<.011?strandCoverage(loc,dist,pixel):0.;
        if(replaced>.999&&max(shade,pool)<.0001)discard;`)
      .replace(join,'blend*=1.-replaced;\n'+join);
    mat.needsUpdate=true;
  };
  for(const {mesh} of ground.parts??[]){
    if(mesh.material.fragmentShader.includes('void strandFloor('))continue;
    mesh.material.fragmentShader=mesh.material.fragmentShader.replace('if(!masonry){',
      'float strandPixel=max(length(dFdx(loc)),length(dFdy(loc)));\n    if(!masonry&&!sealedGround(loc,dist,strandPixel)){');
    insert(mesh.material,'courtSurface(loc,dist,fwidth(loc),orientation,incident,base,sky,light,footLamp);',
      'strandFloor(loc,dFdx(loc),dFdy(loc),dist,orientation,incident,base,sky,light,norm);');
  }
  return {memory:tables.memory+3,max:tables.max,refs:tables.refs,count:tables.count,shadows:tables.shadows,pack(data,base){
    const start=(base+3)&~3;
    const end=tables.pack(data,start);
    uniform.value.set(start,end);
  }};
}



