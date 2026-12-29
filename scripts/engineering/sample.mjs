// Export the renderer's actual cylindrical coordinates, warped float32
// surfaces and local light uniforms for the independent Python checker.
import {BufferGeometry,Float32BufferAttribute} from 'three';
import {bend,C,HOME,L,OMEGA,R,toXYZ,upAt,WATER} from '../../src/base/space.js';
import {lightRig,DAWN} from '../../src/base/day.js';

const hour=Number(process.argv[2]??DAWN);
if(!Number.isFinite(hour)||hour<0||hour>=24)throw new Error('Choose a local hour in [0,24)');
const points=[], positions=[], normals=[];
for(let i=-64;i<=64;i++){
  const s=C*i/128;
  for(const h of [WATER,0,HOME,720,R-50]){
    for(const z of [-L/2,-120.753,0,62.625,L/2]){
      const shz=[s,h,z];
      points.push({shz,xyz:toXYZ(s,h,z).toArray(),up:upAt(s).toArray(),water:h===WATER});
      positions.push(s,h,z);
      normals.push(0,1,0);
    }
  }
}
const surface=new BufferGeometry();
surface.setAttribute('position',new Float32BufferAttribute(positions,3));
surface.setAttribute('normal',new Float32BufferAttribute(normals,3));
bend(surface);
const {position,normal}=surface.attributes;
for(let i=0;i<position.count;i++){
  const {shz,water}=points[i];
  const xyz=Array.from(position.array.subarray(i*3,i*3+3));
  const up=Array.from(normal.array.subarray(i*3,i*3+3));
  points.push({shz,xyz,up,water});
}
const {set,uniforms}=lightRig();
set(hour);
const sun={receiver:[0,HOME+1.6,0],source:uniforms.uAperture.value.toArray(),toSource:uniforms.uSun.value.toArray()};
process.stdout.write(JSON.stringify({omega:OMEGA,points,sun})+'\n');
