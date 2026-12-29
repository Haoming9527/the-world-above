// Exercise production optics and sliding door kinematics without shipping
// the diagnostic code, its readbacks or its cameras with the apartment.
import * as T from 'three';
import {homeBarriers,Player,BODY,bathZ} from '../../src/controls/physics.js';
import {interiorDoors} from '../../src/home/doors.js';
import {HOME} from '../../src/base/space.js';

function check(test,description){
  if(!test)throw Error(description);
}
function transit(barriers,m){
  const state={bath:0,front:0};
  const temp=new T.Group();
  homeBarriers(barriers);
  const move=interiorDoors(temp,m,state,barriers);
  const leaves=temp.getObjectsByProperty('name','Biparting leaf');
  check(leaves.length===4,'Missing leaves');
  const player=new Player(new T.PerspectiveCamera(),barriers);
  const support={support(){return true}};
  let minZ=Infinity,maxZ=-Infinity;
  const gaps=[],endpoints=[];
  const intervals=400;
  for(let i=0;i<=intervals;i++){
    state.bath=i/intervals;
    move();
    temp.updateMatrixWorld(true);
    let gap=Infinity;
    for(const leaf of leaves){
      const b=new T.Box3().setFromObject(leaf,true);
      minZ=Math.min(minZ,b.min.z);maxZ=Math.max(maxZ,b.max.z);
      gap=Math.min(gap,Math.max(0,b.min.z-bathZ,bathZ-b.max.z)*2);
    }
    gaps.push(gap);
    player.pose([-.48,HOME,bathZ],Math.PI/2,0);
    for(let k=0;k<48;k++)player.tick(1/60,{x:0,z:-1,run:false},support,true);
    endpoints.push(player.p.x);
    // The edge seals extend 0.3 mm past each leaf. Allow 1 mm total compression.
    if(gap<2*BODY-.001)check(player.p.x>-1.12,'Walked through insufficient door opening '+gap+' at '+i+' ending at '+player.p.toArray());
    if(gap>2*BODY+.001)check(player.p.x<-1.45,'Open door blocked movement');
  }
  check(minZ>=2.8&&maxZ<=4.2,'A sliding leaf escapes its pocket');
  check(gaps[0]===0&&gaps.at(-1)>.89,'Unexpected door travel');
  const first=endpoints.findIndex(v=>v<-1.45);
  return {samples:gaps.length,minZ,maxZ,lastBlocked:gaps[first-1],firstPass:gaps[first],
    openGap:gaps.at(-1),closedStop:endpoints[0],openStop:endpoints.at(-1)};
}
function difference(a,b){
  let changed=0,total=0;
  for(let i=0;i<a.length;i+=4){
    let error=0;
    for(let j=i;j<i+3;j++)error+=Math.abs(a[j]-b[j]);
    total+=error;
    if(error>=9)changed++;
  }
  return {changed:changed*4/a.length,mean:total*4/(3*a.length)};
}
// Measure transmittance independently of the reflected scene. A black-to-white
// background change crosses the same physical sheet once, through two faces.
// Use a one-pixel linear target, before exposure and the film transform.
function transmission(renderer,pane){
  const sample=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const isolated=new T.Scene(),glass=new T.Mesh(pane.geometry,pane.material);
  glass.applyMatrix4(pane.matrixWorld);isolated.add(glass);
  const old=renderer.getRenderTarget(),rgba=new Uint8Array(4);
  // A white cube at unit radiance gives the reflected fraction directly
  // against black. Keep the original probe object for the actual views.
  const cube=new T.CubeTexture(Array.from({length:6},()=>{
    const face=new T.DataTexture(new Uint8Array(4*4*4).fill(255),4,4);
    face.needsUpdate=true;return face;
  }));
  cube.minFilter=T.LinearFilter;cube.needsUpdate=true;
  const {uStudio,uStudioWeight}=pane.material.userData.reflection;
  const original=uStudio.value;
  uStudio.value=cube;
  const eye=new T.PerspectiveCamera(5,1,.02,3);
  function measure(cos){
    eye.position.copy(glass.position).add(new T.Vector3(cos,0,-Math.sqrt(1-cos*cos)).multiplyScalar(.58));
    eye.lookAt(glass.position);
    function draw(brightness){
      isolated.background=new T.Color(brightness,brightness,brightness);
      renderer.setRenderTarget(sample);renderer.render(isolated,eye);
      renderer.readRenderTargetPixels(sample,0,0,1,1,rgba);
      return (rgba[0]+rgba[1]+rgba[2])/(3*255);
    }
    const value=draw(1)-draw(0);
    uStudioWeight.value=1;
    const reflected=draw(0);
    uStudioWeight.value=0;
    const index=1.515,ct=Math.sqrt(1-(1-cos*cos)/(index*index));
    // Compare the shader's closed form to a bounce-by-bounce path sum.
    const s=(cos-index*ct)/(cos+index*ct),p=(ct-index*cos)/(ct+index*cos);
    const attenuation=Math.exp(-.0148/ct);
    let reference=0,returned=0;
    for(const reflectance of [s*s,p*p]){
      let flux=.5*(1-reflectance);
      returned+=.5*reflectance;
      for(let bounce=0;bounce<512&&flux>1e-13;bounce++){
        flux*=attenuation;
        if(bounce%2===0)reference+=flux*(1-reflectance);
        else returned+=flux*(1-reflectance);
        flux*=reflectance;
      }
    }
    check(reflected+value<=1,'Glass amplifies the incident light');
    check(Math.abs(reflected-returned)<.004,'Excess reflectance error at '+cos+' measured '+reflected+' expected '+returned);
    return {cos,value,reference,error:Math.abs(value-reference),reflected,returned};
  }
  const values=[1,.75,.5,.25,.1].map(measure);
  renderer.setRenderTarget(old);sample.dispose();
  uStudio.value=original;cube.dispose();
  check(values[0].error<.004,'Normal transmission is outside quantization tolerance');
  for(let i=1;i<values.length;i++){
    check(values[i].error<.004,'Excess error in grazing transmission');
    check(values[i].value<=values[i-1].value,'Transmission rises at a grazing angle');
  }
  return values;
}
export function verify({room,mirror,home,barriers,m,camera,renderer,reflector,studio,pose,view,gi},views){
  const doorway=transit(barriers,m);
  function frame(){
    view.render();
    const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const pixels=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    check(gl.getError()===gl.NO_ERROR,'WebGL error during optical readback');
    return pixels;
  }
  // Compare reflected directions to independent ray construction. Also verify
  // registration of the texture at every corner for two different viewpoints.
  const normal=new T.Vector3(0,0,-1);
  const {position,uv}=mirror.geometry.attributes;
  let projection=0,angle=0;
  for(const shot of [views.vanity,views.mirror]){
    pose(shot);
    const n=reflector.draws;
    reflector.render(camera);
    check(reflector.draws===n+1,'Missed mirror draw');
    const {virtual}=reflector;
    for(let i=0;i<position.count;i++){
      const corner=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(mirror.matrixWorld);
      const ray=corner.clone().sub(camera.position).normalize().reflect(normal);
      angle=Math.max(angle,ray.angleTo(corner.clone().sub(virtual.position)));
      const ndc=corner.project(virtual);
      projection=Math.max(projection,Math.abs(ndc.x-(1-2*uv.getX(i))),Math.abs(ndc.y-(2*uv.getY(i)-1)));
    }
  }
  check(projection<1e-5&&angle<1e-6,'Reflection does not register with silver frame');
  const shown=frame();mirror.visible=false;
  const silver=difference(shown,frame());
  mirror.visible=true;
  check(silver.changed>.04,'Silver reflection was blank');
  // Hide all opaque receivers to isolate the live specular response.
  const count=reflector.draws;
  pose(views.shower);reflector.render(camera);
  check(count===reflector.draws,'Mirror rendered outside the frustum');
  const pane=room.getObjectByName('Laminated partition');
  const weight=studio.bath.uStudioWeight;
  const hidden=[];
  room.traverse(o=>{if(o.isMesh&&o!==pane&&o.visible)hidden.push(o)});
  hidden.forEach(o=>o.visible=false);
  const backing=renderer.getClearColor(new T.Color());
  renderer.setClearColor(0x000000);
  const reflected=frame();
  weight.value=0;
  const glass=difference(reflected,frame());
  const through=transmission(renderer,pane);
  weight.value=1;
  check(glass.changed>.001,'Missing probe response on the shower return');
  check(difference(reflected,frame()).mean<.01,'Specular response failed to recover');
  renderer.setClearColor(backing);
  hidden.forEach(o=>o.visible=true);
  const a=frame();
  // The practical lights inside this image are independent of the switch
  // outside the door. This covers both vertex and lightmapped receivers.
  home.state.lamps=true;gi.update();
  const switchEffect=difference(a,frame());
  home.state.lamps=false;gi.update();
  check(switchEffect.mean<.01,'External switch changes internal fixtures');
  return {doorway,projection,angle,silver,glass,through,switchEffect};
}
