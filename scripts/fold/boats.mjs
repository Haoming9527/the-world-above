// Coarsen only the vessel, conservatively. Use all eight corners of the
// rigid envelope of the actual near geometry at its simulated pose.
import * as T from 'three';
import {strict as assert} from 'node:assert';
import {gannet} from '../../src/flotilla/gannet.js';
import {oriole} from '../../src/flotilla/oriole.js';
import {navigation,placeHull} from '../../src/flotilla/navigation.js';
import {toSHZ} from '../../src/base/space.js';
import {S} from '../../src/fold/route.js';

function envelope(model){
  const b=new T.Box3();
  for(const g of [model.solid,model.glass]){
    g.computeBoundingBox();
    b.union(g.boundingBox);
  }
  const corners=[];
  for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
    corners.push(new T.Vector3(x,y,z));
  }
  return corners;
}

export function boatClearances(river,soffit){
  const routes=navigation(river);
  const fast=envelope(gannet(0,true)),crew=envelope(oriole(0));
  const v={},body=new T.Group(),p=new T.Vector3(),lower=new T.Vector3(),upper=new T.Vector3();
  const rows=[];
  for(const [id,box,seed] of [['ride',fast,0],['east',fast,5],['west',fast,2],['east',crew,6],['west',crew,3]]){
    const path=routes[id];
    for(const hz of [30,60]){
      let peak=-Infinity,z0=Infinity,z1=-Infinity,passes=0,open=true,gap=Infinity,inside=0;
      for(let i=0;i<=Math.ceil(path.duration*hz);++i){
        const time=i/hz;
        path.sample(time,v);
        if(Math.abs(v.s-S)>60||Math.abs(v.z+232)>124)continue;
        placeHull(v,body,time,seed);
        lower.setScalar(Infinity);upper.setScalar(-Infinity);
        for(const point of box){
          p.copy(point).applyMatrix4(body.matrixWorld);toSHZ(p,p);
          lower.min(p);upper.max(p);
        }
        const outside=Math.max(lower.x-S,S-upper.x)-4;
        if(outside>0){
          gap=Math.min(gap,outside);
          open=true;
          continue;
        }
        assert.ok(lower.z>=-253&&upper.z<=-211,'Hull outside reserved fairway '+[id,seed,time]);
        peak=Math.max(peak,upper.y);z0=Math.min(z0,lower.z);z1=Math.max(z1,upper.z);
        if(open)passes++;
        open=false;
        inside++;
      }
      if(id==='ride'){
        assert.ok(passes===2&&peak<2.1&&soffit-peak>2.4);
        rows.push({id,hz,inside,passes,peak,z0,z1,overhead:soffit-peak});
      }else{
        assert.ok(passes===0&&gap>1);
        if(Number.isFinite(gap))rows.push({id,seed,hz,gap});
      }
    }
  }
  return rows;
}

