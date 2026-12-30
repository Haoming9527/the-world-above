// Native radiance sampling. Keep every ray in the same camera, framebuffer,
// lighting and world state. Only change the entrance offset while measuring.
import * as T from 'three';
import {hdrTarget} from '../../src/view/film.js';
import {offsetFrustum} from '../../src/optics/integration.js';
import {prepareGuard} from '../../src/home/laminate.js';

let a,opt,historyBox,refBox;
export async function save(file,buffer){
  const result=await fetch('/__sensor/'+file,{method:'POST',body:buffer instanceof Blob?await buffer.arrayBuffer():buffer});
  if(!result.ok)throw Error('Probe transport '+result.status);
}
export function read(source,[x,y,w,h]){
  const result=new Uint16Array(w*h*4);
  a.renderer.readRenderTargetPixels(source,x,source.height-y-h,w,h,result);
  return result;
}
export function settings(){
  const {view:v,camera:c,user:u,time:t,renderer:r,home}=a;
  const bytes=new Uint8Array(4);
  r.readRenderTargetPixels(v.transport.meter,0,0,1,1,bytes);
  const g=v.u;
  function measureIncident(){
    const half=read(g.uIncident.value.renderTarget,[0,0,1,1]);
    const scale=T.DataUtils.fromHalfFloat(half[3]);
    return Array.from(half.slice(0,3),x=>scale*T.DataUtils.fromHalfFloat(x));
  }
  const sun=g.uChief?.value?.w?{
    gate:g.uChief.value.toArray(),stop:g.uStop.value.toArray(),
    incident:measureIncident()
  }:null;
  return {
    age:v.emulsion.age,phase:v.emulsion.phase.toArray(),
    eye:c.position.toArray(),matrix:c.matrixWorld.toArray(),
    projection:c.projectionMatrix.toArray(),p:u.p.toArray(),step:u.phase,
    fov:c.fov,yaw:u.yaw,pitch:u.pitch,slide:home.state.slide,
    focus:v.field.stats,elapsed:t.elapsed,hour:t.hour,
    ev:(bytes[0]+bytes[1]/255)*8/255-3,
    white:g.uWhite.value.toArray(),veil:g.uVeil.value,
    sat:g.uSaturation.value,print:g.uPrint.value,
    uTime:g.uTime.value,shoulder:[2.6,.41],sun
  };
}
export function prepare(app,options){
  a=app;opt=options;
  const {touch,hz,msaa}=opt;
  const {time,user,view:v,renderer:r}=a;
  a.settings.freeze=false;a.settings.adaptive=false;a.settings.reduce=false;
  a.display.resize();
  // A native control keeps the same delivery size and disables only
  // the extra density. Override the coverage count separately if needed.
  if(opt.native)v.resize(a.canvas.width,a.canvas.height);
  if(msaa!==undefined&&msaa!==v.target.samples){
    v.target.dispose();v.target.samples=msaa;
  }
  time.meter=true;time.snap=true;user.reset();a.draw(0);
  time.snap=false;time.rate=1;
  for(let i=0;i<Math.round(.4*hz);i++)a.step(1/hz);
  const {width:w,height:h}=a.canvas;
  const {width:rw,height:rh,samples}=v.target;
  opt.nativePlate=w===rw&&h===rh;
  historyBox=touch?[38,747,458,297]:w>2200?[1068,1620,544,540]:[460,780,392,300];
  refBox=touch?[76,836,408,158]:w>2200?[1140,1830,340,290]:[566,888,298,180];
  if(touch&&opt.upper){
    historyBox=[0,617,w,427];
    refBox=[14,638,w-30,357];
  }
  if(opt.sampleBox)historyBox=refBox=opt.sampleBox;
  if(v.target.texture.type!==T.HalfFloatType)throw Error('Requires half float target');
  return {w,h,raster:[rw,rh],samples,historyBox,refBox,age:v.emulsion.age,
    q:a.settings.tier,eye:a.camera.position.toArray(),
    hash:a.indirect.hash,error:r.getContext().getError()};
}
export async function walk(){
  const {hz,until,recent,history,touch}=opt;
  const {view:v,renderer:r,canvas}=a;
  const queue=[],route=[];
  const backlog=[];
  for(let i=Math.round(.4*hz)+1;i<=until;i++){
    a.step(1/hz);
    if(i===until)backlog.push(['actual.png',new Promise(resolve=>canvas.toBlob(resolve,'image/png'))]);
    if(i<=until-recent)continue;
    route.push(settings());
    if(history||i===until){
      if(opt.nativePlate)backlog.push(['sharp-'+i+'.f16',read(v.field.targets.frame,historyBox)]);
      backlog.push(['live-'+i+'.f16',read(v.u.uResolved.value.renderTarget,historyBox)]);
    }
    if(i===until){
      const glow=v.u.uScattered.value.renderTarget;
      const [x,y,w,h]=historyBox;
      backlog.push(['glow.f16',read(glow,[0,0,glow.width,glow.height])]);
      if(opt.nativePlate)backlog.push(['source.f16',read(v.u.uFrame.value.renderTarget,[x,y,w,h])]);
    }
  }
  const glow=v.u.uScattered.value.renderTarget;
  for(const [file,data] of backlog){
    queue.push(save(file,await data));
    if(queue.length>=5)await Promise.all(queue.splice(0));
  }
  await Promise.all(queue);
  const info=settings();
  return {...info,route,frame:until,glow:[glow.width,glow.height],
    size:[canvas.width,canvas.height],gl:r.getContext().getError()};
}
export async function measure(prefix=''){
  const {scene,settings,portals,camera:c,renderer:r,view:v}=a;
  const {u}=v,{width:w,height:h}=a.canvas;
  const samples=opt.reference;
  const single=hdrTarget(r,w,h,0);
  const projection=c.projectionMatrix.clone(),lens=u.uLens.value.clone();
  const previous=r.getRenderTarget(),shadow=r.shadowMap.autoUpdate,redraw=r.shadowMap.needsUpdate,depth=u.uSceneDepth.value,
    frame=u.uFrame.value,cloud=u.uClouds.value;
  const points=[];
  const nativeSize=u.uSize.value.clone();
  try{
    portals.predraw();
    r.shadowMap.autoUpdate=false;
    r.shadowMap.needsUpdate=false;
    u.uSize.value.set(w,h);
    u.uSceneDepth.value=single.depthTexture;
    for(let j=0;j<samples;j++){
      let line=[];
      for(let i=0;i<samples;i++){
        const dx=(i+.5)/samples-.5,dy=(j+.5)/samples-.5;
        c.projectionMatrix.copy(projection);
        offsetFrustum(c,dx,dy,w,h);
        u.uLens.value.z=c.projectionMatrix.elements[8];
        u.uLens.value.w=c.projectionMatrix.elements[9];
        r.setRenderTarget(single);
        // The river is composited after scene depth. A plain transparent
        // draw before that pass disappears beneath the water. Evaluate
        // the optical slab on each reference ray just as in the live walk.
        const guard=opt.noGuard?null:prepareGuard(scene,c);
        try{r.render(scene,c)}finally{guard?.restore()}
        if(u.uOcclusion.value>0.)v.relief.render(single,settings.tier);
        if(!portals.stats.enclosed)u.uClouds.value=v.clouds.render(c,single,settings.tier);
        u.uFrame.value=portals.stats.enclosed?single.texture:
          v.river.render(c,single,u.uClouds.value,settings.tier);
        const plate=v.field.plate(single);
        guard?.draw(r,c,single,plate.renderTarget,settings.tier,a.rig,v.river?.landscape);
        const buffer=read(v.field.targets.frame,refBox);
        points.push([i,j,dx,dy,!!guard]);
        line.push(buffer);
        if(line.length===4||i===samples-1){
          const n=i+1-line.length;
          await save(prefix+'samples-'+j+'-'+n+'.f16',new Blob(line));
          line=[];
        }
      }
    }
  }finally{
    portals.restore();r.shadowMap.autoUpdate=shadow;r.shadowMap.needsUpdate=redraw;
    r.setRenderTarget(previous);
    u.uSize.value.copy(nativeSize);
    u.uLens.value.copy(lens);
    u.uSceneDepth.value=depth;u.uFrame.value=frame;u.uClouds.value=cloud;
    c.projectionMatrix.copy(projection);
    c.projectionMatrixInverse.copy(projection).invert();
    single.dispose();
  }
  return {samples,n:points.length,points,gl:r.getContext().getError()};
}

// Recover the four marginals of the opaque coverage pattern using displaced
// clipping planes. Sample positions are defined in pixel cells with +Y up.
export function aperture(){
  const {renderer:r,view:v}=a;
  const w=1024,h=16,verts=[],axes=[[1,0],[0,1],[1,1],[1,-1]];
  const put=(x,y)=>verts.push(2*x/w-1,2*y/h-1,0);
  for(let row=0;row<axes.length;row++){
    const [mx,my]=axes[row],r2=mx*mx+my*my;
    for(let i=0;i<256;i++){
      const bx=i*4+1.5,by=row*4+1.5;
      const dx=(i/256-.5)*(Math.abs(mx)+Math.abs(my));
      const p=(x,y)=>put(bx+(mx*x-my*y)/r2,by+(my*x+mx*y)/r2);
      p(dx,-1.6);p(dx,1.6);p(-1.56,1.6);
      p(-1.56,1.6);p(-1.56,-1.6);p(dx,-1.6);
    }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  const mat=new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=vec4(position,1.);}',
    fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
    depthWrite:true,depthTest:true,side:T.DoubleSide,toneMapped:false
  });
  const mesh=new T.Mesh(geom,mat);
  mesh.frustumCulled=false;
  const camera=new T.OrthographicCamera(),previous=r.getRenderTarget();
  const clear=r.getClearColor(new T.Color()),alpha=r.getClearAlpha();
  const results={};
  r.setClearColor(0,0);
  for(const count of new Set([0,...v.samples])){
    const target=hdrTarget(r,w,h,count);
    r.setRenderTarget(target);r.render(mesh,camera);
    const px=read(target,[0,0,w,h]);
    const rows=axes.map(([dx,dy],row)=>{
      let last=0,vals=[];
      for(let i=0;i<256;i++){
        const x=i*4+1,y=row*4+1;
        const current=T.DataUtils.fromHalfFloat(px[4*(x+w*y)]);
        if(current!==last){
          vals.push([(i/256-.5)*(Math.abs(dx)+Math.abs(dy)),current]);
          last=current;
        }
      }
      return vals;
    });
    results[count]=rows;
    r.setRenderTarget(previous);target.dispose();
  }
  r.setClearColor(clear,alpha);
  mesh.geometry.dispose();mat.dispose();
  return {results,gl:r.getContext().getError()};
}
