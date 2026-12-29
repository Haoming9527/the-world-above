import {GROVE} from '../../src/grove/index.js';
import {assemble} from './fixture.mjs';
import {strict as assert} from 'node:assert';
// Service limits for planting beside the two public paths and their
// bench pads. A mature tree may cast its shade across a path, shrubs may
// not displace the seated visitor. Check every plant, including the herbs.
const limits=[
 ['walk',116.656,6.9,119.948,30.3],['swimmers',114.833,15.4675,116.656,18.2845],
 ['south',116.656,30.3,141,34],['pool',130.8685,28.477,133.6855,30.3],
 ['west',114.96,1.1,122.696,6.9],['east',164.6,2.44,169.04,5.56],
 ['exit',141,27.76,145,34.04],['north',140.984,-26.04,145.016,-18.464],
];
const {kit}=assemble();
const bad=[];
for(const [index,{id,s,z,size}] of kit.trees.entries()){
  const spec=GROVE[id],tree=['pear','willow','plane'].includes(id);
  const radius=tree?spec.trunk*size+.348:spec.radius*size;
  for(const [name,x0,z0,x1,z1] of limits){
    const distance=Math.hypot(Math.max(x0-s,0,s-x1),Math.max(z0-z,0,z-z1));
    if(distance<radius-.006)bad.push({index,id,s,z,radius,name,intrusion:radius-distance});
  }
}
if(bad.length)console.table(bad.map(h=>[h.index,h.id,...[h.s,h.z,h.radius].map(n=>n.toFixed(3)),h.name,h.intrusion.toFixed(3)]));
console.info(kit.trees.length,'plants surveyed at',limits.length,'crossings');
assert.equal(bad.length,0);
