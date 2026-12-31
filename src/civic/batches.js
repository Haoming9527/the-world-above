import * as T from 'three';
import {imprint,groundShade} from './contact.js';
import {parkedFinish} from './spokes.js';

// Repacking is local to a model and a detail tier. Fixed-capacity pages grow
// only when a denser street is visited. Placements keep stable identities so
// a moving camera usually changes no GPU instance buffers at all.
class Pool {
  constructor(group,asset,name,level,tinted){
    this.group=group;this.asset=asset;this.level=level;
    this.name='Aster Works · '+name+' · '+level;
    this.tint=tinted;
    this.capacity=[4,12,32,48][level];
    this.pages=[];
    this.per=asset.geometry.index.count/3;
    this.begin();
    this.grow();
  }
  begin(){this.size=0;}
  grow(){
    const {geometry,material}=this.asset;
    const mesh=new T.InstancedMesh(geometry,material,this.capacity);
    mesh.name=this.name;
    mesh.matrixAutoUpdate=false;mesh.updateMatrix();
    mesh.castShadow=this.level<3;mesh.receiveShadow=true;
    if(material.isShaderMaterial){mesh.receiveShadow=false;mesh.renderOrder=-16;}
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(this.tint){
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(this.capacity*3),3);
      mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    }
    mesh.userData.skipBake=true;
    mesh.visible=false;mesh.count=0;
    this.group.add(mesh);
    this.pages.push({mesh,parts:[],revs:[],dirty:false});
  }
  put(part){
    const page=Math.floor(this.size/this.capacity);
    const i=this.size++-page*this.capacity;
    if(page===this.pages.length)this.grow();
    const entry=this.pages[page];
    if(entry.parts[i]===part&&entry.revs[i]===part.rev)return;
    const mesh=entry.mesh;
    mesh.instanceMatrix.array.set(part.mat,i*16);
    if(this.tint)mesh.instanceColor.array.set(part.rgb,i*3);
    entry.parts[i]=part;entry.revs[i]=part.rev;entry.dirty=true;
  }
  finish(stats){
    let remaining=this.size;
    stats.triangles+=remaining*this.per;
    stats.instances+=remaining;
    for(const page of this.pages){
      const {mesh}=page;
      mesh.visible=remaining>0;
      if(!mesh.visible){mesh.count=0;continue;}
      ++stats.batches;
      const n=Math.min(remaining,this.capacity),changed=mesh.count!==n;
      remaining-=n;
      mesh.count=n;
      if(page.dirty){
        mesh.instanceMatrix.needsUpdate=true;
        if(this.tint)mesh.instanceColor.needsUpdate=true;
        ++stats.uploads;
      }
      if(changed||page.dirty)mesh.computeBoundingSphere();
      page.dirty=false;
    }
  }
}

export function makePools(plan,library,cycles,group,depot){
  const pools=[],byName={};
  function add(asset,name,level,tint=true){
    const p=new Pool(group,asset,name,level,tint);
    pools.push(p);return p;
  }
  const skyline={};
  let parked;
  for(const name of plan.names){
    if(name==='charger'||name.startsWith('bike')){
      const bay=name==='charger',paint=bay?0:Number(name.slice(4));
      const extra=bay?'dock':paint%2?'courier':'market';
      const model=bay?cycles.rack(1):cycles.bicycle(paint);
      const layers=model.children[0].levels;
      const far=skyline[extra]??=add(library[extra][2],extra,3);
      byName[name]=[0,1,2].map(i=>{
        const {geometry,material}=layers[i].object;
        if(!bay)parked??=parkedFinish(material);
        return add({geometry,material:bay?material:parked},name,i,false);
      });
      byName[name].push(far);
      if(bay)for(let i=0;i<3;i++)layers[i].object.dispose();
    }else{
      const stages=library[name].map((model,level)=>add(model,name,level));
      // At the fourth cycle tier a parcel and centre stand share their last
      // actual shape with the street version, preserving support contacts.
      byName[name]=[...stages,stages[2]];
    }
  }
  const shade=add(groundShade(depot),'contact',3);
  for(const bin of plan.bins)for(const site of bin.items)for(const p of site.parts){
    p.stages=byName[p.key];
    p.stamp=imprint(site,p);
    if(p.stamp)p.stamp.pool=shade;
  }
  return pools;
}

const distances=[
  [6.3,18,88],
  [3.45,9.5,24.5,72],
  [5.5,15.5,57]
];

export function stream(group,plan,pools,tier){
  const stats={sites:plan.count,cells:plan.bins.length,activeCells:0,visible:0,
    tiers:[0,0,0,0],instances:0,batches:0,triangles:0,uploads:0};
  const frustum=new T.Frustum(),view=new T.Matrix4(),last=new T.Matrix4();
  const cameraPos=new T.Vector3(),target=new T.Sphere();
  let valid=false,range,limits,horizon;
  function setQuality(n){
    tier=Math.min(3,Math.max(0,Math.trunc(n)));
    const gain=[.53,.71,.91,1.08][tier];
    horizon=[.72,.85,1,1.13][tier];
    limits=distances.map(stages=>stages.map(d=>(gain*d)**2));
    range=distances[0][2]*gain*1.13;
    valid=false;
  }
  setQuality(tier);
  function update(camera,force=false){
    camera.updateWorldMatrix(true,false);
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!force&&valid&&view.equals(last))return stats;
    last.copy(view);valid=true;
    cameraPos.setFromMatrixPosition(camera.matrixWorld);
    frustum.setFromProjectionMatrix(view,camera.coordinateSystem,camera.reversedDepth);
    stats.activeCells=stats.visible=stats.instances=stats.batches=stats.triangles=stats.uploads=0;
    stats.tiers.fill(0);
    for(const p of pools)p.begin();
    for(const cell of plan.bins){
      const reach=cell.sphere.radius+(cell.sightline?Math.max(range,cell.sightline*horizon*1.1):range);
      if(cell.sphere.center.distanceToSquared(cameraPos)>reach*reach)continue;
      ++stats.activeCells;
      for(const site of cell.items){
        if(!site.parts.length)continue;
        const d2=site.centre.distanceToSquared(cameraPos),steps=limits[site.range];
        const retention=site.sightline?site.sightline*horizon*horizon:0;
        if(d2>steps[steps.length-1]*1.24&&d2>retention*1.21)continue;
        // A close reflection or caster behind the visitor still contributes.
        // Reserve the first tier of cycle hardware for direct views.
        target.copy(site.bounds);
        target.radius+=d2>17*17?1.84:.36;
        const outside=!frustum.intersectsSphere(target);
        if(outside&&d2>17*17)continue;
        const prev=site.last;
        let i=outside&&site.range===1?1:0;
        while(i<steps.length&&d2>steps[i]*(prev===i?1.21:1))i++;
        if(i===steps.length){
          if(d2>retention*(prev===i-1?1.21:1)){site.last=-1;continue;}
          i--;
        }
        site.last=i;
        for(const part of site.parts){
          part.stages[i].put(part);
          if(part.stamp&&d2<62*62)part.stamp.pool.put(part.stamp);
        }
        ++stats.visible;++stats.tiers[i];
      }
    }
    for(const pool of pools)pool.finish(stats);
    return stats;
  }
  return {group,stats,update,setQuality,invalidate(){valid=false}};
}
