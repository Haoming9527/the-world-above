import { boreWindow } from '../../src/tracks/sight.js';
import { makePortals } from '../../src/tracks/cuts.js';

// Compare framebuffer pixels at the same physical instant with and without
// the world outside each tube. Opaque railings and vehicles stay resident.
export async function occlusion(api,quick=false){
  const {app,tracks,fleet,net,view,track}=api;
  const {camera,scene,renderer}=app,gl=renderer.getContext();
  const {rim}=net.lines;
  const interval=boreWindow(makePortals(net,app.land.network.rim.tunnels,app.land.survey.height));
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  const before=new Uint8Array(w*h*4),after=new Uint8Array(before.length),out=[];
  // Mirror the application's camera-layer isolation. Only the original
  // group is tagged here. Detailed pages created later must inherit it.
  const mask=camera.layers.mask,layer=14;
  const roots=[tracks.group,...scene.children.filter(o=>o.isLight)];
  for(const root of roots)root.traverse(o=>o.layers.enable(layer));
  const visible=fleet?.group.visible;
  if(fleet)fleet.group.visible=false;
  const measure=(d,dir,x,y)=>{
    track(rim,d,dir,x,y);
    camera.updateMatrixWorld(true);
    if(!interval(camera.position,d))return;
    app.rig.set(9.3,84);
    app.sun.update(camera.position);
    app.land.update(camera);
    tracks.shade(net.update(84,camera));
    tracks.update(camera,true);
    app.rig.inBore=tracks.stats.inBore;
    if(!tracks.stats.enclosed)throw Error('Inconsistent nearest-page and true chainage visibility');
    app.shadows.update(camera,true);
    view.render(.01667,true,true);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,before);
    camera.layers.set(layer);
    view.render(.01667,true,true,true);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,after);
    camera.layers.mask=mask;
    let sum=0,peak=0,n=0;
    for(let i=0;i<before.length;i+=4){
      let delta=0;
      for(let j=0;j<3;j++){
        const e=Math.abs(before[i+j]-after[i+j]);
        sum+=e;
        delta=Math.max(delta,e);
      }
      if(delta>5)n++;
      if(delta>peak)peak=delta;
    }
    out.push({d,dir,x,y,peak,average:sum/(w*h*3),pixels:n,ratio:n/(w*h),error:gl.getError()});
  };
  const stations=quick?[880,11254]:[780,822,878,1015,1126,9275,9610,10035,10509,11254,12039,12871,13277];
  for(const d of stations){
    for(const dir of [-1,1])measure(d,dir,-2.15*dir,2.72);
    if(!quick)measure(d,1,4.65,2.05);
  }
  for(const root of roots)root.traverse(o=>o.layers.disable(layer));
  if(fleet)fleet.group.visible=visible;
  return out;
}
