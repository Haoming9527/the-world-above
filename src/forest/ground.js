import {Matrix4,Vector4} from 'three'

// Make the same receiver available to the terrain and to other outdoor
// finishes. The renderer allocates its comparison texture inside the
// shadow pass. Live uniforms follow that texture even after a tier change.
export function localSunUniforms(){
  const fallback=new Matrix4(),params=new Vector4()
  const sampler={
    source:null,renderer:null,
    get value(){
      if(!this.renderer?.shadowMap?.enabled||!this.source?.castShadow)return null
      const texture=this.source.shadow?.map?.depthTexture
      return texture?.compareFunction!=null?texture:null
    }
  }
  return {
    sNearby:sampler,
    sNearbyMatrix:{get value(){return sampler.source?.shadow?.matrix??fallback}},
    sNearbySize:{get value(){
      if(!sampler.value)return params.set(0,0,0,0)
      const shadow=sampler.source.shadow
      return params.set(shadow.radius/shadow.mapSize.x,shadow.bias,shadow.normalBias,shadow.intensity)
    }}
  }
}

export function attachLocalSun(uniforms,sun,renderer){
  const slot=uniforms?.sNearby
  if(!slot||!sun?.key||!renderer)return ()=>{}
  slot.source=sun.key
  slot.renderer=renderer
  return ()=>{
    if(slot.source!==sun.key)return
    slot.source=null
    slot.renderer=null
  }
}

// Include after the municipal shadow atlas, which supplies shadowVisibility,
// mapDist and the projection from the moving solar relay.
export const localSunGLSL=/*glsl*/`
uniform highp sampler2DShadow sNearby;
uniform mat4 sNearbyMatrix;
uniform vec4 sNearbySize;
float deepShadow(vec2 uv,float limit){
  return smoothstep(16.,26.,limit-mapDist(uv));
}
float remoteSun(vec3 point){
  if(sFoot.z<=0.)return 1.;
  vec4 t=sTight*vec4(point,1.);
  if(t.w<=0.)return 1.;
  vec2 q=t.xy/t.w*.5+.5;
  if(any(greaterThan(abs(q-.5),vec2(.496))))return 1.;
  vec2 samplePos=q/sFoot.z-.5;
  vec2 st=fract(samplePos);
  vec2 stepSize=sFoot.zz*vec2(.5,1.);
  vec2 uv=(floor(samplePos)+.5)*stepSize;
  float limit=length(sLight-point);
  float a=mix(deepShadow(uv,limit),deepShadow(uv+vec2(stepSize.x,0.),limit),st.x);
  float b=mix(deepShadow(uv+vec2(0.,stepSize.y),limit),deepShadow(uv+stepSize,limit),st.x);
  return 1.-mix(a,b,st.y);
}
float localSunVisibility(vec3 point,vec3 normal){
  float d=distance(cameraPosition,point);
  if(sNearbySize.w<=0.||d>=14.4)return shadowVisibility(point,normal);
  vec4 coordinate=sNearbyMatrix*vec4(point+normal*sNearbySize.z,1.);
  vec3 p=coordinate.xyz/coordinate.w;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  if(edge>.49||p.z<0.||p.z>1.)return shadowVisibility(point,normal);
  #ifdef USE_REVERSED_DEPTH_BUFFER
    p.z-=sNearbySize.y;
  #else
    p.z+=sNearbySize.y;
  #endif
  float radius=sNearbySize.x*1.56;
  float shadow=texture(sNearby,p);
  for(int i=0;i<8;i++){
    float a=float(i)*2.39996323;
    vec2 offset=vec2(cos(a),sin(a))*sqrt((float(i)+.5)*.125);
    shadow+=texture(sNearby,p+vec3(radius*offset,0.));
  }
  float fine=min(shadow/9.,remoteSun(point));
  float amount=(1.-smoothstep(8.,14.4,d))*(1.-smoothstep(.39,.49,edge))*sNearbySize.w;
  if(amount>.999)return fine;
  return mix(shadowVisibility(point,normal),fine,amount);
}
`

// A single sampler holds the crown radius and subcell root coordinates.
// The upper bit of G marks sheltered trees clear of structures and tracks.
// The spare alpha plane carries the five channels of the forest-floor scan.
export const forestShadeGLSL=/*glsl*/`
uniform sampler2D uForestShade;
vec2 forestFoot(vec2 p,ivec2 cell,ivec2 dims,vec2 metre){
  ivec2 address=ivec2((cell.x+dims.x)%dims.x,clamp(cell.y,0,dims.y-1));
  vec3 root=texelFetch(uForestShade,address,0).rgb;
  if(root.r<.01)return vec2(0.);
  bool deep=root.g>.5;
  root.g=(root.g*255.-(deep?128.:0.))/127.;
  vec2 delta=(p-vec2(cell)-root.gb)*metre;
  float d2=dot(delta,delta);
  float radius=12.*root.r;
  float core=exp2(-d2*52./max(.36,radius*radius));
  float reach=clamp(radius*.31,.78,2.4)*(.85+.22*root.b);
  float fall=1.-smoothstep(.10,reach*reach,d2);
  vec2 off=abs(p-vec2(cell)-.5);
  vec2 feather=1.-smoothstep(vec2(.42),vec2(.98),off);
  float mass=deep?feather.x*feather.y:0.;
  float under=max(fall,mass);
  float rootZone=1.-smoothstep(.0,.39,d2/max(.36,radius*radius));
  float diffuse=mix(.31,.25,root.b)*rootZone*feather.x*feather.y;
  return vec2(.65*core+.086*under+diffuse,deep?under:fall*(.56+.36*root.g));
}
vec2 forestVisibilityAt(vec2 uv,vec3 point,vec3 sun,vec3 up,inout vec3 base,float footprint,float beam){
  ivec2 dims=textureSize(uForestShade,0);
  if(dims.x<2)return vec2(1.);
  vec2 here=vec2(16084.95439,20480.)*(uv-.5);
  vec2 field=max(vec2(-224.,-132.)-here,here-vec2(174.,152.));
  float natural=smoothstep(0.,7.,max(field.x,field.y));
  float d=distance(cameraPosition,point);
  float s=max(.70,length(vec2(0.,2560.)-point.xy)/2560.);
  vec2 scale=vec2(16084.95439*s,20480.);
  vec2 tangent=vec2(dot(sun,vec3(up.y,-up.x,0.)),sun.z);
  vec2 leaf=uv*vec2(6993.,8904.);
  if(natural<=0.)return vec2(1.);
  float lod=clamp(log2(max(1.,footprint*float(dims.x)/6993.))-.31,0.,3.2);
  float density=textureLod(uForestShade,uv,lod).r;
  float indirect=1.-.21*min(1.,density*1.66);
  float direct=1.;
  if(dims.x>1000&&d<565.&&density>.001){
    vec2 p=uv*vec2(dims);
    ivec2 first=ivec2(floor(p-.5));
    vec2 metre=scale/vec2(dims);
    vec2 weight=forestFoot(p,first,dims,metre)
      +forestFoot(p,first+ivec2(1,0),dims,metre)
      +forestFoot(p,first+ivec2(0,1),dims,metre)
      +forestFoot(p,first+ivec2(1,1),dims,metre);
    float close=1.-smoothstep(78.,132.,d);
    float cover=1.-smoothstep(390.,565.,d);
    indirect*=mix(1.,max(.17,1.-weight.x*(.84+.16*close)),cover);
    float litter=clamp(.48*weight.y+.62*weight.x,0.,1.);
    base=mix(base,base*vec3(.86,.57,.49),litter*cover*natural*(1.-.55*close));
    #ifndef DISTANT_PATH
    if(weight.y>.006&&d<60.){
      // The two small rects hold the measured GL normal slopes. Wrapped
      // margins permit a filtered lookup even at the joint of two tiles.
      vec2 st=fract(leaf+.021*sin(uv.yx*vec2(12783.,956.)*6.283185307));
      float level=clamp(log2(max(.001,footprint)*768.),0.,4.67);
      vec2 coord=(vec2(32.)+768.*st)/vec2(dims);
      vec3 pigment=vec3(textureLod(uForestShade,coord,level).a,
                        textureLod(uForestShade,coord+vec2(.5,0.),level).a,
                        textureLod(uForestShade,coord+vec2(0.,.5),level).a);
      float cover=smoothstep(.048,.97,weight.y+.45*(pigment.g-.23));
      cover*=natural*(1.-smoothstep(26.,60.,d));
      base=mix(base,pow(pigment,vec3(2.2)),.82*cover);
      if(d<18.){
        vec2 q=(vec2(928.,1056.)+352.*st)/vec2(dims);
        float fine=clamp(level-1.125,0.,3.7);
        vec2 n=vec2(textureLod(uForestShade,q,fine).a,
                    textureLod(uForestShade,q+vec2(416./1792.,0.),fine).a)*2.-1.;
        float irradiance=sqrt(max(.02,1.-dot(n,n)))+
          dot(n*vec2(1.,-1.),tangent)/max(.24,dot(up,sun));
        direct=mix(1.,clamp(irradiance,0.,2.15),cover*(1.-smoothstep(8.,18.,d)));
      }
    }
    #endif
  }
  // Once individual leaves leave the two shadow maps, trace the same
  // direction across a vertically graded leaf layer. Limit the step length
  // to about one crown spacing even under the low morning relay.
  if(d>170.&&beam>0.&&uFlux.r>0.&&dot(up,sun)>.002){
    float elevation=max(.076,dot(up,sun));
    vec2 stepTowardLight=tangent/(scale*elevation);
    float spacing=length(stepTowardLight*vec2(dims));
    // Pair equal optical weights across the crown centre. The footprint
    // widens by a factor of two at each coarser level of the cover map.
    int pairs=clamp(int(ceil(6.35*spacing*exp2(-lod))),1,9);
    int count=2*pairs;
    float width2=1./float(count*count);
    vec2 middle=uv+stepTowardLight*10.;
    float tau=0.;
    for(int i=0;i<pairs;i++){
      float t=(float(i)+.5)/float(count);
      // Integrate the parabolic leaf profile through this interval.
      // Sample at its weighted centre to integrate a linear ramp exactly.
      float weight=1.38-4.56*t*t-.38*width2;
      t*=1.-.76*width2/weight;
      vec2 offset=stepTowardLight*(12.6*t);
      float leaf=textureLod(uForestShade,middle+offset,lod).r+textureLod(uForestShade,middle-offset,lod).r;
      tau+=leaf*weight;
    }
    // The radius channel holds radius / 12 m, averaged over roughly 90 m².
    // At the prevailing mature radius (5 m), mean cover is 2.1 R. Allow
    // a little light from unresolved canopy gaps.
    float shield=.957*(1.-exp(-2.1*tau/(float(count)*elevation)));
    direct-=smoothstep(170.,dims.x<1000?657.:855.,d)*shield;
  }
  return mix(vec2(1.),vec2(indirect,direct),natural);
}
vec2 forestVisibility(vec2 uv,vec3 point,vec3 sun,vec3 up,inout vec3 base,float beam){
  vec2 leaf=uv*vec2(6993.,8904.);
  float footprint=max(length(dFdx(leaf)),length(dFdy(leaf)));
  return forestVisibilityAt(uv,point,sun,up,base,footprint,beam);
}
vec2 forestVisibility(vec2 uv,vec3 point,vec3 sun,vec3 up,inout vec3 base){
  return forestVisibility(uv,point,sun,up,base,1.);
}
vec2 forestVisibility(vec2 uv,vec3 point,vec3 sun,vec3 up){
  vec3 base=vec3(1.);
  return forestVisibility(uv,point,sun,up,base,1.);
}
`
