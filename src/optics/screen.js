import {R,WATER} from '../base/space.js';

// All layers are accumulated in scene-linear light. The signed circle radius
// is measured in pixels of the original framebuffer, even at half resolution.
export const source=/* glsl */`
  vec3 sharpFrame(vec2 uv){
    vec3 color=max(vec3(0.),texture2D(uFrame,uv).rgb);
    vec3 eyeRay=uWorld*viewRay(uv);
    float dist=length(eyeRay);
    float z=depth(uv);
    // The depth buffer retains the opaque bottom behind the river.
    // Contact belongs only to the returned bed radiance. Attenuate
    // its contrast over both water paths and release it at the depth
    // where the river shader has fully scattered that return.
    vec2 radial=uCloudEye.xy-vec2(0.,weatherR)+eyeRay.xy*z;
    float column=length(radial)-${(R-WATER).toFixed(3)};
    float contact=contactShade(uv,z);
    if(column>.014){
      float share=exp2(-2.14*(column-.014))*(1.-smoothstep(.68,2.2,column));
      contact=mix(1.,contact,share);
    }
    color*=contact;
    return compositeClouds(color,uv,dist*z,eyeRay/dist);
  }
`;

export const record=/* glsl */`
  uniform vec3 uPrescription;
  uniform sampler2D uTransmission;
  void main(){
    float z=depth(vT);
    if(uPrescription.z==0.){gl_FragColor=vec4(sharpFrame(vT),z);return;}
    // A dedicated subject may provide a translucent front surface without
    // overwriting the opaque depth required by contact shadows and water.
    float thin=-16.*texelFetch(uTransmission,ivec2(gl_FragCoord.xy),0).a;
    if(thin>.02&&thin<4.)z=min(z,thin);
    float r=uPrescription.x*(uPrescription.y-1./max(z,.001));
    float stop=uPrescription.z;
    float excess=max(abs(r)-stop*.8,0.);
    float radius=min(abs(r),stop*.8)+excess/(1.+5.*excess/stop);
    gl_FragColor=vec4(sharpFrame(vT),sign(r)*radius);
  }
`;

const weights=/*glsl*/`
  float pupilWeight(float radius){return smoothstep(1.,2.55,radius);}
`;


export const separate=/*glsl*/`
  uniform sampler2D uOpticalFrame;
  uniform float uSplit;
  uniform float uClose;
  layout(location=1) out vec4 farLight;
  layout(location=2) out vec4 guide;
  layout(location=3) out vec4 middle;
  ${weights}
  void main(){
    ivec2 origin=ivec2(gl_FragCoord.xy)*2;
    ivec2 last=textureSize(uOpticalFrame,0)-1;
    vec4 nearSum=vec4(0.),farSum=vec4(0.),middleSum=vec4(0.);
    vec3 radii=vec3(0.);
    float forward=0.;
    for(int i=0;i<4;i++) {
      ivec2 offset=ivec2(i%2,i/2);
      vec4 c=texelFetch(uOpticalFrame,min(last,origin+offset),0);
      float positive=smoothstep(.6,1.2,c.w);
      float deep=smoothstep(uSplit-1.6,uSplit+1.6,c.w);
      float first=positive*(1.-smoothstep(uClose-1.3,uClose+1.3,c.w))*smoothstep(7.,10.5,uSplit);
      forward+=first;
      vec3 weights=vec3(pupilWeight(-c.w)+first,(positive-first)*(1.-deep),positive*deep);
      nearSum+=vec4(c.rgb,1.)*weights.x;
      middleSum+=vec4(c.rgb,1.)*weights.y;
      farSum+=vec4(c.rgb,1.)*weights.z;
      radii+=abs(c.w)*weights;
    }
    gl_FragColor=nearSum*.25;
    farLight=farSum*.25;
    guide=vec4(radii,forward)*.25;
    middle=middleSum*.25;
  }
`;

export const extent=/*glsl*/`
  uniform sampler2D uOpticalGuide;
  uniform sampler2D uForeground;
  uniform sampler2D uMiddle;
  uniform sampler2D uBackground;
  void main(){
    ivec2 origin=ivec2(gl_FragCoord.xy)*8;
    ivec2 last=textureSize(uOpticalGuide,0)-1;
    vec4 radius=vec4(0.);
    for(int y=0;y<8;y++)for(int x=0;x<8;x++){
      ivec2 p=min(origin+ivec2(x,y),last);
      vec4 g=texelFetch(uOpticalGuide,p,0);
      vec3 coverage=vec3(texelFetch(uForeground,p,0).w,texelFetch(uMiddle,p,0).w,texelFetch(uBackground,p,0).w);
      vec3 sizes=g.xyz/max(coverage,vec3(.002));
      radius=max(radius,vec4(sizes,sizes.x*step(.0001,coverage.x-g.w)));
    }
    gl_FragColor=radius;
  }
`;

export const spread=/*glsl*/`
  uniform sampler2D uExtent;
  uniform vec3 uPrescription;
  void main(){
    ivec2 center=ivec2(gl_FragCoord.xy);
    ivec2 last=textureSize(uExtent,0)-1;
    vec4 r=vec4(0.);
    int range=min(10,int(ceil(uPrescription.z/16.+.5)));
    for(int y=-range;y<=range;y++)for(int x=-range;x<=range;x++){
      ivec2 offset=ivec2(x,y);
      vec4 q=texelFetch(uExtent,clamp(center+offset,ivec2(0),last),0);
      vec2 d=max(vec2(0.),abs(vec2(offset))-1.5)*16.;
      r=max(r,q*step(vec4(dot(d,d)),q*q));
    }
    gl_FragColor=r;
  }
`;

export const gather=/*glsl*/`
  uniform sampler2D uForeground;
  uniform sampler2D uMiddle;
  uniform sampler2D uBackground;
  uniform sampler2D uOpticalGuide;
  uniform sampler2D uOpticalFrame;
  uniform sampler2D uSpread;
  uniform float uSamples;
  uniform vec2 uPackedUV;
  layout(location=1) out vec4 farResult;
  layout(location=2) out vec4 backResult;
  const mat2 rotateSample=mat2(-.737368879,.675490294,-.675490294,-.737368879);
  ${weights}
  float footprint(float r){
    return log2(max(1.,r*.94*inversesqrt(uSamples)));
  }
  vec4 behind(vec2 uv,vec2 delta,float radius,vec2 direction){
    vec4 sum=vec4(0.);
    float lod=footprint(radius);
    float pitch=sqrt(max(1.,radius*radius-3.65*exp2(1.84*lod)));
    for(int i=0;i<72;i++){
      if(float(i)>=uSamples)break;
      float d=sqrt((float(i)+.5)/uSamples)*pitch;
      vec2 p=uv+delta*direction*d;
      vec4 color=textureLod(uBackground,p,lod);
      float source=textureLod(uOpticalGuide,p,lod).z/max(.00001,color.w);
      float cover=smoothstep(d-1.25,d+1.25,source);
      float weight=min(1.,(radius*radius+1.)/(source*source+1.));
      sum+=color*(cover*weight);
      direction=rotateSample*direction;
    }
    return sum/uSamples;
  }
  vec4 spreadLayer(vec2 uv,vec2 delta,float reach,vec2 direction,bool front,bool occlusion,out vec4 back,out vec4 first){
    vec4 sum=vec4(0.);
    back=vec4(0.);
    first=vec4(0.);
    float lod=footprint(reach);
    float width=max(.75,exp2(lod));
    float variance=3.65*exp2(lod*1.84);
    float pitch=sqrt(max(1.,reach*reach-variance));
    float pixelArea=pitch*pitch/uSamples;
    for(int i=0;i<72;i++){
      if(float(i)>=uSamples)break;
      float d=sqrt((float(i)+.5)*pixelArea);
      vec2 p=uv+delta*direction*d;
      vec4 g=textureLod(uOpticalGuide,p,lod);
      vec4 color=front?textureLod(uForeground,p,lod):textureLod(uMiddle,p,lod);
      float radius=(front?g.x:g.y)/max(.00001,color.w);
      float q=sqrt(max(1.,radius*radius-variance));
      float coverage=smoothstep(d-width,d+width,q);
      float cut=clamp((q+width-pitch)/width,0.,1.);
      float a=width/q;
      float mass=1.-cut*(.375*a-.1*a*a);
      float weight=coverage*pixelArea/max(.49*pixelArea,mass*q*q);
      float ratio=front?clamp(g.w/max(.00001,color.w),0.,1.):0.;
      sum+=color*(weight*(1.-ratio));
      first+=color*(weight*ratio);
      if(front&&occlusion){
        vec4 rear=textureLod(uOpticalFrame,p/uPackedUV,0.);
        back+=vec4(rear.rgb,1.)*(1.-pupilWeight(-rear.w));
      }
      direction=rotateSample*direction;
    }
    back/=uSamples;
    return sum;
  }
  vec4 atop(vec4 foreground,vec4 background){
    if(foreground.w<.002)return background;
    vec3 color=foreground.rgb/foreground.w;
    float remaining=1.-min(1.,foreground.w);
    remaining*=smoothstep(.004,.056,background.w);
    vec3 backdrop=background.rgb/max(background.w,.0001);
    return vec4(mix(color,backdrop,remaining),1.);
  }
  void main(){
    vec2 delta=.5/vec2(textureSize(uOpticalGuide,0));
    vec2 tileUV=gl_FragCoord.xy/(vec2(textureSize(uSpread,0))*8.);
    vec4 reach=textureLod(uSpread,tileUV,0.);
    vec4 g=textureLod(uOpticalGuide,vT,0.);
    gl_FragColor=vec4(0.);
    farResult=vec4(0.);
    backResult=vec4(0.);
    if(reach.x<.98&&g.y+g.z==0.)return;
    float pattern=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float angle=pattern*1.3;
    vec2 direction=vec2(cos(angle),sin(angle));
    vec4 first=vec4(0.);
    if(reach.x>.98)gl_FragColor=spreadLayer(vT,delta,reach.x,direction,true,reach.w>.98,backResult,first);
    if(g.y+g.z+g.w>.0){
      vec4 cover=vec4(0.),other=vec4(0.),empty=vec4(0.);
      if(reach.y>.5)cover=spreadLayer(vT,delta,reach.y,direction,false,false,other,empty);
      if(reach.z>.5&&cover.w<1.&&first.w<1.){
        float deep=textureLod(uBackground,vT,0.).w;
        float radius=deep>.002?g.z/deep:reach.z;
        farResult=behind(vT,delta,radius,direction);
      }
      // Both bands contain absolute fractions of the same pupil. The
      // larger circle can only be seen through its remaining open area.
      farResult=atop(first,atop(cover/max(.001,1.-first.w),farResult));
    }
  }
`;

export const depthOfFieldGLSL=/*glsl*/`
  ${source}
  ${weights}
  uniform bool uOpticalActive;
  uniform sampler2D uOpticalFrame;
  uniform sampler2D uNearSum;
  uniform sampler2D uFarSum;
  uniform sampler2D uBackSum;
  uniform vec2 uPackedUV;
  vec3 fineFocus(vec4 c,vec2 uv){
    float r=abs(c.w);
    if(r<.45||r>=2.55)return c.rgb;
    vec3 sum=c.rgb;
    float weight=1.;
    vec2 a=vec2(.595*r,0.);
    for(int i=0;i<8;i++){
      vec4 q=textureLod(uOpticalFrame,uv+a/uSize,0.);
      float w=1.-smoothstep(.75,2.9,abs(q.w-c.w));
      sum+=q.rgb*w;
      weight+=w;
      a=mat2(.70710678,.70710678,-.70710678,.70710678)*a;
    }
    return mix(c.rgb,sum/weight,smoothstep(.45,1.38,r));
  }
  vec3 throughPupil(vec2 uv){
    if(!uOpticalActive)return sharpFrame(uv);
    vec4 c=textureLod(uOpticalFrame,uv,0.);
    vec2 p=uv*uPackedUV;
    vec3 base=fineFocus(c,uv);
    vec4 fore=textureLod(uNearSum,p,0.);
    if(c.w>1.){
      vec4 farLight=textureLod(uFarSum,p,0.);
      if(farLight.w>.0001)base=mix(base,farLight.rgb/farLight.w,pupilWeight(c.w));
    }
    if(fore.w>.0001){
      vec3 nearLight=fore.rgb/fore.w;
      if(c.w< -1.){
        vec4 under=textureLod(uBackSum,p,0.);
        vec3 fill=mix(nearLight,under.rgb/max(.0001,under.w),smoothstep(.003,.08,under.w));
        base=mix(base,fill,pupilWeight(-c.w));
      }
      base=mix(base,nearLight,min(1.,fore.w));
    }
    return base;
  }
`;
