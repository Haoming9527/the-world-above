import * as T from 'three';
import {finishes} from '../home/shell.js';
import {batchRoom} from '../light/batch.js';
import {clearPane} from '../light/civic.js';
import {material,luminary} from '../base/form.js';

export function architecture(assets){
  const m=finishes(assets.surface);
  Object.assign(m,{
    paving:assets.field('paving'),
    limestone:assets.field('limestone',{normalScale:.65}),
    ribbed:assets.field('alloy'),
    cinder:assets.surface('terrazzo',{color:0x656863}),
    rail:assets.surface('steel',{color:0xc1baa8,roughness:.63,normalScale:.54}),
    tread:assets.surface('terrazzo',{color:0xe2d8c0}),
    walnut:assets.surface('oak',{color:0x826558}),
    ash:assets.surface('ash',{color:0xe2e8e9}),
    bloodstone:material(0x4b352e,.542,.41),
    sable:material(0x292c28,.51,.454),
    guard:material(0x553f30,.443,.817),
    steelBlue:material(0x3a5755,.42,.52),
    powder:material(0x2d3c38,.475,.41),
    resin:material(0x384136,.909),
    hessian:material(0x8f7a55,.814),
    ochre:material(0xc07832,.67,.093),
    cream:material(0xe1d9be,.517,.032),
    glass:clearPane(),
    lamp:luminary(0xffc383,3.25,0xf4e9cc)
  });
  m.lamp.userData.lantern=.144;
  return m;
}

export function join(g){
  const b=batchRoom(g);b.group.name=g.name+' · rigid';
  return b.group;
}
export const sides=[-1,1];
