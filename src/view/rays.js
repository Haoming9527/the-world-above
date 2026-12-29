import {Vector2,Vector3,Vector4,Matrix3} from 'three';
export function lens(){
  const uniforms={
    uRange:{value:new Vector2()},uLens:{value:new Vector4()},uWorld:{value:new Matrix3()},
    uCloudEye:{value:new Vector3()},uSceneDepth:{value:null},uSize:{value:new Vector2()}
  };
  return {uniforms,update(camera,target){
    const p=camera.projectionMatrix.elements,u=uniforms;
    u.uRange.value.set(camera.near,camera.far);
    u.uLens.value.set(1/p[0],1/p[5],p[8],p[9]);
    u.uWorld.value.setFromMatrix4(camera.matrixWorld);
    u.uCloudEye.value.setFromMatrixPosition(camera.matrixWorld);
    u.uSceneDepth.value=target.depthTexture;
    u.uSize.value.set(target.width,target.height);
  }};
}
export const rays=/*glsl*/`
uniform vec2 uRange;
uniform vec2 uSize;
uniform sampler2D uSceneDepth;
uniform vec4 uLens;
uniform mat3 uWorld;
float viewZ(float d){
  float n=uRange.x,f=uRange.y;
  #if defined(USE_REVERSED_DEPTH_BUFFER)
    return n*f/(n+d*(f-n));
  #elif defined(USE_LOGARITHMIC_DEPTH_BUFFER)
    return exp2(d*log2(f+1.))-1.;
  #else
    return n*f/(n+(1.-d)*(f-n));
  #endif
}
float depth(vec2 uv){return viewZ(textureLod(uSceneDepth,uv,0.).x);}
vec3 viewRay(vec2 uv){return vec3((uv*2.-1.+uLens.zw)*uLens.xy,-1.);}
vec3 viewPos(vec2 uv){return viewRay(uv)*depth(uv);}
`;

