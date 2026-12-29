import * as T from 'three';
import {tunnelProbe} from './probe.js';
import {assets} from '../../src/base/assets.js';
import {lightRig} from '../../src/base/day.js';
import {film,getRenderer} from '../../src/view/film.js';
import {solar} from '../../src/light/solar.js';
import {streetShadow} from '../../src/light/blocks.js';
import {civicLight} from '../../src/light/civic.js';
import {createClouds} from '../../src/clouds/index.js';
import {createTransit,railcar} from '../../src/transit/index.js';
import {createRailTime} from '../../src/railtime/index.js';
import {createResidents} from '../../src/residents/index.js';

const scene=new T.Scene();
const stage=new T.Group();
const platform=new T.Group();
scene.add(stage,platform);
const compact=location.search.includes('compact'),tier=compact?0:2;
const depot=assets(()=>{},compact),rig=lightRig();
const map=depot.loader.load('/geography/land.webp');map.flipY=false;map.colorSpace=T.SRGBColorSpace;
const renderer=getRenderer(document.querySelector('canvas'));
const width=innerWidth,height=innerHeight;
const camera=new T.PerspectiveCamera(58,width/height,.038,26000);
const pipeline=film(renderer,scene,camera,rig,tier);
pipeline.resize(width,height);
const sun=solar(scene,renderer,rig,tier);
const shadows=streetShadow(renderer,rig,tier);
const civic=civicLight(scene,rig,shadows,renderer,sun,tier);
const clouds=await createClouds({renderer,uniforms:rig.uniforms});
pipeline.clouds=clouds;
const table=async id=>(await fetch('/network/'+id+'.json')).json();
const net=createRailTime({express:await table('express'),rim:await table('rim')});
const start=performance.now();
const fleet=await createTransit(depot,{uniforms:rig.uniforms,clouds,shadows,quality:tier,landMap:map});
scene.add(fleet.group);
const people=location.search.includes('empty')?null:await createResidents({depot,rig,shadows,civic,quality:tier});
if(people)scene.add(people.group);
await depot.ready();
const construct=performance.now()-start;

// The stage is an optical test fixture. It is never imported by the game.
const box=new T.BoxGeometry();
function fixture(parent,size,p,rgb,metalness=0,roughness=.64){
  const m=new T.MeshStandardMaterial({color:rgb,metalness,roughness});
  const object=new T.Mesh(box,m);object.position.set(...p);object.scale.set(...size);
  object.castShadow=object.receiveShadow=true;parent.add(object);
}
fixture(stage,[480,.239,460],[0,-.338,0],0xb9b3a1);
for(const side of [-1,1]){
  for(const [y,w,h] of [[-.214,.133,.019],[-.129,.022,.157],[-.033,.071,.066]]){
    fixture(stage,[w,h,360],[side*.753,y,0],0x8d908e,.65,.32);
  }
  for(let i=0;i<6;i++){
    const a=6+2*i,x=side*(19+i*3),z=i*15-47;
    fixture(stage,[5,a,7],[x,a*.5-.224,z],i%3?0xb2a38c:0x989885);
  }
}
fixture(platform,[5.5,1.304,94],[4.25,.448,26],0xb3afa3);
fixture(platform,[.098,.006,94],[1.781,1.103,26],0xe3ad4d);
fixture(platform,[.014,.136,94],[1.493,1.026,26],0x615746);
const gl=renderer.getContext();
const ext=gl.getExtension('WEBGL_debug_renderer_info');
const views={
  front:{eye:[-5.29,2.817,-14.36],aim:[0,1.985,-5.84],hour:6.89,gain:1.56,fov:39},
  side:{eye:[8.36,2.63,-9.221],aim:[0,2.095,-2.532],hour:6.49,fov:44,gain:1.53},
  tail:{eye:[5.32,2.115,-14.9],aim:[0,1.918,-6.893],hour:18.65,gain:3.9,fov:39,reverse:true},
  open:{eye:[4.376,2.70,-5.01],aim:[1.4,2.206,-4.25],hour:8.83,fov:62,doors:1,platform:true,local:true},
  closed:{eye:[4.376,2.70,-5.01],aim:[1.4,2.206,-4.25],hour:8.83,fov:62,doors:0,platform:true,local:true},
  wheel:{eye:[-2.493,.697,-6.12],aim:[-1.098,.492,-5.57],hour:6.72,gain:2.36,fov:54},
  drive:{eye:[-.118,2.682,-5.302],aim:[.172,2.40,-8.52],hour:7.07,gain:1.36,fov:63},
  view:{eye:railcar.eye,aim:[0,2.57,-11],hour:6.41,gain:1.8,fov:71},
  overlook:{eye:[0,2.72,-6.25],aim:[0,2.522,-10.5],hour:6.41,gain:1.8,fov:61},
  neighbors:{eye:[.257,2.518,-3.663],aim:[-.42,2.028,-1.492],hour:7.201,fov:63,gain:1.97,local:true},
  lobby:{eye:[0,2.541,7.963],aim:[-1.285,2.432,8.038],hour:8.33,gain:2.04,fov:49},
  dawn:{eye:[7.216,2.72,-9.88],aim:[-1.368,2.03,-5.21],hour:6.35,fov:39,gain:1.85},
  track:{eye:[0,.126,-4.462],aim:[0,.254,-2.235],hour:8.94,fov:62,gain:1.56},
  roof:{eye:[.158,2.863,-.742],aim:[.296,4.1,.752],hour:10.8,gain:1.04,fov:71},
  inside:{eye:[-.147,2.653,-6.967],aim:[.379,2.046,.225],hour:6.61,fov:68,gain:2.18},
  cabin:{eye:[.463,2.606,.963],aim:[-.607,1.959,-1.261],hour:9.15,fov:65,gain:1.41},
  detail:{eye:[-.067,2.176,-.764],aim:[-.88,1.928,-1.323],hour:6.96,fov:42,gain:2.21},
  local:{eye:[-.08,2.681,-6.96],aim:[-.228,2.132,.4],hour:8.43,fov:68,gain:1.88,local:true,doors:1,platform:true},
  eveningSeat:{eye:[.227,2.431,-3.731],aim:[-.293,2.107,-1.421],hour:21.80,fov:56,gain:4.64,local:true},
  evening:{eye:[-.08,2.691,-6.96],aim:[-.228,2.101,.4],hour:21.8,fov:68,gain:4.11,local:true,doors:1,platform:true},
  walk:{eye:[-.293,2.705,5.46],aim:[-.199,2.201,8.803],hour:7.29,fov:61,gain:2.28},
  sign:{eye:[.481,2.415,-2.953],aim:[1.361,2.473,-3.011],hour:9.45,gain:1.53,fov:55},
  gangway:{eye:[-4.182,2.262,7.828],aim:[0,2.232,9],hour:7.18,fov:58,gain:1.61},
  near:{eye:[15,8,-21],aim:[0,2.23,7.55],hour:6.58,fov:45,gain:1.49},
  medium:{eye:[46,15,-43],aim:[0,2.23,9.85],hour:6.58,fov:39,gain:1.47},
  far:{eye:[183,45,-65],aim:[0,2.23,36],hour:6.58,fov:37,gain:1.42},
  remote:{eye:[750,74,-200],aim:[0,2.23,36],hour:6.58,fov:26,gain:1.42},
  rider:{rider:'R01',stamp:13,hour:10.3,gain:1.54,fov:71},
  crossing:{rider:'R01',stamp:61,hour:9.17,gain:1.66,fov:67},
  atSpeed:{rider:'E01',stamp:299,back:true,hour:7.54,gain:2.09,fov:72},
  curve:{rider:'E01',stamp:7,hour:6.893,gain:1.53,fov:68}
};
const board={eye:[-.944,2.693,-4.25],aim:[1.128,3.348,-4.25],hour:7.42,gain:1.66,fov:compact?83:40};
Object.assign(views,{
  now:{...board,local:true,doors:1,platform:true},
  next:{...board,local:true,state:{next:'east',phase:'running'}},
  reverse:{...board,reverse:true,state:{next:'south',phase:'reverse'}},
  terminal:{...board,state:{station:'south',phase:'open',terminal:true},doors:1,platform:true},
  fallback:{...board,state:null}
});
const trains={};
for(const line of ['express','local']){
  const count=line==='local'?3:5;
  trains[line]=Array.from({length:count},(_,i)=>({
    matrix:new T.Matrix4().makeTranslation(0,0,i*18),line,index:i,trainId:line==='local'?'R01':'E01',
    end:i===0?-1:i===count-1?1:0,lead:-1,doors:[0,0],meters:0
  }));
}

const target=new T.Vector3();
function prepare(cfg,time=0){
  const current=cfg.local?trains.local:trains.express;
  let cars=current;
  for(let i=0;i<current.length;i++){
    const car=current[i];
    car.doors[1]=cfg.doors??0;car.lead=cfg.reverse?1:-1;car.bore=cfg.bore??0;
    car.meters=time;car.matrix.makeTranslation(0,0,i*18+time);
  }
  stage.visible=!cfg.rider;platform.visible=!!cfg.platform;
  if(cfg.rider){
    const track=net.train(cfg.rider,cfg.stamp+time);
    const lead=track.dir;
    const M=track.cars[lead===1?track.cars.length-1:0].matrix;
    camera.position.set(0,2.72,lead*(cfg.seat??6.25)).applyMatrix4(M);
    target.set(0,cfg.back?2.04:2.548,lead*(cfg.back?-1:11)).applyMatrix4(M);
    camera.up.setFromMatrixColumn(M,1);
    cars=net.update(cfg.stamp+time,camera,{pinned:cfg.rider});
  }else{
    camera.position.fromArray(cfg.eye);
    target.fromArray(cfg.aim);
    camera.up.set(0,1,0);
  }
  camera.fov=cfg.fov||58;camera.lookAt(target);camera.updateProjectionMatrix();
  rig.set(cfg.hour??7,time);
  scene.background=rig.uniforms.uAir.value;
  sun.update(camera.position);civic.update({motor:{h:54}});
  fleet.setQuality(cfg.tier??tier);
  const timetable=cfg.rider?net.states:cfg.state===null?undefined:[
    {id:current[0].trainId,...(cfg.state??(cfg.local?
      {station:'tamarind',next:'east',phase:'open'}:{next:'north',phase:'running'}))}
  ];
  fleet.update(camera,cars,timetable);
  if(people){people.setQuality(cfg.tier??tier);people.update(camera,time,fleet.passengers)}
  pipeline.u.uGain.value=cfg.gain??1.6;
}
function capture(key,overrides={}){
  const cfg={...views[key],...overrides};
  prepare(cfg,cfg.time||0);
  pipeline.render(1/60,false,true);
  const png=renderer.domElement.toDataURL('image/png');
  return {data:png.split(',')[1],stats:{...fleet.stats,passengers:fleet.passengers.length,calls:renderer.info.render.calls,total:renderer.info.render.triangles}};
}
prepare(views.front);
await renderer.compileAsync(scene,camera);
pipeline.render(1/60,false,true);
window.proof={camera,scene,renderer,net,views,fleet,people,capture,prepare,pipeline,construct,inspect,
  rendererName:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL 2'};

// Quantitative null tests. Each temporary change is restored before moving
// the camera. The same clock, exposure, wind and film are used on both sides.
function inspect(){
  const active=fleet.group.children;
  const read=()=>{
    pipeline.render(1/60,false,true);
    const out=new Uint8Array(4*width*height);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,out);
    return out;
  };
  const compare=(first,second)=>{
    let error=0,signed=0,max=0,bright=0,n=0;
    for(let k=0;k<first.length;k++){
      if(k%4===3)continue;
      const delta=first[k]-second[k];
      error+=Math.abs(delta);signed+=delta;bright+=first[k];max=Math.max(max,Math.abs(delta));n++;
    }
    return {mean:bright/n,change:signed/n,mae:error/n,peak:max};
  };
  const measure=(name,action)=>{
    prepare(views[name]);
    const first=read();
    const reverse=action();
    const second=read();
    reverse();
    const last=read();
    return {delta:compare(first,second),repeat:compare(first,last)};
  };
  const clear=()=>{
    const sheets=active.filter(m=>m.visible&&m.material.transparent);
    sheets.forEach(m=>m.visible=false);
    return ()=>sheets.forEach(m=>m.visible=true);
  };
  const removeDirect=()=>{
    const color=rig.uniforms.uFlux.value.clone();rig.uniforms.uFlux.value.setRGB(0,0,0);
    return ()=>rig.uniforms.uFlux.value.copy(color);
  };
  const override=(name,k,value)=>{
    const saved=new Map();
    for(const mesh of active){
      if(!mesh.visible||mesh.material.transparent)continue;
      for(const id of name){
        const a=mesh.geometry.attributes[id];
        if(!a||saved.has(a))continue;
        saved.set(a,a.array.slice());
        for(let t=k;t<a.array.length;t+=a.itemSize)a.array[t]=value;
        a.needsUpdate=true;
      }
    }
    return ()=>{for(const [attribute,prev] of saved){attribute.array.set(prev);attribute.needsUpdate=true}};
  };
  const tunnel=()=>{
    prepare({...views.inside,bore:1});
    if(fleet.passengers.some(p=>p.bore!==1))throw Error('Passenger did not inherit tunnel state');
    return ()=>prepare(views.inside);
  };
  const nextStation=()=>{
    prepare({...views.next,state:{next:'quarry',phase:'running'}});
    return ()=>prepare(views.next);
  };
  const probes={
    station:measure('next',nextStation),
    closed:measure('closed',clear),
    drive:measure('drive',clear),
    direction:measure('inside',removeDirect),
    tunnel:measure('inside',tunnel),
    finish:measure('front',()=>override(['coat'],0,247)),
    lamps:measure('evening',()=>override(['room','rim'],3,0))
  };
  const movement=[],riders=fleet.passengers;
  for(const doors of [0,.25,.5,.75,1]){
    prepare({...views.open,doors});
    if(riders!==fleet.passengers||riders.length<2)throw Error('Unstable passenger list');
    const found=[];
    for(const mesh of active){
      if(!mesh.visible||mesh.material.transparent||!mesh.name.startsWith('Aster leaf'))continue;
      for(let i=0;i<mesh.count;i++){
        const M=new T.Matrix4();mesh.getMatrixAt(i,M);
        const p=new T.Vector3().setFromMatrixPosition(M);
        if(p.x>1&&Math.abs(p.z+4.25)<1)found.push(p.z);
      }
    }
    found.sort((a,b)=>a-b);movement.push(found);
  }
  const banners={};
  for(const key of ['now','next','reverse','terminal','fallback']){
    prepare(views[key]);
    const codes=new Set();
    for(const mesh of active){
      if(!mesh.visible||mesh.name!=='Aster body 0'&&mesh.name!=='Aster tail 0')continue;
      for(let i=0;i<mesh.count;i++)codes.add(Math.abs(mesh.instanceColor.getZ(i))-3);
    }
    banners[key]={codes:[...codes],passengers:fleet.passengers.length};
  }
  const byTier=[];
  for(const tier of [0,1,2,3]){
    prepare({...views.near,tier});
    byTier.push({levels:[...fleet.stats.levels],triangles:fleet.stats.triangles,draws:fleet.stats.draws});
  }
  prepare(views.front);
  const atlases=['paint','finish','signs'].map(k=>{
    const {width,height}=active[0].material.uniforms[k].value.image;
    return [width,height];
  });
  return {probes,movement,banners,byTier,atlases,precision:precision(),tunnel:tunnelProbe(renderer),glError:gl.getError()};
}

// A null motion test. Move the observer, train and no other visible surface
// together by several kilometres. Replace illumination with fixed finish IDs
// to measure sub-pixel shifts through the actual production vertex shader.
function precision(){
  const rigged=trains.express,gl=renderer.getContext(),original=new Map();
  const hidden=scene.children.filter(child=>child.visible&&child!==fleet.group&&!child.isLight);
  hidden.forEach(child=>child.visible=false);
  const background=scene.background;
  scene.background=new T.Color(0);
  for(const mesh of fleet.group.children){
    const mat=mesh.material;
    if(mat.transparent||original.has(mat))continue;
    original.set(mat,mat.fragmentShader);
    mat.fragmentShader=`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec4 vColor;
      varying vec3 vFace;
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor=vec4(vec3(.16)+vColor.rgb*.684+abs(vFace)*.156,1.);
      }`;
    mat.needsUpdate=true;
  }
  rig.set(0,0);
  renderer.setRenderTarget(null);
  const render=(view,x,y,z)=>{
    for(let i=0;i<rigged.length;i++){
      rigged[i].matrix.makeTranslation(x,y,z+18*i);
      rigged[i].meters=0;rigged[i].lead=-1;rigged[i].doors[1]=0;
    }
    const offset=new T.Vector3(x,y,z);
    camera.position.fromArray(view.eye).add(offset);
    camera.up.set(0,1,0);camera.lookAt(target.fromArray(view.aim).add(offset));
    camera.fov=view.fov;camera.updateProjectionMatrix();
    fleet.update(camera,rigged);
    for(const mesh of fleet.group.children)if(mesh.material.transparent)mesh.visible=false;
    renderer.render(scene,camera);
    const data=new Uint8Array(4*width*height);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);
    return data;
  };
  const cases=[];
  try{
    for(const name of ['inside','detail','overlook','now']){
      const view=views[name],source=render(view,0,0,0);
      if(!source.some((k,i)=>i%4===0&&k>64))throw Error('Blank precision sample');
      for(const [x,y,z] of [[.3135,.18379,8.35723],[2091.06467,3457.30101,9698.66783],[-1987.6277,4011.1634,-9540.47308]]){
        const moved=render(view,x,y,z);
        let error=0,count=0,peak=0;
        for(let i=0;i<source.length;i+=4){
          const e=Math.max(Math.abs(source[i]-moved[i]),Math.abs(source[i+1]-moved[i+1]),Math.abs(source[i+2]-moved[i+2]));
          if(e>=3)count++;
          peak=Math.max(peak,e);error+=e;
        }
        cases.push({name,z,count,peak,mean:error/(width*height)});
      }
    }
  }finally{
    for(const [mat,shader] of original){mat.fragmentShader=shader;mat.needsUpdate=true}
    hidden.forEach(child=>child.visible=true);scene.background=background;
    prepare(views.front);
  }
  return cases;
}
window.proof.precision=precision;
