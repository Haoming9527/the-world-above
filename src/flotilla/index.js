import * as T from 'three';
import { Y, toXYZ,groundQuat,WATER,smooth,clamp } from '../base/space.js';
import { express,tender,quay,intake,navigation,boardingWalk,placeHull,stepAngle } from './navigation.js';
import { gannet,entry } from './gannet.js';
import { oriole,mooring } from './oriole.js';
import { surface } from './surface.js';
import { solarDetail } from './solar.js';
import { brokenWater } from './spray.js';
import { saloonPassengers } from './cabin.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';

const manifest=[
  {...express,name:'Gannet',color:0x17473e,trim:0x923d4e},
  {...tender,name:'Oriole',color:0x28554b,trim:0x884134},
  {...express,name:'Heron',color:0x84384b,trim:0xc88652,nameRow:2,loop:'west',offset:.031},
  {...tender,name:'Pilot 15',color:0x224c54,trim:0x994123,boardRow:5,loop:'west',offset:.358},
  {...express,name:'Egret',color:0x265553,trim:0xc7834c,nameRow:4,loop:'west',offset:.842},
  {...express,name:'Ibis',color:0x19483b,trim:0xc57550,nameRow:6,loop:'east',offset:.061},
  {...tender,name:'Pilot 19',color:0x7b3642,trim:0xb66c38,boardRow:8,loop:'east',offset:.413},
  {...express,name:'Tern',color:0x703941,trim:0xb0815a,nameRow:9,loop:'east',offset:.827}
];
const walk=boardingWalk;
const forward=new T.Quaternion().setFromAxisAngle(Y,-Math.PI*.5);
const rim=new T.Quaternion(),tmpQ=new T.Quaternion(),tmpV=new T.Vector3();

async function loadTransfer(){
  const response=await fetch('/flotilla/transfer.bin');
  if(!response.ok)throw Error('Missing vessel transfer');
  if(response.body&&typeof DecompressionStream!=='undefined'){
    return new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  return gunzipSync(new Uint8Array(await response.arrayBuffer()));
}

function applyTransfer(models,data){
  const header=new DataView(data.buffer,data.byteOffset,data.byteLength);
  let index=0;
  for(const kind of ['express','tender'])for(const i of [0,1]){
    const g=models[kind][i].solid,count=header.getUint32(index,true);
    if(count!==g.attributes.position.count){console.warn('Stale vessel transfer, using diffuse fallback');return}
    index+=4;
    g.setAttribute('bounce',new T.BufferAttribute(data.subarray(index,index+4*count),4,true));
    index+=4*count;
  }
}

function bounce(g){
  if(!g||g.hasAttribute('bounce'))return;
  const n=g.attributes.position.count,bytes=new Uint8Array(n*4);
  for(let i=0;i<n;i++)bytes[i*4]=255;
  g.setAttribute('bounce',new T.Uint8BufferAttribute(bytes,4,true));
}

export async function createFlotilla(options){
  const {scene,survey,river,shadows}=options;
  let quality=options.quality??2;
  const detail=solarDetail(options.renderer,options.rig);
  const loading=surface({...options,detail}),transfer=loadTransfer();
  const routes=navigation(survey.river);
  const models={
    express:[0,1,2].map(n=>gannet(n,true)),
    tender:[0,1,2].map(n=>oriole(n))
  };
  const {gate,ramp}=entry(),lines=mooring();
  const finishes=await loading,all=new Set();
  applyTransfer(models,await transfer);
  const group=new T.Group();
  group.name='Tamarind · Reed Line';
  scene.add(group);
  const vessels=[];
  function add(geometry,style,parent,glass=false){
    if(!geometry)return null;
    bounce(geometry);
    all.add(geometry);
    const m=new T.Mesh(geometry,finishes.material(glass,style));
    parent.add(m);
    return m;
  }
  const spray=brokenWater(options);
  const ships=manifest.map((style,i)=>{
    style.number=i;
    const body=new T.Group();
    body.name=style.name;
    group.add(body);
    const levels=models[style.kind].map(model=>({
      solid:add(model.solid,style,body),glass:add(model.glass,style,body,true)
    }));
    const gateMesh=style.kind==='express'?add(gate,style,body):null;
    const rampMesh=style.kind==='express'?add(ramp,style,body):null;
    const moored=i===1?add(lines,style,body):null;
    const proxy=new T.Mesh(models[style.kind][1].solid,levels[2].solid.material);
    const shadow=shadows.add(proxy,{follow:true,side:T.DoubleSide});
    const v={...style,s:0,z:0,ds:0,dz:0,speed:0,lateral:0,yaw:0};
    vessels.push(v);
    return {body,v,spray:spray.attach(body,v,i),proxy,shadow,levels,gateMesh,rampMesh,moored,lod:2};
  });
  const cabin=saloonPassengers(ships);
  river.setVessels(vessels);
  const pilot=ships[0],route=routes.ride;
  const ride={state:'docked',progress:0,remaining:route.duration,duration:route.duration,
    length:route.length,distance:0,speed:0,eye:new T.Vector3(),frame:new T.Quaternion()};
  let departed=null,lastShadow=-Infinity;
  function boardingPose(fraction,eye=ride.eye,frame=ride.frame){
    const f=clamp(fraction,0,1);
    const body=pilot.body;
    walk.getPointAt(f,eye).applyMatrix4(body.matrixWorld);
    frame.copy(body.quaternion);
    frame.multiply(tmpQ.setFromAxisAngle(Y,-Math.PI*.5*smooth(.095,.358,f)));
    if(f<.17){
      const dock=1-smooth(.035,.17,f);
      const p=walk.getPointAt(f,tmpV);
      toXYZ(quay.s+p.x,WATER+p.y,quay.z+p.z,p);
      eye.lerp(p,dock);
      frame.slerp(groundQuat(quay.s,rim),dock);
    }
    return ride;
  }
  function depart(elapsed){
    if(departed!==null||!Number.isFinite(elapsed))return false;
    departed=elapsed;
    ride.state='closing';
    return true;
  }
  function reset(){
    departed=null;
    Object.assign(ride,{state:'docked',progress:0,remaining:ride.duration,speed:0,distance:0});
  }
  function update(elapsed,camera,level=quality){
    const scale=[.58,.79,1,1.28][level]||1;
    let movingNear=false,nearest=-1,range=Infinity;
    for(let i=0;i<ships.length;i++){
      const item=ships[i];
      const {body,v,levels,proxy,gateMesh,rampMesh,moored}=item;
      if(i===0){
        route.sample(departed===null?0:elapsed-departed,v);
        ride.state=departed===null?'docked':v.state;
        ride.remaining=v.remaining;
        ride.progress=v.progress;
        ride.speed=v.speed;
        ride.distance=v.distance;
        finishes.door.value=1-v.gate;
      }else if(i===1){
        v.s=intake.s;v.z=intake.z;
      }else{
        const path=routes[v.loop];
        path.sample(elapsed+v.offset*path.duration,v);
      }
      placeHull(v,body,elapsed,i);
      if(i===0)item.fold=finishes.step.value=stepAngle(body.matrixWorld,v.ramp);
      const dist=camera?body.position.distanceTo(camera.position):160;
      body.visible=dist<4200;
      item.spray?.(elapsed,dist,level);
      const near=(v.kind==='express'?83:69)*scale;
      const mid=(v.kind==='express'?435:318)*scale;
      const lod=dist<near*(item.lod===0?1.16:1)?0:dist<mid*(item.lod<=1?1.12:1)?1:2;
      item.lod=lod;
      if(lod===0&&dist<range){nearest=i;range=dist}
      for(let j=0;j<levels.length;j++){
        levels[j].solid.visible=lod===j;
        if(levels[j].glass)levels[j].glass.visible=lod===j;
      }
      if(gateMesh)gateMesh.visible=lod<2;
      if(rampMesh)rampMesh.visible=lod<2;
      if(moored)moored.visible=lod<2;
      proxy.visible=dist<620;
      proxy.matrixWorld.copy(body.matrixWorld);
      if(dist<180&&v.speed>.15)movingNear=true;
    }
    cabin.update();
    detail.update(ships[nearest],nearest,level);
    ride.eye.copy(walk.points.at(-1)).applyMatrix4(pilot.body.matrixWorld);
    ride.frame.copy(pilot.body.quaternion).multiply(forward);
    if(movingNear&&(elapsed<lastShadow||elapsed-lastShadow>.175)){
      shadows.dirty();lastShadow=elapsed;
    }
    return ride;
  }
  function dispose(){
    river.setVessels([]);
    group.removeFromParent();
    for(const ship of ships){
      ship.proxy.visible=false;
      ship.shadow?.removeFromParent();
    }
    for(const g of all)g.dispose();
    finishes.dispose();detail.dispose();spray.dispose();
  }
  update(0,null);
  const prepare=()=>detail.prepare(ships[0].levels[0].solid.geometry);
  return {group,ride,vessels,prepare,passengers:cabin.passengers,update,depart,reset,boardingPose,dispose,setQuality(n){quality=n}};
}
