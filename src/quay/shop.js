import * as T from 'three';
import {group,box} from '../base/form.js';
import {streetLayout} from '../light/street-bake.js';
import {aperture} from '../base/day.js';
import {createCafe} from '../cafe/index.js';
import {COURT} from './address.js';
import {Frame} from './works.js';

export const cafeOrigin=new Frame(-13.6,COURT,-22,Math.PI/2);
export const cafeDeck=[-6,6,-5.401,5.156];
const floorFrame=new T.Matrix4().makeRotationFromQuaternion(cafeOrigin.q);
const undo=floorFrame.clone().invert();
export async function shop(depot,m){
  const cafe=await createCafe(depot,m);
  const envelope=group(null,'Second Bloom • covered terrace');
  const tile=depot.field('limestone',{color:0xd1c9be});
  const wall=depot.field('stucco');
  const [a,b,c,d]=cafeDeck;
  box(envelope,m.cinder,[0,-.076,(c+d)/2],[12,.128,d-c]);
  box(envelope,m.tread,[0,-.006,-2.554],[11.62,.012,5.613]);
  // Limestone flags surround the stools. The outside edge lines
  // up with the granite strip of the cylindrical public pavement.
  for(let i=0;i<5;i++)for(let j=0;j<6;j++){
    const u=(d-.2525)/5;
    box(envelope,tile,[-5+j*2,-.006,.2525+u*(i+.5)],[1.997,.012,u-.003],.0014,
        {u:.492*i-.587*j,v:.293*j+i*.419});
  }
  box(envelope,wall,[0,3.973,-2.385],[12,.246,5.876]);
  box(envelope,wall,[0,1.925,-5.2],[12,3.85,.20]);
  for(const s of [-1,1]){
    box(envelope,wall,[5.9*s,1.925,-2.39],[.2,3.85,5.42]);
    box(envelope,m.limestone,[5.89*s,1.836,.38],[.22,3.672,.12],.003);
    box(envelope,m.cinder,[5.886*s,.096,.405],[.228,.192,.119],.005);
  }
  for(const root of [cafe.room,cafe.distant,envelope])cafeOrigin.align(root);
  return {...cafe,envelope,roots:[cafe.room,envelope]};
}

export function cafeLayout(roots,density){
  const v=new T.Vector3(),k=new T.Vector3();
  return streetLayout(roots,density,cafeOrigin.p.toArray(),(p,n)=>{
    v.copy(p).applyMatrix4(undo);k.copy(n).transformDirection(undo);
    if(v.y<-.011||v.y>3.855&&k.y>.01||v.z< -5.104&&k.z<-.001)return true;
    if(Math.abs(v.x)>5.914&&k.x*Math.sign(v.x)>0.)return true;
    return false;
  });
}
export function cafeMasks(){
  const stone=[.272,.243,.195],brick=[.206,.102,.063];
  const mask=(cx,cy,cz,w,h,d,albedo=stone)=>({
    g:new T.BoxGeometry(w,h,d),local:floorFrame.clone().multiply(new T.Matrix4().makeTranslation(cx,cy,cz)),
    mat:{metalness:0,userData:{albedo}}
  });
  return [
    mask(0,-.63,11,130,1.,73,[.23,.221,.192]),
    mask(0,11.2,-6.1,24.8,14.208,12.67,brick),
    mask(-7.8,2,-5.7,3.6,4,12.1,brick),
    mask(10.4,2,-5.7,8.8,4,12.1,brick),
    mask(-24,32.6,13.6,14.4,55.1,62.7),
    mask(0,7,34,24.8,14,13.2,brick),
    mask(26,9,14,6.1,2,152)
  ];
}
export function actualSun(metadata){
  const focus=cafeOrigin.point(0,1.6,1.);
  metadata.suns=[6.3,7.93,11.8,17.7].map(h=>aperture(h).sub(focus).normalize().toArray());
}

