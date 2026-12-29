import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {narrowPass} from '../src/light/selection.js';
import {rng} from '../src/base/space.js';

// Independent clip-space test on all eight vertices of the original box.
// Every point actually reaching the film must come from an included draw.
test('Narrow projection keeps every solar silhouette through swaying, LOD and camera changes',()=>{
  const n=711,random=rng(724444);
  const root=new T.Scene(),draw=new T.InstancedMesh(new T.BoxGeometry(.54,2.34,.315),new T.MeshBasicMaterial(),n);
  const plain=new T.Mesh();root.add(plain,draw);
  const filter=narrowPass(),view=new T.PerspectiveCamera(14,8,.08,400);
  draw.frustumCulled=false;
  draw.userData.castMargin=.25;
  const p=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3(),M=new T.Matrix4(),vp=new T.Matrix4();
  function refill(){
    for(let i=0;i<n;i++){
      p.set(random(-106,106),random(-36,36),random(-74,74));
      scale.set(random(.1,4),random(.05,3.3),random(.17,4));
      q.setFromEuler(new T.Euler(random(-3,3),random(-1,1),random(-3,3)));
      draw.setMatrixAt(i,M.compose(p,q,scale));
    }
    draw.instanceMatrix.needsUpdate=true;
  }
  refill();
  let probes=0,seen=0,subsets=0;
  for(let i=0;i<72;i++){
    if(i%12===0)refill();
    draw.count=i%10===4?12:n;
    view._reversedDepth=i%2===0;view.updateProjectionMatrix();
    const a=i*.192;
    view.position.set(116*Math.cos(a),18+39*Math.sin(2*a),112*Math.sin(a));
    view.lookAt(0,0,0);view.updateMatrixWorld(true);
    if(i%7===2)draw.rotation.y=i*.043;
    root.updateMatrixWorld(true);
    vp.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
    const data=filter.reduce(root,view);
    assert.equal(data.children[0],plain);
    assert.equal(draw.parent,root);assert.equal(root.children[1],draw);
    const rows=data.children[1],length=rows?.count??0;
    if(rows&&rows!==draw)subsets++;
    const wanted=new Set();
    for(let j=0;j<length;j++){
      rows.getMatrixAt(j,M);
      wanted.add(M.elements.join(','));
    }
    for(let j=0;j<draw.count;j++){
      draw.getMatrixAt(j,M);
      const key=M.elements.join(',');
      M.premultiply(draw.matrixWorld);
      for(let k=0;k<8;k++){
        p.set((k&1)?.27:-.27,(k&2)?1.17:-1.17,(k&4)?.1575:-.1575);
        p.applyMatrix4(M);
        p.x+=.14*Math.sin(a+j);p.y+=.08*Math.cos(4*a+j);p.z-=.14*Math.cos(2*a+j);
        p.applyMatrix4(vp);probes++;
        if(Math.max(Math.abs(p.x),Math.abs(p.y))<=1&&p.z<1&&p.z>(view.reversedDepth?0:-1)){
          assert.ok(wanted.has(key),'Missing silhouette at '+i+'/'+j);seen++;
        }
      }
    }
    filter.reduce(root,view);
    assert.equal(filter.stats.uploads,0);
  }
  console.log({probes,seen,subsets});assert.ok(seen>30000&&subsets>56);
});

