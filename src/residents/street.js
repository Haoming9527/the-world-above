import * as T from 'three';

// The last outdoor tier keeps the fitted silhouette and the full walking
// palette. Eyes, individual hair fibres and embroidery are below the sampling
// limit. Read the diffuse chart at a covered sample and restrict the filter
// to the chart padding so a sleeve never picks up the neighbouring face.
const vertex=/*glsl*/`
  uniform sampler2D uResident;
  attribute vec4 ids,blend,coat,trousers;
  attribute vec2 finish;
  centroid varying vec4 cloth;
  centroid varying vec2 clothUV;
  varying vec2 response;
  void joint(inout vec4 q,inout vec4 d,float index,float portion){
    ivec2 at=ivec2(int(2.*index),int(coat.w));
    q+=portion*texelFetch(uResident,at,0);
    d+=portion*texelFetch(uResident,at+ivec2(1,0),0);
  }
  void pose(out vec3 p,out vec3 n){
    vec4 q=vec4(0.),d=vec4(0.);
    joint(q,d,ids.x,blend.x);
    if(blend.y>0.)joint(q,d,ids.y,blend.y);
    if(blend.z>0.)joint(q,d,ids.z,blend.z);
    if(blend.w>0.)joint(q,d,ids.w,blend.w);
    float k=2./max(dot(q,q),.00001);
    n=normal+k*cross(q.xyz,cross(q.xyz,normal)+q.w*normal);
    p=position+k*(cross(q.xyz,cross(q.xyz,position)+q.w*position+d.xyz)+q.w*d.xyz-d.w*q.xyz);
    float mode=floor(finish.x/16.);
    float kind=finish.x-16.*mode;
    // Outdoor walkers have their own bags, never the staff apron.
    if(mode==5.||(mode>=7.&&mode<=9.))p=vec3(0.);
    cloth=vec4(1.,1.,1.,.78);
    if(kind==0.)cloth=vec4(floor(coat.rgb)/64.,.53);
    if(kind==2.)cloth=vec4(floor(trousers.rgb)/64.,.646);
    if(kind==3.)cloth=vec4(fract(coat.rgb)/.5271,.821);
    if(kind==4.)cloth=vec4(fract(trousers.rgb)/.5271,.88);
    if(kind==5.)cloth.w=.53;
    response=vec2(finish.y/255.,fract(coat.w)>=.6875?4.*(fract(coat.w)-.6875):1.);
  }
`;

export function streetMaterial({albedo},palette){
  const mat=new T.MeshStandardMaterial({
    name:'The quay • outdoor cloth',map:albedo,alphaTest:.36,side:T.DoubleSide,roughness:.82
  });
  mat.onBeforeCompile=s=>{
    s.uniforms.uResident={value:palette};
    s.vertexShader=vertex+s.vertexShader
      .replace('void main() {','void main() { vec3 p,n; pose(p,n);')
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=n;')
      .replace('#include <begin_vertex>','vec3 transformed=p;')
      .replace('#include <uv_vertex>','#include <uv_vertex>\nclothUV=vMapUv;');
    s.fragmentShader=`centroid varying vec4 cloth;
      centroid varying vec2 clothUV;
      varying vec2 response;
    `+s.fragmentShader
      .replace('#include <map_fragment>',`
        if(response.y<1.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>=response.y)discard;
        diffuseColor*=textureLod(map,clothUV,log2(float(textureSize(map,0).x)/512.));
        diffuseColor.rgb*=cloth.rgb;
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=cloth.a;')
      .replace('#include <aomap_fragment>',`
        reflectedLight.indirectDiffuse*=response.x;
        reflectedLight.indirectSpecular*=response.x;
      `);
  };
  mat.customProgramCacheKey=()=>'residents-street-1';
  return mat;
}
