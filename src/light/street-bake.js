import * as T from 'three';
import {surfaceSet,layout} from './layout.js';
import {batchRoom} from './batch.js';
import {smooth} from '../base/space.js';
import {relight,staticFS,staticVS} from './lobes.js';

// A common coordinate space for transport between neighboring assemblies.
// Keep each local transform for the runtime, including the car which will
// leave its landing with its own fitted chart UVs and emitter data.
export function streetLayout(roots,density,offset=[0,0,0],exclude=()=>false){
  const section=new T.Matrix4().makeTranslation(-offset[0],-offset[1],-offset[2]);
  const sets=roots.map(root=>{
    const pieces=surfaceSet(root);
    const world=new T.Matrix4().multiplyMatrices(section,root.matrixWorld);
    for(const rec of pieces){
      rec.original=rec.local;
      rec.local=world.clone().multiply(rec.original);
    }
    return pieces;
  });
  const job=layout(sets.flat(),density,exclude);
  return {...job,sections:sets};
}

function streetMaterial(mat,u){
  const copy=mat.clone();
  const {before,key}=mat.onBeforeCompile.beforeCivic??
    {before:mat.onBeforeCompile,key:mat.customProgramCacheKey()};
  copy.customProgramCacheKey=()=>key+'-street-integral';
  copy.userData.transport=true;
  if(!u.mapMore.value)copy.defines={...copy.defines,PACKED_IRRADIANCE:1};
  copy.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    Object.assign(s.uniforms,u);
    s.vertexShader=relight+staticVS+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      giCoord=chartUV;giAmbient=integrateDiffuse(gi0,gi1,gi2,gi3);
    `);
    s.fragmentShader=relight+staticFS+s.fragmentShader;
  };
  return copy;
}
export function streetIntegral(roots,definition,cache,rig,{gain=1.13,base=.178}={}){
  const assemble=()=>{
    for(const root of roots)batchRoom(root);
  };
  if(!cache){assemble();return {update(){},meta:null}}
  const [meta,values,sky=null,beam=null,lamp=null,more=null]=cache;
  const chart=definition(roots,meta.density);
  if(chart.hash!==meta.hash){
    console.warn('Static light cache for '+roots[0].name+' is out of date.',meta.hash,chart.hash);
    assemble();return {update(){},stale:true};
  }
  const f=rig.uniforms,weights=new T.Vector4(),u={
    mapSky:{value:sky},mapBeam:{value:beam},mapLamp:{value:lamp},mapMore:{value:more},
    skyEnergy:{value:new T.Color()},directEnergy:{value:new T.Color()},
    positionWeights:{value:weights},lampGain:{value:0},bounceGain:{value:1}
  };
  const packing={
    compact:cache.compact,
    material:m=>streetMaterial(m,u),
    fill(rec,g){
      const count=g.attributes.position.count;
      const mask=rec.map??new Float32Array(count*2).fill(-1);
      g.setAttribute('chartUV',new T.BufferAttribute(mask,2));
      for(let channel=0;channel<4;channel++){
        const data=new Uint8Array(count*3);
        for(let i=0,src=rec.start*12+channel*3;i<count;i++){
          if(mask[i*2]>=0)continue;
          data[3*i]=values[src];data[3*i+1]=values[src+1];data[3*i+2]=values[src+2];src+=12;
        }
        g.setAttribute('gi'+channel,new T.BufferAttribute(data,3,true));
      }
    }
  };
  const fixed=chart.sections.map((records,i)=>{
    for(const r of records)r.local=r.original;
    const scene=batchRoom(roots[i],records,packing);
    scene.group.name=roots[i].name+' · integrated';
    return scene;
  });
  function update(){
    const h=f.uHour.value;
    const t1=smooth(6.3,7.93,h),t2=smooth(7.93,11.8,h),t3=smooth(12.4,17.7,h);
    weights.set(1-t1,t1-t2,t2-t3,t3);
    u.skyEnergy.value.copy(f.uSkylight.value).multiplyScalar(gain);
    u.directEnergy.value.copy(f.uFlux.value).multiplyScalar(rig.solar??1);
    u.lampGain.value=base+(1-base)*f.uNight.value;
  }
  update();
  let stream=cache.stream,inFlight=false,retryAt=0,delay=800;
  function ready(app,distance2,limit,cafe=false){
    if(!stream)return true;
    if(inFlight||performance.now()<retryAt)return false;
    const {user,home,quay}=app;
    const approach=distance2<Math.max(46,limit+12)**2;
    const exiting=user.flight||home.state.door||user.p.z>4.12||quay.well.motor.phase==='moving';
    // The café's covered terrace shares a chart with its interior and
    // becomes visible from the balcony before the other shop interiors.
    if(!approach&&!exiting&&!(cafe&&user.p.z< -2))return false;
    inFlight=true;
    stream().then(([sky,beam,lamp])=>{
      u.mapSky.value=sky;u.mapBeam.value=beam;u.mapLamp.value=lamp;
      stream=null;
    }).catch(error=>{
      if(app.depot?.signal?.aborted)return;
      console.warn('Retrying shop lighting',error);
      retryAt=performance.now()+delay;delay=Math.min(delay*2,30000);
    }).finally(()=>{inFlight=false});
    return false;
  }
  return {fixed,update,u,meta,ready};
}
