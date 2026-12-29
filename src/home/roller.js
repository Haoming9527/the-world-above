import {HOME} from '../base/space.js';

// Project a square pixel onto the vertical section through the sill.
// A strip parallel to the track has trapezoidal coverage when the
// camera is oblique. Integrate from the eye side upward, skipping the
// parts below the silhouette already cast by nearer ridges.
const profile=/*glsl*/`
struct Rail {
  float q;
  float w;
  float n;
  float inverseDepth;
};
float projectRail(Rail p,float t,float h,float d){
  // Perspective moves the near side faster than the far side.
  return (h+t*d-p.q)/(1.+d*p.inverseDepth);
}
float boundary(Rail p,float x,inout float start){
  float tail=clamp(.5*(p.w+p.n)-abs(x),.0,p.n);
  float cdf=.5+sign(x)*(min(abs(x),.5*(p.w-p.n))+
      .5*(p.n-tail*tail/p.n))/p.w;
  float span=max(cdf-start,.0);
  start+=span;
  return span;
}
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && defined(SHADOWMAP_TYPE_PCF)
  uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
  // Partial shading by the stiles, rail and the loggia overhead. Anchor
  // the quadrature to the crest so adjacent pixels share the light field.
  float crestSun(vec3 origin){
    DirectionalLightShadow shade=directionalLightShadows[0];
    vec4 sc=directionalShadowMatrix[0]*vec4(origin+vec3(0.,shade.shadowNormalBias,0.),1.);
    sc.xyz/=sc.w;
    #ifdef USE_REVERSED_DEPTH_BUFFER
      sc.z-=shade.shadowBias;
    #else
      sc.z+=shade.shadowBias;
    #endif
    // Two equal-area annuli and antipodal pairs at their RMS radii.
    // A centre tap would bias half-shadowed groove edges toward one face.
    vec2 r=shade.shadowRadius/shade.shadowMapSize;
    vec2 a=vec2(.461940,.191342)*r,b=vec2(-.191342,.461940)*r;
    vec2 c=vec2(.331414,.800103)*r,d=vec2(-.800103,.331414)*r;
    float v=texture(directionalShadowMap[0],vec3(sc.xy+a,sc.z))
           +texture(directionalShadowMap[0],vec3(sc.xy-a,sc.z))
           +texture(directionalShadowMap[0],vec3(sc.xy+b,sc.z))
           +texture(directionalShadowMap[0],vec3(sc.xy-b,sc.z))
           +texture(directionalShadowMap[0],vec3(sc.xy+c,sc.z))
           +texture(directionalShadowMap[0],vec3(sc.xy-c,sc.z))
           +texture(directionalShadowMap[0],vec3(sc.xy+d,sc.z))
           +texture(directionalShadowMap[0],vec3(sc.xy-d,sc.z));
    return mix(1.,v*.125,shade.shadowIntensity);
  }
#else
  float crestSun(vec3 origin){return 1.;}
#endif
// Integrate the same metallic GGX lobe as a resolved piece of track.
vec3 railLight(vec3 n,vec3 v,vec3 p,vec3 f0,float r,vec3 sun){
  float nl=max(.0,dot(n,sunInRoom)),nv=max(.0,dot(n,v));
  vec3 h=(v+sunInRoom)/max(.00001,length(v+sunInRoom));
  vec3 F=F_Schlick(f0,1.,max(.0,dot(v,h)));
  float D=D_GGX(r*r,max(.0,dot(n,h)));
  float G=V_GGX_SmithCorrelated(r*r,nl,nv);
  vec2 ab=textureLod(dfgLUT,vec2(r,nv),0.).rg;
  vec3 singleScatter=f0*ab.x+ab.y;
  vec3 compensation=1.+f0*(1./max(.01,ab.x+ab.y)-1.);
  return compensation*(sun*(G*D*nl)*F+singleScatter*sampleStudio(reflect(-v,n),p,r));
}
uniform float sillSlide;
vec3 sillLight(Rail p,vec3 v,float t,float s,vec3 beam){
  // Extrusions in order of increasing distance from the eye. Both
  // approaches see the same section with the axes reversed. In each
  // vector x is the exposed web, y the bevel, z the tread, w the back.
  float start=.0,shine=.0,burnished=.0,wallLight=.0,wallArea=.0;
  vec4 steel=vec4(.0),bronze=vec4(.0);
  vec3 dir=v/max(.0001,abs(v.z));
  vec3 pos=cameraPosition-dir*abs(cameraPosition.z+3.797);
  float clearSlot=1.;
  // A low ray from this side can skim under the cassette to the
  // first visible shoulder. Test its run against the three bearing
  // points of the 2 mm round, including the 2 mm panel setback.
  vec3 run=vec3(.0185,.01991421,.0205)-(.01225+.002*s);
  vec3 margin=s*sunInRoom.z*vec3(.002,.00258579,.004)-sunInRoom.y*run;
  float undercut=smoothstep(-.00005,.00005,min(min(margin.x,margin.y),margin.z));
  for(int i=0;i<3;i++){
    float d=.052*float(i-1);
    float axis=1.5+s*float(i-1);
    float centreX=pos.x-d*dir.x;
    // The wheel rolls inside the bronze cassette. A closed door
    // hides that tread and every ridge behind it from the eye.
    float gap=abs(abs(centreX)-1.289*(axis+(axis<1. ? .003+sillSlide : .0)))-.6265;
    float span=clamp(.5*p.w*length(vec2(1.,dir.x)),.001,.02);
    float visor=clearSlot;
    float opening=smoothstep(-span,span,gap);
    clearSlot*=opening;
    float head=start;
    boundary(p,projectRail(p,t,.0135,d-.022),start);
    bronze.x+=visor*boundary(p,projectRail(p,t,.016,d-.022),start);
    bronze.y+=visor*boundary(p,projectRail(p,t,.018,d-.020),start);
    float apron=boundary(p,projectRail(p,t,.018,d-.0045),start);
    // The 2 mm round is two 45 degree chords. The hidden half
    // reappears at steeper elevations, first along the upper chord.
    steel.x+=clearSlot*boundary(p,projectRail(p,t,.024,d-.0045),start);
    steel.y+=clearSlot*boundary(p,projectRail(p,t,.026,d-.0025),start);
    float cap=boundary(p,projectRail(p,t,.026,d+.0025),start);
    steel.z+=clearSlot*cap;
    steel.w+=clearSlot*boundary(p,max(projectRail(p,t,.02541421,d+.00391421),projectRail(p,t,.024,d+.0045)),start);
    float reveal=boundary(p,projectRail(p,t,.018,d+.020),start);
    bronze.z+=visor*apron+clearSlot*reveal;
    bronze.w+=clearSlot*boundary(p,max(projectRail(p,t,.01741421,d+.02141421),projectRail(p,t,.016,d+.022)),start);
    float exposed=visor*apron*mix(undercut,1.,opening)+clearSlot*reveal;
    if(exposed>.0){
      float face=d+.01225*sign(reveal-apron);
      vec3 centre=vec3(pos.x-face*dir.x,54.018,-3.797-s*face);
      burnished+=exposed*crestSun(centre);
    }
    if(start>head){
      vec3 centre=vec3(centreX,54.026,-3.797-s*d);
      float reach=clearSlot*crestSun(centre);
      shine+=cap*reach;
      wallLight+=(start-head)*reach;
      wallArea+=start-head;
    }
  }
  float seal=max(.0,1.-dot(steel+bronze,vec4(1.)));
  vec3 top=vec3(.0,1.,.0),web=vec3(.0,.0,s);
  vec3 nose=vec3(.0,.707107,s*.707107);
  vec3 SS=trackSteel,BR=trackLiner;
  vec3 lateral=beam*(wallLight/max(.000001,wallArea));
  vec3 cap=railLight(top,v,pos,SS,.393,beam*(shine/max(.000001,steel.z)));
  vec3 side=railLight(web,v,pos,SS,.393,lateral);
  // The average angular deviation within a quarter round adds
  // approximately sin(pi/8) to the derivative roughness.
  vec3 edge=railLight(nose,v,pos,SS,.76,lateral);
  vec3 sill=railLight(top,v,pos,BR,.292,beam*(burnished/max(.000001,bronze.z)));
  vec3 fillet=railLight(nose,v,pos,BR,.69,lateral);
  vec3 rubber=railLight(web,v,pos,vec3(.04),.85,lateral);
  return steel.x*side+steel.y*edge+steel.z*cap+steel.w*edge+
      bronze.x*side*BR/SS+(bronze.y+bronze.w)*fillet+bronze.z*sill+seal*rubber;
}
`;
export function rollers(m,slide){
  const albedo=(mat)=>({value:mat.userData.albedo});
  for(const source of [m.seal,m.steel,m.champagne]){
    const before=source.onBeforeCompile;
    const key=source.customProgramCacheKey();
    // Static material copies are made by the room batcher. Moving
    // leaves keep the shared dynamic program and never use this patch.
    source.customProgramCacheKey=function(){return this===source?key:key+'-sill'};
    source.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      if(!this.customProgramCacheKey().includes('-sill-room-light-0'))return;
      Object.assign(shader.uniforms,{sillSlide:slide,trackSteel:albedo(m.steel),trackLiner:albedo(m.champagne)});
      const shared='varying highp vec4 trackRay;\n';
      shader.vertexShader=shared+shader.vertexShader.replace('#include <begin_vertex>',/*glsl*/`
        #include <begin_vertex>
        vec3 sill=(modelMatrix*vec4(transformed,1.)).xyz;
        float profile=step(sill.y,54.0261)*step(${source===m.seal?'53.9884':'54.005'},sill.y)
                     *step(abs(sill.z+3.797),.099)*step(abs(sill.x),3.871);
        trackRay=vec4(cameraPosition-sill,profile);
      `);
      shader.fragmentShader=shared+'uniform vec3 trackSteel,trackLiner;\n'+shader.fragmentShader
        .replace('void main() {',profile+'\nvoid main() {')
        .replace('#include <opaque_fragment>',/*glsl*/`
          float eyeSide=cameraPosition.z+3.797;
          float eyeHeight=cameraPosition.y-${HOME.toFixed(2)};
          float slope=abs(trackRay.y)/max(.00001,abs(trackRay.z));
          float q=eyeHeight-slope*abs(eyeSide);
          vec2 dp=abs(vec2(dFdx(q),dFdy(q)));
          float w=max(.000001,max(dp.x,dp.y));
          float pitch=max(.008,.052*slope)/w;
          // A separable footprint degenerates to a box on nearly axial
          // tracks. Near the sampling limit preserve a small tent width
          // across the strip to suppress residual phase beating.
          float tail=mix(.68,.0001,smoothstep(1.68,3.32,pitch));
          Rail ray=Rail(q,w,max(tail*w,min(dp.x,dp.y)),1./max(.1,abs(eyeSide)));
          float amount=(1.-smoothstep(2.1,5.,pitch))
                      *smoothstep(.18,.4,abs(eyeSide))*step(.038,eyeHeight);
          #if NUM_DIR_LIGHTS > 0
            if(amount>.0&&trackRay.w>.99&&uStudioWeight>.0){
              #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && defined(SHADOWMAP_TYPE_PCF)
                vec3 key=directionalLights[0].color;
              #else
                vec3 key=directLight.color;
              #endif
              vec3 area=sillLight(ray,normalize(trackRay.xyz),slope,sign(eyeSide),key);
              outgoingLight=mix(outgoingLight,area,amount);
            }
          #endif
          #include <opaque_fragment>
        `);
    };
  }
}
