import * as T from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import {toSHZ,upAt} from '../src/base/space.js';
import {bays,terracing} from '../src/riparian/berms.js';
import {sills} from '../src/riparian/sills.js';

function build(){
  // Give each material its own map to match the production grouping.
  // No renderer or external files are needed for the fabrication checks.
  const make=name=>{
    const material=new T.MeshStandardMaterial({map:new T.Texture()});
    material.name=name;
    return material;
  };
  const app={
    scene:new T.Scene(),quay:{light:null},settings:{tier:2},shadows:{add(){}},
    depot:{surface:make,field:make}
  };
  return sills(app,bays.map(terracing));
}

test('The two courses share matching cuts and end only in the old wall',context=>{
  const {logs}=build();
  const p=logs.geometry.attributes.position;
  const index=logs.geometry.index.array;
  // Weld identical float positions but never nearby ones. A bevel ending
  // a millimetre too early must still leave an open boundary here.
  const weld=new Map(),links=new Map();
  const vertices=[];
  const ids=Array.from({length:p.count},(_,i)=>{
    const q=new T.Vector3().fromBufferAttribute(p,i);
    const key=[q.x,q.y,q.z].join(',');
    if(!weld.has(key)){
      weld.set(key,vertices.length);
      vertices.push(q);
    }
    return weld.get(key);
  });
  const edge=(a,b)=>{
    assert.notEqual(a,b);
    const u=Math.min(a,b),v=Math.max(a,b),key=u*vertices.length+v;
    if(!links.has(key))links.set(key,{u,v,n:0,winding:0});
    const item=links.get(key);
    item.n++;item.winding+=a<b?1:-1;
  };
  for(let i=0;i<index.length;i+=3){
    const a=ids[index[i]],b=ids[index[i+1]],c=ids[index[i+2]];
    edge(a,b);edge(b,c);edge(c,a);
  }
  const border=new Set();
  for(const {u,v,n,winding} of links.values()){
    if(n===1){border.add(u);border.add(v);continue}
    assert.equal(n,2,'Non-manifold timber edge');
    assert.equal(winding,0,'Reversed timber face');
  }
  let minimum=Infinity;
  for(const i of border){
    const {x:s,z}=toSHZ(vertices[i]);
    const setback=s< -215?53-Math.hypot(s+215,z+385):s>108?Math.hypot(s-108,z+42)-290:-332-z;
    minimum=Math.min(minimum,setback);
  }
  context.diagnostic(border.size+' exposed ring nodes, minimum setback '+(minimum*1000).toFixed(2)+' mm');
  assert.ok(border.size>0&&minimum>.1);
});

test('Fitted iron bands bear on the driven piles and project round at one metre',context=>{
  const {k,caps,fixtures}=build();
  const stakes=fixtures.filter(p=>!p.fender);
  const posts=k.parts.find(({mesh,level})=>level===1&&mesh.count===stakes.length).mesh;
  const steel=k.parts.find(({mesh,level})=>level===3&&mesh.count===2*caps.length).mesh;
  const axis=new T.Vector3(),m=new T.Matrix4();
  const row=(group,i)=>{
    group.getMatrixAt(i,m);
    const {x:s,y:h,z}=toSHZ(new T.Vector3().setFromMatrixPosition(m));
    const size=new T.Vector3().setFromMatrixScale(m);
    assert.ok(axis.setFromMatrixColumn(m,1).normalize().dot(upAt(s))>.9999999);
    assert.ok(Math.abs(size.x-size.z)<1.e-6);
    return {s,h,z,length:size.y,r:size.x*.5};
  };
  // Measure the actual gaps around the side ring. Caps may duplicate
  // points at the seam and the normals at their centre differ.
  function sagitta(group){
    const {position:p,normal:n}=group.geometry.attributes;
    const ring=[];
    for(let i=0;i<p.count;i++)if(p.getY(i)===-.5&&n.getY(i)===0)
      ring.push(Math.atan2(p.getZ(i),p.getX(i)));
    ring.sort((a,b)=>a-b);
    ring.push(ring[0]+2*Math.PI);
    let gap=0;
    for(let i=1;i<ring.length;i++)gap=Math.max(gap,ring[i]-ring[i-1]);
    return 1-Math.cos(gap*.5);
  }
  const postEdge=sagitta(posts),bandEdge=sagitta(steel);
  const survey=stakes.map((p,i)=>{
    const q=row(posts,i);
    assert.ok(Math.hypot(q.s-p.s,q.z-p.z)<.0001);
    assert.ok(Math.abs(q.h+.5*q.length-p.h)<.0001);
    return q;
  });
  let worst=Math.max(...survey.map(q=>q.r*postEdge));
  for(let i=0;i<steel.count;i++){
    const q=row(steel,i);
    const p=survey.find(x=>Math.hypot(x.s-q.s,x.z-q.z)<.0001);
    assert.ok(p);
    const top=p.h+.5*p.length;
    assert.ok(top>q.h+.5*q.length+.05);
    const thickness=q.r-p.r;
    assert.ok(Math.min(Math.abs(thickness-.005),Math.abs(thickness-.009))<1.e-6);
    worst=Math.max(worst,q.r*bandEdge);
  }
  const px=worst*540/Math.tan(29*Math.PI/180);
  context.diagnostic(posts.count+' stakes, '+caps.length+' collars, maximum chord error at 1 m '+px.toFixed(3)+' px');
  assert.ok(px<.35);
});
