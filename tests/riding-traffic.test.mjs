import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createCycles} from '../src/cycles/index.js';
import {joints} from '../src/civic/articulation.js';
import {align,fleet,setupRide} from '../src/residents/pedal.js';

const depot={loader:{load:()=>new T.Texture()}},cycles=await createCycles(depot);
const near=(n,want,tol=1e-7)=>assert.ok(Math.abs(n-want)<tol,`${n} outside ${want} ± ${tol}`);

async function passing(){
  const group=new T.Group(),day={value:1},stock=await fleet(group,cycles,depot,3,{uDay:day});
  const r=setupRide(),model={ride:{frame:.96,height:1,drop:.012}};
  const actor={id:976,cycle:{index:4},pitch:.13,travel:144.0994};
  let time=2;
  function draw(speed,curvature=0,distance=3.8){
    stock.reset();
    actor.travel+=speed/60;
    Object.assign(actor.cycle,{speed,curvature});
    const frame=new T.Matrix4().makeRotationY(1.27).setPosition(72,1,-126);
    align(r,time+=1/60,{phase:.7},actor,model,frame,1);
    const nominal=frame.clone();
    assert.ok(stock.show(actor,r,frame,distance));
    group.updateMatrixWorld(true);
    const body=group.children.find(m=>m.visible),lod=body.children[0];
    return {body,lod,nominal,frame,shell:body.getObjectByName('Aster • swept spokes')};
  }
  return {draw,r,stock,day};
}

test('The loaded wheel reaches the measured contact patch at both street distances, including under bank',async()=>{
  const {draw,r,stock}=await passing();
  const v=new T.Vector3();
  for(const curvature of [-.39,-.06,0,.12,.38])for(let step=0;step<12;step++){
    const {lod}=draw(4.676,curvature);
    for(const level of [0,1]){
      const mesh=lod.levels[level].object.children[0];
      const road=r.road.clone().invert().multiply(mesh.matrixWorld);
      const {position:p,skinIndex:id}=mesh.geometry.attributes;
      for(const [name,sag] of [['front',.00445],['rear',.00493]]){
        const bone=joints[name],matrix=road.clone().multiply(mesh.skeleton.bones[bone].matrixWorld);
        const patch=r[name+'Patch'];
        let gap=1,first=1,last=-1;
        for(let i=0;i<p.count;i++){
          if(id.getX(i)!==bone)continue;
          v.fromBufferAttribute(p,i).applyMatrix4(matrix);
          gap=Math.min(gap,v.y);
          if(v.y>0)continue;
          const x=v.x-patch.x,z=v.z-patch.y;
          const along=x*patch.w-z*patch.z;
          first=Math.min(first,along);last=Math.max(last,along);
          assert.ok(Math.abs(x*patch.z+z*patch.w)<.015);
        }
        // The road clamp flattens only this chord of the free tyre.
        // Between two angular samples a coarse tread can miss the
        // deepest point while still maintaining continuous contact.
        assert.ok(gap>=-sag-.00002&&gap<=-sag+(level?.0023:.00016));
        assert.ok(last-first>(level?.045:.078)&&last-first<.119);
      }
    }
  }
  const {nominal,frame}=draw(0);
  frame.elements.forEach((n,i)=>near(n,nominal.elements[i]));
  stock.dispose();
});

test('The passing wheel keeps the same lacing at a stop, through acceleration, and at street LOD',async()=>{
  const {draw,r,stock,day}=await passing();
  const {shell,lod}=draw(4.676);
  const {uSweep,uSpin}=shell.material.uniforms;
  const rolling=lod.levels.map(level=>level.object.children[0].geometry);
  for(const speed of [4.37,.12,0,.05,2.75]){
    assert.equal(draw(speed).shell,shell);
    assert.ok(shell.visible);
    near(uSweep.value.y,speed/(.35*r.frame*230));
    near(uSpin.value.y,r.spin%(Math.PI/4));
    lod.levels.forEach(({object},i)=>assert.equal(object.children[0].geometry,rolling[i]));
  }
  day.value=0;
  draw(3.4,.12);
  near(uSweep.value.x*Math.cos(r.steer),3.4/(.35*r.frame*55));
  draw(3.4,0,19);
  assert.ok(!shell.visible);
  lod.levels.forEach(({object},i)=>assert.notEqual(object.children[0].geometry,rolling[i]));
  stock.dispose();
});
