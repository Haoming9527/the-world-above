import * as T from 'three';
import {pitchMap} from './pitch-map.js';
import {basin} from './basin.js';
import {mineral} from './mineral.js';
import {buildGrid,width,columns,rows,tx,tz,cell,casterBits} from './page.js';

// Metres in the cylindrical chart. The floor register is an extension
// of the court atlas, retaining the compact device sampler count. At a
// junction the distance to the union of all connected runs sets the
// position of the drain, including through the change in heading.
const lookup=/*glsl*/`
${basin}
uniform highp ivec2 uStrand;
int strandChart(vec2 p,float dist,out vec2 uv){
  uv=vec2(.0);
  if(uStrand.x==0||dist>993.||p.y< ${-tz}.||p.y>= ${cell*rows-tz}.||p.x< ${-tx}.||p.x>=${cell*columns-tx}.)return 0;
  vec2 q=(p+vec2(${tx}.,${tz}.))*${1/cell};
  ivec2 i=ivec2(q);
  uv=fract(q)*${width-1}.;
  return parcelIndex(uStrand.x+i.x+${columns}*i.y);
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
  int j=${width}*cell.y+cell.x;
  vec2 f=fract(uv);
  float a=mix(stoneMargin(at,j),stoneMargin(at,j+1),f.x);
  float b=mix(stoneMargin(at,j+${width}),stoneMargin(at,j+${width+1}),f.x);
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
  return stoneMargin(at,i.y*${width}+i.x)<-.529-clamp(pixel,.0,1.69);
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
${mineral}
float groove(float d,float w,float pixel){
  return (1.-smoothstep(w-pixel,w+pixel,abs(d)))*min(1.,w*1.74/pixel);
}
vec4 limestoneTile(int start,int j,out vec4 garden){
  vec4 pack=parcelAt((start>>2)+(j>>1));
  ivec2 pair=ivec2((j&1)==0?pack.xy:pack.zw);
  vec2 distance=vec2(pair.x&4095,pair.x>>12)/1024.-2.;
  garden=vec4(vec3((pair.y>>12)&15,(pair.y>>16)&15,pair.y>>20)*(1./15.),float((pair.y>>6)&1));
  return vec4(distance,float(pair.y&63)*(1./63.),float((pair.y>>7)&31)*(1./31.));
}
void strandFloor(vec2 p,vec2 dx,vec2 dy,float distance,vec3 up,vec3 sun,
                 inout vec3 soil,inout vec3 sky,inout float direct,inout vec3 normal,inout vec3 radiance,float measured){
  if(uStrand.x==0||distance>993.||p.y< ${-tz}.||p.y>= ${cell*rows-tz}.||p.x< ${-tx}.||p.x>=${cell*columns-tx}.)return;
  vec2 chart=(p+vec2(${tx}.,${tz}.))*${1/cell};
  ivec2 cell=ivec2(chart);
  int index=cell.x+${columns}*cell.y;
  int tileHead=parcelIndex(uStrand.x+index);
  float porch=0.;
  float pixel=clamp(.53*max(length(dx),length(dy)),.0003,1.69);
  float fade=1.-smoothstep(727.,993.,distance);
  // Near the audience the cascaded shadow maps already resolve the
  // overhangs. Add long-distance building coverage only after the
  // observer moves outside the high-resolution map.
  if(distance>32.){
    int header=parcelIndex(uStrand.y+index);
    int begin=(uStrand.x>>2)+(header>>${casterBits}),last=begin+2*(header&${(1<<casterBits)-1});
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
  vec2 uv=fract(chart)*${width-1}.;
  ivec2 ij=ivec2(uv);
  int j=ij.y*${width}+ij.x;
  vec2 blend=fract(uv);
  vec4 aa,ab,ba,bb;
  vec4 p00=limestoneTile(tileHead,j,aa),p10=limestoneTile(tileHead,j+1,ab);
  vec4 p01=limestoneTile(tileHead,j+${width},ba),p11=limestoneTile(tileHead,j+${width+1},bb);
  vec4 smp=mix(mix(p00,p10,blend.x),mix(p01,p11,blend.x),blend.y);
  vec4 weights=mix(mix(aa,ab,blend.x),mix(ba,bb,blend.x),blend.y);
  float edge=smp.x,soilLine=smp.y,central=smp.w;
  float home=weights.x,turning=weights.y;
  smp.z*=1.-measured;
  sky*=1.-fade*smp.z;
  if(min(edge,soilLine)>pixel+.581)return;
  float near=1.-smoothstep(.017,.22,pixel);
  float fabric=1.-smoothstep(.094,.76,pixel);
  float stains=pavingMist(p*.173);
  float ripple=.5;
  if(fabric>.001){
    float sand=pavingMist(p*.914);
    ripple=mix(.5,mix(sand,pavingMist(p*2.286),.49),fabric);
  }
  float sunDry=.715+.331*stains+.232*ripple;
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
  if(edge<pixel+.58){
    // Project the footprint across the kerb. In a low view the lens
    // sees a much longer stretch along the path than across its edge.
    vec2 slope=${width-1}./${cell}.*vec2(mix(p10.x-p00.x,p11.x-p01.x,blend.y),mix(p01.x-p00.x,p11.x-p10.x,blend.x));
    float crossPixel=.53*max(abs(dot(dx,slope)),abs(dot(dy,slope)));
    float edgeWidth=min(pixel,crossPixel+pixel*clamp(1.-length(slope),0.,1.))+.003;
    float material=1.-smoothstep(-edgeWidth-.012,edgeWidth+.012,edge);
    float damp=1.-smoothstep(.011,.473,abs(edge));
    float dampWall=smoothstep(.54,.814,stains+.21*(ripple-.5));
    float film=clamp(.272*damp+.143*dampWall+uWet*(.53+.3*stains),.0,1.);
    // Courses change scale with the material. Visual wear follows the
    // travel lines, including where they cross an older court.
    float lime=smoothstep(.444-min(.434,.538*pixel),.556+min(.434,.538*pixel),central);
    home=smoothstep(.469-min(.442,pixel),.531+min(.442,pixel),home);
    turning=smoothstep(.378-min(.359,pixel),.622+min(.359,pixel),turning);
    float clay=home*(1.-lime);
    float mottling=1.,fired=.0;
    if(near>.001){
      mat2 frame=p.x<0.?mat2(.9063,.4226,-.4226,.9063):mat2(.9397,.3420,-.3420,.9397);
      vec2 tx=frame*p;
      bool small=clay>.49;
      vec2 pitch=small?vec2(.294,.143):lime>.5?vec2(.974,.448):vec2(.686,.354);
      vec2 tile=tx/pitch;
      tile.x+=mod(floor(tile.y),2.)*.5;
      float swatch=pavingKey(floor(tile))-.5;
      vec2 line=abs(fract(tile+.5)-.5)*pitch;
      vec2 size=max(.53*max(abs(frame*dx),abs(frame*dy)),vec2(.00031));
      float seen=near*(small?1.-smoothstep(.01,.067,pixel):1.);
      float grout=max(groove(line.x,.0043,size.x),groove(line.y,.0037,size.y));
      float chips=(pavingKey(floor(p*98.))-.5)*(1.-smoothstep(.001,.009,pixel));
      mottling+=seen*((small?.472:.268)*swatch+.153*chips-.533*grout);
      fired=seen*swatch;
      vec2 arris=sign(.5-fract(tile))*vec2(groove(line.x-.007,.003,size.x),groove(line.y-.006,.003,size.y));
      bump-=seen*.179*(arris*frame);
    }
    float strip=1.-smoothstep(-.386-edgeWidth,-.386+edgeWidth,edge);
    float joint=groove(edge+.346,.0063,edgeWidth);
    float channel=groove(edge+.169,.052,edgeWidth);
    float stain=1.-smoothstep(.038,.251+edgeWidth,abs(edge+.169));
    vec3 aggregate=mix(vec3(.248,.245,.225),vec3(.398,.222,.143)+fired*vec3(.028,-.061,-.037),home);
    aggregate=mix(aggregate,vec3(.526,.472,.391),lime);
    vec3 surround=mix(vec3(.485,.443,.352),vec3(.315,.292,.246),lime);
    aggregate=mix(surround,aggregate,strip);
    // Dark laid headers separate the pale promenade from terracotta.
    // The register encodes the surveyed main run across each apron.
    float header=groove(central-.419,.061,.031+.631*pixel);
    aggregate*=1.-.411*header;
    float litter=smoothstep(.477,.696,ripple+grain*.436);
    float lineCut=groove(edge+.044,.009,edgeWidth);
    float grime=1.-.43*joint-.113*stain-(.083+.153*litter)*damp-.232*lineCut;
    vec3 quartz=aggregate*sunDry*mottling*(1.+grain*.79+pepper)*grime;
    if(channel>.003){
      float tangent=abs(slope.x)>abs(slope.y)?p.y:p.x;
      float bar=abs(fract(tangent/.044)-.5)*.044;
      float opening=mix(.5,1.-smoothstep(.011-pixel,.011+pixel,bar),1.-smoothstep(.004,.019,pixel));
      float rail=groove(abs(edge+.169)-.043,.008,edgeWidth);
      vec3 iron=vec3(.012,.013,.014)+vec3(.125,.11,.087)*max(opening,rail);
      quartz=mix(quartz,iron,channel);
    }
    if(turning>.001){
      float loam=pixel<.015?(pavingMist(p*74.)-.5)*(1.-smoothstep(.003,.015,pixel)):.0;
      float earth=.831+1.131*grain+.579*pepper+.204*ripple+.318*loam;
      vec3 path=mix(vec3(.241,.167,.105),vec3(.482,.392,.252),stains*.914);
      path*=1.-.174*stain-.383*groove(edge+.075,.048,edgeWidth)-.107*damp;
      quartz=mix(quartz,path*sunDry*earth,turning);
    }
    float cleared=clamp(weights.z*(.623+.694*ripple+grain*.383),0.,1.);
    quartz*=mix(vec3(.848,.868,.823),vec3(1.151,1.149,1.118),cleared);
    bump*=1.-.43*cleared;
    vec3 gradient=vec3(bump.x*up.y,-bump.x*up.x,bump.y);
    vec3 face=normalize(normalize(vN)+gradient);
    float rough=mix(.773-.112*lime-.081*cleared+.055*(ripple-.5),.847,turning);
    rough=clamp(rough-.209*film,.341,.91);
    float reflected;
    vec3 bounce=stoneReturn(face,up,sun,sky,direct,rough,reflected);
    float cover=material*fade;
    radiance+=bounce*cover;
    soil=mix(soil,quartz*(1.-reflected)*(1.-.221*film),cover);
    normal=normalize(mix(normal,face,cover));
    float moss=1.-smoothstep(-.17,.67+pixel,edge);
    soil*=1.-moss*(1.-material)*.136;
  }
  if(soilLine<pixel+.39){
    float ruffle=soilLine+(ripple-.46)*.129;
    if(weights.w>.001){
      // Grass takes over the horizontal berms and runs a little farther
      // into the joints on the flatter parts of the bank. Coarse stripes
      // follow the fall line, from the upper drains down to the steps.
      vec3 baseN=normalize(vN);
      float flatter=smoothstep(.815,.996,dot(baseN,up));
      vec2 chain=mat2(.70710678,-.70710678,.70710678,.70710678)*p;
      float water=pavingMist(chain*vec2(.336,.103)+vec2(.29,.87));
      float age=pavingMist(p*.314);
      float wash=mix(water,ripple,.382);
      float turf=(age-.5)*1.827+(stains-.38)*2.172+(ripple-.44)*.84;
      // Thin strips of fine dry fill accumulate in the hollows, with
      // renewed courses still visible on the vertical drainage line.
      float crest=max(.085-edge,ruffle+.237+turf*.923+flatter*1.126);
      float moss=smoothstep(.548,.874,.342*age+.358*water+.3*stains+.204*flatter);
      float open=1.-smoothstep(-pixel-.439,pixel+.191,crest);
      float fill=fade*weights.w*open;
      vec3 face;
      float occlusion,dent;
      vec3 stones=pitchedStone(p,dx,dy,up,sun,pixel,face,occlusion,dent);
      stones*=.939+.277*grain+.216*pepper+.452*(wash-.566);
      vec3 cover=vec3(.083,.101,.038)*(.557+.476*age+.44*wash);
      stones=mix(stones,cover,.679*moss);
      float dry=smoothstep(.189,.914,age+.213*flatter-.21*wash);
      vec3 leaf=mix(vec3(.753,.831,.71),vec3(1.238,1.107,.871),dry);
      float fringe=fade*weights.w*(1.-smoothstep(-.877,.307+.051*pixel,ruffle-.37*(wash-.5)))*smoothstep(.05,.613,edge);
      soil*=mix(vec3(1.),leaf*(.793+.402*ripple+.602*grain),fringe);
      float reflected;
      direct*=mix(1.,occlusion,fill);
      float rough=.827-.018*(1.-dent)-.171*uWet;
      vec3 bounce=stoneReturn(face,up,sun,sky,direct,rough,reflected);
      soil=mix(soil,stones*(1.-reflected)*(1.-.24*uWet),fill);
      normal=normalize(mix(normal,face,fill));
      radiance+=bounce*fill;
      if(weights.w>.499)return;
    }
    float bark=near>.001?mix(.5,pavingMist(p*7.92),near):.5;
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
  const read={value:0},stone=pitchMap();
  const street=ground.receiveLeases;
  const insert=(mat,original,add)=>{
    if(!mat.fragmentShader.includes(original))throw Error('Missing river ground anchor');
    mat.uniforms.uStrand=uniform;
    mat.uniforms.uBasin=read;
    mat.uniforms.uPitch=stone.base;
    mat.fragmentShader=mat.fragmentShader.replace('void main(){',datum+'\nvoid main(){').replace(original,original+'\n'+add);
    mat.needsUpdate=true;
  };
  ground.receiveLeases=mat=>{
    street(mat);
    const early='if(core<-.388-aa&&max(shade,pool)<.0001)discard;';
    const join='vec3 scatter=vec3(.0);';
    if(!mat.fragmentShader.includes(early)||!mat.fragmentShader.includes(join))return;
    mat.uniforms.uStrand=uniform;
    mat.uniforms.uBasin=read;
    mat.fragmentShader=mat.fragmentShader
      .replace('void main(){',transfer+'\nvoid main(){')
      .replace('groundReturn(ambient,estateDay,light);','$&\n  bankRadiance(loc,dx,dy,dist,estateDay,ambient);')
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
      `float held=bankRadiance(loc,dFdx(loc),dFdy(loc),dist,estateDay,sky);
  strandFloor(loc,dFdx(loc),dFdy(loc),dist,orientation,incident,base,sky,light,norm,footLamp,held);`);
  }
  return {stone,basin:read,memory:tables.memory+3,max:tables.max,refs:tables.refs,count:tables.count,shadows:tables.shadows,pack(data,base){
    const start=(base+3)&~3;
    const end=tables.pack(data,start);
    uniform.value.set(start,end);
  }};
}
