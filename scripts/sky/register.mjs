import * as T from 'three';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ground} from './site-grid.mjs';
import {ringSplices} from '../../src/sky/splice.js';
import {supportRings} from '../../src/sky/anchors.js';
import {wheelPoint,Yard} from '../../src/sky/alloy.js';
import {stays} from '../../src/sky/sunline.js';
import {condition} from '../../src/sky/service.js';

const dir=resolve(process.argv[2]||'src/sky');
const {primaryStructure}=await import(pathToFileURL(resolve(dir,'support.js')));
const scene=new T.Group();
const shadows={dirty(){},add(){}};
const terrain={parts:[],uniforms:{}};
const depot={surface(){return {}},field:{texture(){return new T.Texture()}}};
const camera=new T.PerspectiveCamera(58,1702/1080,.038,26000);
const supports=primaryStructure(scene,{height:ground},{ground:terrain,shadows,depot});
const {plan,group,casters}=supports;
const digest=createHash('sha256');
digest.update(group.children[0].material.vertexShader);
digest.update(group.children[0].material.fragmentShader);
for(const m of group.children){
  for(const [key,attr] of Object.entries(m.geometry.attributes)){
    digest.update(key);digest.update(attr.array);
  }
}
let submissions=0,instances=0,poses=0;
const register=(position,target)=>{
  camera.position.copy(position);camera.lookAt(target);camera.updateMatrixWorld(true);
  supports.update(camera);poses++;
  for(const m of group.children.concat(casters)){
    if(!m.visible)continue;
    submissions++;instances+=m.count;
    digest.update(String(m.count));
    for(const attr of [m.instanceMatrix,m.instanceColor,m.geometry.attributes.finish]){
      if(attr)digest.update(attr.array.subarray(0,attr.itemSize*m.count));
    }
  }
};
const home=new T.Vector3(0,55.62,0);
register(home,new T.Vector3(0,58,-2));
for(const n of plan){
  for(const f of n.pair)register(f.slab.clone().addScaledVector(f.across,36),f.foot);
  for(const {a,b} of n.ties)register(a,b);
}
const parts=ringSplices();
for(const part of parts){
  for(const h of [244.1,219.9,116.1,115.9,15.34,136.1,243.8,245.1]){
    register(part.center.clone().addScaledVector(part.up,h),part.center);
  }
}
register(home,new T.Vector3(0,58,-2));
const signature=digest.digest('hex');
console.log(JSON.stringify({signature,poses,submissions,instances}));
if(process.argv[2])process.exit(0);

// Exercise the live bearing schedule in Node. Only browser work is stubbed.
for(const [k,[z,r]] of supportRings.entries()){
  const yard=new Yard('Circumferential rail '+(k+1));
  stays(yard,z,r,(t,s=r,w=z)=>wheelPoint(s,t,w));
  yard.finish(scene,{uniforms:{}});
}
const renderer={getRenderTarget(){},setRenderTarget(){},compileAsync:async()=>{},initTexture(){}};
const host={renderer,scene,camera};
const loadAsync=T.TextureLoader.prototype.loadAsync;
T.TextureLoader.prototype.loadAsync=async()=>new T.Texture();
const template=group.children[0],coat=template.material;
const local=await condition({ground:terrain,depot,parent:scene,host,group,coat,template});
T.TextureLoader.prototype.loadAsync=loadAsync;
let sockets=0,terminals=0,branches=0;
for(const part of parts){
  local(null,part,{entries:[],rails:[]});
  const u=template.material.uniforms;
  assert.ok(u.sDatum.value.w===1||u.sDatum.value.w===2);
  if(!u.sSocket.value.w)continue;
  sockets++;if(part.wide)terminals++;
  assert.ok(u.sSocket.value.w>3&&u.sSocket.value.w<3.4);
  const neck=part.axis.clone().addScaledVector(part.up,5).addScaledVector(u.sSocket.value,u.sLength.value);
  for(const [i,p] of u.sBranch.value.entries()){
    assert.ok(Math.abs(p.w-1.367)<.00004);
    assert.ok(Math.abs(u.sPin.value[i].w-2.24)<.0001);
    assert.ok(neck.distanceTo(p)<1.94);
    branches++;
  }
}
assert.equal(sockets,12);assert.equal(terminals,6);assert.equal(branches,24);
local(null,null,{entries:[],rails:[]});
assert.equal(template.material,coat);
console.log(JSON.stringify({sockets,terminals,branches}));
