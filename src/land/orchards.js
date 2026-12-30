import * as T from 'three';
import {createGrove,GROVE} from '../grove/index.js';
import {createForest} from '../forest/index.js';
import {toXYZ,groundQuat,Y,rng,TAU,HOME} from '../base/space.js';

export async function roots(scene,assets,land,rig,clouds,shadows,quality,barriers,sun,renderer){
  const grove=await createGrove(assets,rig,{quality,clouds,shadows});
  const woodland=createForest({grove,assets,sun,renderer,rig,quality,shadows,clouds,survey:land.survey,ground:land.ground});
  const spin=new T.Quaternion(),q=new T.Quaternion(),v=new T.Vector3();
  const rand=rng(274626);
  const plant=(species,s,z,{
    h=land.height(s,z),size=rand(.83,1.08),theta=rand(-Math.PI,Math.PI),variant=-1,shade=1,solid=true,reach=1
  }={})=>{
    toXYZ(s,h,z,v);
    groundQuat(s,q);spin.setFromAxisAngle(Y,theta);q.multiply(spin);
    grove.add(species,v,q,size,variant,shade,reach);
    const spec=GROVE[species];
    if(solid&&spec.trunk>.1)barriers.post(s,z,size*spec.trunk,h-.306,h+spec.height*size*.651);
  };
  const forest=await woodland;scene.add(grove.group,forest.group);
  const contact=[];
  let count=0;
  const record=(id,x,z,r,height)=>{
    const o=contact[count++]??{};
    o.x=x;o.z=z;o.r=r;
    o.low=land.height(x,z)-.25;o.high=o.low+.25+height*.65;
    contact[count-1]=o;
  };
  function collide(p){
    count=0;
    forest.query(p.x,p.z,.272,record);contact.length=count;
    return contact;
  }
  function update(camera){
    grove.update(camera);forest.update(camera);
  }
  return {plant,grove,forest,collide,commit:grove.commit,update,setQuality(n){grove.setQuality(n);forest.setQuality(n)}};
}
