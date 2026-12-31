import * as T from 'three';
import {microsurface} from './microsurface.js';
import {whistleTarget} from './whistle.js';

// The palette is shared by all outfits. Rows are visible people and adjacent
// texels hold the real and dual halves of one quaternion, ordered x,y,z,w.
const skinning=/*glsl*/`
uniform sampler2D uResident;
uniform float uLidScale;
uniform vec3 uResidentEye;
uniform sampler2D uCounter;
uniform sampler2D uGrip;
uniform float uReply;
uniform vec4 uLipPage;
varying vec3 vCounter;
vec3 counter(int offset,vec3 n){
  vec3 value=vec3(0.);
  for(int i=0;i<3;i++)value+=n[i]*n[i]*texelFetch(uCounter,ivec2(i+(n[i]<0.?3:0),offset),0).rgb;
  return value;
}
attribute vec4 ids;
attribute vec4 blend;
attribute vec3 lids;
attribute vec2 finish;
attribute vec4 coat;
attribute vec4 trousers;
attribute vec4 saloon;
attribute vec4 express;
centroid varying vec4 vFabric;
centroid varying vec4 vSurface;
centroid varying vec2 vCoveredUv;
varying float vCarriage;
void joint(inout vec4 q,inout vec4 d,float index,float portion){
  int row=int(coat.w);
  int x=int(2.*index);
  q+=portion*texelFetch(uResident,ivec2(x,row),0);
  d+=portion*texelFetch(uResident,ivec2(x+1,row),0);
}
// Move loaded trouser cloth up around the crown and out around the
// side skirts. The final row of uGrip holds a 2 mm survey of the built
// saddle, followed by the eight relative rider scales and post heights.
void settle(inout vec3 p,inout vec3 n,int model){
  int row=textureSize(uGrip,0).y-1;
  vec2 fit=round(texelFetch(uGrip,ivec2(160+model,row),0).rg*255.);
  float scale=.93+.001*fit.x,drop=.001*fit.y;
  vec3 v=p*scale+vec3(0.,drop,-.301*drop);
  if(v.y<.716||v.y>.99||abs(v.x)>.12)return;
  float at=500.*(.152-v.z);
  if(at<=0.||at>=132.)return;
  vec4 a=texelFetch(uGrip,ivec2(int(at),row),0);
  vec4 b=texelFetch(uGrip,ivec2(int(at)+1,row),0);
  vec4 shape=mix(a,b,fract(at))*.1275;
  float w=shape.x;
  if(w<.001||abs(v.x)>w+.002)return;
  float q=min(1.,abs(v.x)/w);
  float u=1.-sqrt(max(0.,1.-q*q));
  float top=.85+mix(shape.y,shape.w,u)+4.*u*(1.-u)*(shape.z-.5*(shape.y+shape.w));
  float side=w+.0015-abs(v.x),press=top-.00065-v.y;
  if(press<=0.||side<=0.)return;
  float slide=press/max(side,.0001);
  float response=smoothstep(.716,.813,v.y);
  float x=side*smoothstep(.22,.96,slide);
  float y=press*(1.-smoothstep(1.04,1.8,slide));
  p.xy+=response*vec2(sign(v.x)*x,y)/scale;
  n=normalize(n+response*vec3(sign(v.x)*x,y,0.)*2.5);
}
// The orchard apron hangs from the waist. Measure the advance of both
// thighs relative to the pelvis, including the transition to a stand.
// The knee moving forward lifts its own side of the hem. A narrower
// fraction is carried across the front by the tension in the warp.
vec3 dressAxis(int jointIndex,vec3 p){
  vec4 q=normalize(texelFetch(uResident,ivec2(jointIndex*2,int(coat.w)),0));
  return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);
}
float hemDerivative(float a,float b,float v){
  float t=clamp((v-a)/(b-a),0.,1.);
  return 6.*t*(1.-t)/(b-a);
}
void hem(inout vec3 p,inout vec3 n){
  vec3 forward=dressAxis(0,vec3(0.,0.,1.));
  float left=dot(dressAxis(10,vec3(.102,-.992,.08)),forward)-.08;
  float right=dot(dressAxis(18,vec3(-.102,-.992,.08)),forward)-.08;
  float h=.944-p.y;
  float a=left*(1.-.68*smoothstep(-.105,.144,-p.x));
  float b=right*(1.-.68*smoothstep(-.105,.144,p.x));
  float z=length(vec2(a-b,.031));
  float c=.5*(a+b+z)-.111;
  float l=length(vec2(c,.035));
  float lift=.354*(c+l);
  float t=smoothstep(0.,.069,h);
  float ease=.004*smoothstep(.012,.089,abs(left-right));
  float angle=.182+t*lift;
  float s=sin(angle),r=cos(angle);
  float rise=cos(.182)-r,push=s-sin(.182);
  // Transport the normal by the inverse transpose of this exact bend.
  float da=left*.68*hemDerivative(-.105,.144,-p.x);
  float db=-right*.68*hemDerivative(-.105,.144,p.x);
  float dc=.5*(da+db+(a-b)*(da-db)/z);
  float dx=.354*(1.+c/l)*dc*t;
  float dh=lift*hemDerivative(0.,.069,h);
  float yy=1.-rise-h*s*dh;
  float zy=-push-h*r*dh-ease*hemDerivative(0.,.029,h);
  n.y=(n.y-n.z*zy)/yy;
  n.x-=h*dx*(s*n.y+r*n.z);
  n=normalize(n);
  p.y+=h*rise;
  p.z+=h*push+ease*smoothstep(0.,.029,h);
}
// Shared encoding of three signed ten-bit coordinates. The two high
// bits of the last byte remain available for a presence flag.
vec3 shapeOffset(vec4 value){
  uvec4 bytes=uvec4(value*255.+.5);
  uint key=bytes.x|(bytes.y<<8u)|(bytes.z<<16u)|(bytes.w<<24u);
  return vec3(float(key&1023u),float((key>>10u)&1023u),float((key>>20u)&1023u))-512.;
}
void pose(out vec3 p,out vec3 n){
  vec4 q=vec4(0.);
  vec4 d=vec4(0.);
  joint(q,d,ids.x,blend.x);
  if(blend.y>0.)joint(q,d,ids.y,blend.y);
  if(blend.z>0.)joint(q,d,ids.z,blend.z);
  if(blend.w>0.)joint(q,d,ids.w,blend.w);
  float m=inversesqrt(max(dot(q,q),.00001));
  q*=m; d*=m;
  float mode=floor(finish.x/16.);
  float kind=finish.x-16.*mode;
  float cover=kind==2.?(mode==14.?2.:mode==13.?1.5:mode==11.?1.:0.):0.;
  float grip=0.;
  bool riding=saloon.w>=3.;
  bool gardener=saloon.w<=-6.;
  bool mechanic=saloon.w==-4.;
  bool nursery=saloon.w==-5.;
  bool serving=saloon.w<-.5&&saloon.w!=-3.;
  n=normal;
  p=position;
  if(gardener&&kind==6.&&mode==5.&&p.y<.944)hem(p,n);
  vec3 change=lids*uLidScale;
  float barOcclusion=0.;
  float rough=.526;
  if(kind==13.){
    // The close rider has pre-fitted mitts. Three unused joint bytes
    // store the arc of the braking fingers. The hand remains on the bar.
    if(blend.x==1.)p+=(ids.yzw-128.)*(fract(saloon.w*2.)/3000.);
  }else if(kind==3.&&mode==13.){
    float tension=dressAxis(position.x>0.?10:18,vec3(0.,1.,0.)).y;
    p+=lids*(.001*(.4-tension));
  }else if(riding&&kind==0.&&(ids.x==9.||ids.x==17.)){
    // A tightly opposed grip needs independent phalangeal positions,
    // normals and visibility. The sparse values are indexed by the same
    // vertex ID at all four geometry resolutions.
    ivec2 coord=ivec2(2*(gl_VertexID%256),16*(int(saloon.w)-3)+(gl_VertexID/256)%16);
    vec3 uvw=texelFetch(uGrip,coord+ivec2(1,0),0).xyz;
    barOcclusion=uvw.z;
    if(barOcclusion>.0){
      p+=shapeOffset(texelFetch(uGrip,coord,0))/4096.;
      vec2 xy=uvw.xy*(255./127.)-1.;
      vec3 target=vec3(xy,1.-abs(xy.x)-abs(xy.y));
      target.xy-=clamp(-target.z,.0,1.)*mix(vec2(-1.),vec2(1.),step(vec2(.0),xy));
      n=normalize(target);
    }
  }else if(mode==3.){
    // A small rotation of the spherical wet surface, around the fitted
    // centre of this eye. The tear film has its own convex normal field.
    // Preserve the optical normal on the spherical cap across the
    // iris, independently of the lower-frequency sclera topology.
    float depth=length(change.xy);
    vec3 cornea=normalize(change-vec3(0.,0.,.0045));
    n=normalize(mix(cornea,n,smoothstep(.0043,.0067,depth)));
    vec2 halfTurn=floor(express.zw+.5);
    vec2 gaze=express.zw-halfTurn+halfTurn*(sign(position.x)/8192.);
    vec3 a=vec3(-gaze.y,gaze.x,0.)*.5;
    float r=sqrt(1.-dot(a,a));
    vec3 offset=2.*cross(a,cross(a,change)+r*change);
    p+=offset;
    n+=2.*cross(a,cross(a,n)+r*n);
    float y=(change.y+offset.y)*1000.;
    float x=abs(change.x+offset.x)*1000.;
    float margin=1.-smoothstep(6.,12.,x);
    cover=(.18+.48*(1.-smoothstep(-3.,3.3,y)))*(.67+.33*margin);
  }else if(mode==10.){
    cover=50.*change.y;
  }else{
    float amount=mode==1.?express.x:mode==2.?express.y:trousers.w;
    // The right corner reaches contact at the very broadest smile.
    // Ease its pull before the lips turn out to make the opening.
    if(mode==1.&&gardener&&uReply>0.)amount=min(amount,1.16)*(1.-smoothstep(0.,.84,uReply));
    if(mode==12.)amount=gardener?4.*(-6.-saloon.w):0.;
    if(mode==6.){
      bool activeHand=(position.x>0.)==(saloon.w> -1.5||mechanic);
      // A passing walker flexes the same fitted fingertips as a server.
      float curl=saloon.w>0.&&saloon.w<.5?(saloon.w-.04)*2.42:0.;
      amount=serving?(activeHand?1.39-.92*express.x:1.12-.26*express.x):curl;
    }
    if(mode==12.)grip=.25*amount;
    if(mode==6.)grip=.50*amount;
    p+=change*amount;
    if(kind==0.&&ids.x==5.&&blend.x==1.&&ids.w>.0){
      float k=floor(ids.w/16.);
      rough=.309+.018*(ids.w-16.*k);
      // Integrate an unresolved pore slope over the broader lobes.
      // Three uses perceptual roughness, with alpha = roughness².
      float alpha=rough*rough;
      rough=sqrt(sqrt(alpha*alpha+.0109));
      // A positive cover is reserved for measured ear transmission.
      // Encode the opposite sign for local surface curvature.
      cover=-.001-k*k*(200./225.);
      if(ids.y+ids.z>.0){
        vec2 xy=ids.yz/127.-1.;
        vec3 target=vec3(xy,1.-abs(xy.x)-abs(xy.y));
        target.xy-=clamp(-target.z,.0,1.)*mix(vec2(-1.),vec2(1.),step(vec2(.0),xy));
        n=normalize(mix(n,normalize(target),amount));
      }
    }
  }
  if(gardener&&uReply>0.&&kind==0.&&ids.x==5.){
    int i=gl_VertexID-int(uLipPage.x);
    int count=int(uLipPage.y),extra=gl_VertexID-int(uLipPage.z);
    if(extra>=0||(i>=0&&i<count)){
      if(extra>=0)i=count+extra;
      ivec2 at=ivec2(2*(i%256),int(uLipPage.w)+i/256);
      vec4 move=texelFetch(uGrip,at,0);
      if(move.w>.5){
        vec3 target=texelFetch(uGrip,at+ivec2(1,0),0).xyz*255.-128.;
        p+=shapeOffset(move)*(uReply/48000.);
        n=normalize(mix(n,normalize(target),uReply));
      }
    }
  }
  n+=2.*cross(q.xyz,cross(q.xyz,n)+q.w*n);
  p+=2.*(cross(q.xyz,cross(q.xyz,p)+q.w*p)+q.w*d.xyz-d.w*q.xyz+cross(q.xyz,d.xyz));
  if(riding&&kind==4.)settle(p,n,int(saloon.w)-3);
  // Collapse the alternate costume pieces in both colour and shadow
  // passes. The same fitted body can leave work with a satchel.
  if((mode==4.&&(serving||riding))||(mode==5.&&!serving))p=vec3(0.);
  if((mode==7.&&saloon.w!=-2.)||(mode==8.&&!mechanic)||(mode==9.&&!nursery))p=vec3(0.);
  if(mode==6.&&saloon.w==-3.){
    float amount=smoothstep(.789,.943,p.y)*(.74-.34*express.x);
    grip=.5*amount;
    p+=amount*(change+2.*cross(q.xyz,cross(q.xyz,change)+q.w*change));
  }
  float ao=barOcclusion>.0?barOcclusion:finish.y/255.;
  if(grip>0.&&blend.x==1.&&ids.w>.0){
    vec2 xy=ids.yz/127.-1.;
    vec3 target=vec3(xy,1.-abs(xy.x)-abs(xy.y));
    target.xy-=clamp(-target.z,.0,1.)*mix(vec2(-1.),vec2(1.),step(vec2(.0),xy));
    target=normalize(target);
    target+=2.*cross(q.xyz,cross(q.xyz,target)+q.w*target);
    n=normalize(mix(n,target,grip));
    ao=mix(ao,ids.w/255.,grip);
  }
  vSurface=vec4(kind,ao,cover,n.y);
  vCarriage=riding?0.:saloon.w;
  vCounter=vec3(-1.);
  int station=int(fract(coat.w)*16.);
  if(station>=11){
    vCarriage=-10.+4.*(fract(coat.w)-.6875);
    // Retain the hands during a perspective pull. Let the blend fall off
    // through each upper sleeve so it cannot reveal a detached shoulder.
    if(fract(saloon.w)>=.5&&riding){
      float cuff=kind==13.?1.:kind==3.?smoothstep(.202,.357,abs(position.x)):0.;
      vCarriage=mix(vCarriage,-9.,cuff);
    }
  }else if(station>0){
    int row=(station-1)*3;
    float low=texelFetch(uCounter,ivec2(0,row),0).w;
    float high=texelFetch(uCounter,ivec2(0,row+2),0).w;
    float h=2.*clamp((p.y-low)/(high-low),0.,1.);
    int i=min(1,int(h));
    vCounter=mix(counter(row+i,n),counter(row+i+1,n),h-float(i));
    if(station>=9&&textureSize(uCounter,0).y>30){
      // Read the lamps again along the arm extended over the desk.
      int shelf=30+2*(station-9);
      float influence=smoothstep(.068,.292,p.z)*smoothstep(.64,.766,p.y)*(1.-smoothstep(.97,1.27,p.y));
      float reach=clamp((p.z-.29)/.325,0.,1.);
      vec3 limb=mix(counter(shelf,n),counter(shelf+1,n),reach);
      vCounter=mix(vCounter,limb,influence);
    }
  }
  vFabric=vec4(1.,1.,1.,.78);
  if(kind==0.)vFabric=vec4(floor(coat.rgb)/64.,rough);
  if(kind==1.)vFabric=vec4(1000.*change.xy,1.,.062);
  if(kind==2.)vFabric=vec4(floor(trousers.rgb)/64.,cover>.5?.587:.646);
  if(kind==3.)vFabric=vec4(fract(coat.rgb)/.5271,.821);
  if(kind==4.)vFabric=vec4(fract(trousers.rgb)/.5271,.88);
  if(kind==5.)vFabric.w=.53;
  if(kind==7.)vFabric.w=.28;
  if(kind==8.)vFabric.w=.665;
  if(kind==10.){
    if(mode==15.)vFabric=vec4(vec3(.824,.655,1.254)*floor(coat.rgb)/64.,.113);
    else vFabric=vec4(1.46,1.085,.896,.604);
  }
  if(kind==12.)vFabric.w=.315;
  if(kind==13.)vFabric=vec4(lids,.60);
  if(gardener&&mode==5.&&kind==6.)vFabric.rgb=vec3(1.76,1.82,1.38);
  if(mechanic){
    if(kind==2.)vFabric.rgb=vec3(.183,.234,.290);
    if(kind==0.)vFabric.rgb=vec3(.74,.69,.61);
    if(kind==3.)vFabric.rgb=vec3(.194,.24,.276);
    if(mode==5.&&kind==6.)vFabric.rgb=vec3(.59,.55,.81);
  }
  if(nursery){
    if(kind==2.)vFabric.rgb=vec3(.361,.234,.174);
    if(kind==0.)vFabric.rgb=vec3(.92,.867,.792);
    if(kind==3.)vFabric.rgb=vec3(.617,.524,.395);
    if(mode==5.&&kind==6.)vFabric.rgb=vec3(2.81,1.07,.62);
  }
}
`;
// The street depth atlas only contains fixed structures. A moving person
// therefore needs no receiver offset along the normal in that atlas. The
// infrastructure texel can be wider than a face. A quadratic reconstruction
// of the depth tests avoids projecting a displaced edge through the cheek.
// Three's fine directional map still supplies self-shadowing.
const receiver=/*glsl*/`
vec3 weights(float t){
  return vec3(.5*(1.-t)*(1.-t),.5+t*(1.-t),.5*t*t);
}
float residentVisibility(vec3 p){
  if(sFoot.z<=0.)return 1.;
  vec4 c=sTight*vec4(p,1.);
  float d=max(abs(c.x),abs(c.y))/max(.01,c.w);
  if(d>.88)return shadowVisibility(p,vec3(0.));
  float pixel=sFoot.x*c.w;
  float limit=length(sLight-p)-.04*pixel;
  vec2 st=(c.xy*(.5/c.w)+.5)/sFoot.z;
  vec2 texel=sFoot.zz*vec2(.5,1.);
  vec2 uv=(floor(st)+.5)*texel;
  vec3 wx=weights(fract(st.x)),wy=weights(fract(st.y));
  float v=0.;
  for(int i=0;i<3;i++)for(int j=0;j<3;j++){
    vec2 q=uv+vec2(float(i-1),float(j-1))*texel;
    v+=wx[i]*wy[j]*leakTest(q,limit,.59*pixel);
  }
  return v;
}
`;
// A brim or an eyelid covers only a few fine shadow texels. The standard
// rotating disk can leave visible hatching on a face. Integrate all
// sixteen comparisons of a separable cubic filter with four bilinear
// depth lookups. On close skin this is sampled at the fitted vertices:
// neighbouring samples interpolate across a pore instead of moving a
// hard depth-comparison threshold through every one of its fragments.
// Keep per-fragment PCF on cloth and coarser distant figures.
const detailShadow=/*glsl*/`
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)
varying float vSkinShade;
#ifdef SHADE_VERTEX
  #if NUM_DIR_LIGHT_SHADOWS > 0
    uniform sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
  #endif
#endif
float residentPCF(sampler2DShadow depth,vec2 size,float strength,float bias,float radius,vec4 clip){
  #ifndef SHADE_VERTEX
    if(vSkinShade>=0.)return vSkinShade;
  #endif
  vec3 q=clip.xyz/clip.w;
  #ifdef USE_REVERSED_DEPTH_BUFFER
    q.z-=bias;
  #else
    q.z+=bias;
  #endif
  if(q.z>1.||any(greaterThan(abs(q.xy-.5),vec2(.5))))return 1.;
  vec2 pixel=q.xy*size-.5;
  vec2 t=fract(pixel),s=1.-t;
  vec2 w0=s*s*s*(1./6.);
  vec2 w3=t*t*t*(1./6.);
  vec2 w1=vec2(2./3.)-t*t*(1.-.5*t);
  vec2 a=w0+w1,b=1.-a;
  vec2 low=(floor(pixel)-.5+w1/a)/size;
  vec2 high=(floor(pixel)+1.5+w3/b)/size;
  float x=texture(depth,vec3(low,q.z))*a.x+texture(depth,vec3(high.x,low.y,q.z))*b.x;
  float y=texture(depth,vec3(low.x,high.y,q.z))*a.x+texture(depth,vec3(high,q.z))*b.x;
  return mix(1.,x*a.y+y*b.y,strength);
}
#define getShadow residentPCF
#endif
`;
// A flyaway can cover one MSAA sample while the pixel centre lies
// hundreds of atlas texels outside the triangle. Use a covered point
// for the lookup and the ordinary gradients for stable mip selection.
// The hair charts have 12 source texels of padding. Leave room for
// trilinear reconstruction, including on the downsampled compact sheet.
const atlasSample=/*glsl*/`
    float kind=floor(vSurface.x+.5);
    vec2 atlasUv=vMapUv;
    vec2 atlasX=dFdx(vMapUv),atlasY=dFdy(vMapUv);
    if(kind==2.){
      atlasUv=vCoveredUv;
      vec2 span=(abs(atlasX)+abs(atlasY))*vec2(4096.,3840.);
      float guard=8./max(8.,max(span.x,span.y));
      atlasX*=guard;
      atlasY*=guard;
    }
    diffuseColor*=textureGrad(map,atlasUv,atlasX,atlasY);
`;
function skin(shader,shared,shadow,street){
  Object.assign(shader.uniforms,shared);
  shader.vertexShader=skinning+shader.vertexShader.replace('void main() {',`
    void main() {
      vec3 personP,personN;
      pose(personP,personN);
  `).replace('#include <beginnormal_vertex>','vec3 objectNormal=personN;')
    .replace('#include <begin_vertex>','vec3 transformed=personP;')
    .replace('#include <uv_vertex>','#include <uv_vertex>\n vCoveredUv=vMapUv;');
  shader.fragmentShader='centroid varying vec2 vCoveredUv;\ncentroid varying vec4 vSurface;\n'+shader.fragmentShader;
  if(shadow){
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',atlasSample);
    return;
  }
  if(street)shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
    float fringe=clamp(fwidth(diffuseColor.a),.12,.68)*.5;
    if(kind==2.)diffuseColor.a=smoothstep(alphaTest-fringe,alphaTest+fringe,diffuseColor.a);
    else diffuseColor.a=step(alphaTest,diffuseColor.a);
    if(diffuseColor.a<.001)discard;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',
    '#include <shadowmap_pars_fragment>\n'+detailShadow);
  shader.vertexShader=shader.vertexShader.replace('#include <shadowmap_pars_vertex>',
    '#include <shadowmap_pars_vertex>\n#define SHADE_VERTEX\n'+detailShadow)
    .replace('#include <project_vertex>',`
    vec3 here=(uResidentEye-cameraPosition)+saloon.xyz+mat3(instanceMatrix)*transformed;
    vec4 mvPosition=vec4(mat3(viewMatrix)*here,1.);
    gl_Position=projectionMatrix*mvPosition;
    if(vSurface.x==0.)vSurface.z*=1.-smoothstep(6.,9.,-mvPosition.z);
  `).replace('#include <shadowmap_vertex>',`
    #include <shadowmap_vertex>
    #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)
      vSkinShade=-1.;
      #if NUM_DIR_LIGHT_SHADOWS > 0
        if(vSurface.x<1.5&&mvPosition.z> -9.){
          DirectionalLightShadow ds=directionalLightShadows[0];
          vSkinShade=residentPCF(directionalShadowMap[0],ds.shadowMapSize,ds.shadowIntensity,
            ds.shadowBias,ds.shadowRadius,vDirectionalShadowCoord[0]);
          if(vSurface.x==0.&&vSurface.z>.0){
            // Check the back of the fitted ear, including occlusion by
            // hair or the rest of the head, before admitting transmitted
            // sunlight. This is a second ray origin on the opposite skin.
            vec3 rear=worldPosition.xyz-shadowWorldNormal*(lids.x*uLidScale+ds.shadowNormalBias);
            vSurface.z*=residentPCF(directionalShadowMap[0],ds.shadowMapSize,ds.shadowIntensity,
              ds.shadowBias,ds.shadowRadius,directionalShadowMatrix[0]*vec4(rear,1.));
          }
        }
      #endif
    #endif
  `);
  if(street)shader.fragmentShader=shader.fragmentShader
    .replace('void main() {',receiver+'\nvoid main() {')
    .replace('#include <lights_fragment_end>',`
      #define shadowVisibility(pixel,normal) residentVisibility(pixel)
      #include <lights_fragment_end>
      #undef shadowVisibility
    `);
  shader.fragmentShader=`
    centroid varying vec4 vFabric;
    varying vec3 vCounter;
    varying float vCarriage;
    uniform sampler2D uFibre;
    // Symmetric taps along an undirected strand. An orientation change
    // across the texture wrap cannot reverse the result.
    float brush(vec2 uv,vec2 stepUV,float lod){
      float peak=textureLod(uFibre,uv,lod).r;
      float u=0.;
      for(int i=1;i<=3;i++){
        vec2 d=float(i)*stepUV;
        u+=textureLod(uFibre,uv+d,lod).r+textureLod(uFibre,uv-d,lod).r;
      }
      return clamp((peak+u-3.5)*.729,-.715,.715);
    }
  `+shader.fragmentShader.replace('#include <map_fragment>',`
    if(vCarriage< -8.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>=vCarriage+10.)discard;
    ${atlasSample}
    if(kind==1.){
      // Local mm from the iris centre. Both eyes react to the same
      // daylight schedule or the same fitted light station.
      float light=${street?'uDay':'1.'};
      if(vCounter.r>=0.)light=.12+.72*light;
      if(vCarriage>.5)light=.21+.64*light*clamp(2.-vCarriage,.0,1.);
      float radius=2.68-.968*light;
      float r=length(vFabric.xy);
      float m=.095+.31*min(1.6,fwidth(r));
      float reveal=smoothstep(radius-m,radius+m,r);
      diffuseColor.rgb=mix(vec3(.0017,.00121,.00097),diffuseColor.rgb,reveal);
    }else if(kind==13.){
      // Millimetres measured along and across the diagonal grips.
      vec2 mitt=vFabric.xy;
      vec2 grad=max(vec2(.01),fwidth(mitt));
      float span=max(grad.x,grad.y);
      float hand=sign(vFabric.z);
      float seam=abs(mitt.y+46.+(.081+.104*hand)*mitt.x);
      float dorsal=vFabric.z-256.*hand+.165*mitt.y;
      float cover=1.-smoothstep(7.,19.,-dorsal);
      float facing=smoothstep(11.,22.,dorsal);
      float mesh=facing*smoothstep(7.6,10.,seam)*smoothstep(-56.,-50.,mitt.y);
      vec2 pitch=mitt/3.6;
      pitch.y+=.224*sin(.28*mitt.x+.11*mitt.y+hand*1.7);
      vec2 hole=abs(fract(pitch)-.5);
      float slub=1.-smoothstep(.85,3.1,span);
      float light=1.+.13*slub*cos(6.283*pitch.x)*cos(6.283*pitch.y);
      float open=1.-smoothstep(.12,.24,max(hole.x,hole.y));
      vec3 leather=vec3(.075,.031,.018);
      vec3 stitch=vec3(.61,.481,.29);
      vec3 cloth=mix(vec3(.474,.362,.212)*light,leather,mix(.14,open,slub));
      float dots=smoothstep(.51,.78,cos(2.52*mitt.x));
      float thread=1.-smoothstep(.12,.63,abs(seam-5.9));
      leather=mix(leather,stitch,.69*thread*dots*slub);
      // Exposed knuckle ridges polish the yarn. Stitch lines surround
      // the narrow leather gusset and a domed fastening at the wrist.
      float ridge=cos(.265*(mitt.x-.44*mitt.y-2.*hand));
      float tension=smoothstep(-44.,-17.,mitt.y)*facing;
      cloth*=1.+.22*ridge*tension;
      // A reinforced thumb web wrinkles where each hand bears on the
      // bar. Compression and the closure vary with the wrist angle.
      vec2 web=vec2(mitt.x+45.-4.*hand,mitt.y+23.+5.*hand);
      float gusset=1.-smoothstep(17.,19.+span,length(web*vec2(.86,1.13)));
      float gather=cos(.82*web.y+.29*web.x+.008*web.x*web.x);
      leather*=1.+gusset*(.23+.19*slub*gather);
      mesh*=1.-gusset;
      float tab=length(vec2(mitt.x-15.+8.*hand,(mitt.y+25.)*3.1));
      float beam=1.-smoothstep(4.,5.+span,tab);
      vec3 yarn=mix(leather,cloth,mesh);
      float eyelet=length(vec2(mitt.x-15.+8.*hand,mitt.y+48.+hand*2.));
      vec3 stud=mix(vec3(.14,.067,.024),vec3(.59,.409,.175),1.-smoothstep(1.,3.,eyelet));
      yarn=mix(yarn,stud,1.-smoothstep(2.7,3.3+span,eyelet));
      if(hand>0.)yarn=mix(yarn,leather,beam*mesh);
      vec3 wear=texture(uFibre,mitt/36.).rgb-.5;
      yarn*=1.+.22*wear.x+.092*wear.y;
      diffuseColor.rgb=mix(diffuseColor.rgb,yarn,cover);
    }else diffuseColor.rgb*=vFabric.rgb;
  `).replace('#include <roughnessmap_fragment>','float roughnessFactor=vFabric.w;')
    .replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      if(kind==12.)metalnessFactor=.90;
    `)
    .replace('#include <normal_fragment_maps>',`
      vec3 strand=vec3(0.);
      float alignment=0.;
      float fibre=0.;
      #ifdef USE_NORMALMAP_TANGENTSPACE
        vec3 weave=textureGrad(normalMap,atlasUv,atlasX,atlasY).xyz*2.-1.;
        vec2 sampleP=atlasUv*vec2(4096.,3840.);
        vec2 raw=vNormalMapUv*vec2(4096.,3840.);
        vec2 du=dFdx(raw),dv=dFdy(raw);
        float span=max(dot(du,du),dot(dv,dv));
        float fine=1.-smoothstep(.52,2.47,span);
        if(kind==2.&&vSurface.z>.5){
          // Fitted locks use the same texture for the local undirected
          // strand field (R,B) and their transverse relief (G).
          vec2 flow=weave.xz;
          float u=length(flow);
          float c=clamp(flow.x/max(.001,u),-1.,1.);
          vec2 t=sqrt(.5*vec2(1.+c,1.-c));
          t.y*=flow.y<.0?-1.:1.;
          vec3 longitudinal=tbn*vec3(t,0.);
          float m=dot(longitudinal,longitudinal);
          strand=longitudinal*inversesqrt(max(m,.00001));
          alignment=clamp(u*1.22,.0,1.)*smoothstep(.0,.031,m);
          vec2 across=vec2(-t.y,t.x);
          float spacing=vSurface.z*1.74;
          float density=span*spacing*spacing;
          if(density<4.6){
            float resolve=1.-smoothstep(.62,4.6,density);
            fibre=resolve*brush(sampleP*(spacing/128.),t*(1.04/128.),max(0.,.5*log2(max(.01,density))));
            diffuseColor.rgb*=1.+.562*fibre;
          }
          normal=normalize(tbn*vec3(across*(.76*weave.y+.251*fibre),1.));
        }else{
          weave.xy*=normalScale;
          if(kind==13.){
            vec2 g=vFabric.xy;
            vec2 width=fwidth(g);
            float k=1.-smoothstep(.82,2.42,max(width.x,width.y));
            weave.xy=weave.xy*.32+k*(.087*sin(g*1.848)+.194*(texture(uFibre,g/34.).gb-.5));
          }
          if(kind==2.&&fine>0.){
            vec4 loops=textureLod(uFibre,sampleP*(2.54/128.),max(0.,.5*log2(max(.01,span*6.45))))-.5;
            fibre=clamp(2.09*fine*loops.g,-.684,.94);
            diffuseColor.rgb*=1.+.79*fibre;
            weave.xy+=loops.ba*(1.15*fine);
          }else if(kind==0.&&vSurface.z<.0&&fine>0.){
            vec2 grain=textureLod(uFibre,sampleP*(.95/128.),0.).rg-.5;
            weave.xy+=fine*grain*vec2(.158,.215);
            diffuseColor.rgb*=1.+fine*(.051*grain.x+.029*grain.y);
          }else if((kind==3.||kind==4.||kind==6.)&&span<1.17){
            // Thread thickness and dye vary with the length of each
            // slub. Reduce contrast once the twist is no longer resolved.
            float pick=1.-smoothstep(.087,1.17,span);
            vec2 uv=sampleP/128.;
            float warp=textureLod(uFibre,uv*vec2(2.3,.36),.0).r-.5;
            float weft=textureLod(uFibre,uv*vec2(.22,2.04),.0).r-.5;
            float twist=1.-smoothstep(.036,.135,span);
            float lift=sin(8.18*sampleP.x+.83*warp)*cos(7.7*sampleP.y+.45*weft);
            diffuseColor.rgb*=1.+pick*(.138*warp+.106*weft+.152*twist*lift);
            weave.xy+=pick*(vec2(.194*warp,.197*weft)+.119*twist*vec2(lift,-lift));
          }
          normal=normalize(tbn*weave);
        }
      #endif
    `)
    .replace('#include <lights_physical_fragment>',`
      #include <lights_physical_fragment>
      if(kind==1.||(kind==10.&&vFabric.w<.2))material.specularColor*=.526;
      if(kind==0.)material.specularColor*=.614;
      if(kind==2.)material.specularColor*=.293;
      // Three uses the metal-blended field for direct GGX and the
      // dielectric field for split-sum radiance at the same interface.
      if(kind<2.5||kind==10.)material.specularColorBlended=material.specularColor;
    `)
    .replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      if(vCounter.r>=0.){
        reflectedLight.indirectDiffuse=material.diffuseColor*vCounter;
      }
      #if NUM_DIR_LIGHTS > 0
        if(kind==2.){
          // Longitudinal glints follow the fibres, with a broader lobe
          // tinted by the pigment. The key has already been filtered by
          // the local directional shadow. Limit the isotropic response
          // of individual tight curls at grazing angles.
          vec3 L=directLight.direction;
          vec3 H=normalize(L+geometryViewDir);
          float theta=dot(H,strand);
          float lambert=max(.0,dot(L,geometryNormal));
          float edge=1.-clamp(dot(H,geometryViewDir),0.,1.);
          float fresnel=.033+.179*edge*edge*edge*edge*edge;
          float u=exp2(-58.*theta*theta);
          float v=exp2(-17.*theta*theta);
          vec3 ink=sqrt(material.diffuseColor);
          vec3 lobe=fresnel*(.52*u+.44*ink*v);
          vec3 sun=directLight.color*${street?'available':'1.'};
          vec3 satin=sun*lambert*lobe;
          vec3 broad=reflectedLight.directSpecular;
          broad*=vec3(.73)/(1.+broad*2.6);
          reflectedLight.directSpecular=mix(broad,satin,.86*alignment)*(1.+.61*fibre);
          reflectedLight.indirectSpecular*=.74+.315*fibre;
        }
        if(kind==0.&&vSurface.z<.0){
          // Integrate a positive cosine over a short symmetric arc on
          // the skin. The red channel travels further across a curved
          // edge. The area correction keeps the white furnace neutral.
          vec3 w=clamp(-vSurface.z*vec3(.00286,.00129,.00082),.0001,.46);
          vec3 L=directLight.direction;
          float c=dot(geometryNormal,L);
          float g=dot(nonPerturbedNormal,L);
          vec3 t=mix(vec3(c),vec3(g),vec3(.39,.19,.105));
          vec3 x=max(w-abs(t),vec3(.0));
          vec3 diffuse=(max(vec3(0.),t)+x*x/(4.*w))/(1.+w*w/3.);
          vec3 e=material.diffuseColor*directLight.color*RECIPROCAL_PI*${street?'available':'1.'};
          float base=max(.0,c);
          ${street?`#if defined(USE_NORMALMAP) && defined(OPAQUE)
            base*=outward;
          #endif`:''}
          reflectedLight.directDiffuse=max(vec3(0.),reflectedLight.directDiffuse+e*(diffuse-base));
        }
        if(kind==0.&&vSurface.z>.0){
          vec3 L=directionalLights[0].direction;
          float light=smoothstep(-.12,.73,-dot(geometryViewDir,L));
          float cosine=max(.0,-dot(nonPerturbedNormal,L));
          float through=min(1.,vSurface.z)*light*cosine*${street?'available':'1.'};
          reflectedLight.directDiffuse+=through*vec3(1.065,.122,.049)*
            material.diffuseColor*directionalLights[0].color*RECIPROCAL_PI;
        }
      #endif
      ${street?`
        // Reconstruct a broader lobe on exposed skin. The six directional
        // coefficients in the street light grid miss the oblique light
        // entering under a brim from a sunlit opening or patch of paving.
        // Reuse the widest prefiltered radiance, keeping the local grid as
        // the reference when a person is far from the probe or indoors.
        if(vCounter.r<0.&&vCarriage>0.&&vCarriage<.5&&kind<1.5&&uMewsConvolved>0.&&uMewsWeight>0.){
          float support=1.-smoothstep(5.,13.,distance(place,uMewsCenter));
          vec3 lower=normalize(wNor-.64*groundUp(place));
          vec3 broad=textureLod(uMews,lower,5.).rgb;
          vec3 local=reflectedLight.indirectDiffuse;
          vec3 sky=material.diffuseColor*broad;
          reflectedLight.indirectDiffuse=mix(local,clamp(sky,local,3.5*local),.57*support);
          // Light returned to the socket by adjacent cheek and brow skin.
          float fill=(1.-vSurface.y)*support;
          reflectedLight.indirectDiffuse+=min(.187*broad,local)*fill;
          reflectedLight.indirectSpecular+=.029*broad*fill;
        }
      `:''}
      // Aster's ceiling strips. The diffuse floor comes from the
      // cabin bench probes, restricted to passengers in this instance.
      if(vCarriage>.5){
        float slope=vSurface.w;
        vec3 cabin=vec3(.061,.046,.029)*(1.+.34*slope);
        float access=clamp(2.-vCarriage,.0,1.);
        cabin=mix(vec3(.110,.090,.065)*(1.+.23*slope),cabin,access);
        reflectedLight.directDiffuse*=access;
        reflectedLight.directSpecular*=access;
        reflectedLight.indirectSpecular*=access;
        reflectedLight.indirectDiffuse=max(reflectedLight.indirectDiffuse*access,material.diffuseColor*cabin);
      }
      if(kind==1.){
        reflectedLight.directDiffuse*=vSurface.z*.85;
        reflectedLight.directSpecular*=.82+.18*vSurface.z;
        reflectedLight.indirectDiffuse*=.67+.25*vSurface.z;
      }
      if(kind==0.){
        reflectedLight.directDiffuse*=.68+.32*vSurface.y;
        reflectedLight.directSpecular*=vSurface.y;
      }
      reflectedLight.indirectDiffuse*=vSurface.y;
      reflectedLight.indirectSpecular*=kind==1.?sqrt(vSurface.y):vSurface.y;
    `);
}

export function skinMaterial(data,palette,probes,street){
  const {albedo,weave,header}=data;
  const params={map:albedo,alphaTest:.36,side:T.DoubleSide};
  const eye=new T.Vector3();
  const mouth=whistleTarget(header.models[63%header.models.length]);
  const offset=8*4096*header.models.length;
  const row=offset+mouth.data.length;
  const reply={value:0};
  const page=new T.Vector4(mouth.start,mouth.range,mouth.base,offset/2048);
  const grips=new Uint8Array(row+512*4);
  grips.set(mouth.data,offset);
  header.models.forEach((m,i)=>{
    if(!m.grip)return;
    grips.set(m.grip,i*4096*8);
    const offset=row+4*(160+i);
    grips[offset]=Math.round(1000*m.ride.height)-930;
    grips[offset+1]=Math.round(1000*m.ride.drop);
  });
  if(header.saddle)grips.set(header.saddle.flat(),row);
  const gripMap=new T.DataTexture(grips,512,row/2048+1);
  gripMap.name='Quay • grip and lip targets';
  gripMap.needsUpdate=true;
  const fibre=microsurface();
  const shared={uReply:reply,uLipPage:{value:page},uFibre:{value:fibre},uGrip:{value:gripMap},uCounter:{value:probes},uResidentEye:{value:eye},uResident:{value:palette},uLidScale:{value:1/header.lids}};
  const material=new T.MeshStandardMaterial({
    name:'The quay • linen, leather and skin',...params,
    normalMap:weave,normalScale:new T.Vector2(.78,-.78),roughness:.66
  });
  // A moving hair card is frequently narrower than a pixel. Resolve its
  // filtered opacity against the lit samples of the street pass. The depth
  // atlas and the opaque clothes keep their original cutout thresholds.
  material.alphaToCoverage=street;
  material.shadowSide=T.DoubleSide;
  material.onBeforeCompile=s=>skin(s,shared,false,street);
  material.customProgramCacheKey=()=>'residents-skin-10-'+Number(street);
  const depth=new T.MeshDepthMaterial({...params,depthPacking:T.RGBADepthPacking});
  depth.onBeforeCompile=s=>skin(s,shared,true);
  depth.customProgramCacheKey=()=>'residents-depth-4';
  return {material,depth,eye,gripMap,fibre,reply,detail:mouth.detail};
}
