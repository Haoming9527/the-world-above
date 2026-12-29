import * as T from 'three';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import {state,place,length} from './flight.js';
import {airframe,stages} from './airframe.js';
import {lighting} from './lighting.js';

function ambient(g){
  const attr=new T.BufferAttribute(new Uint8Array(g.attributes.position.count).fill(255),1,true);
  g.setAttribute('irradiance',attr);
  return g;
}

async function frameLight(level){
  const r=await fetch('/soundings/irradiance'+level+'.bin');
  if(!r.ok)throw Error('missing survey lighting');
  return gunzipSync(new Uint8Array(await r.arrayBuffer()));
}

export function sounding(app){
  const {scene,camera,rig,clouds,shadows,settings,renderer,view}=app;
  const root=new T.Group();root.name='Pipit 07 • river humidity sounding';scene.add(root);
  const levels=[ambient(airframe(0))];
  const solar=lighting(renderer,rig,view.target,levels[0]);
  const mesh=new T.Mesh(levels[0],solar.material);root.add(mesh);
  const proxy=new T.Mesh(levels[0],solar.material);
  proxy.matrixAutoUpdate=false;
  const caster=shadows.add(proxy,{follow:true});

  // Build the next level a few rows at a time during the approach. Each
  // transfer buffer comes over the network only if the visit calls for it.
  const jobs=[],maps=[];
  function request(level){
    if(levels[level]||jobs[level])return;
    const job=jobs[level]={parts:stages(level),data:null};
    const apply=()=>{
      const attr=levels[level]?.attributes.irradiance;
      if(!attr||!job.data)return;
      if(attr.count!==job.data.length){console.warn('Stale survey lighting');return}
      attr.array.set(job.data);attr.needsUpdate=true;job.data=null;
    };
    job.apply=apply;
    maps[level]=frameLight(level).then(data=>{job.data=data;apply()})
      .catch(err=>console.warn('Pipit uses analytical sky',err));
  }
  function advance(budget){
    if(!jobs[1]&&!jobs[2])return;
    const end=performance.now()+budget;
    for(let i=1;i<3;i++){
      while(jobs[i]){
        const job=jobs[i],next=job.parts.next();
        if(next.done){
          levels[i]=ambient(next.value);job.apply();jobs[i]=null;
        }
        if(performance.now()>=end)return;
      }
    }
  }
  let lod=0,px=0,visibility=0;
  const local=new T.Vector3(),unit=new T.Quaternion();
  function update(){
    const st=state(rig.uniforms.uTime.value);
    place(root,st);
    proxy.matrixWorld.copy(root.matrixWorld);
    local.subVectors(root.position,camera.position).applyQuaternion(unit.copy(camera.quaternion).invert());
    const near=local.length();
    const height=view.target.height;
    px=length*height/(Math.max(.1,near)*2*Math.tan(camera.fov*Math.PI/360));
    const active=px>1.06&&local.z<16&&Math.abs(local.x)<Math.max(0,-local.z)/camera.projectionMatrix.elements[0]+18&&
      Math.abs(local.y)<Math.max(0,-local.z)/camera.projectionMatrix.elements[5]+18;
    const ocular=app.actions.focus?.ocular;
    if(ocular||active&&px>68)request(1);
    const threshold=settings.tier===0?732:561;
    // A compact eyepiece may never resolve the fine level even at 2.15×.
    const zoom=ocular?app.actions.focus.zoom:1;
    const magnified=zoom>1.1&&px*2.15>threshold*zoom;
    if(magnified||active&&px>threshold*.74||app.user.flight&&near<205)request(2);
    advance(1.25);
    if(active){
      const high=px>threshold*(lod===2?.91:1);
      lod=high&&levels[2]?2:px>(lod?79:96)&&levels[1]?1:0;
      mesh.geometry=levels[lod];
    }
    visibility=clouds.visibilityAt(root.position);
    solar.update(root,st,active&&lod?mesh:null,settings.tier,visibility,near<52);
  }
  return {root,mesh,update,
    ready(){advance(Infinity);return Promise.all(maps)},
    stats(){return {lod,px,tri:mesh.geometry.index.count/3,visibility,p:root.position.toArray()}},
    dispose(){scene.remove(root);proxy.visible=false;caster?.removeFromParent();for(const g of levels)g?.dispose();solar.dispose()}};
}
