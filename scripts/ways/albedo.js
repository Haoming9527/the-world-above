import * as T from 'three';

// Read the shader-visible value of every texel, including the three
// narrowest levels where BC7 still stores one whole 4x4 block.
const linear=Float64Array.from({length:256},(_,i)=>{
  const s=i/255;
  return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
});
export async function albedoCheck({renderer,land}){
  const gl=renderer.getContext();
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const material=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,blending:T.NoBlending,
    uniforms:{src:{value:null},level:{value:0},origin:{value:new T.Vector2()}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D src;
      uniform int level;
      uniform vec2 origin;
      void main(){
        vec4 sampleValue=texelFetch(src,ivec2(gl_FragCoord.xy+origin),level);
        vec3 rgb=sampleValue.rgb;
        vec3 c=mix(rgb*12.92,1.055*pow(rgb,vec3(1./2.4))-.055,step(vec3(.0031308),rgb));
        gl_FragColor=vec4(c,sampleValue.a);
      }`
  });
  const geometry=new T.PlaneGeometry(2,2);
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  const max=1024,baseline=new Uint8Array(max*max*4),current=new Uint8Array(max*max*4);
  function read(map,n,dest){
    material.uniforms.src.value=map;
    renderer.render(mesh,camera);
    renderer.readRenderTargetPixels(target,0,0,n,n,dest);
  }
  function compare(source,map,level){
    const width=4096>>>level,n=Math.min(max,width);
    target.setSize(n,n);
    material.uniforms.level.value=level;
    renderer.setRenderTarget(target);
    const hist=new Uint32Array(256);
    let q=0,r=0,alpha=0,high=0,sum=0;
    for(let i=0;i<width;i+=n)for(let j=0;j<width;j+=n){
      material.uniforms.origin.value.set(i,j);
      read(source,n,baseline);
      read(map,n,current);
      for(let p=0;p<4*n*n;p+=4){
        if(current[p+3]!==255||baseline[p+3]!==255)alpha++;
        for(let k=0;k<3;k++){
          const a=current[p+k],b=baseline[p+k];
          const d=a-b,e=linear[a]-linear[b],abs=Math.abs(d);
          q+=d*d;r+=e*e;sum+=abs;hist[abs]++;high=Math.max(high,abs);
        }
      }
    }
    const count=3*width*width;
    let p99=0;
    for(let total=0;p99<255;p99++)if((total+=hist[p99])>=.99*count)break;
    return {level,width,alpha,high,p99,mae:sum/count,rmse:Math.sqrt(q/count),linear:Math.sqrt(r/count)};
  }
  const loader=new T.TextureLoader(),results=[],saved=renderer.getRenderTarget();
  try{
    for(const {i,j,u} of land.ground.parts){
      const name='/geography/land-'+i+j+'.webp',map=u.uTile.value;
      const original=await loader.loadAsync(name);
      original.flipY=false;original.colorSpace=T.SRGBColorSpace;
      original.anisotropy=12;
      const levels=[];
      for(let lod=0;lod<13;lod++)levels.push(compare(original,map,lod));
      renderer.setRenderTarget(saved);
      original.dispose();
      results.push({name,extent:[map.image.width,map.image.height],compressed:!!map.isCompressedTexture,levels});
    }
  }finally{
    renderer.setRenderTarget(saved);
    target.dispose();material.dispose();geometry.dispose();
  }
  return {results,error:gl.getError()};
}
