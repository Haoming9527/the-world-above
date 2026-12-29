// Checks the exact meshes and transfer streams used for the local render.
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {names,build} from '../../src/quarter/cabinets/catalogue.js';

const data=readFileSync(new URL('../../public/cabinets/lanterns.bin',import.meta.url));
const counts=new Uint32Array(data.buffer,data.byteOffset,names.length);
let offset=counts.byteLength,triangles=0,vertices=0,rayCount=0;
let clear=Infinity,back=Infinity,bufferBytes=0;
for(const [id,count] of counts.entries()){
  const {g,strips,hands}=build(id,count);
  assert.equal(g.attributes.position.count,count);
  const light=data.subarray(offset,offset+count*2);
  assert.equal(light.length,count*2);
  offset+=light.length;
  const label=names[id];
  const G=g.attributes,p=G.position,n=G.normal,uv=G.uv;
  const point=new T.Vector3(),normal=new T.Vector3(),s=new T.Vector2();
  let high=0,low=0;
  for(let i=0;i<count;i++){
    point.fromBufferAttribute(p,i);
    normal.fromBufferAttribute(n,i);s.fromBufferAttribute(uv,i);
    assert.ok(Number.isFinite(point.lengthSq()+normal.lengthSq()+s.lengthSq()));
    assert.ok(Math.abs(normal.length()-1)<.00006);
    assert.ok(.0<=point.y&&point.y<=2.437&&Math.abs(point.x)<=1.581);
    clear=Math.min(clear,-.183-point.z);back=Math.min(back,point.z+1.202);
    if(G.ware.array[3*i]===4)assert.ok(s.x>0&&s.x<1&&s.y>0&&s.y<1);
    high=Math.max(high,light[2*i]);low=Math.max(low,light[2*i+1]);
  }
  assert.ok(high>100&&low>100,'both sources must reach the display');
  assert.equal(strips.length%5,0);
  assert.ok(strips.length>=15);
  for(let j=0;j<strips.length;j+=5){
    const [x,y,z,len,power]=strips.slice(j,j+5);
    assert.ok(power>0&&Math.abs(x)<1.56&&y>0&&y<2.43&&z<-.19);
    assert.ok(len>0?Math.abs(x)+len*.5<1.56:y-len*.5<2.43&&y+len*.5>0);
  }
  const bvh=new MeshBVH(g,{indirect:true});
  // Front and angled rays should strike the opaque tray or contents
  // before reaching the permanent rear masonry baffle.
  const ray=new T.Ray();
  let shots=0,miss=0;
  for(const a of [-.66,0,.66])for(const pitch of [-.43,.04,.356])
    for(let i=0;i<43;i++)for(let j=0;j<28;j++){
      ray.origin.set((i+.5)/43*2.84-1.42,.239+(j+.5)/28*2.053,-.19);
      ray.direction.set(a,pitch,-1).normalize();
      const hit=bvh.raycastFirst(ray,T.DoubleSide,.0,1.427);
      shots++;
      if(!hit||hit.point.z< -1.2019)miss++;
    }
  assert.equal(miss,0,label+' open line of sight behind display');
  rayCount+=shots;
  if(id===0){
    assert.ok(hands.some(q=>!q.frequency)&&hands.some(q=>q.frequency===60));
    assert.ok(hands.filter(q=>q.frequency===1/12).length===4);
  }else assert.equal(hands.length,0);
  vertices+=count;triangles+=g.index.count/3;
  bufferBytes+=g.index.array.byteLength+Object.values(G).reduce((v,a)=>v+a.array.byteLength,0);
  console.log(label,count,g.index.count/3,'rays',shots);
}
assert.ok(clear>.018&&back>.009,'visible geometry must stay behind glazing and in front of baffle');
assert.equal(offset,data.length);
console.log({vertices,triangles,rayCount,clear,back,bufferBytes,transfer:data.length});
