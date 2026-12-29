import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {terrainBounds,terrainView} from '../src/land/visible.js';
import {surveys} from '../src/land/survey.js';
import {C,L,R,toXYZ,rng} from '../src/base/space.js';

async function coast(t){
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile('public'+url)));
  return surveys({loader:{loadAsync:async()=>new T.Texture()}});
}
test('The eye envelope contains the curved surface, perimeter skirts and tidal crest',async t=>{
  const survey=await coast(t),bounds=terrainBounds(survey);
  const result=new Float32Array(6),point=new T.Vector3(),pick=rng(109);
  const q=T.DataUtils;
  let tested=0;
  for(let level=1;level<=14;level++){
    const n=2**level,w=1/n;
    const count=Math.min(n*n,150);
    for(let trial=0;trial<count;trial++){
      const a=trial%3;
      const axis=(length,start,end)=>Math.max(0,Math.min(n-1,Math.floor((pick(start,end)/length+.5)*n)))/n;
      const x=count===n*n?trial%n/n:a===0?axis(C,-C/2,C/2):axis(C,-844,844);
      const z=count===n*n?Math.floor(trial/n)/n:a===0?axis(L,-L/2,L/2):a===1?axis(L,-820,820):axis(L,-336,-328);
      bounds(x,z,w,result);
      for(let j=0;j<=16;j++)for(let i=0;i<=16;i++){
        const s=(x+i/16*w-.5)*C;
        let b=(z+j/16*w-.5)*L;
        if(w>=1/4096&&w<=1/512&&s>-215&&s<108){
          const step=1280*w,delta=b+332;
          const f=T.MathUtils.smoothstep(s,-215,-210)*(1-T.MathUtils.smoothstep(s,103,108));
          if(Math.abs(delta)<.5*step)b+=(-332-b)*f;
          else if(step>1&&delta>=.5*step&&delta<1.5*step)b+=(-331-b)*f;
        }
        const h=q.fromHalfFloat(q.toHalfFloat(survey.height(s,b)));
        for(let skirt=0;skirt<2;skirt++){
          if(skirt&&i*j&&(i-16)*(j-16))continue;
          toXYZ(s,h-skirt*Math.min(40,2+1780*w),b,point);
          if(Math.abs(point.x-result[0])>result[3]||Math.abs(point.y-result[1])>result[4]||Math.abs(point.z-result[2])>result[5])
            assert.fail(JSON.stringify({level,x,z,s,b,h,skirt,point,result}));
          tested++;
        }
      }
    }
  }
  assert.ok(tested>600000);
  t.diagnostic(tested+' mixed-resolution vertex checks');
});
test('Terrain selection restores the entire shadow and reflection geometry',async t=>{
  const survey=await coast(t);
  const camera=new T.PerspectiveCamera(58,16/9,.011,26000);
  const g=new T.InstancedBufferGeometry();
  const tile=new T.InstancedBufferAttribute(new Float32Array(3*256),3);
  g.setAttribute('tile',tile);
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));
  for(let k=0;k<256;k++)tile.setXYZ(k,.5, .5+(k-128)/512,1/512);
  g.instanceCount=256;
  const mesh=new T.Mesh(g);
  const view=terrainView({survey,ground:{parts:[{mesh,g,tile}]}},camera,{width:390,height:844});
  const control=tile.array.slice();
  camera.position.set(0,3,0);
  for(const azimuth of [0,Math.PI,.1,-.3,.1]){
    camera.rotation.y=azimuth;
    camera.updateMatrixWorld();
    view.apply();
    assert.ok(view.count>=123&&view.count<=131);
    const alt=mesh.geometry;
    assert.notEqual(alt,g);
    for(let i=1;i<view.count;i++)assert.ok(alt.attributes.tile.getY(i)>alt.attributes.tile.getY(i-1));
    view.restore();assert.equal(mesh.geometry,g);
    assert.equal(g.instanceCount,256);assert.deepEqual(tile.array,control);
  }
});
