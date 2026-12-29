import {data,width,height,rows} from './contact.js'
import * as T from 'three'
import {airGLSL} from '../land/haze.js'
import {shadowGLSL} from '../light/blocks.js'
import {localSunGLSL} from '../forest/ground.js'
import {cloudShadowGLSL} from '../clouds/index.js'
import {reliefShadow} from '../land/relief.js'
import {rng} from '../base/space.js'

// One repeating fibre field in G and the palmate venation in R. Map the
// ribs before the blade curls so they follow its folds without stretching.
export function tissue(){
  const n=192,data=new Uint8Array(n*n*2),random=rng(6183442)
  for(let i=0;i<n*n;i++)data[i*2+1]=random(0,256)
  function rib(x,z,theta,l,r,t,age){
    const count=Math.ceil(l*2),cs=Math.cos(theta),sn=Math.sin(theta)
    let j=Math.floor(random(3,8))
    for(let i=0;i<=count;i++){
      const q=i/count,c=q*l,w=r*(1-q*.59)
      const bend=Math.sin(q*4)*l*.032
      const a=x+c*cs+bend*sn,b=z+c*sn-bend*cs
      for(let v=Math.floor(b-2);v<=b+2;v++){
        for(let u=Math.floor(a-2);u<=a+2;u++){
          if(v<0||u<0||v>=n||u>=n)continue
          const id=(v*n+u)*2
          const alpha=Math.max(0,Math.min(1,w+.55-Math.hypot(u-a,v-b)))
          data[id]=Math.max(data[id],t*alpha)
        }
      }
      if(age&&i===j&&q<.91){
        const sign=random()<.5?1:-1
        const len=age===2?random(11,39)*(1-q*.4):random(2,8)
        rib(a,b,theta+random(.58,1.21)*sign,len,r*.49,t*.73,age-1)
        j+=Math.floor(random(6,14))
      }
    }
  }
  for(const k of [-11,-5,0,5,11]){
    rib(n*.237,n*.5,k*.1251,k===0?136:Math.abs(k)===11?75:112,1.14,255,2)
  }
  const map=new T.DataTexture(data,n,n,T.RGFormat)
  map.name='Vascular traces'
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.needsUpdate=true
  return map
}

const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uTime;
uniform float uForm;
uniform float uRange;
attribute vec3 dye;
varying vec3 vP;
varying vec3 vN;
varying vec3 vBase;
varying vec3 vFlat;
varying vec2 vT;
varying float vAmount;
void main(){
  vec3 centre=instanceMatrix[3].xyz;
  mat3 R=mat3(instanceMatrix);
  vec3 inv=vec3(dot(R[0],R[0]),dot(R[1],R[1]),dot(R[2],R[2]));
  vN=normalize(R*(normal/inv));
  vFlat=position;
  vec3 loc=position;
  if(uForm<1.5||uForm>9.5||(uForm>4.5&&uForm<7.5)){
    // Only free, lifted edges tremble. Vertices on the seat stay put.
    float wave=sin(centre.x*.43+centre.z*.29-1.91*uTime);
    float tremor=sin(centre.z*5.8-7.22*uTime+instanceColor.g*11.9);
    loc.y+=max(0.,loc.y-.0004)*(.039+.027*wave)*tremor;
  }
  vP=centre+R*loc;
  vT=uv;
  vBase=dye*instanceColor;
  vAmount=1.-smoothstep(uRange*.69,uRange,distance(cameraPosition,centre));
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  #include <logdepthbuf_vertex>
}`

const fragment=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
${shadowGLSL}
${localSunGLSL}
${cloudShadowGLSL}
${reliefShadow}
uniform float uForm;
uniform sampler2D uTissue;
varying vec3 vP;
varying vec3 vN;
varying vec3 vBase;
varying vec3 vFlat;
varying vec2 vT;
varying float vAmount;

void main(){
  #include <logdepthbuf_fragment>
  if(vAmount<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>vAmount)discard;
  vec3 n=normalize(vN);
  vec3 up=groundUp(vP),sun=dirLight(vP),eye=normalize(cameraPosition-vP);
  if(dot(n,eye)<0.)n=-n;
  vec2 geo=vec2(atan(vP.x,2560.-vP.y)*.159154943,vP.z/20480.)+.5;
  float light=solarAccess(geo,up,sun)*cloudVisibility(vP,uAperture,uTime);
  vec3 flux=uFlux*(light*localSunVisibility(vP,up));
  vec3 base=vBase;
  vec2 uv=(vFlat.xz+vFlat.y*vec2(-.42,.83));
  vec2 shift=fract(vec2(vBase.r*.381,vBase.b*.762));
  float grain=texture2D(uTissue,uv*13.4).g-.5;
  float mark=texture2D(uTissue,uv*2.21).g-.5;
  float bruiseField=texture2D(uTissue,uv*.552+shift*.14).g-.5;
  float transmission=.023,rough=.77;
  float shadow=.81+.19*smoothstep(.0003,.009,vFlat.y);
  if(uForm<1.5||uForm>9.5){
    float rib=cos(vT.y*(20.+9.2*vT.x)+2.37*vT.x+mark*1.23+grain*.7);
    float freckle=smoothstep(.323,.496,grain+.44*mark);
    float dry=smoothstep(.62,1.,abs(vT.y)+.14*mark);
    base*=vec3(1.)-vec3(.128,.235,.273)*freckle*dry;
    base*=1.+.122*grain+.043*rib-.108*vT.y*vT.y;
    transmission=.172;
    rough=.678;
  }else if(uForm<4.5){
    base*=1.+.339*grain+.239*mark;
    rough=.62;
  }else if(uForm<7.5){
    float veins=texture2D(uTissue,vT*.67+vec2(.237,.5)).r;
    if(uForm>6.5)veins=1.-smoothstep(.0,.09,abs(vT.y));
    float bruise=smoothstep(.18,.309,bruiseField+mark*.34+grain*.16);
    base*=vec3(1.)-vec3(.281,.412,.438)*bruise;
    base*=1.+grain*.33+mark*.26+bruiseField*.37+veins*.61;
    transmission=.128;
  }else{
    base*=1.+grain*.38+mark*.37+bruiseField*.349;
    // The raised umbo weathers first. A narrow fissure bounds the
    // grey-buff residue left on the shield once resin has dried.
    float edge=vT.y+.036*mark+.031*grain+.008*sin(8.36*vT.x);
    float fissure=1.-smoothstep(.002,.046,abs(edge-.809));
    float residue=smoothstep(.824,.961,edge)*(.51+grain*.8);
    base*=1.-.53*fissure;
    base=mix(base,vec3(.409,.35,.269),residue*.717);
    shadow=.61+.39*smoothstep(.005,.039,vFlat.y);
    rough=.595;
  }
  float facing=dot(n,sun);
  float direct=max(0.,facing)+transmission*max(0.,-facing);
  float sky=.631+.326*dot(n,up);
  vec3 halfway=normalize(sun+eye);
  float ndh=max(dot(n,halfway),0.);
  float ndv=clamp(dot(n,eye),.04,1.);
  float a=rough*rough,b=a*a,d=ndh*ndh*(b-1.)+1.;
  float F=.032+.968*pow(max(0.,1.-dot(halfway,eye)),5.);
  float reflectance=F*b/(4.*d*d*mix(ndv,1.,a*.5)*mix(max(facing,0.),1.,a*.5));
  vec3 lit=base*(uSkylight*sky+flux*(direct/hPi));
  lit+=(reflectance*max(facing,0.)/hPi)*flux;
  gl_FragColor=vec4(lightThroughAir(lit*shadow,vP),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function litterLight(uniforms,map,id){
  const range={value:0}
  return new T.ShaderMaterial({name:'Roadside • scales and cellulose',vertexShader:vertex,
    fragmentShader:fragment,side:id===8||id===9||id===4?T.FrontSide:T.DoubleSide,
    uniforms:{...uniforms,uTissue:{value:map},uForm:{value:id},uRange:range}})
}

export function contact(){
  const raw=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  const under=new T.DataTexture(raw,width,height*rows,T.RedFormat)
  under.generateMipmaps=true;under.name='Sky fraction at the ground'
  under.minFilter=T.LinearMipmapLinearFilter;under.magFilter=T.LinearFilter
  under.needsUpdate=true
  return new T.ShaderMaterial({name:'Roadside • contact',
    depthWrite:false,transparent:true,uniforms:{uNear:{value:under},uRows:{value:rows}},
    vertexShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vQ;
      varying float vA;
      uniform float uRows;
      void main(){
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        vQ=position.xz*.5+.5;
        vQ.y=(vQ.y+instanceColor.b)/uRows;
        float d=distance(cameraPosition,p);
        vA=instanceColor.r*(1.-smoothstep(.59,1.,d/instanceColor.g));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vQ;
      varying float vA;
      uniform sampler2D uNear;
      void main(){
        #include <logdepthbuf_fragment>
        float a=texture2D(uNear,vQ).r;
        gl_FragColor=vec4(0.,0.,0.,vA*a);
      }`})
}

// A needle and a petal are narrower than a solar shadow texel. Their
// actual silhouettes are instead projected along the aperture direction
// onto the receiving tangent. Taller fruit uses the world shadow map.
export function projected(uniforms){
  return new T.ShaderMaterial({name:'Roadside • short shadows',
    uniforms:{...uniforms},transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,
    vertexShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vP;
      varying float vA;
      uniform vec3 uAperture;
      void main(){
        vec3 centre=instanceMatrix[3].xyz;
        vec3 normalY=normalize(instanceMatrix[1].xyz);
        vec3 ray=normalize(uAperture-centre);
        vec3 rel=mat3(instanceMatrix)*position;
        float h=dot(rel,normalY);
        float inc=dot(ray,normalY);
        float dim=1.-smoothstep(3.01,4.64,distance(cameraPosition,centre));
        vA=smoothstep(.18,.32,inc)*dim;
        vP=centre+rel-ray*(h/max(.18,inc))-normalY*.000052;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${airGLSL}
      ${shadowGLSL}
      ${localSunGLSL}
      ${cloudShadowGLSL}
      ${reliefShadow}
      varying vec3 vP;
      varying float vA;
      void main(){
        #include <logdepthbuf_fragment>
        if(vA<=.01)discard;
        vec3 up=groundUp(vP),sun=dirLight(vP);
        vec2 geo=vec2(atan(vP.x,2560.-vP.y)*.159154943,vP.z/20480.)+.5;
        float light=solarAccess(geo,up,sun)*cloudVisibility(vP,uAperture,uTime);
        float beam=uFlux.g*light*max(dot(sun,up),0.)*localSunVisibility(vP,up);
        float loss=.692*beam/max(.0001,hPi*uSkylight.g+beam);
        gl_FragColor=vec4(0.,0.,0.,vA*loss);
      }`})
}
