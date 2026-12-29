// A 44 mm hanger seen along a 200 m span can cover much less than one
// pixel. On targets without MSAA, enlarge only its raster footprint and
// integrate the actual diameter along the camera-facing transverse axis.
// Shadow and collision passes keep the original physical cylinder.
function filteredCable(mesh){
  const mat=mesh.material;
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey;
  const px={value:1};
  const vary='varying vec3 vFilament;\n';
  mesh.onBeforeRender=r=>{
    const h=r.getRenderTarget()?.height||r.domElement.height;
    px.value=2/Math.max(h,1);
  };
  mat.customProgramCacheKey=()=>key.call(mat)+(mat.transparent?'-covered':'');
  mat.onBeforeCompile=(sh,r)=>{
    before.call(mat,sh,r);
    if(!mat.transparent)return;
    sh.uniforms.uRodPixel=px;
    sh.vertexShader=vary+'uniform float uRodPixel;\n'+sh.vertexShader
      .replace('#include <begin_vertex>',/*glsl*/`#include <begin_vertex>
        mat4 rod=modelViewMatrix*instanceMatrix;
        vec3 centre=(rod*vec4(0.,position.y,0.,1.)).xyz;
        vec3 across=cross(centre,rod[1].xyz);
        across*=inversesqrt(max(.000001,dot(across,across)));
        vec3 leg=mat3(rod)*vec3(position.x,0.,position.z);
        float r=.5*length(rod[0].xyz);
        float px=max(.00001,-centre.z*uRodPixel/projectionMatrix[1][1]);
        float expansion=1.+px/r;
        transformed.xz*=expansion;
        vFilament=vec3(dot(leg,across)*expansion,r,px);
      `);
    sh.fragmentShader=vary+sh.fragmentShader
      .replace('#include <color_fragment>',/*glsl*/`#include <color_fragment>
        float offset=vFilament.x,radius=vFilament.y;
        float wing=max(.00001,.694*vFilament.z);
        float alpha=smoothstep(-wing,wing,offset+radius)-smoothstep(-wing,wing,offset-radius);
        if(alpha<.011)discard;
        diffuseColor.a*=alpha;
      `);
  };
}

export function coverage(k,braid){
  const rods=k.parts.find(part=>part.mesh.material.userData.hanger)?.mesh;
  if(!rods)throw Error('No Spindle Bridge hangers');
  filteredCable(rods);
  braid.material.forceSinglePass=true;
  return small=>{
    for(const mesh of [rods,braid]){
      const mat=mesh.material;
      if(mat.transparent===small)continue;
      mat.transparent=small;
      // Preserve the foreground depth seen by the following cloud and
      // water passes, including when the colour pass blends the edges.
      mat.depthWrite=true;
      mat.alphaToCoverage=mesh===braid&&!small;
      mat.needsUpdate=true;
      mesh.renderOrder=small?(mesh===braid?3:2):0;
    }
  };
}
