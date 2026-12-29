import * as T from 'three';
import {rng,toXYZ} from '../base/space.js';
import {luminary} from '../base/form.js';
import {works} from '../quay/works.js';
import {fittingReach} from '../ways/reach.js';
import {lots} from './address.js';
import {cabinets} from './cabinets/index.js';
import {sheets} from './lettering.js';
import {envelope} from './bay.js';
import {roofwork} from './roof.js';

function finishes(L,m,lamp){
  const rand=rng(L.seed),pick=list=>list[Math.floor(rand(0,list.length))];
  const heritage=L.family==='store',factory=L.family==='loft';
  const tower=L.family==='beacon';
  const metal=pick([m.sable,m.oil,m.steelBlue,m.powder,m.metal,m.guard]);
  const trim=heritage?pick([m.powder,m.teal,m.steelBlue,m.bloodstone]):pick([m.walnut,m.fumed,m.oak,m.oil]);
  const wall=L.roof==='fold'||factory&&rand()<.64?m.brick:factory?m.concrete:m.stucco;
  const color=wall===m.brick?pick([0xffeed6,0xfcece8,0xd3d8d9,0xf4d6c5,0xdde5e4,0xfbe9cd]):
    pick([0xfffcf1,0xe5ecec,0xe4cfb6,0xffe5d5,0xe6e5d1,0xffdbb1,0xeeeeea]);
  const tone=wall===m.brick?rand(.69,1.146):rand(.711,1.017);
  const showBeam=rand()<.42;
  return {lamp,rand,tower,heritage,metal,trim,wall,skin:{color,tone},
    reveal:heritage?.183:.144,beam:tower?m.limestone:factory?m.concrete:m.cinder,
    shade:pick([m.teal,m.velvet,m.hessian,m.ochre,m.steelBlue]),
    showBeam,factory,sill:heritage?m.limestone:m.rail,arch:factory||heritage,
    blind:pick([m.walnut,m.fumed,m.oak,m.oak])};
}

export function housing(q){
  const {app,m}=q;
  const K=works(app,{name:'The cooperative houses'});
  const ctx={...q,K},lamp=luminary(0xffbf82,6.78,0xffecd2);
  lamp.userData.lantern=.024;lamp.userData.bakePower=9.022;
  const press=ctx.press=sheets(ctx);
  ctx.display=cabinets(ctx);
  const roofs=roofwork(ctx);
  const addresses=lots.map((record,index)=>{
    const lot={...record,index};
    const p=finishes(lot,m,lamp);
    K.patch(index);
    envelope(ctx,lot,p);
    if(lot.roof==='fold')roofs.folded(lot,p);else roofs.flat(lot,p);
    return lot;
  });
  K.commit();
  ctx.display.finish();
  app.houses?.prepare(K);
  roofs.finish();press.build();
  let tier=app.settings.tier;
  const far=[Infinity,1472,107,47,21];
  for(const part of K.parts)part.limit=far[part.level];
  const centre=toXYZ(-31,13,3);
  const reach=fittingReach(K,2);
  function update(camera){
    const distance=camera.position.distanceToSquared(centre);
    K.group.visible=distance<2992*2992;
    if(K.group.visible){
      K.update(camera);
      reach(camera,tier);
      press.update(camera,tier);
      ctx.display.update(camera,tier);
    }
  }
  function setQuality(i){tier=i;K.setQuality(i)}
  return {kit:K,addresses,display:ctx.display,update,setQuality};
}

