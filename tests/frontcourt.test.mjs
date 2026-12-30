import test from 'node:test';
import {readFileSync} from 'node:fs';
import {toSHZ} from '../src/base/space.js';
import {alignment,tankDoor,radius as walkRadius} from '../src/land/estate/yards/service.js';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {buildGrid,casterHeader,casterBits,columns,rows} from '../src/land/estate/yards/strand/page.js';
import {cistern} from '../src/land/estate/yards/strand/cistern.js';
import {exchange} from '../src/land/estate/yards/strand/exchange.js';
import {spillway} from '../src/land/estate/yards/strand/spillway.js';
import {canoes} from '../src/land/estate/yards/strand/wherry.js';
import {measure} from '../scripts/estate/survey.mjs';
import {createSurfaces} from '../src/surfaces/index.js';
import {createFieldSurfaces} from '../src/fieldmats/index.js';
import {architecture} from '../src/quay/finish.js';
import {works,Frame} from '../src/quay/works.js';
import {district,pathDistance} from '../src/land/estate/yards/strand/plan.js';
import {cloth} from '../src/land/estate/yards/strand/canvas.js';
import {winders} from '../src/land/estate/yards/strand/cable.js';
import {pergola} from '../src/land/estate/yards/strand/pergola.js';
import {frameClock,movement} from '../src/land/estate/yards/strand/watchpost.js';
import {civicBarrier} from '../src/civic/sites.js';
import {Barriers} from '../src/controls/physics.js';

const survey=measure({river:true});
const plan=district(survey);
const loader={load:()=>new T.Texture()};
const depot={surface:createSurfaces(loader),field:createFieldSurfaces(loader)};
const m=architecture(depot);
m.brick=depot.field('brick',{color:0xe5d9d0});
const plants=[];
const app={land:survey,depot,quay:{m},scene:new T.Scene(),barriers:new Barriers(),settings:{tier:2},
  woods:{grove:{add:(kind,p,q,size)=>plants.push({kind,p,q:q.clone(),size})}}};
const site=works(app);
const clockKit=works(app);
const faces=frameClock(app,clockKit,plan.works.clock);
const move=movement(clockKit,faces);
clockKit.commit();
for(const work of [plan.works.clock,plan.works.shelter]){
  for(const [s,z] of work.benches){
    civicBarrier(app.barriers,{s,z,yaw:work.f.a,kind:'bench',h:survey.height(s,z)});
  }
}
const tank=works(app);
cistern(app,tank,plan.works.cistern);
tank.commit();
exchange(app,site,plan.works.shelter);
spillway(app,site,plan.works.bypass);
winders(app,site,plan.works.winders);
pergola(app,site,plan.works.shade);
cloth(app,site,{works:{tents:plan.works.tents}},[],[]);
site.commit();
const berthKit=works(app);
canoes(app,berthKit,{dock:new Frame(251.4,0,-309,.41)},plan.works.berth);
cloth(app,berthKit,{works:{berth:plan.works.berth,tents:[]}},[],[]);
berthKit.commit();

test('Peaked linen flies have continuous stitched edges and headroom over the stalls',()=>{
  const {geometry:g}=site.parts.find(p=>p.mesh.name==='Hand-set blinds · woven flax').mesh;
  const p=g.attributes.position;
  assert.equal(plan.works.tents.length,2);
  for(const [name,v] of Object.entries(g.attributes))assert.ok(v.array.every(Number.isFinite),name);
  const tents=plan.works.tents.map(({s,z,yaw})=>new Frame(s,survey.height(s,z),z,yaw).mat.invert());
  const counts=new Map();
  const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].join(',');
  const deltas=[];
  for(let i=0;i<p.count;i++){
    const floor=tents.map(mat=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(mat));
    const q=floor.sort((a,b)=>a.lengthSq()-b.lengthSq())[0];
    assert.ok(q.y>2.43,'Underside of canopy');
    deltas.push(q.y);
  }
  for(let i=0;i<g.index.count;i+=3)for(let j=0;j<3;j++){
    const a=key(g.index.getX(i+j)),b=key(g.index.getX(i+(j+1)%3));
    const edge=[a,b].sort().join('/');
    assert.notEqual(a,b,'Degenerate panel edge');
    counts.set(edge,(counts.get(edge)??0)+1);
  }
  assert.ok(Math.max(...deltas)>5.65);
  assert.ok([...counts.values()].every(n=>n<=2),'Overlapping panels');
  // Only the apex opening under the steel cap and the lower skirt
  // hems may remain open. The four gore seams must be welded in space.
  const open=plan.works.tents.reduce((n,{w,d})=>n+16*(Math.round(w/.848)+Math.round(d/.848)),0);
  assert.equal([...counts.values()].filter(x=>x===1).length,open);
  assert.ok(plants.length>=50);
});

test('Every reel pad bears below grade and holds the flanges above the sloping apron',()=>{
  assert.equal(plan.works.winders.length,7);
  for(const {frame,width,depth,base,w,r,fill} of plan.works.winders){
    assert.ok(width>r*2&&depth>w+.728&&fill<1);
    for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
      const p=frame.intrinsic((i/24-.5)*width,0,(j/24-.5)*depth);
      const h=survey.height(p.x,p.z);
      assert.ok(h>p.y-base&&h<p.y,'Buried skid or floating foundation');
      assert.ok(plan.surface.some(row=>row.kind<=3&&pathDistance(row,p.x,p.z)<0));
    }
  }
});

test('The public routes clear tent posts, benches, machinery, boat and open garden gate',()=>{
  const paths=plan.lines.filter(l=>l.name.startsWith('front '));
  assert.ok(paths.length>=12);
  for(const {name,points} of paths)for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[u,v]=points[i];
    const len=Math.hypot(u-a,v-b),n=Math.ceil(len/.037);
    for(let j=0;j<=n;j++)for(const offset of [-.467,0,.467]){
      const x=a+(u-a)*j/n+offset*(v-b)/len,z=b+(v-b)*j/n-offset*(u-a)/len;
      const p={x,z,y:survey.height(x,z)};
      app.barriers.resolve(p);
      assert.ok(Math.hypot(p.x-x,p.z-z)<.0001,name+" "+x+","+z+" off "+offset+" segment "+i);
    }
  }
});

// Cast into the actual placed meshes including the backing courses.
// Work in the same support frame as the stonework to test the falls.
test('Each bywash course clears the earth and drops into the grated return',()=>{
  const {channel}=plan.works.bypass;
  const local=channel.mat.clone().invert(),p=new T.Vector3(),matrix=new T.Matrix4();
  const position=[],indices=[];
  for(const {mesh} of site.parts){
    if(!mesh.isInstancedMesh)continue;
    const g=mesh.geometry;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      matrix.premultiply(local);
      if(Math.abs(matrix.elements[12])>12||Math.abs(matrix.elements[14]-13)>7)continue;
      const start=position.length/3;
      for(let j=0;j<g.attributes.position.count;j++){
        p.fromBufferAttribute(g.attributes.position,j).applyMatrix4(matrix);
        position.push(...p.toArray());
      }
      for(const j of g.index.array)indices.push(start+j);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setIndex(indices);
  const tree=new MeshBVH(g),ray=new T.Ray(undefined,new T.Vector3(0,-1,0));
  const height=(x,z)=>{
    ray.origin.set(x,12,z);
    const first=tree.raycastFirst(ray,T.FrontSide);
    return first?12-first.distance:-Infinity;
  };
  for(let i=-24;i<=24;i++){
    let prior=Infinity,steps=0;
    for(let j=0;j<=360;j++){
      const x=.139*i,z=10.412+j*.0195;
      const h=Math.max(height(x,z),height(x-.007,z),height(x+.007,z));
      const q=channel.intrinsic(x,h,z);
      assert.ok(q.y>survey.height(q.x,q.z)+.05,'Soil at '+x+', '+z);
      assert.ok(h<=prior+.003,'Raised lip at '+x+', '+z);
      // A darker 6 mm thick drip face interrupts some full risers at
      // 60.5 mm down. Test the height of each actual landing.
      if(isFinite(prior)&&prior-h>.15){
        steps++;
        assert.ok(Math.abs(7.157-.226*steps-h)<.0001);
      }
      prior=h;
    }
    assert.equal(steps,13);
    assert.ok(height(.139*i,17.812)<prior);
  }
});

test('The sixteen inclined truss chords clear the cloth to the eave collars',()=>{
  const cloth=site.parts.find(p=>p.mesh.name==='Hand-set blinds · woven flax').mesh;
  const tree=new MeshBVH(cloth.geometry,{indirect:true});
  const place=new T.Matrix4(),scale=new T.Vector3();
  let total=0;
  for(const {mesh} of site.parts){
    if(!mesh.isInstancedMesh||!mesh.name.includes(' · t12:'))continue;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,place);
      scale.setFromMatrixScale(place);
      if(scale.y<3||Math.min(Math.abs(.124-scale.x),Math.abs(.074-scale.x))>.0001)continue;
      // The first 10 cm pass through the collar and the binding at
      // the corner. Check the working span from there to the apex.
      const trim=.1/scale.y;
      const t=new T.Matrix4().makeTranslation(0,.5*trim,0);
      place.multiply(t.scale(new T.Vector3(1,1-trim,1)));
      assert.ok(!tree.intersectsGeometry(mesh.geometry,place),'Steel enters the canvas');
      total++;
    }
  }
  assert.equal(total,16);
});

// Inspect the actual moulded hull in its local axes. The old canoe rack
// shares this mesh but sits more than a boat length down the bank.
test('The laid-up cutter bears at the keel, four adjustable bilge pads and all five tyres',()=>{
  const {berth}=plan.works;
  const kit=berthKit;
  const inverse=berth.mat.clone().invert(),v=new T.Vector3(),place=new T.Matrix4(),scale=v.clone();
  const [hull,sail]=kit.parts.filter(p=>!p.mesh.isInstancedMesh)
    .map(p=>p.mesh.geometry.clone().applyMatrix4(inverse));
  for(const a of [hull,sail])for(const attr of Object.values(a.attributes))assert.ok(attr.array.every(Number.isFinite));
  const tree=new MeshBVH(hull),ray=new T.Ray();
  for(let i=-42;i<=42;i++)for(let j=-12;j<=12;j++){
    const x=i*.0723,t=Math.max(0,i/42),z=(.7-.46*t*t-.19*t**6)*j/12;
    ray.origin.set(x,.35,z);
    ray.direction.set(0,1,0);
    const bottom=tree.raycastFirst(ray,T.FrontSide)?.point.y;
    ray.origin.y=4;
    ray.direction.y=-1;
    const deck=tree.raycastFirst(ray,T.FrontSide)?.point.y;
    assert.ok(bottom>.805&&bottom<2.2&&deck>2.204&&deck<3.1,'Shell at '+x+', '+z);
  }
  let wheels=0,pads=0,keels=0;
  const close=(a,b)=>Math.abs(a-b)<.0001;
  for(const {mesh} of kit.parts){
    if(!mesh.isInstancedMesh)continue;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,place);
      place.premultiply(inverse);
      v.setFromMatrixPosition(place);
      if(Math.abs(v.x)>5)continue;
      scale.setFromMatrixScale(place);
      if(close(scale.x,.666)||close(scale.x,.276)){
        wheels++;
        const p=berth.intrinsic(v.x,v.y-.5*scale.x,v.z);
        const overlap=survey.height(p.x,p.z)-p.y;
        assert.ok(overlap>=0&&overlap<.009,'Wheel off paving '+overlap);
        assert.ok(plan.surface.some(row=>row.kind===3&&pathDistance(row,p.x,p.z)<0));
      }
      if(close(scale.x,.296)&&close(scale.z,.316)){
        pads++;
        const normal=ray.direction.set(0,1,0).transformDirection(place);
        const d=new T.Vector3();
        for(let j=-1;j<=1;j++){
          d.set(0,.5,.227*j).applyMatrix4(place);
          ray.origin.copy(d).addScaledVector(normal,-.108);
          const depth=.108-tree.raycastFirst(ray,T.FrontSide)?.distance;
          assert.ok(depth>-.006&&depth<.019,'Rubber pad mismatch '+depth);
        }
        assert.ok(tree.intersectsGeometry(mesh.geometry,place));
      }
      if(close(scale.x,3.524)&&close(scale.z,.148)){
        keels++;
        assert.ok(tree.intersectsGeometry(mesh.geometry,place));
      }
    }
  }
  assert.deepEqual([wheels,pads,keels],[5,4,1]);
});

test('The four clock dials agree through noon, midnight and the hour change',()=>{
  const local=faces.map(f=>f.mat.clone().invert());
  const pointers=clockKit.parts.find(p=>p.mesh.name==='Promenade clock · hands').mesh;
  assert.equal(pointers.count,8);
  const place=new T.Matrix4(),point=new T.Vector3(),tip=point.clone();
  pointers.geometry.computeBoundingBox();
  const {min,max}=pointers.geometry.boundingBox;
  for(let minute=0;minute<=1440;minute++){
    move(minute/60);
    for(let i=0;i<4;i++){
      let back=.947;
      for(let j=0;j<2;j++){
        pointers.getMatrixAt(2*i+j,place);
        place.premultiply(local[i]);
        point.set(0,0,min.z).applyMatrix4(place);
        tip.set(0,max.y,max.z).applyMatrix4(place);
        assert.ok(Math.hypot(point.x,point.y)<.00005,'Offset pintle');
        assert.ok(point.z>back+.004,'Hands touching');
        assert.ok(tip.z<1.024,'Hand through the retaining nut');
        back=tip.z;
        const reach=Math.hypot(tip.x,tip.y);
        assert.ok(reach>.44&&reach<.71);
        const angle=2*Math.PI*minute/(j?60:720);
        const distance=Math.hypot(tip.x-reach*Math.sin(angle),tip.y-reach*Math.cos(angle));
        assert.ok(distance<.00006,'Clock '+i+' at minute '+minute);
      }
    }
  }
});


test('Caster counts survive the 16th record, including the last exact 24-bit index',()=>{
  assert.equal(casterBits,5);
  const last=4*((1<<19)-1);
  for(const count of [1,15,16,17,30,31]){
    for(const offset of [0,4,979808,last]){
      const header=Math.fround(casterHeader(offset,count));
      assert.equal(header>>5,offset/4);
      assert.equal(header&31,count);
    }
    const p={kind:11,s:207,z:-330,w:1.41,d:.398,c:1,si:0,r:0};
    const grid=buildGrid(Array(count).fill(p));
    const data=new Float32Array(4+grid.memory);
    const first=grid.pack(data,4);
    const headers=data.subarray(first,first+columns*rows).filter(Boolean);
    assert.ok(headers.length>1&&headers.every(h=>(h&31)===count));
    assert.equal(4+4*(headers.at(-1)>>5)+8*count,data.length);
  }
  assert.equal(casterHeader(last,31),0xffffff);
  for(const args of [[4,0],[4,32],[last+4,1],[3,4],[-4,4]]){
    assert.throws(()=>casterHeader(...args),/index overflow/);
  }
});


test('Sawn reel planks reach both circular cheeks and remain inside the rolled rim',()=>{
  const g=site.parts.find(p=>p.mesh.name==='North strand · cut oak reel cheeks').mesh.geometry;
  const p=g.attributes.position;
  assert.ok(p.count>1000);
  const drums=[1,3,4,5].map(i=>{
    const {r,w,frame}=plan.works.winders[i];
    return {r,w,local:frame.mat.clone().invert(),cheek:[0,0],high:0};
  });
  const point=new T.Vector3();
  for(let i=0;i<p.count;i++){
    let seen=0;
    for(const d of drums){
      point.fromBufferAttribute(p,i).applyMatrix4(d.local);
      const radius=Math.hypot(point.x,point.y-d.r-.306);
      const rise=Math.abs(point.z)-d.w/2;
      if(radius>d.r+.1||Math.abs(rise)>.08)continue;
      assert.ok(radius<=d.r-.007&&rise>.0009&&rise<.0251);
      d.high=Math.max(d.high,radius);
      d.cheek[point.z>0?1:0]++;
      seen++;
    }
    assert.equal(seen,1,'Unattached plank');
  }
  for(const d of drums){
    assert.ok(d.cheek.every(n=>n>100));
    assert.ok(Math.abs(d.high-d.r+.008)<.00008);
  }
});

test('The folded sail encloses the full diameter of the boom through the tied sections',()=>{
  const inverse=plan.works.berth.mat.clone().invert();
  const {geometry}=berthKit.parts.find(p=>p.mesh.name==='Hand-set blinds · woven flax').mesh;
  const cover=new MeshBVH(geometry.clone().applyMatrix4(inverse));
  const ray=new T.Ray();
  for(let i=1;i<128;i++){
    const x=-3.512+4.047*i/128;
    ray.origin.set(x,4.079-.359*(x+3.642)/4.283,0);
    for(let j=0;j<32;j++){
      const t=(j+.31)*Math.PI/16;
      ray.direction.set(0,Math.sin(t),Math.cos(t));
      const reach=cover.raycastFirst(ray,T.DoubleSide)?.distance;
      assert.ok(reach>.0663&&reach<.344,'Boom cover '+i+','+j+' '+reach);
    }
  }
});

test('Flower scapes start in the tray or pot and terminate within a gerbera head',()=>{
  const g=site.parts.find(p=>p.mesh.name==='Hot House · gerberas').mesh.geometry;
  const p=g.attributes.position,uv=g.attributes.uv;
  const soil=[];
  const m=new T.Matrix4(),v=new T.Vector3();
  for(const {mesh} of site.parts){
    if(!mesh.isInstancedMesh)continue;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      v.setFromMatrixScale(m);
      const pot=mesh.name.includes(' · t36:')&&Math.abs(v.y-.012)<.00001;
      const box=Math.abs(v.x-.614)<.00001&&Math.abs(v.z-.559)<.00001;
      if(pot||box)soil.push({local:m.clone().invert(),pot});
    }
  }
  let heads=0;
  for(let i=0;i<p.count;i++){
    if(Math.abs(uv.getX(i)-.027/7)>1e-8||uv.getY(i)!==0)continue;
    // Verify the first ring of each indexed 7-sided scape in the
    // coordinate space of the potting mixture, not the timber rim.
    for(let j=i-1;j<i+6;j++){
      const inside=soil.some(({local,pot})=>{
        v.fromBufferAttribute(p,j).applyMatrix4(local);
        return Math.abs(v.y)<.5&&(pot?Math.hypot(v.x,v.z):Math.max(Math.abs(v.x),Math.abs(v.z)))<.45;
      });
      assert.ok(inside,'Flower root outside pot');
    }
    const neck=v.fromBufferAttribute(p,i-1+13*8).clone();
    const lower=v.fromBufferAttribute(p,i-1+14*8).clone();
    assert.ok(neck.distanceTo(lower)<.0011,'Floating bloom');
    heads++;
  }
  assert.ok(heads>=22);
});

test('The header tank and ladder stay outside the viaduct service envelope',()=>{
  const {points}=JSON.parse(readFileSync(new URL('../public/network/express.json',import.meta.url)));
  const f=plan.works.cistern.f;
  const centre=f.intrinsic(0,0,0);
  const mat=new T.Matrix4(),point=new T.Vector3();
  let highest=-1e4,limit=1e4,segments=0;
  // Use the same 12.9 m by 6.34 m under-rail reservation as
  // scripts/estate/service.mjs. Bound every transformed vertex.
  for(const {mesh} of tank.parts){
    const attr=mesh.geometry.attributes.position;
    for(let k=0;k<(mesh.count??1);k++){
      if(mesh.isInstancedMesh)mesh.getMatrixAt(k,mat);
      else mat.identity();
      for(let i=0;i<attr.count;i++){
        point.fromBufferAttribute(attr,i).applyMatrix4(mat);
        toSHZ(point,point);
        assert.ok(Math.hypot(point.x-centre.x,point.z-centre.z)<4.397,'Beyond the planting reservation');
        highest=Math.max(highest,point.y);
      }
    }
  }
  for(let i=1;i<points.length;i++){
    const [s,z,h]=points[i-1],[x,t,y]=points[i],u=x-s,v=t-z;
    const k=Math.min(1,Math.max(0,((centre.x-s)*u+(centre.z-z)*v)/(u*u+v*v)));
    if(Math.hypot(s+k*u-centre.x,z+k*v-centre.z)>4.397+6.45)continue;
    segments++;
    limit=Math.min(limit,Math.min(y,h)-6.34);
  }
  assert.ok(segments>0&&highest>12.25);
  assert.ok(limit-highest>.35,'Under-rail gap '+(limit-highest));
});

test('The inspection step links the viaduct landing to the gravel without crossing the kerb',()=>{
  const r=alignment(),{start,end,drop}=tankDoor;
  assert.equal(r.rails.filter(p=>p.side<0&&p.a<end&&p.b>start).length,0);
  assert.equal(r.rails.filter(p=>p.side<0&&(p.a===end||p.b===start)).length,2);
  assert.ok(end-start>1.8&&drop<.155);
  for(let i=-28;i<=28;i++){
    const x=(start+end)*.5+i*.021;
    for(let j=0;j<=32;j++){
      const q=r.bed(x,-walkRadius-j*.367/32,-drop);
      const rise=q.h-survey.height(q.s,q.z);
      assert.ok(rise>.05&&rise<.165,'Maintenance step gap '+rise);
      assert.ok(plan.surface.some(p=>p.kind<=3&&pathDistance(p,q.s,q.z)<0));
    }
  }
  const {door}=plan.works.cistern;
  for(let i=-20;i<=20;i++){
    const q=door.intrinsic(i*.032,.028,3.981);
    const lip=q.y-survey.height(q.x,q.z);
    assert.ok(lip>.017&&lip<.164,'Header door threshold '+lip);
  }
});

test('Both shelter wings are supported, books rest on the shelves and seating stays beneath cover',()=>{
  const {f,benches}=plan.works.shelter;
  const inverse=f.mat.clone().invert(),matrix=new T.Matrix4(),at=new T.Vector3(),size=at.clone();
  const wings=[],posts=[],spines=[],shelves=[];
  const close=(a,b)=>Math.abs(a-b)<.0001;
  for(const {mesh} of site.parts){
    if(!mesh.isInstancedMesh||!mesh.name.includes(' · box '))continue;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      matrix.premultiply(inverse);
      at.setFromMatrixPosition(matrix);
      if(Math.abs(at.x)>3.8||Math.abs(at.z)>2)continue;
      size.setFromMatrixScale(matrix);
      if(close(size.y,.182)&&close(size.z,3.02))wings.push(matrix.clone().invert());
      if(close(size.x,.147)&&close(size.z,2.956))posts.push(at.clone().setY(at.y+size.y*.5));
      if(close(size.y,.042)&&close(size.z,.798))shelves.push(at.y+size.y*.5);
      if(size.x>=.027&&size.x<=.072&&size.y>.17&&size.z>.165)spines.push(at.y-size.y*.5);
    }
  }
  assert.deepEqual([wings.length,posts.length,shelves.length],[2,2,5]);
  assert.ok(spines.length>55);
  for(const y of spines)assert.ok(shelves.some(h=>close(h,y)),'Book not on shelf');
  for(const p of posts){
    const contact=wings.map(m=>p.clone().applyMatrix4(m)).find(q=>Math.abs(q.x)<.5);
    assert.ok(contact.y>=-.5&&contact.y<-.4,'Eave gap');
  }
  for(const [s,z] of benches){
    const seat=new Frame(s,survey.height(s,z),z,f.a);
    for(const x of [-.47,.47]){
      const head=seat.point(x,1.52,-.012).applyMatrix4(inverse);
      const roof=wings.map(m=>head.clone().applyMatrix4(m)).find(q=>Math.abs(q.x)<.5&&Math.abs(q.z)<.5);
      assert.ok(roof?.y< -5.9,'Exposed seat');
    }
  }
});

test('Each cloth spine matches its book, with inset labels and two closed headbands',()=>{
  const shop={...app,scene:new T.Scene(),barriers:new Barriers()};
  const stack=works(shop),titles=[],slips=[];
  const context=new Proxy({
    fillText(title){(/^\d+$/.test(title)?slips:titles).push(title)}
  },{get:(o,key)=>o[key]??(()=>{})});
  const previous=globalThis.document;
  try{
    globalThis.document={createElement:()=>({getContext:()=>context})};
    exchange(shop,stack,plan.works.shelter,{books(){}});
    stack.commit();
  }finally{
    if(previous===undefined)delete globalThis.document;
    else globalThis.document=previous;
  }
  const part=stack.parts.find(({mesh})=>mesh.name==='Paper Garden · spines');
  const frame=plan.works.shelter.f.mat.clone().invert(),books=[];
  const matrix=new T.Matrix4(),at=new T.Vector3(),size=new T.Vector3();
  for(const {mesh} of stack.parts){
    if(!mesh.isInstancedMesh||!mesh.name.includes(' · box '))continue;
    for(let j=0;j<mesh.count;j++){
      mesh.getMatrixAt(j,matrix);matrix.premultiply(frame);
      at.setFromMatrixPosition(matrix);size.setFromMatrixScale(matrix);
      if(size.x<.027||size.x>.072||size.y<.17||size.z<.165)continue;
      books.push({x:at.x,y:at.y-size.y*.5,z:at.z-size.z*.5,w:size.x,h:size.y});
    }
  }
  assert.equal(part.level,3);
  assert.ok(part.limit<36);
  assert.ok(books.length>60&&slips.length>.72*books.length);
  assert.equal(titles.length,books.length);
  assert.equal(new Set(titles).size,books.length);
  const {position,uv}=part.mesh.geometry.attributes;
  assert.equal(position.count,36*books.length);
  assert.ok(uv.array.every(n=>n>0&&n<1));
  const point=i=>new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(frame);
  for(let i=0;i<books.length;i++){
    const k=36*i;
    const x=point(k+8).x,y=point(k).y;
    const block=books.find(q=>Math.hypot(q.x-x,q.y-y)<.00008);
    assert.ok(block,'Untethered volume '+i);
    for(let j=0;j<9;j++){
      const bottom=point(k+2*j),top=point(k+2*j+1);
      assert.ok(top.distanceTo(point(k+27+j))<1e-6);
      assert.ok(bottom.distanceTo(point(k+18+8-j))<1e-6);
      assert.ok(Math.abs(top.y-y-block.h)<.00006);
      assert.ok(Math.abs(top.x-x-(.5-j/8)*block.w)<.00006);
      if(j===0||j===8)assert.ok(top.z>block.z&&top.z<block.z+.00042);
      if(j===4)assert.ok(block.z-top.z>.101*block.w);
    }
  }
});

test('Coated garden iron receives diffuse light. Sawn oak presents its long grain on all four sides',()=>{
  const gate=new T.Matrix4(),back=plan.works.shade.mat.clone().invert();
  let iron=0,headers=0;
  const rafters=new Set();
  const beams=[];
  for(const mesh of site.stock){
    const finish=mesh.geometry.attributes.panelFinish;
    if(!finish)continue;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,gate);gate.premultiply(back);
      const [x,y,z]=gate.elements.slice(12,15);
      if(x< -2.6||x>20.2||z< -3.37||z>.38)continue;
      const key=mesh.material.userData.surface;
      if(key==='steel'&&mesh.geometry.index.count===36){
        const tint=new T.Color();mesh.getColorAt(i,tint);
        const a=tint.toArray().map((c,j)=>c*m.steel.userData.albedo[j]);
        assert.ok(Math.abs(finish.getW(i))<.02,'Bare metal in painted gate');
        assert.ok(finish.getZ(i)>.8&&finish.getZ(i)<1.5,'Glassy or matte enamel');
        assert.ok(a[1]>.042&&a[1]<.124&&a[1]>a[0]&&a[1]>a[2]);
        iron++;
      }
      if(key!=='oak'||y<2.58)continue;
      const size=new T.Vector3().setFromMatrixScale(gate);
      const alongZ=size.z>size.x;
      const profile=mesh.geometry.attributes.panelProfile;
      assert.equal(profile.getX(i),alongZ?2:1);
      assert.ok(profile.getY(i)>.002&&profile.getY(i)<.005);
      if(alongZ)rafters.add(finish.getY(i));
      else headers++;
      beams.push([x,y,z]);
    }
  }
  assert.equal(iron,50);
  assert.equal(rafters.size,32);
  assert.equal(headers,2);
  assert.equal(beams.length,34);
});

test('Folded gate hardware remains clear of pedestrians and fixed to its own frame',()=>{
  const gate=plan.works.shade.mat.clone().invert(),p=new T.Vector3();
  for(const key of ['enamel and sockets','pins and rings','drawbores']){
    const part=site.parts.find(({mesh})=>mesh.name==='Garden · '+key);
    assert.ok(part&&part.limit<36);
    const {mesh}=part;
    assert.ok(mesh.receiveShadow&&mesh.castShadow);
    assert.equal(mesh.parent.userData.peninsulaIgnore,true);
    for(const [name,v] of Object.entries(mesh.geometry.attributes)){
      assert.ok(v.array.every(Number.isFinite),name);
    }
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(gate);
      if(p.x<2.75){
        assert.ok(Math.abs(p.x)>1.78,'Hardware projects into the centre opening');
        assert.ok(p.z> -2.12&&p.z<.35,'Hardware clear of the leaf or pier');
      }else assert.ok(p.y>.329,'Anchor below plinth');
    }
  }
});

test('Both lock covers are pierced. The rings hang free and the lower plates land on stone',()=>{
  const shade=plan.works.shade;
  function tree(label){
    return new MeshBVH(site.parts.find(({mesh})=>mesh.name==='Garden · '+label).mesh.geometry);
  }
  const bronze=tree('pins and rings'),iron=tree('enamel and sockets');
  for(const s of [-1,1]){
    const ray=new T.Ray(undefined,new T.Vector3(s,0,0).applyQuaternion(shade.q));
    function at(part,y,z){
      shade.point(s*1.5,y,z,ray.origin);
      const hit=part.raycastFirst(ray,T.DoubleSide);
      return hit?1.5+hit.distance:Infinity;
    }
    assert.equal(at(bronze,1.076,-2.020),Infinity,'Key opening blocked by metal');
    assert.ok(at(bronze,1.076,-2.036)<1.852,'Bronze cover missing');
    assert.ok(at(iron,1.076,-2.020)>1.852&&at(iron,1.076,-2.020)<1.856,'Cylinder behind opening');
    assert.equal(at(bronze,1.02,-1.893),Infinity,'Closed ring');
    assert.ok(at(bronze,.965,-1.893)<1.82,'Open lower arc');
    assert.ok(Math.abs(at(iron,.444,-.060)-1.9335)<.001,'Lower anchor');
    assert.ok(Math.abs(at(iron,1.684,-.060)-1.987)<.001,'Upper anchor');
  }
});

test('A finish can share its instance stream with unmodified stock without changing the old UV convention',()=>{
  const group=works(app);
  group.box(m.oak,0,0,0,1,.12,.15);
  group.box(m.oak,2,0,0,1,.12,.15,{swap:'z'});
  group.box(m.oak,4,0,0,1,.12,.15,{grain:'x',roundover:.003});
  group.box(m.oak,6,0,0,1,.12,.15);
  group.box(m.steel,8,0,0,1,.12,.15,{swap:true});
  group.commit();
  const [wood,steel]=group.stock;
  const profile=wood.geometry.attributes.panelProfile;
  assert.equal(profile.count,4);
  assert.deepEqual([...profile.array],[0,0,0,0,1,Math.fround(.003),0,0]);
  const finish=wood.geometry.attributes.panelFinish;
  assert.ok(finish.getW(1)<0&&finish.getW(2)>0);
  assert.equal(steel.geometry.attributes.panelProfile,undefined);
  assert.ok(steel.geometry.attributes.panelFinish.getW(0)<0);
});
