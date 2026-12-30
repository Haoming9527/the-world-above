import {C,L,smooth} from '../base/space.js';

const bearings=Array.from({length:63},(_,i)=>[Math.cos(i*Math.PI/63),Math.sin(i*Math.PI/63)]);


// Patches of ripe cereal are warm and absorb strongly in the blue.
// Freshly broken soil has a similar red channel, but a weaker green.
// The two signals use different parts of the spectrum and taper back
// to grass at the field edge. See scripts/ways/harvest.py.
export function phenology(r,g,b){
  const straw=smooth(-12,9,r-g)*smooth(91,132,r)*smooth(22,39,g-b);
  const earth=smooth(4,20,r-g)*(1.-smooth(20,42,g-b));
  return straw-earth*(1.-straw);
}

export function cropBearing(code){
  return code>=128&&code!==191&&code<255?bearings[code&63]:null;
}

// The mechanical headland follows a plot boundary. The parcel code is
// discrete. Interpolate coverage with neighbours, never the direction.
export function trackWear(s,z,read){
  const x=(s/C+.5)*2048,y=(z/L+.5)*2048;
  if(x<1||x>=2047||y<1||y>=2047)return 0;
  const code=read(Math.floor(x),Math.floor(y));
  if(code<128||code===191||code>=255)return 0;
  const [cx,cy]=bearings[code&63];
  const across=s*cx+z*cy,along=z*cx-s*cy;
  const tracing=across+.139*Math.sin(along*.031+code)+.062*Math.sin(along*.119);
  const width=code>=192?24:18;
  const fromCentre=tracing-width*Math.round(tracing/width);
  const tyre=Math.abs(Math.abs(fromCentre)-.836);
  if(tyre>=.265)return 0;
  const i=Math.floor(x-.5),j=Math.floor(y-.5),u=x-.5-i,v=y-.5-j;
  const north=(read(i,j)===code?1-u:0)+(read(i+1,j)===code?u:0);
  const south=(read(i,j+1)===code?1-u:0)+(read(i+1,j+1)===code?u:0);
  const edge=north+(south-north)*v;
  return smooth(.48,.98,edge)*(1.-smooth(.133,.265,tyre));
}

// A local patch covers roughly a square kilometre at a cost of 64 KiB.
// The first vegetation query in a remote district moves that patch.
// Keep a margin around each look-up for neighbouring coverage samples.
export function fieldAccess(map){
  let x0=-3000,y0=-3000,patch=null,context;
  let ripe=null;
  // Adjacent seeds often sample the same four survey pixels. Cache
  // full-precision coverage for 16 rows without keeping another chart.
  const keys=new Int16Array(2048),growth=new Float64Array(keys.length);
  function value(k,code){
    if(patch[4*k+3]!==code)return 0;
    const slot=k&2047;
    if(keys[slot]!==k){
      keys[slot]=k;
      growth[slot]=phenology(patch[4*k],patch[4*k+1],patch[4*k+2]);
    }
    return growth[slot];
  }
  const read=(i,j)=>patch[4*((i-x0)+(j-y0)*128)+3];
  function find(x,y){
    if(x<1||x>=2047||y<1||y>=2047)return 0;
    if(!patch||x<=x0||x>=x0+127||y<=y0||y>=y0+127){
      const image=map.image;
      if(!image||image.width!==2048||image.height!==2048)return 0;
      if(!context){
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=128;
        context=canvas.getContext('2d',{willReadFrequently:true});
        if(!context)return 0;
        context.globalCompositeOperation='copy';
      }
      x0=Math.max(0,Math.min(1920,x-64));y0=Math.max(0,Math.min(1920,y-64));
      context.drawImage(image,x0,y0,128,128,0,0,128,128);
      ripe=null;
      keys.fill(-1);
      patch=context.getImageData(0,0,128,128).data;
    }
    return 1;
  }
  function parcel(s,z,out){
    const u=(s/C+.5)*2048,v=(z/L+.5)*2048;
    const x=Math.floor(u),y=Math.floor(v);
    if(!find(x,y))return 0;
    const code=read(x,y);
    const bearing=cropBearing(code);
    if(!bearing)return 0;
    const i=Math.floor(u-.5),j=Math.floor(v-.5);
    const a=u-.5-i,b=v-.5-j;
    // Keep directions discrete even when two plots meet. Filter only
    // the species coverage and decline gently near the headland.
    out[0]=bearing[0];out[1]=bearing[1];out[2]=code;
    const k=(i-x0)+(j-y0)*128;
    return (1.-b)*((1.-a)*value(k,code)+a*value(k+1,code))+b*((1.-a)*value(k+128,code)+a*value(k+129,code));
  }
  function wear(s,z){
    const x=Math.floor((s/C+.5)*2048),y=Math.floor((z/L+.5)*2048);
    return find(x,y)?trackWear(s,z,read):0;
  }
  // Skip the outer eight-metre grid in districts with no grain.
  // This summed-area table follows the same movable 128 texel window.
  // It is a conservative query, allowing both filter neighbours.
  wear.fertile=(s,z,radius)=>{
    const x=Math.floor((s/C+.5)*2048);
    const y=Math.floor((z/L+.5)*2048);
    const dx=1+Math.ceil(radius*2048/C),dy=1+Math.ceil(radius*2048/L);
    if(!find(x,y))return true;
    const a=x-x0-dx,b=y-y0-dy,c=x-x0+dx+1,d=y-y0+dy+1;
    if(a<0||b<0||c>128||d>128)return true;
    if(!ripe){
      ripe=new Uint16Array(129*129);
      for(let j=0;j<128;j++){
        let run=0;
        for(let i=0;i<128;i++){
          const k=(j*128+i)*4;
          if(cropBearing(patch[k+3])&&phenology(patch[k],patch[k+1],patch[k+2])>.01)run++;
          ripe[(j+1)*129+i+1]=run+ripe[j*129+i+1];
        }
      }
    }
    return ripe[d*129+c]+ripe[b*129+a]>ripe[d*129+a]+ripe[b*129+c];
  };
  wear.parcel=parcel;
  return wear;

}


export const cropsGLSL=/*glsl*/`
float plotCode(ivec2 uv){
  return floor(texelFetch(uLand,clamp(uv,ivec2(0),ivec2(2047)),0).a*255.+.5);
}
float plotCoverage(vec2 uv,float angle){
  vec2 p=uv*2048.-.5;
  vec2 f=fract(p);
  ivec2 at=ivec2(floor(p));
  vec4 c=vec4(plotCode(at),plotCode(at+ivec2(1,0)),plotCode(at+ivec2(0,1)),plotCode(at+ivec2(1)));
  vec4 match=1.-step(vec4(.5),abs(c-angle));
  return mix(mix(match.x,match.y,f.x),mix(match.z,match.w,f.x),f.y);
}

// Integrate a stripe against a compact window whose support follows
// the pixel footprint. The difference of CDFs preserves its area even
// when both edges fall in one pixel. Crossfade to the period mean
// before adjacent bands alias or either edge reaches the next repeat.
float pressBand(float x,float r,float support){
  return smoothstep(-support,support,x+r)-smoothstep(-support,support,x-r);
}
float pressPair(float pass,float halfWidth,float pixel,float span){
  float support=.839*min(pixel,.44*span);
  float attenuation=smoothstep(.257,.463,pixel/span);
  float a=pressBand(pass-.836,halfWidth,support)+pressBand(pass+.836,halfWidth,support);
  return mix(a,4.*halfWidth/span,attenuation);
}

vec3 cultivated(vec2 p,vec2 uv,vec3 atlas,vec3 base,vec3 cover,float d,float y,vec3 up,inout vec3 normal,inout float earsHeight){
  // Retain measured colour through the field transitions. A shallow,
  // metre-scale variation in soil moisture breaks up broad mown areas.
  float view=1.-smoothstep(940.,1680.,d);
  float grade=dot(normal,up);
  float slope=smoothstep(.64,.82,grade)*smoothstep(-2.36,-.44,y);
  float wood=smoothstep(.11,.77,cover.g);
  float useful=slope*view*(1.-.76*wood);
  mat2 turn=mat2(.828,.561,-.561,.828);
  vec2 raw=turn*p;
  vec2 ddx=dFdx(p),ddy=dFdy(p);
  vec2 dx=turn*ddx,dy=turn*ddy;
  if(slope<.001)return base;
  float code=textureSize(uLand,0).x==2048?plotCode(ivec2(uv*2048.)):255.;
  bool rows=code!=191.&&code<254.5;
  // Weathering enters at 14 m. Closer than that only the wheel tracks
  // and planted rows can change the microtexture or the soil normal.
  if(!rows&&d<=14.)return base;
  if(!rows&&useful<.001)return base;
  float dry=clamp((atlas.r-atlas.g+.034)*9.1,.0,1.);
  vec3 dryBits=vec3(.09);
  vec2 weather=vec2(0.);
  if(useful>.001){
    vec2 cell=floor(raw/14.);
    vec2 f=fract(raw/14.);
    f=f*f*(3.-2.*f);
    weather=mix(mix(fieldOffset(cell),fieldOffset(cell+vec2(1.,0.)),f.x),
                     mix(fieldOffset(cell+vec2(0.,1.)),fieldOffset(cell+vec2(1.)),f.x),f.y)-.5;
    vec2 scatter=raw+vec2(sin(raw.y*.43),cos(raw.x*.47))*.34+weather*2.7;
    vec2 strip=scatter*vec2(.127,.194);
    dryBits=textureGrad(t_bank,strip,dx*vec2(.127,.194),dy*vec2(.127,.194)).rgb;
    float stain=(dryBits.g-.09)*2.7+.209*weather.x+.109*weather.y;
    #ifndef BASE_MAP_ONLY
      vec3 young=textureGrad(t_meadow,(turn*scatter+weather*6.)/17.,turn*dx/17.,turn*dy/17.).rgb;
      stain+=(young.g-.181)*1.37;
      vec3 broad=textureLod(uLand,uv,.35).rgb;
      vec3 detail=clamp((atlas-broad)*.171,vec3(-.019),vec3(.019));
      base+=detail*useful*smoothstep(104.,307.,d);
    #endif
    float response=1.+clamp(stain,-.50,.66)*mix(1.,.68,dry);
    base*=mix(1.,response,useful*smoothstep(14.,98.,d));
  }
  // Alpha 255 marks other surfaces, 191 rock and gravel. Each remaining
  // code is a bearing across a field in increments of pi / 63. The two
  // sets distinguish observed rows from the long-axis estimate.
  float straw=0.;
  float bare=0.;
  if(rows&&d<608.){
    // Same pigments as the planting query. Linear texture sampling holds
    // the transition together where two generations of the crop meet.
    vec3 b=textureLod(uLand,uv,0.).rgb;
    vec3 c=(1.055*pow(max(b,vec3(.0032)),vec3(1./2.4))-.055)*255.;
    float leaf=c.g-c.b;
    float maturity=1.-smoothstep(258.,608.,d);
    straw=maturity*smoothstep(-12.,9.,c.r-c.g)*smoothstep(91.,132.,c.r)*smoothstep(22.,39.,leaf);
    bare=maturity*smoothstep(4.,20.,c.r-c.g)*(1.-smoothstep(20.,42.,leaf))*(1.-straw);
  }
  if(!rows)return base;
  float coverage=plotCoverage(uv,code);
  float parcel=smoothstep(.48,.98,coverage)*slope*(1.-.76*wood);
  // The heads and stalks close overhead. At their base the sun reaches
  // damp earth, or stubble and loose soil on the newly broken fields.
  vec3 root=vec3(.112,.075,.039);
  vec3 clay=clamp(dryBits/vec3(.116,.09,.058),vec3(.22),vec3(1.88));
  if(straw>.001){
    vec3 sight=(cameraPosition-vP)/max(.01,d);
    float elevation=max(0.,dot(up,sight));
    vec3 source=dirLight(vP);
    float sun=max(0.,dot(up,source));
    float back=max(0.,dot(-source,sight));
    float upright=smoothstep(.17,.97,elevation);
    float floorWeight=(1.-smoothstep(3.2,16.,d))*(1.-smoothstep(1.86,4.7,elevation*d));
    // Unresolved cereal has more exposed heads near the zenith.
    // Grazing views see into the self-shadowed lower blades.
    earsHeight=.787*(1.-floorWeight)*straw*parcel;
    float returnLight=.457+.049*upright+.103*(1.-sun)+.162*back*back;
    float phase=dot(vP,vec3(.681,.413,.579));
    float gust=.304+.252*sin(phase*.62-1.612*uTime)+.316*sin(phase*1.32-2.19*uTime);
    vec2 nod=raw-vec2(.085,.068)*gust;
    float pixel=max(length(ddx),length(ddy));
    float down=1.-smoothstep(.09,.42,pixel);
    vec2 floret=alluvium(nod*7.17);
    vec2 sheaf=alluvium(nod*1.49);
    float grain=(floret.x+.47*floret.y)*down*.411+sheaf.x*.13;
    float shift=(gust-.304)*.118*(1.-smoothstep(.53,1.6,pixel));
    vec3 ears=atlas*clamp(returnLight+grain+shift,.29,1.47);
    ears*=mix(vec3(1.),clay,.195)*mix(vec3(.976,1.,1.22),vec3(1.),back*back);
    base=mix(base,mix(ears,root*clay,.88*floorWeight),parcel*straw);
  }
  base=mix(base,atlas*mix(vec3(1.),clay,.71),parcel*bare);
  float angle=mod(code,64.)*(3.14159265/63.);
  vec2 axis=vec2(cos(angle),sin(angle));
  vec2 footprints=vec2(dot(ddx,axis),dot(ddy,axis));
  float w=max(.006,length(footprints));
  float crossM=dot(p,axis);
  float alongM=dot(p,vec2(-axis.y,axis.x));
  float measured=step(191.5,code);
  float width=mix(18.,24.,measured);
  float tracing=crossM+.139*sin(alongM*.031+code)+.062*sin(alongM*.119);
  float offset=(fract(tracing/width+.5)-.5)*width;
  float pass=abs(offset);
  float wheel=.159+clamp((dryBits.g-.09)*.41,-.066,.067)*view;
  float tyre=pressPair(pass,wheel,w,width);
  float bent=pressPair(pass,wheel+.212,w,width);
  float swath=sin(tracing/width*3.*6.2831853);
  swath=smoothstep(-.21-w*.31,.21+w*.31,swath)*2.-1.;
  swath*=1.-smoothstep(.044,.16,w/width);
  float period=width/6.;
  float seam=pressBand(abs(fract(tracing/period+.5)-.5)*period,.095,.839*min(w,.45*period));
  seam=mix(seam,.19/period,smoothstep(.257,.463,w/period));
  float drill=cos((tracing*6.-.242)*6.2831853);
  float fine=drill*(1.-smoothstep(.02,.08,w));
  float exposure=smoothstep(.046,.258,atlas.g);
  float weight=mix(.39,.83,measured)+.13*exposure;
  float pigment=(.062*swath-.136*seam+.078*fine)*weight;
  base*=1.+pigment*parcel;
  if(d<48.&&abs(pass-.836)<.48){
    float q=(pass-.836)/wheel;
    float rut=.139*q*exp(-q*q)*sign(offset);
    vec3 crossSlope=axis.x*vec3(up.y,-up.x,0.)+vec3(0.,0.,axis.y);
    normal=normalize(normal-crossSlope*(rut*parcel*(1.-smoothstep(21.,48.,d))));
  }
  // Stems lean into the pass along either tyre and shade the wheel rut.
  float standing=.48+.48*measured-.27*dry;
  float laid=max(0.,bent-tyre);
  earsHeight*=1.-tyre-.4*laid;
  float sprayer=.42+.16*standing+.091*weather.x;
  float ground=.251+.184*standing+.19*weather.x+.69*(.09-dryBits.g);
  float depth=tyre*mix(ground,sprayer,smoothstep(.039,.81,w))+laid*.198*standing;
  // Beyond the last resolved row a sight line through the tyre channel
  // clears both shoulders only when the observer looks along the drill.
  // A transverse view resolves the compressed seed heads instead.
  if(straw>.001&&d>10.){
    vec3 observer=(cameraPosition-vP)/max(.01,d);
    vec3 U=vec3(up.y,-up.x,0.);
    float elevation=max(.016,dot(observer,normal));
    float projected=abs(dot(vec2(dot(U,observer),observer.z),axis))*.79/elevation;
    float closed=straw*parcel*smoothstep(10.,29.,d)*smoothstep(.19,.82,projected);
    depth*=1.-.69*closed;
  }
  vec3 mud=min(.71*base,vec3(.082,.051,.035));
  return (1.-depth*parcel)*base+tyre*parcel*.134*mud;
}
`;

