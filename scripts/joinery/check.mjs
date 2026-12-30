// Exercise the actual home materials and the tracer input in both profiles.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {createSurfaces,surfaceCatalog} from '../../src/surfaces/index.js';
import {buildChair} from '../../src/breakfast/furniture.js';
import {createBreakfast} from '../../src/breakfast/index.js';
import {createLibrary} from '../../src/library/index.js';
import {finishes} from '../../src/home/shell.js';
import {acquire} from '../../src/light/export.js';
import {layout,surfaceSet} from '../../src/light/layout.js';

const stockMaps=[];
const loader={load(url){
  const t=new T.Texture();
  if(url.startsWith('/home/carded'))stockMaps.push({t,url});
  return t;
}};
const original=globalThis.fetch;
async function build(compact){
  const surface=createSurfaces(loader,{compact});
  const options={loader,surface,compact};
  globalThis.fetch=async path=>{
    assert.equal(path,'/chaircast/boatneck.bin');
    return new Response(await readFile(new URL('../../public'+path,import.meta.url)));
  };
  try{
    const {chair,table}=await createBreakfast(options);
    const windowSeat=await createLibrary(options,finishes(surface));
    const root=new T.Group();
    root.add(chair,table,windowSeat);
    return {root,chair,table,windowSeat};
  }finally{globalThis.fetch=original}
}

function checkMap(mat,stock){
  assert.equal(mat.map.colorSpace,T.SRGBColorSpace);
  assert.equal(mat.normalMap.colorSpace,T.NoColorSpace);
  const shader={uniforms:{},...T.ShaderLib.standard};
  shader.uniforms={};
  // Room batching compiles a clone with the source's hook.
  mat.onBeforeCompile.call(mat.clone(),shader);
  const {uCarded,uSlopeGain,uThread,sheenColor}=shader.uniforms;
  assert.equal(uCarded.value,stock);
  assert.equal(uSlopeGain.value,1);
  assert.equal(uThread.value,1);
  assert(sheenColor.value.toArray().every(x=>x>0&&x<1));
  assert(shader.fragmentShader.includes('sheenSpecularDirect=vec3(0.)'));
  assert(shader.vertexShader.includes('vPileSlope=pileSlope('));
}

function checkPigments(compact){
  const paint=(id,tint)=>{
    const s=surfaceCatalog[id];
    return (compact?s.compactAlbedo:s.albedo).map((c,i)=>c*tint[i]);
  };
  // Marled yarn and saffron are decoded linear RGB means. Their relief
  // remains separate, and the binary carries the dye of each knit panel.
  return {
    'weave':paint('weave',[2.18,2.63,3.32]),
    'Pale herringbone wool':paint('weave',[2.195,2.23,2.28]),
    'Cushion ticking':[.418823,.151150,.077747],
    'Lian’s boatneck':[.665963,.654602,.628943],
    'ash':paint('ash',new T.Color(0xd4ccbf).toArray()),
    'oak':paint('oak',new T.Color(0xe3daca).toArray()),
  };
}

async function verify(compact){
  const {root,chair,table}=await build(compact);
  const {t:stock,url}=stockMaps.at(-1);
  assert.equal(url,compact?'/home/carded-small.webp':'/home/carded.webp');
  assert.equal(stock.flipY,false);
  assert.equal(stock.colorSpace,T.NoColorSpace);
  const {records,...area}=layout(surfaceSet(root),58);
  const {tri,meta}=acquire(root,58,{records,...area},[]);
  const expected=checkPigments(compact);
  const counts={},cloth=new Set();
  const frames=new Set([...chair.children,...table.children].map(o=>o.material));
  let start=0,endCuts=0;
  for(const {g,mat} of records){
    const size=(g.index||g.attributes.position).count;
    const name=mat.name;
    const wood=name==='oak'||name==='ash';
    if(expected[name]&&(!wood||frames.has(mat))){
      assert(mat.vertexColors&&g.attributes.color);
      assert.deepEqual(mat.userData.albedo,expected[name]);
      if(!wood&&!cloth.has(mat)){checkMap(mat,stock);cloth.add(mat)}
      const color=g.attributes.color;
      for(let j=0;j<size;j+=3){
        const offset=start+5*j;
        for(let c=0;c<3;c++){
          let sum=0;
          for(let k=0;k<3;k++){
            const i=g.index?g.index.getX(j+k):j+k;
            sum+=color.getComponent(i,c);
          }
          const pigment=expected[name][c]*(sum/3);
          assert(pigment>=0&&pigment<=1);
          assert.equal(tri[offset+9+c],Math.fround(pigment));
          assert.equal(tri[offset+12+c],0);
        }
        if(wood){
          const a=g.index?g.index.getX(j):j;
          if(color.getX(a)-color.getZ(a)>.08)endCuts++;
        }
      }
      counts[name]=(counts[name]||0)+size/3;
    }
    start+=size*5;
  }
  assert.equal(start,tri.length);
  assert.equal(cloth.size,4);
  assert.equal(counts['Lian’s boatneck'],16558);
  assert.equal(Object.keys(counts).length,6);
  assert(endCuts>100);
  console.log(compact?'Compact':'Standard',counts,'strong end cuts',endCuts);
  return {hash:meta.hash,counts,endCuts};
}

// At the vertical cut the grain must still have two independent tangents.
// An orthographic top projection collapses the end face into a line.
function checkArms(){
  const chair=buildChair({});
  let total=0;
  const p=[0,1,2].map(()=>new T.Vector3());
  const t=[0,1,2].map(()=>new T.Vector2());
  chair.traverse(part=>{
    if(part.name!=='Palm rest')return;
    const {index,attributes:{position,uv,normal}}=part.geometry;
    for(let j=0;j<index.count;j+=3){
      let up=0;
      for(let k=0;k<3;k++){
        const i=index.getX(j+k);
        p[k].fromBufferAttribute(position,i);
        t[k].fromBufferAttribute(uv,i);
        up+=normal.getY(i);
      }
      const area=p[1].sub(p[0]).cross(p[2].sub(p[0])).length();
      const scale=t[1].sub(t[0]).cross(t[2].sub(t[0]))/area;
      assert(Number.isFinite(scale)&&Math.abs(scale)>.01);
      if(up>-.93*3)assert(scale<0,'Grain folds back on a visible edge');
      total++;
    }
  });
  assert(total>0);
  console.log('Regular palm rest UV triangles',total);
}
checkArms();

const full=await verify(false),pocket=await verify(true);
assert.deepEqual(full,pocket);
assert.equal(stockMaps.length,2);
