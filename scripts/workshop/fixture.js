import * as T from 'three';
import {group,box} from '../../src/base/form.js';
import {createFieldSurfaces} from '../../src/fieldmats/index.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {architecture} from '../../src/quay/finish.js';
import {Frame} from '../../src/quay/works.js';
import {COURT} from '../../src/quay/address.js';
import {streetLayout} from '../../src/light/street-bake.js';
import {createCycles} from '../../src/cycles/index.js';
import {createWorkshop} from '../../src/workshop/index.js';

export const frame=new Frame(-13.6,COURT,-22,Math.PI/2).offset(9,0,0);
export function definition(roots,density) {
  const undo=frame.q.clone().invert(),v=new T.Vector3(),k=new T.Vector3();
  return streetLayout(roots,density,frame.p.toArray(),(p,n)=>{
    v.copy(p).applyQuaternion(undo);
    k.copy(n).applyQuaternion(undo);
    return v.y>3.855&&k.y>.01 || v.z< -5.152&&k.z<-.001 ||
      Math.abs(v.x)>2.914&&k.x*Math.sign(v.x)>0.;
  });
}

export async function fixture({depot,compact=false,cycleOcclusion,local=true}={}){
  if(!depot){
    const loader={load:()=>new T.Texture()};
    depot={loader,compact,surface:createSurfaces(loader,{compact}),cycleOcclusion};
  }
  depot.field=createFieldSurfaces(depot.loader,{compact});
  const m=architecture(depot);
  const cycles=await createCycles(depot,m);
  const started=performance.now();
  const shop=await createWorkshop(depot,m,cycles);
  const assemblyMs=performance.now()-started;
  const envelope=group(null,'Study · surrounding architecture');
  box(envelope,m.paving,[0,-.061,8],[65,.116,32]);
  box(envelope,m.limestone,[0,11.18,-6.1],[24.8,14.16,12.67]);
  for(const s of [-1,1]){
    box(envelope,m.limestone,[7.47*s,2.045,-5.7],[8.94,4.089,11.97]);
    box(envelope,m.sable,[1.222*s,1.957,-.014],[.074,3.914,.082]);
    box(envelope,m.powder,[2.103*s,.082,-.014],[1.786,.161,.082]);
  }
  box(envelope,m.sable,[0,2.333,-.014],[5.998,.103,.082]);
  for(const o of [envelope,shop.room,shop.distant]){
    if(!local)frame.align(o);
    o.updateWorldMatrix(true,true);
  }
  return {shop,envelope,depot,m,cycles,assemblyMs};
}
