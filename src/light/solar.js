import * as T from 'three';
import {depthLayer} from './rigid.js';
import {HOME,mix,smooth} from '../base/space.js';
export function solar(scene,renderer,rig,quality=2){
  const u=rig.uniforms;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const key=new T.DirectionalLight();
  const ambient=new T.HemisphereLight(0xffffff,0xffffff,1);
  key.castShadow=true;
  const shadow=key.shadow;
  // Three fits the light after creating its target and before the first
  // framebuffer bind. PCF samples only depth. Three's WebGL backend
  // still expects a colour attachment, so one R8 channel suffices.
  const fit=shadow.updateMatrices;
  shadow.updateMatrices=function(...args){
    const target=this.map;
    if(target?.depthTexture?.compareFunction!=null&&target.texture.format===T.RGBAFormat)
      target.texture.format=T.RedFormat;
    return fit.apply(this,args);
  };
  const size=[1024,1536,2048,3072][quality];shadow.mapSize.set(size,size);
  shadow.normalBias=.0026;shadow.bias=-.000012;shadow.radius=3.4;
  const camera=shadow.camera;camera.layers.enable(depthLayer);
  Object.assign(camera,{near:1,far:79,left:-7.3,right:7.3,top:5.2,bottom:-5.2});camera.updateProjectionMatrix();
  scene.add(key,key.target,ambient);
  const right=new T.Vector3(),groundTint=new T.Color(.31,.197,.118);
  const line=new T.Vector3();
  const update=(eye)=>{
    const t=eye?smooth(0,1,Math.max((Math.abs(eye.x)-4.21)*.43,(Math.abs(eye.y-HOME-1.5)-1.81)*.46,(eye.z-3.51)*.39,(-eye.z-5.65)*.25)):0;
    key.target.position.set(0,HOME+1.41,-1.075);
    if(t>0)key.target.position.lerp(eye,t);
    const s=line.subVectors(u.uAperture.value,key.target.position).normalize();
    s.lerp(u.uSun.value,1-t).normalize();
    // An armature about local X stays defined even when the light passes
    // directly overhead. Fit every corner of the tangent slab at every hour.
    camera.up.set(0,s.z,-s.y);
    if(camera.up.lengthSq()<.001)camera.up.set(0,1,0);
    camera.up.normalize();
    right.crossVectors(camera.up,s).normalize();
    const half=a=>Math.abs(a.x)*4.55+Math.abs(a.y)*2.025+Math.abs(a.z)*5.775+.17;
    const w=mix(Math.max(5.93,half(right)),14.15,t),h=mix(Math.max(4.82,half(camera.up)),14.15,t);
    shadow.normalBias=mix(.0026,.0086,t);shadow.radius=mix(3.4,1.82,t);
    const boom=mix(39,138,t);
    if(w!==camera.right||h!==camera.top){
      Object.assign(camera,{left:-w,right:w,top:h,bottom:-h,far:2*boom+1});camera.updateProjectionMatrix();
    }
    key.position.copy(key.target.position).addScaledVector(s,boom);
    key.color.copy(u.uFlux.value).multiplyScalar(rig.solar??1);
    ambient.color.copy(u.uSkylight.value).multiplyScalar(.56);
    ambient.groundColor.copy(u.uSkylight.value).multiply(groundTint);
  };
  update(null);return {key,ambient,update,setQuality(n){
    const pixels=Math.min([1024,1536,2048,3072][n],renderer.capabilities.maxTextureSize);
    shadow.mapSize.set(pixels,pixels);
    shadow.map?.dispose();shadow.map=null;
    shadow.needsUpdate=true;
  }};
}
