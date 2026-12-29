import * as T from 'three';
import {streetLayout} from '../light/street-bake.js';
import {aperture} from '../base/day.js';
import {cafeOrigin} from './shop.js';
import {archiveOrigin} from './mill.js';
import {createWorkshop} from '../workshop/index.js';
import {createGrafts} from '../grafts/index.js';
import {createArchive} from '../archive/index.js';
import {createCycles} from '../cycles/index.js';

export const lots={
  workshop:{frame:cafeOrigin.offset(9,0,0),name:'LOOP • Wheel Works',base:.368,gain:1.07,call:createWorkshop},
  grafts:{frame:cafeOrigin.offset(-9,0,0),name:'The Grafting Room',base:.3,gain:1.08,call:createGrafts},
  archive:{frame:archiveOrigin,name:'Quay Archive',base:.384,gain:1.08,call:createArchive}
};
export async function acquireLot(section,assets,m,cycles){
  if(section==='workshop'&&!cycles)cycles=await createCycles(assets,m);
  const lot=lots[section];
  const data=await lot.call(assets,m,cycles);
  const {room,distant}=data;
  const {frame}=lot;
  frame.align(room);
  frame.align(distant);
  const specs=roomLight(section);
  return {...data,...lot,...specs,roots:[room]};
}

export function roomLight(section){
  const archive=section==='archive';
  const lot=lots[section];
  const rotation=new T.Matrix4().makeRotationFromQuaternion(lot.frame.q);
  const undo=rotation.clone().invert();
  const layout=(roots,density)=>{
    const p=new T.Vector3(),n=new T.Vector3();
    return streetLayout(roots,density,lot.frame.p.toArray(),(point,normal)=>{
      p.copy(point).applyMatrix4(undo);
      n.copy(normal).transformDirection(undo);
      if(p.y<-.013||p.y>(archive?4.124:3.855)&&n.y>.01)return true;
      if(p.z<(archive?-9.738:-5.185)&&n.z<-.18)return true;
      if(Math.abs(p.x)>(archive?7.264:2.928)&&n.x*Math.sign(p.x)>.05)return true;
      return false;
    });
  };
  const suns=[6.3,7.93,11.8,17.7].map(h=>aperture(h).sub(lot.frame.point(0,1.621,-1.)).normalize().toArray());
  function masks(){
    const stone=[.252,.236,.193],brick=[.223,.126,.077],blue=[.041,.073,.087];
    function mask(x,y,z,w,h,d,albedo=stone){
      const g=new T.BoxGeometry(w,h,d);
      const local=rotation.clone().multiply(new T.Matrix4().makeTranslation(x,y,z));
      return {g,local,mat:{metalness:0,userData:{albedo}}};
    }
    const res=[
      mask(0,-.684,10,137,1.13,84,[.246,.241,.212]),
      mask(0,6.764,34,25,13.528,13.67,brick)
    ];
    if(!archive){
      const offset=section==='workshop'?9:-9;
      res.push(mask(-offset,10.1,-6,24,12,12.61,brick));
      res.push(mask(-24-offset,32.6,13.6,14.4,55.1,62.7));
      res.push(mask(26-offset,9,13.6,17.17,2.28,148));
      res.push(mask(-Math.sign(offset)*12.01,2.05,-5.613,18,4.10,11.49,brick));
      // Exterior stone piers, rolling leaf pockets, transom and sill.
      res.push(mask(0,2.595,.042,5.744,.629,.207,blue));
      res.push(mask(0,3.991,.09,6,.201,.284,stone));
      res.push(mask(0,3.278,.061,.076,1.231,.137,blue));
      for(const s of [-1,1]){
        res.push(mask(2.805*s,1.923,.067,.336,3.85,.25));
        res.push(mask(1.214*s,1.151,.02,.09,2.316,.128,blue));
        res.push(mask(1.955*s,.137,.028,1.52,.268,.157,stone));
      }
    }else{
      res.push(mask(0,7.411,-6.417,25.4,6.207,13.71,brick));
      res.push(mask(23.55,32.6,13.6,14.4,55.1,62.7));
      res.push(mask(-24.51,9,13.6,17.17,2.28,148));
      for(const s of [-1,1])res.push(mask(s*10,2.138,-5.65,4.97,4.273,11.46,brick));
    }
    return res;
  }
  return {suns,layout,masks};
}

