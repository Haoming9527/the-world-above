import {nativeTextures} from '../base/images.js';
import * as T from 'three';
import { airGLSL } from '../land/haze.js';
import { cloudShadowGLSL } from '../clouds/index.js';
import { shadowGLSL } from '../light/blocks.js';
import { localSolar,slide } from './solar.js';

const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
${slide}
uniform float fNumber;
attribute vec3 pigment;
varying vec3 vHullNormal;
attribute vec4 coat;
attribute vec4 bounce;
varying vec3 vHull;
varying vec3 vPoint;
varying vec3 vNormalWorld;
varying vec3 vBase;
varying vec4 vCoat;
varying vec4 vTransfer;
varying vec2 vLetter;
void main(){
  float folding=fNumber<.5?fStep:1.57079633;
  vHull=doorPosition(position,fNumber<.5?fDoor:0.,folding);
  vHullNormal=leaf==2.?rotateStep(normal,folding):normal;
  vPoint=(modelMatrix*vec4(vHull,1.)).xyz;
  vNormalWorld=mat3(modelMatrix)*vHullNormal;
  vBase=pigment*pigment;
  vCoat=coat;
  vTransfer=bounce;
  vLetter=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vHull,1.);
  #include <logdepthbuf_vertex>
}
`;

const fragment=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
${cloudShadowGLSL}
${shadowGLSL}
${localSolar}
uniform samplerCube uMews;
uniform vec3 uMewsCenter;
uniform float uMewsWeight;
uniform sampler2D fLand;
uniform sampler2D fFinish;
uniform sampler2D fLetters;
uniform vec3 fAccent;
uniform vec3 fStripe;
uniform vec2 fNames;
uniform vec3 fRoom;
varying vec3 vHull;
varying vec3 vPoint;
varying vec3 vNormalWorld;
varying vec3 vBase;
varying vec4 vCoat;
varying vec4 vTransfer;
varying vec2 vLetter;

float fifth(float a){return a*a*a*a*a;}
vec3 fresnel(vec3 f0,float c){return f0+(1.-f0)*fifth(1.-clamp(c,0.,1.));}

// Intersection of a reflected ray with the actual cylinder and end caps.
// Blur the survey in proportion to the angular width of the specular lobe.
// Below the local horizon the source of fill is the water surface.
vec3 surroundings(vec3 p,vec3 ray,vec3 up,float rough){
  vec2 origin=p.xy-vec2(0.,worldR);
  float a=max(.000001,dot(ray.xy,ray.xy)),b=dot(origin,ray.xy);
  float disc=b*b-a*(dot(origin,origin)-worldR*worldR);
  float wall=max(60.,(-b+sqrt(max(0.,disc)))/a);
  float cap=(worldL*.5-sign(ray.z)*p.z)/max(abs(ray.z),.000001);
  vec3 point=p+ray*min(wall,cap);
  vec2 uv=.5+vec2(atan(point.x,worldR-point.y)/(2.*hPi),point.z/worldL);
  vec3 base=textureLod(fLand,uv,clamp(rough*6.5,.31,7.)).rgb;
  float nl=max(0.,dot(groundUp(point),dirLight(point)));
  vec3 reflected=base*(uSkylight*.84+uFlux*nl/hPi);
  reflected=mix(reflected,uSkylight*.45,smoothstep(cap-6.,cap+6.,wall));
  reflected=lightThroughAir(reflected,point);
  float pitch=dot(ray,up);
  reflected+=uFlux*(.065*pow(max(0.,dot(ray,dirLight(p))),112.));
  float near=uMewsWeight*(1.-smoothstep(7.,36.,distance(p,uMewsCenter)));
  if(near>.002){
    vec3 rayLocal=normalize(ray+(p-uMewsCenter)*(.017*(1.-smoothstep(.05,.67,pitch))));
    vec3 local=textureLod(uMews,rayLocal,rough*(3.3+2.7*rough)).rgb;
    reflected=mix(reflected,local,near);
  }
  vec3 water=vec3(.043,.092,.1)*(uSkylight+uFlux*(.25*max(0.,dot(up,dirLight(p)))));
  water+=uAir*(.026+.13*fifth(1.-max(0.,-pitch)));
  return mix(water,reflected,smoothstep(-.17-.39*rough,.055+.27*rough,pitch));
}

vec3 directSpecular(vec3 n,vec3 v,vec3 sun,vec3 f0,float rough){
  float nl=max(.0,dot(n,sun));
  if(nl<=0.)return vec3(0.);
  float nv=max(.001,dot(n,v));
  vec3 h=normalize(v+sun);
  float nh=clamp(dot(n,h),.0,1.);
  float alpha=rough*rough,a2=alpha*alpha+.000006;
  float denom=nh*nh*(a2-1.)+1.;
  float D=a2/(hPi*denom*denom);
  float k=nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2);
  return min(vec3(128.),fresnel(f0,dot(v,h))*(D*.5*nl/max(.00001,k)));
}

// Metric bump via surface gradients. Perspective minification is handled by
// the mip chain, including where the rubbing strake turns around the bow.
vec3 grainNormal(vec3 p,vec3 n,float h){
  vec3 x=dFdx(p),y=dFdy(p),r1=cross(y,n),r2=cross(n,x);
  float den=dot(x,r1);
  vec3 g=(r1*dFdx(h)+r2*dFdy(h))*sign(den)/max(.00000001,abs(den));
  return normalize(n-clamp(g,vec3(-.32),vec3(.32)));
}

void main(){
  #include <logdepthbuf_fragment>
  vec3 normal=normalize(vNormalWorld);
  if(!gl_FrontFacing)normal=-normal;
  vec3 up=groundUp(vPoint);
  vec3 sun=dirLight(vPoint);
  vec3 view=normalize(cameraPosition-vPoint);
  float dist=length(cameraPosition-vPoint);
  vec3 col=vBase;
  float rough=vCoat.x,metal=vCoat.y;
  int finish=int(floor(vCoat.z*255.+.5));
  float ao=vCoat.w;
  vec3 p=vHull;
  float height=0.;
  float lit=.0;
  float residue=.0;
  float skyFactor=dot(normal,up)*.34+.64;
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  // Derivatives need all four lanes, including across the wet belt.
  float spread=min(.285,.42*fwidth(p.y));
  if(finish==1)col=fAccent;
  if(finish==2)col=fStripe;
  if(finish==10)lit=.084+1.32*uNight;
  if(finish==11)lit=.563+4.23*uNight;
  if(finish==12)lit=.14+2.*uNight;
  if(finish==13||finish==14){
    vec2 coords=vLetter;
    int row=int(coords.y*16.);
    if(row==1)coords.y+=(fNames.x-1.)*.0625;
    if(row==3)coords.y+=(fNames.y-3.)*.0625;
    float mask=texture2D(fLetters,coords).r;
    if(finish==14){
      if(coords.x>0.&&coords.x<1.)col*=1.-mask*vec3(.98,.925,.929);
    }else if(row<=1){
      col=mix(fAccent,col,mask);
    }else if(mask<.42)discard;
  }
  vec2 wash=vec2(0.);
  if(dist<128.){
    // Directional fields are mapped with respect to the hull, so the
    // annual rings, scuffs and spray marks travel with a moving vessel.
    vec2 st=vec2(p.x+p.z*.329,p.y-p.z*.796)*.755;
    vec3 weather=texture2D(fFinish,st).rgb-.5;
    float scale=1.-smoothstep(65.,128.,dist);
    float d=weather.r*scale;
    wash=weather.rb*scale;
    rough+=d*.135;
    col*=1.+.091*d;
    height=d*.000105;
    if(finish==3){
      float rub=texture2D(fFinish,p.xy*vec2(.62,1.11)).b;
      float mark=smoothstep(.57,.918,rub);
      col+=vec3(.055,.05,.041)*mark*scale;
      rough+=.11*weather.b;
      height+=weather.b*.000367;
    }
    if(finish==4||finish==5){
      bool deck=finish==5;
      float strip=p.z/.116;
      float seed=fract(sin(floor(strip)*29.331)*9372.171);
      bool transverse=abs(p.z)<2.76&&(p.x>9.985||p.x< -11.05||abs(p.z)<1.92);
      vec2 rail=transverse?vec2(p.z*.382,p.y*1.39+.512*p.x):vec2(p.x*.382,p.y*1.39+.512*p.z);
      vec2 uv=deck?vec2(p.x*.329+seed*.593,p.z*1.284-seed):rail;
      vec3 grain=textureLod(fFinish,uv,max(.0,log2(max(.0001,footprint)*524.))).rgb-.5;
      col*=vec3(1.)+grain.g*vec3(.46,.61,.78);
      rough+=grain.g*.11;
      height+=grain.g*.000217;
      if(deck){
        vec2 size=vec2(3.73,.116);
        vec2 plank=vec2(p.x/size.x+seed,strip);
        vec2 edge=(.5-abs(fract(plank)-.5))*size;
        float caulk=min(edge.x,edge.y);
        float fade=1.-smoothstep(.026,.089,footprint);
        float seam=(1.-smoothstep(.0015,.00231+min(.012,.5*footprint),caulk))*fade;
        col*=1.+(seed-.5)*.224*fade;
        col=mix(col,vec3(.017,.014,.01),seam);
        height-=.00146*seam;
        vec2 fastener=abs(edge-vec2(.028,.022));
        float screw=(1.-smoothstep(.002,.003+footprint*.5,length(fastener)))*fade;
        col=mix(col,vec3(.099,.092,.074),screw);
        height-=screw*.000463;
      }
    }
    if(finish==6||finish==7){
      float fibre=texture2D(fFinish,vec2(p.z+p.x*.783,p.y+.383*p.x)*1.292).r-.5;
      height+=fibre*.000267;
      col*=1.+fibre*.158;
    }
    if(finish==15){
      // Rolled non-skid tread on the service deck, disappearing into the
      // roughness lobe once individual ribs fall below a pixel.
      vec2 q=(p.xz+vec2(.018,.007))/vec2(.043,.024);
      vec2 f=fract(q)-.5;
      float signRow=1.-2.*mod(floor(q.x)+floor(q.y),2.);
      float tread=(1.-smoothstep(.07,.156,abs(f.y+signRow*f.x*.64)))*
        (1.-smoothstep(.276,.393,abs(f.x)))*(1.-smoothstep(.002,.011,footprint));
      height+=.00091*tread;
      rough-=.158*tread;
      col*=.942+.165*tread;
    }
    if(finish==8){
      float run=texture2D(fFinish,vec2(p.y*.29,(p.x+p.z)*.871)).g;
      float rim=1.-smoothstep(.016,.253,abs(p.y-1.573));
      residue=smoothstep(.534,.781,run)*(.079+.221*rim);
      height*=.105;
      height+=residue*.000083;
      rough=clamp(rough+residue*.32,.066,.182);
    }
    if(fRoom.z<.5&&p.y<1.77){
      // Abrasion runs lengthwise along the tug's fender and the feet of
      // the handrails. Water dripping through the ports leaves vertical runs.
      float band=1.-smoothstep(.059,.29,abs(p.y-.783));
      float drip=texture2D(fFinish,vec2(p.y*.367,p.x*1.185)).g;
      float mark=texture2D(fFinish,p.xy*vec2(.571,1.416)).b;
      float stain=(.591*smoothstep(.564,.78,drip)+.49*smoothstep(.621,.915,mark));
      col*=1.-stain*(.45*band+.157)*scale;
      if(finish==3)col+=stain*vec3(.039,.031,.024);
      rough+=.134*stain;
    }
  }
  if(p.y<.67){
    // Keep the broad damp paint response as the pits and streaks merge
    // at distance. Filter the waterline by its vertical pixel footprint.
    float wet=1.-smoothstep(.01-spread,.167+spread,p.y+wash.x*.079);
    float belt=1.-smoothstep(.029-spread,.225+spread,abs(p.y-.078+wash.y*.122));
    col*=mix(vec3(1.),vec3(.63,.739,.52),belt);
    col*=1.-wet*.29;
    rough=mix(rough,.164,wet);
    height+=belt*wash.y*.000861;
  }
  vec3 n=grainNormal(vPoint,normal,height);
  vec3 dx=dFdx(normal),dy=dFdy(normal);
  float variance=min(.212,.14*(dot(dx,dx)+dot(dy,dy)));
  rough=clamp(pow(pow(max(.035,rough),4.)+variance,.25),.062,.996);
  float nl=max(0.,dot(n,sun));
  float nv=max(.001,dot(n,view));
  float visibility=0.;
  if(nl>.0001&&uDay>.005){
    visibility=cloudVisibility(vPoint,uAperture,uTime)*outsideShadow(vHull,vPoint,normal);
    visibility*=plateShadow(vHull,nl);
  }
  vec3 f0=mix(vec3(.038),col,metal);
  vec3 spec=directSpecular(n,view,sun,f0,rough)*(uFlux*visibility);
  vec3 F=fresnel(f0,nv);
  vec3 mirror=reflect(-view,n);
  vec3 env=uSkylight*(.338+.238*dot(mirror,up));
  if((metal>.08||rough<.674||nv<.34)&&dist<675.)env=surroundings(vPoint,mirror,up,rough);
  vec3 fill=uSkylight*(skyFactor*vTransfer.r)+uSkylight*vTransfer.gba;
  vec3 ambient=mix(uSkylight*.043,fill,.956);
  float bulkhead=min(p.x-fRoom.x,fRoom.y-p.x);
  float ceiling=min(fRoom.z-p.y,2.456-abs(p.z));
  float room=smoothstep(0.,.218,min(bulkhead,ceiling))*smoothstep(1.,1.104,p.y);
  ambient+=vec3(.223,.137,.075)*room*uNight*(.253+.747*vTransfer.r);
  vec3 diffuse=col*(1.-metal)*(1.-F)*(ambient*ao+uFlux*(nl*visibility/hPi));
  vec3 c=diffuse+spec+env*F*(ao*(.54+.46*vTransfer.r)*(1.-.67*rough))+col*lit;
  #ifdef LAMINATED
    float f=1.-(1.-F.x)*(1.-F.x)*.973;
    // Two dielectric faces and the interlayer transmit .90046 at normal
    // incidence. Separate clear bridge glass and grey passenger glazing.
    float base=vCoat.w<.99?1.-vCoat.w/.90046:.348;
    float absorb=base+residue*.32+.201*fifth(1.-nv);
    float alpha=f+absorb*(1.-f);
    vec3 colour=vCoat.w<.99?vBase*vec3(.119,.138,.145):vec3(.036,.092,.093);
    vec3 tint=colour*(uSkylight+.149*uFlux*nl*visibility);
    c=(spec+env*f+tint*absorb*(1.-f))/max(alpha,.01);
    gl_FragColor=vec4(lightThroughAir(c,vPoint),alpha);
  #else
    gl_FragColor=vec4(lightThroughAir(c,vPoint),1.);
  #endif
}
`;

export async function surface({rig,shadows,clouds,landMap,renderer,civic,detail}){
  const loader=nativeTextures();
  const [grain,letters]=await Promise.all(['finish','letters'].map(n=>loader.loadAsync('/flotilla/'+n+'.webp')));
  // Letter coverage is sampled exclusively from red.
  letters.format=T.RedFormat;
  for(const map of [grain,letters]){
    map.flipY=false;
    map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
    map.needsUpdate=true;
  }
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  const cache=new Map(),door={value:1},step={value:0};
  function material(glass,style){
    const key=glass?'glass '+style.name:style.name;
    if(!cache.has(key)){
      const mat=new T.ShaderMaterial({
        name:glass?'Reed Line · laminated glass':'Reed Line · '+key,
        uniforms:{...rig.uniforms,...shadows.uniforms,...clouds.shadowUniforms,...detail.uniforms,
          uMews:civic?.uMews||{value:null},uMewsWeight:civic?.uMewsWeight||{value:0},
          uMewsCenter:civic?.uMewsCenter||{value:new T.Vector3()},fNumber:{value:style.number},
          fDoor:door,fStep:step,fBounds:{value:new T.Vector3(style.length*.5,style.airDraft,style.beam*.5)},
          fLand:{value:landMap},fFinish:{value:grain},fLetters:{value:letters},
          fAccent:{value:new T.Color(style.color)},fStripe:{value:new T.Color(style.trim)},
          fNames:{value:new T.Vector2(style.nameRow||1,style.boardRow||3)},fRoom:{value:new T.Vector3(...(style.room||[0,0,0]))}},
        defines:glass?{LAMINATED:1}:{},
        vertexShader:vertex,fragmentShader:fragment,
        transparent:glass,depthWrite:!glass,side:glass?T.DoubleSide:T.FrontSide,toneMapped:false
      });
      mat.forceSinglePass=true;
      cache.set(key,mat);
    }
    return cache.get(key);
  }
  return {material,door,step,dispose(){grain.dispose();letters.dispose();for(const m of cache.values())m.dispose()}};
}
