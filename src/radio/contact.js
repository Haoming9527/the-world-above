// Two millimetres of wire fall below the width of the studio shadow filter.
// Resolve these particular casters analytically on the wood that carries them.
// All coordinates are in the board's own metres, including after batching.
export const placement={x:-.128,z:.392,yaw:-.235};
const c=Math.cos(placement.yaw),s=Math.sin(placement.yaw);
const micro=/*glsl*/`
varying vec3 vPlank;
uniform sampler2D contactVisibility;
float bendShadow(vec3 ray,vec3 a,vec3 b,float radius,float footprint){
  vec3 v=b-a;
  vec3 p=a-dot(a,ray)*ray;
  vec3 q=v-dot(v,ray)*ray;
  float u=clamp(-dot(p,q)/max(dot(q,q),1e-10),0.,1.);
  float t=dot(a+u*v,ray);
  float d=length(p+u*q);
  float blur=footprint+.004625*max(t,0.);
  return step(0.,t)*(1.-smoothstep(radius-blur,radius+blur,d))
    *min(1.,radius*1.7/blur);
}
float wireShadow(vec2 plank,vec3 ray,float footprint){
  mat2 invYaw=mat2(${c},${s},${-s},${c});
  vec3 p=vec3(0.);
  p.xz=invYaw*(plank-vec2(${placement.x},${placement.z}));
  ray.xz=invYaw*ray.xz;
  float coverage=0.;
  if(abs(ray.z)>.05){
    float t=(.055-p.z)/ray.z;
    float height=ray.y*t;
    if(t>=0.&&height<.045){
      vec2 radial=vec2(abs(p.x+t*ray.x)-.033,(height-.021208)/.836);
      float d=length(radial)-.02428;
      float width=.00109;
      float blur=footprint+t*.004625;
      float line=1.-smoothstep(width-blur,width+blur,abs(d));
      coverage=max(.067*(1.-smoothstep(-blur,blur,d)),line*min(1.,width*1.7/blur));
    }
  }
  for(int i=0;i<2;i++){
    float side=float(i)*2.-1.;
    vec3 a=vec3(.063*side,.014,.0512)-p;
    vec3 b=vec3(.063*side,.0039,-.025)-p;
    vec3 e=vec3(.062*side,.0018,-.048)-p;
    vec3 f=vec3(.054*side,.018,-.081)-p;
    coverage=max(coverage,bendShadow(ray,a,b,.00102,footprint));
    coverage=max(coverage,bendShadow(ray,b,e,.00177,footprint));
    coverage=max(coverage,bendShadow(ray,e,f,.00177,footprint));
  }
  return coverage;
}
`;
const combine=/*glsl*/`
   vec2 bb=vPlank.xy;
   vec2 st=(bb+vec2(.321,-.501))/vec2(.642,-.496);
   float access=texture2D(contactVisibility,st).r;
   vec2 gradX=dFdx(bb),gradY=dFdy(bb);
   vec3 px=-dFdx(vViewPosition),py=-dFdy(vViewPosition);
   if(vPlank.z>.96){
      // Broad indirect shadows are already integrated. Restore just the
      // contact frequencies lost when the room atlas is filtered.
      reflectedLight.indirectDiffuse*=mix(.23,1.,access);
      reflectedLight.indirectSpecular*=access;
      #if NUM_DIR_LIGHTS > 0
        if(bb.x<.048 && bb.y>.102){
          float hand=sign(gradX.x*gradY.y-gradX.y*gradY.x);
          vec3 tx=hand*normalize(px*gradY.y-py*gradX.y);
          vec3 tz=hand*normalize(py*gradX.x-px*gradY.x);
          vec3 ty=cross(tz,tx);
          vec3 sun=directionalLights[0].direction;
          vec3 ray=vec3(dot(sun,tx),dot(sun,ty),dot(sun,tz));
          float footprint=.00013+.43*max(length(gradX),length(gradY));
          float sunVis=1.-.96*wireShadow(bb,ray,footprint);
          reflectedLight.directDiffuse*=sunVis;
          reflectedLight.directSpecular*=sunVis;
        }
      #endif
   }
`;
export function supportMaterial(wood,visibility){
  const surface=wood.clone();
  surface.name='Oil-rubbed oak • nightstand top';
  surface.onBeforeCompile=function(shader){
    shader.uniforms.contactVisibility={value:visibility};
    shader.vertexShader='varying vec3 vPlank;\n'+shader.vertexShader.replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\n vPlank=vec3(uv.y-.964,.828-uv.x,normal.y);'
    );
    shader.fragmentShader=micro+shader.fragmentShader.replace(
      '#include <lights_fragment_end>','#include <lights_fragment_end>\n'+combine
    );
  };
  return surface;
}

// At a grazing approach the raised bezel conceals the edge of the dial.
// The same aperture determines where the sun can reach the enamel. Use
// actual pivot heights for hand shadows below the room shadow-map scale.
export function dialMaterial(face,angles){
  face.onBeforeCompile=function(shader){
    shader.uniforms.readingAngles={value:angles};
    shader.fragmentShader=/*glsl*/`
      uniform vec3 readingAngles;
      float handShade(vec2 p,float angle,float len,float tail,float width,float softness){
        float s=sin(angle),c=cos(angle);
        vec2 v=mat2(c,-s,s,c)*p;
        float r=width*.5*(1.-.44*max(0.,v.y/len));
        float sdf=max(abs(v.x)-r,max(v.y-len,-v.y-tail));
        return smoothstep(-softness,softness,sdf);
      }
    `+shader.fragmentShader.replace('#include <lights_fragment_end>',/*glsl*/`
      #include <lights_fragment_end>
      vec2 place=(vMapUv-.75)*(.04255*1024./248.);
      float recess=smoothstep(.030,.042,length(place));
      reflectedLight.indirectDiffuse*=1.-.38*recess*recess;
      reflectedLight.indirectSpecular*=1.-.62*recess;
      #if NUM_DIR_LIGHTS > 0
        vec2 da=dFdx(place),db=dFdy(place);
        vec3 px=-dFdx(vViewPosition),py=-dFdy(vViewPosition);
        float ori=sign(da.x*db.y-da.y*db.x);
        vec3 tx=ori*normalize(px*db.y-py*da.y);
        vec3 ty=ori*normalize(py*da.x-px*db.x);
        vec3 n=cross(tx,ty);
        vec3 sun=directionalLights[0].direction;
        vec2 slope=vec2(dot(sun,tx),dot(sun,ty))/max(.012,dot(sun,n));
        float aa=.00009+.55*max(length(da),length(db));
        float sunVis=1.-smoothstep(.0418-aa,.0418+aa,length(place+.0085*slope));
        sunVis*=min(handShade(place+.0014*slope,readingAngles.x,.0228,.0058,.0046,aa),
                   handShade(place+.00295*slope,readingAngles.y,.0347,.0062,.0034,aa));
        sunVis*=handShade(place+.0045*slope,readingAngles.z,.0368,.011,.00128,aa);
        reflectedLight.directDiffuse*=sunVis;
        reflectedLight.directSpecular*=sunVis;
      #endif
    `);
  };
}

// Top of the clock casting and the round acoustic opening just behind the
// warp. Open area is a small fraction of the fabric, so the cone is faint.
export function baffleMaterial(m){
  m.onBeforeCompile=function(shader){
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',/*glsl*/`
      #include <map_fragment>
      vec2 baffle=vMapUv*.029;
      float hole=length(baffle-vec2(-.061,.009));
      diffuseColor.rgb*=mix(.806,1.,smoothstep(.038,.042,hole));
    `).replace('#include <lights_fragment_end>',/*glsl*/`
      #include <lights_fragment_end>
      vec2 centre=baffle-vec2(.065,0.);
      float outerGap=max(0.,length(centre)-.0504);
      float seal=1.-.64*exp(-outerGap*410.);
      float edgeGap=min(.1225-abs(baffle.x),.054-abs(baffle.y));
      seal*=mix(.75,1.,smoothstep(.0001,.0018,edgeGap));
      reflectedLight.indirectDiffuse*=seal;
      reflectedLight.indirectSpecular*=seal;
      #if NUM_DIR_LIGHTS > 0
        vec2 da=dFdx(baffle),db=dFdy(baffle);
        vec3 px=-dFdx(vViewPosition),py=-dFdy(vViewPosition);
        float ori=sign(da.x*db.y-da.y*db.x);
        vec3 tx=ori*normalize(px*db.y-py*da.y);
        vec3 ty=ori*normalize(py*da.x-px*db.x);
        vec3 n=cross(tx,ty);
        vec3 sun=directionalLights[0].direction;
        vec2 slope=vec2(dot(sun,tx),dot(sun,ty))/max(.012,dot(sun,n));
        float aa=.00010+.55*max(length(da),length(db));
        float rimDist=min(length(centre+.0029*slope)-.0504,
                  min(length(centre+.0066*slope)-.0476,length(centre+.0121*slope)-.0443));
        float sunVis=smoothstep(-aa,aa,rimDist);
        reflectedLight.directDiffuse*=sunVis;
        reflectedLight.directSpecular*=sunVis;
      #endif
    `);
  };
}
