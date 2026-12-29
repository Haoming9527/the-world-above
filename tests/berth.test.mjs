import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,PerspectiveCamera} from 'three';
import {limits,fitQuay} from '../src/light/quay.js';
import {aperture} from '../src/base/day.js';
import {toXYZ} from '../src/base/space.js';

test('The solar camera covers the curved promenade and gangway all day',()=>{
  const cam=new PerspectiveCamera(),point=new Vector3(),axis=new Vector3(),prev=new Vector3();
  const [a,b,c,e]=limits;
  let worst=0;
  for(let t=336;t<1110;t+=2){
    const source=aperture(t/60);
    fitQuay(cam,source);
    axis.setFromMatrixColumn(cam.matrixWorld,0);
    if(t>336)assert.ok(axis.dot(prev)>.9995);
    prev.copy(axis);
    for(let i=0;i<=64;i++)for(let j=0;j<=4;j++)for(const y of [-1.58,.119,1.37]){
      toXYZ(a+(b-a)*i/64,y,c+(e-c)*j/4,point).project(cam);
      worst=Math.max(worst,Math.abs(point.x),Math.abs(point.y));
      assert.ok(Math.abs(point.z)<1);
    }
  }
  assert.ok(worst<.941,'largest normalised coordinate '+worst);
});

