// Local shop lighting study. This fixture intentionally excludes the public
// facade, moving occupants and rest of the cylinder.
import * as T from 'three';
import {assets} from '../../src/base/assets.js';
import {aperture,lightRig} from '../../src/base/day.js';
import {architecture} from '../../src/quay/finish.js';
import {createFieldSurfaces} from '../../src/fieldmats/index.js';
import {createGrafts} from '../../src/grafts/index.js';
import {civicLight} from '../../src/light/civic.js';
import {loadCache} from '../../src/light/interior.js';
import {streetIntegral,streetLayout} from '../../src/light/street-bake.js';
import {depthLayer} from '../../src/light/rigid.js';

export const layout=(roots,density)=>streetLayout(roots,density,[0,0,0],
  q=>q.y<-.011||q.y>3.868||Math.abs(q.x)>2.927||q.z< -5.187);
export const chief=h=>aperture(h).sub(new T.Vector3(-13.6,1.61,-13)).normalize()
  .applyAxisAngle(new T.Vector3(0,1,0),-Math.PI/2);
export async function fixture(depot){
  depot.field=createFieldSurfaces(depot.loader,{compact:depot.compact});
  return createGrafts(depot,architecture(depot));
}

export async function study(compact,useBake){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.toneMapping=T.AgXToneMapping;
  document.body.appendChild(renderer.domElement);
  const gl=renderer.getContext(),card=gl.getExtension('WEBGL_debug_renderer_info');
  const driver=gl.getParameter(card?card.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(59,1.6,.016,87);
  const key=new T.DirectionalLight(),rig=lightRig(),f=rig.uniforms;
  key.target.position.set(0,1.38,-2.418);
  key.castShadow=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  key.shadow.mapSize.setScalar(3072);
  key.shadow.bias=-.000021;key.shadow.normalBias=.00088;
  key.shadow.radius=1.953;
  Object.assign(key.shadow.camera,{left:-4.56,right:4.56,top:4.56,bottom:-4.56,near:.4,far:29});
  key.shadow.camera.layers.enable(depthLayer);key.shadow.camera.updateProjectionMatrix();
  scene.add(key,key.target);
  const depot=assets(()=>{},compact);
  const start=performance.now();
  const {room,distant,inspections,order}=await fixture(depot);
  const buildMs=performance.now()-start;
  scene.add(room,distant);distant.visible=false;
  const transfer=streetIntegral([room],layout,useBake?await loadCache(depot,'/graft-study/light'):null,
    rig,{base:.302,gain:1.08});
  order();
  if(transfer.stale)throw Error('Rebuild the Grafting Room light study');
  const shadow={uniforms:{sFoot:{value:new T.Vector3()},sLight:{value:new T.Vector3()},
    sTight:{value:new T.Matrix4()},sWide:{value:new T.Matrix4()},sTown:{value:null}}};
  const light=civicLight(scene,rig,shadow,renderer,{key},3);
  light.decorate(room);light.decorate(distant);
  await depot.ready();

  function state(view){
    const {time=6.3,size=[1600,1000],fov=59,far=false}=view;
    const [w,h]=size;
    renderer.setSize(w,h);
    camera.aspect=w/h;
    const inspection=inspections.find(k=>k.id===view.id)?.inspect;
    if(inspection){
      const {eye,target,vertical,horizontal}=inspection;
      camera.position.fromArray(eye);camera.lookAt(...target);
      camera.fov=Math.max(vertical,360/Math.PI*Math.atan(Math.tan(horizontal*Math.PI/360)/camera.aspect));
    }else{
      camera.position.fromArray(view.eye);camera.lookAt(...view.target);camera.fov=fov;
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    room.visible=!far;distant.visible=far;
    rig.set(time);
    key.position.copy(key.target.position).addScaledVector(chief(time),12);
    key.color.copy(f.uFlux.value);
    scene.background=f.uSkylight.value.clone().multiplyScalar(1.65);
    renderer.toneMappingExposure=time>20?3.7:time>8&&time<15?1.84:2.8;
    transfer.update();
    light.update({motor:{h:54}});
    renderer.render(scene,camera);
    light.next(camera,true);
  }
  function draw(pose){
    state(pose);
    renderer.render(scene,camera);
    const result=renderer.domElement.toDataURL('image/png');
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL capture failed');
    const {calls,triangles}=renderer.info.render;
    return {result,calls,triangles};
  }
  function lighting(){
    if(!transfer.u)throw Error('Run this test against a baked fixture');
    // Hold camera, exposure, focus, shadow camera and time fixed within each
    // comparison. Material masks use the actual geometry and depth test.
    const read=()=>{
      renderer.render(scene,camera);
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      const out=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,out);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Cannot read lighting test');
      return out;
    };
    const pose={id:'grafts-bench',size:[1600,1000]};
    state(pose);
    const original=read();
    const holders=[],ids=['Brass check','Cutting rubber','Roll of trees'];
    let tag;
    room.traverse(o=>{
      if(!o.isMesh||o.userData.depthOnly)return;
      holders.push([o,o.material]);
      const i=ids.indexOf(o.material.name);
      if(i===0)tag=o.material;
      o.material=new T.MeshBasicMaterial({color:[0xff0000,0x00ff00,0x0000ff][i]??0,
        side:o.material.side,toneMapped:false});
    });
    const mask=read();
    for(const [o,m] of holders){o.material.dispose();o.material=m}
    const r=tag.roughness;
    tag.roughness=.88;
    const dull=read();
    tag.roughness=r;
    light.u.uMewsWeight.value=0;
    const fallback=read();
    light.u.uMewsWeight.value=1;
    state({...pose,time:22});
    const night=read(),power=transfer.u.lampGain.value;
    transfer.u.lampGain.value=0;
    const noLampBounce=read();
    transfer.u.lampGain.value=power;
    const record={};
    for(let channel=0;channel<3;channel++){
      let n=0,rough=0,cube=0,bounce=0;
      for(let i=0;i<mask.length;i+=4){
        if(mask[i+channel]!==255||mask[i+(channel+1)%3]||mask[i+(channel+2)%3])continue;
        n++;
        for(let k=i;k<i+3;k++){
          rough+=Math.abs(original[k]-dull[k]);
          cube+=Math.abs(original[k]-fallback[k]);
          bounce+=night[k]-noLampBounce[k];
        }
      }
      const mean=sum=>+(sum/(3*n)).toFixed(4);
      record[ids[channel]]={pixels:n,roughness:mean(rough),probe:mean(cube),lamps:mean(bounce)};
      if(!n||!cube||bounce<=0||channel===0&&!rough)throw Error('No light response for '+ids[channel]);
    }
    return record;
  }
  async function measure(far=false,ordered=true){
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(!ext)return null;
    if(ordered)order();
    else room.traverse(o=>{
      if(o.isMesh&&!o.userData.depthOnly&&!o.material.transparent)o.renderOrder=0;
    });
    const eye=[0,1.622,far?52:.863],target=[0,1.48,-3.124];
    state({eye,target,far});
    const timers=[],samples=[];
    for(let i=-8;i<48;i++){
      camera.position.x=(i-24)*.023;
      camera.lookAt(...target);camera.updateMatrixWorld();
      const timer=gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,timer);
      renderer.render(scene,camera);
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      if(i>=0)timers.push(timer);else gl.deleteQuery(timer);
    }
    gl.flush();
    const start=performance.now();
    while(timers.length){
      await new Promise(done=>setTimeout(done,9));
      if(performance.now()-start>10000||gl.getParameter(ext.GPU_DISJOINT_EXT))
        throw Error('GPU timer interrupted');
      while(timers.length&&gl.getQueryParameter(timers[0],gl.QUERY_RESULT_AVAILABLE)){
        const timer=timers.shift();
        samples.push(gl.getQueryParameter(timer,gl.QUERY_RESULT)/1e6);
        gl.deleteQuery(timer);
      }
    }
    samples.sort((a,b)=>a-b);
    return {median:(samples[23]+samples[24])*.5,p90:samples[43],count:samples.length};
  }
  return {draw,measure,lighting,driver,buildMs};
}
