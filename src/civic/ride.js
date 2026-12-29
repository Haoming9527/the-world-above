import * as T from 'three';
import {joints,articulate,mechanism,movable,rideFinish} from './articulation.js';
import {catalogue} from './models.js';

// The resident actor faces +Z at the rear contact midpoint. Inside that
// actor the original bicycle has its front axle over the origin and faces
// -Z. Retain the original local frame for rider hand and foot constraints.
export const rideDimensions=Object.freeze({
  bicycle:{wheelbase:1.14,width:.66,front:.353,rear:.386,radius:.35},
  trike:{wheelbase:1.49,width:.89,front:.353,rear:.492,radius:.35}
});
const tones=[0x356057,0xb55e38,0xe0d3b4,0x455872,0xb5894d,0x628982];
const loads=new WeakMap(),fallback=new WeakMap();
function provision(cycles,compact){
  if(!fallback.has(cycles)){
    const loader=typeof document!=='undefined'?new T.TextureLoader():{load:()=>new T.Texture()};
    fallback.set(cycles,{compact,loader});
  }
  return fallback.get(cycles);
}
function cargo(depot,name){
  if(!loads.has(depot.loader))loads.set(depot.loader,new Map());
  const models=loads.get(depot.loader);
  if(!models.has(name))models.set(name,catalogue(depot,[name]).then(assets=>{
    const shapes=assets[name];
    for(const {geometry:g,ranges} of shapes){
      const n=g.attributes.position.count;
      const ids=new Uint8Array(n*4),weights=new Uint8Array(n*4);
      for(const [j,[key,start]] of ranges.entries()){
        const end=ranges[j+1]?.[1]??n;
        for(let k=start;k<end;k++){
          ids[k*4]=joints[key]??0;
          ids[k*4+1]=key==='tail lamp'?2:key==='running lamp'?3:0;
          weights[k*4]=255;
        }
      }
      g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
      g.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true));
    }
    return shapes;
  }));
  return models.get(name);
}

/**
 * Angles in radians. Negative spin and crank are forward. A zero crank
 * places the right foot at the top. Positive steering turns left. Updates
 * are absolute, allowing culled actors to miss arbitrarily many frames.
 * spin measures rear axle travel in 350 mm wheel radians. Optional
 * frontSpin is the longer front track. yawTotal is unwrapped heading
 * change in radians about +Y, and supplies a trike's differential.
 */
export async function createRide(cycles,{index=0,compact=false,trike=false,depot,
    saddleDrop=0,load}={}){
  const k=T.MathUtils.euclideanModulo(Math.floor(index),6),utility=k%2===1;
  const design=utility?'courier':'market';
  const dimensions=rideDimensions[trike?'trike':'bicycle'];
  const body=new T.Group(),lod=new T.LOD();
  body.name=trike?'Aster · cargo tricycle':'Aster · road cycle';
  body.userData.skipBake=true;
  const {skeleton,drive,u}=mechanism(utility,trike,saddleDrop);
  const source=cycles.bicycle(k).children[0].levels;
  const frame=rideFinish(source[0].object.material,u);
  const depth=rideFinish(null,u);
  const version=load??(k%3===1?'harvest':'freight');
  const extra=trike?await cargo(depot??provision(cycles,compact),version):null;
  const extraMat=extra?rideFinish(extra[0].material,u,tones[k]):null;
  const centre=dimensions.wheelbase*.59;
  lod.position.set(0,.754,centre);
  body.add(lod);
  for(let i=0;i<3;i++){
    const shape=articulate(source[i].object.geometry,design,i,trike);
    const bicycle=movable(shape,frame,skeleton,depth);
    const sub=new T.Group();
    sub.add(bicycle);
    if(extra)sub.add(movable(extra[i].geometry,extraMat,skeleton,depth));
    sub.position.set(0,-.754,-centre);
    sub.name=body.name+' · '+i;
    sub.visible=i===1;
    lod.addLevel(sub,i*6,.093);
  }
  function setQuality(n){
    const tier=T.MathUtils.clamp(n|0,0,3);
    lod.levels[1].distance=[1.27,1.85,2.76,3.46][tier];
    lod.levels[2].distance=[5.48,7.62,10.34,14.18][tier];
  }
  setQuality(compact?1:2);
  function dispose(){
    skeleton.dispose();frame.dispose();depth.dispose();extraMat?.dispose();
  }
  const dip=9.5*Math.PI/180;
  const headlight={position:utility?[0,.79,.039]:[0,.733,-.236],
    beam:[0,-Math.sin(dip),-Math.cos(dip)],bone:utility?joints.frame:joints.fork};
  return {body,drive,setQuality,dimensions,skeleton,headlight,dispose};
}
