import * as T from 'three';

// The fourth RGB plate is directional daylight. Place its channels in
// the otherwise unused alpha of the three primary plates. All twelve
// coefficients retain the same chart coordinates and filtering footprint.
export function lightComponents(renderer){
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const source=Array.from({length:4},()=>({value:null}));
  const shader=new T.RawShaderMaterial({
    name:'Irradiance chart channels',glslVersion:T.GLSL3,
    depthWrite:false,depthTest:false,toneMapped:false,blending:T.NoBlending,
    uniforms:{sky:source[0],beam:source[1],lamp:source[2],aux:source[3]},
    vertexShader:/*glsl*/`
      in vec3 position;
      void main(){gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:/*glsl*/`
      precision highp float;
      uniform highp sampler2D sky,beam,lamp,aux;
      layout(location=0) out vec4 A;
      layout(location=1) out vec4 B;
      layout(location=2) out vec4 C;
      void main(){
        ivec2 uv=ivec2(gl_FragCoord.xy);
        vec3 channels=texelFetch(aux,uv,0).rgb;
        A=vec4(texelFetch(sky,uv,0).rgb,channels.r);
        B=vec4(texelFetch(beam,uv,0).rgb,channels.g);
        C=vec4(texelFetch(lamp,uv,0).rgb,channels.b);
      }
    `
  });
  const face=new T.Mesh(new T.PlaneGeometry(2,2),shader);
  face.frustumCulled=false;
  // Prepare the blit while the loader fills the source plates.
  renderer.compile(face,camera);
  renderer.getContext().flush();
  return (maps,path)=>{
    const {width,height}=maps[0].image;
    if(maps.some(t=>t.image.width!==width||t.image.height!==height))return maps;
    const target=new T.WebGLRenderTarget(width,height,{
      count:3,depthBuffer:false,generateMipmaps:false,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter
    });
    target.textures.forEach((t,i)=>{t.name='Room irradiance '+path+' '+i});
    const previous=renderer.getRenderTarget();
    const side=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    maps.forEach((t,i)=>{source[i].value=t});
    try{
      renderer.setRenderTarget(target);
      renderer.render(face,camera);
    }finally{
      renderer.setRenderTarget(previous,side,level);
      source.forEach(s=>{s.value=null});
    }
    maps.forEach(t=>t.dispose());
    return [...target.textures,null];
  };
}
