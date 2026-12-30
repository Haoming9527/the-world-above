import * as T from 'three';
import {assets} from '/src/base/assets.js';
import {toXYZ,upAt,groundQuat} from '/src/base/space.js';
import {lightRig} from '/src/base/day.js';
import {getRenderer,film} from '/src/view/film.js';
import {solar} from '/src/light/solar.js';
import {streetShadow,shadowGLSL} from '/src/light/blocks.js';
import {softenShadows} from '/src/light/penumbra.js';
import {surveys} from '/src/land/survey.js';
import {countryside} from '/src/land/relief.js';
import {firmament} from '/src/sky/index.js';
import {createClouds} from '/src/clouds/index.js';
import {createFieldSurfaces} from '/src/fieldmats/index.js';
import {createRiver} from '/src/river/index.js';
import {loadWindows} from '/src/windows/index.js';
import {Barriers,Player} from '/src/controls/physics.js';
import {streets} from '/src/ways/streets.js';
import {alignments} from '/src/ways/alignment.js';
import {roots} from '/src/land/orchards.js';
import {decks} from '/src/quay/plinth.js';
import {civicLight} from '/src/light/civic.js';

const now=()=>performance.now();
const frame=()=>new Promise(r=>requestAnimationFrame(r));
const percentile=(list,f)=>list.slice().sort((a,b)=>a-b)[Math.floor((list.length-1)*f)];
const summary=x=>[percentile(x,.5),percentile(x,.95)].map(v=>Math.round(v*10000)/10000);
const params=new URLSearchParams(location.search);
let start=now();
const town='/src/land/town.js';
const quality=Number(params.get('q')??2),compact=quality===0;
const net=async route=>fetch('/network/'+route+'.json').then(r=>r.json());
const depot=assets(()=>{},compact);
depot.field=createFieldSurfaces(depot.loader,{compact});
const scene=new T.Scene();
const rig=lightRig();
const renderer=getRenderer(document.querySelector('canvas'));
const camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.038,26000);
depot.maxTextures=compact?16:renderer.capabilities.maxTextures;
const gl=renderer.getContext();
const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
const gpu=gl.getExtension('WEBGL_debug_renderer_info');
const view=film(renderer,scene,camera,rig,quality);
view.resize(innerWidth,innerHeight);
softenShadows(quality);
const lamp=solar(scene,renderer,rig,quality),shadows=streetShadow(renderer,rig,quality);
const [{settlements,estate},survey,clouds,windows,express,rim,bridges]=await Promise.all([
  import(/* @vite-ignore */town),surveys(depot),createClouds({renderer,uniforms:rig.uniforms}),
  loadWindows(depot),net('express'),net('rim'),net('bridges')]);
view.clouds=clouds;
const exclude=new Set([...express.exclude,...rim.exclude,...bridges.flatMap(b=>b.exclude??[])]);
const ground=countryside(scene,depot,rig,survey,clouds,shadows,quality);
const barriers=new Barriers(),user=new Player(camera,barriers);
const began=now();
const city=settlements(scene,survey,ground,quality,barriers,exclude);
city.bind?.(depot,windows);
const build=now()-began;
shadows.register(ground.group);
shadows.register(city.group);
const network={express,rim,bridges,exclude};
const ceiling=firmament(scene,rig,survey,{depot,ground,barriers,shadows,canvas:renderer.domElement});
const land={ground,survey,city,network,ceiling,height:survey.height};
const [river,woods]=await Promise.all([
  createRiver({renderer,rig,survey,network,clouds,landMap:ground.uniforms.uLand.value,shadowGLSL,shadowUniforms:shadows.uniforms}),
  params.has('trees')?roots(scene,depot,land,rig,clouds,shadows,quality,barriers,lamp,renderer):null,
  ground.detail(renderer,true)
]);
const roads=params.has('roads')?await streets({land,depot,rig,quay:{m:{limestone:depot.field('limestone',{normalScale:.65})}},settings:{tier:quality},camera,world:{places:[]}},scene,alignments({bridges},survey.height)):null;
if(woods)city.plant?.(woods);
let walks=null;
if(woods&&roads&&params.has('cut')&&city.servicePath){
  const world={places:[]};
  walks=civicLight(scene,rig,shadows,renderer,lamp,quality);
  const m={limestone:depot.field('limestone',{normalScale:.65}),
    rail:depot.surface('steel',{color:0xc1baa8,roughness:.63,normalScale:.54})};
  city.servicePath({depot,land,barriers,shadows,woods,
    ways:{roads},ward:{access:decks({world})},quay:{light:walks,m}});
}
woods?.commit();
view.river=river;
await depot.ready();
city.group.renderOrder=24;ground.group.renderOrder=27;ceiling.sky.renderOrder=30;
await renderer.compileAsync(scene,camera);
const hot=now()-start;
const stats={w:innerWidth,h:innerHeight,quality,build,hot,gpu:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),city:city.stats,parts:city.pool.parts,calls:city.pool.calls,submit:city.pool.stats};
import {poses} from './poses.js';
function baseEye([s,h,z]){return toXYZ(s,h+survey.height(s,z),z)}
function apply(config,t=0){
  let [eye,target,hour,fov=58]=typeof config==='string'?poses[config]:config;
  const [s,h,z]=eye;
  rig.set(hour,1.625+t);
  camera.position.copy(baseEye([s+.32*Math.sin(t),h,z]));
  upAt(s,camera.up);
  camera.lookAt(baseEye(target));
  camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}
function draw(config,t=0){
  apply(config,t);
  lamp.update(camera.position);
  walks?.update({motor:{h:54}});
  ground.updateLOD(camera.position);
  roads?.update(camera);
  city.update(camera);ceiling.update(camera);woods?.update(camera);
  shadows.update(camera,true);
  view.render(0,true,true);
}
function sample(config){
  draw(config);
  const url=renderer.domElement.toDataURL('image/png');
  return {url,info:{submit:city.pool.stats,courts:city.stats.courts,landscape:city.stats.landscape,millwork:city.stats.millwork,fittings:city.stats.fittings,pose:typeof config==='string'?poses[config]:config,calls:renderer.info.render.calls,tri:renderer.info.render.triangles,tex:renderer.info.memory.textures,error:gl.getError()}};
}
// GPU queries cover the city draw alone, at full film target resolution and
// sample count. The municipal shadow atlas is populated before measurement.
async function measure(config,N=47,pair=false){
  draw(config);
  const spare=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
  const sample=()=>({gpu:[],update:[],cpu:[],tris:[],calls:[]});
  const collapse=values=>Object.fromEntries(Object.entries(values).map(([k,x])=>[k,summary(x)]));
  const primary=sample(),control=sample(),alternate=camera.clone();
  const queries=[];
  for(let i=0;i<(pair?2*N:N)+10;i++){
    // ABBA order prevents one view from always being timed first. The
    // matching probe camera draws the full batches at the same transform.
    const j=pair?Math.floor(i/2):i;
    const probe=pair&&((j^i)&1);
    const sink=probe?control:primary;
    apply(config,j/60);
    if(probe)alternate.copy(camera);
    const before=now(); city.update(camera);
    const after=now(); renderer.setRenderTarget(view.target);renderer.info.reset();
    const q=ext?gl.createQuery():null;
    if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
    renderer.render(city.group,probe?alternate:camera);
    if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);gl.flush()}
    const done=now();
    renderer.setRenderTarget(null);
    if(i>=10){
      sink.update.push(after-before);sink.cpu.push(done-after);
      sink.tris.push(renderer.info.render.triangles);sink.calls.push(renderer.info.render.calls);
      if(q)queries.push([q,sink]);
    }else if(q)gl.deleteQuery(q);
    await frame();
  }
  renderer.shadowMap.autoUpdate=spare;
  for(const [q,sink] of queries){
    while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))await frame();
    sink.gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);
  }
  return {...collapse(primary),control:pair?collapse(control):undefined,disjoint:ext&&gl.getParameter(ext.GPU_DISJOINT_EXT),error:gl.getError()};
}
window.block={target:(w,h)=>new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h,renderer.capabilities.reversedDepthBuffer?T.FloatType:T.UnsignedIntType)}),scene,camera,city,roads,stats,user,barriers,survey,estate,exclude,shadows,renderer,poses,apply,draw,sample,measure};

