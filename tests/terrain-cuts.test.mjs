import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {C,L,toXYZ} from '../src/base/space.js';
import {cuttingTest,terrainView} from '../src/land/visible.js';
import {crownReach} from '../src/tracks/clearance.js';
import {schedules} from '../scripts/tracks/geometry.mjs';

const {portals}=schedules();
const axes=portals.uniforms.railCutAxes.value,curves=portals.uniforms.railCutCurves.value;

test('The four cubic tunnel openings stay in the excavated tiles at every spacing',t=>{
  const cut=cuttingTest(axes,curves);
  let tested=0;
  for(let i=0;i<4;i++){
    const {x,y,z:u,w:v}=axes[i],{x:run,y:a,z:b,w:r}=curves[i];
    for(let k=0;k<=4096;k++){
      const t=k/4096,c=t*(1-t)*(a+b*t);
      for(const yOffset of [c-r,c,c+r,c-crownReach,c+crownReach]){
        const s=x+u*t*run+v*yOffset,z=y+v*t*run-u*yOffset;
        for(let n=Math.abs(yOffset-c)>r+.01?256:2;n<=16384;n*=2){
          const tileX=Math.floor(n*(.5+s/C))/n,tileZ=Math.floor(n*(.5+z/L))/n;
          assert.ok(cut(tileX,tileZ,1/n));
          tested++;
        }
      }
    }
  }
  assert.equal(cut(.5,.5,1/512),false);
  t.diagnostic(tested+' classifications');
});

test('The visible partition preserves the ordered survey and all alternate material draws',()=>{
  const land={values:new Float32Array(2049*2049),n:2048,w:2049};
  const survey={land,quay:land};
  const camera=new T.PerspectiveCamera(79,1.3,.013,29000);
  const group=new T.Group(),g=new T.InstancedBufferGeometry();
  const tile=new T.InstancedBufferAttribute(new Float32Array(3*1024),3);
  g.setAttribute('tile',tile);
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));
  const source=new T.ShaderMaterial({uniforms:portals.uniforms,fragmentShader:'#ifndef CONTINUOUS_GROUND'});
  const mesh=new T.Mesh(g,source);
  mesh.renderOrder=27;group.add(mesh);
  const eye=terrainView({survey,ground:{parts:[{g,tile,mesh}]}},camera,{width:1920,height:1080});
  const read=()=>{
    eye.apply();
    const visible=group.children.filter(x=>x.visible&&x.geometry.instanceCount).sort((a,b)=>a.renderOrder-b.renderOrder);
    const rows=[];
    for(const x of visible){
      const {instanceCount:n,attributes:{tile:inView}}=x.geometry;
      for(let i=0;i<n;i++)rows.push(inView.getX(i),inView.getY(i),inView.getZ(i));
      if(x!==mesh)assert.equal(x.material.uniforms,source.uniforms);
    }
    assert.equal(rows.length,eye.count*3);
    eye.restore();
    assert.equal(mesh.geometry,g);assert.equal(mesh.renderOrder,27);
    assert.deepEqual(group.children.filter(x=>x.visible),[mesh]);
    return [rows,visible.length];
  };
  for(const {x:s,y:z} of axes){
    const col=Math.floor((s/C+.5)*2048),row=Math.floor((z/L+.5)*2048);
    let n=0;
    for(let j=-16;j<16;j++)for(let i=-16;i<16;i++)tile.setXYZ(n++,(col+i)/2048,(row+j)/2048,1/2048);
    tile.needsUpdate=true;g.instanceCount=n;
    camera.position.copy(toXYZ(s,250,z+23));camera.up.set(0,0,-1);camera.lookAt(toXYZ(s,0,z));camera.updateMatrixWorld();
    eye.split=false;const [original,count]=read();assert.equal(count,1);
    eye.split=true;
    const [split,names]=read();assert.equal(names,3);assert.deepEqual(original,split);
    assert.deepEqual(read()[0],split);
    mesh.material=new T.MeshBasicMaterial();
    assert.deepEqual(read(),[original,1]);
    mesh.material=source;assert.deepEqual(read(),[original,3]);
  }
});
