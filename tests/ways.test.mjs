import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3,Matrix4,Group,Texture,Raycaster,MeshStandardMaterial} from 'three';
import {json,survey} from '../scripts/tracks/survey.mjs';
import {alignments,bearings,portals} from '../src/ways/alignment.js';
import {Barriers,Player} from '../src/controls/physics.js';
import {localWorld} from '../src/controls/walk.js';
import {decks} from '../src/quay/plinth.js';
import {C,L,toSHZ,upAt,mix,wrap,rng} from '../src/base/space.js';
import {indexStreets,streetAt,touches,apronEdges,cols} from '../src/ways/survey.js';
import {vergeSites} from '../src/ways/verges.js';
import {structure,detail,sharedFinishes} from '../src/ways/crossing.js';
import {archForm,framework,ironwork,rib} from '../src/ways/arch.js';
import {services} from '../src/ways/services.js';
import {Sheets,finishes} from '../src/ways/surfaces.js';
import {works} from '../src/quay/works.js';
import {createSurfaces} from '../src/surfaces/index.js';
import {createFieldSurfaces} from '../src/fieldmats/index.js';
import {serviceTrails} from '../src/sky/access.js';
import {supportPlan} from '../src/sky/anchors.js';
import {measure} from '../scripts/estate/survey.mjs';
import {trackWear} from '../src/land/crops.js';

const network={bridges:json('bridges')};
const {height}=survey();
const routes=alignments(network,height);
const line=id=>routes.find(r=>r.id===id);
const east=line('east'),ramp=line('ramp');

const raw=path=>Uint8Array.from(readFileSync(new URL('../public/'+path,import.meta.url))).buffer;
test('Harvest wheel positions follow the measured bearings and feather at plot edges',()=>{
  for(const code of [128,159,190,192,207,238,254]){
    const angle=(code&63)*Math.PI/63;
    const width=code>=192?24:18;
    const read=()=>code;
    for(const swath of [-60,-1,0,1,99]){
      const at=(offset,along=114)=>{
        const cross=offset+swath*width-.139*Math.sin(along*.031+code)-.062*Math.sin(along*.119);
        return trackWear(cross*Math.cos(angle)-along*Math.sin(angle),
          cross*Math.sin(angle)+along*Math.cos(angle),read);
      };
      assert.equal(at(-.836),1);assert.equal(at(.836),1);
      assert.equal(at(0),0);assert.equal(at(.45),0);
      assert.equal(at(1.11),0);
      assert.ok(at(.64)>0&&at(.64)<1);
    }
  }
  const x=.836-.139*Math.sin(192);
  assert.equal(trackWear(x,0,()=>255),0);
  assert.equal(trackWear(x,0,()=>191),0);
  const edge=trackWear(x,0,i=>i===1024?192:255);
  assert.ok(edge>0&&edge<.35);
  assert.equal(trackWear(C/2,0,()=>192),0);
});
test('Quarter-metre road reservations survive both ends of the cylinder',()=>{
  let north=Infinity,south=-Infinity;
  for(let j=0;j<vergeSites.length;j+=4){
    const s=vergeSites[j]*.25,z=vergeSites[j+1]*.25;
    assert.ok(Math.abs(s)<=C*.5&&Math.abs(z)<=L*.5);
    if(j&&vergeSites[j+3]===vergeSites[j-1])assert.ok(z>=vergeSites[j-3]*.25);
    north=Math.min(north,z);south=Math.max(south,z);
  }
  assert.ok(north<-.48*L&&south>.48*L);
});
test('Each street, service walk, bridge apron and door path has a searchable midpoint',()=>{
  const service=serviceTrails(supportPlan(measure({river:true})));
  const aprons=apronEdges(routes).concat(service);
  assert.ok(service.length>=96*28);
  const steps=raw('estate/steps.bin'),map=indexStreets(raw('network/streets.bin'),aprons,steps,vergeSites);
  const {xy,addresses,count,items,strips,max,entrances}=map;
  assert.equal(steps.byteLength%10,0);
  assert.equal(entrances,steps.byteLength/10);
  assert.ok(strips>=20000&&count>=57000);
  assert.equal(items,count+aprons.length+entrances);
  assert.ok(max<=255);
  assert.equal(xy.buffer,addresses.buffer);
  assert.ok(xy.buffer.byteLength/(16*cols)<=2048);
  assert.equal(xy.byteOffset,addresses.byteLength);
  // The distant shader reads backwards and stops at the first reference
  // to private walks or lighting. No through-road may follow that marker.
  for(let i=0;i<cols*640;i++){
    const n=addresses[i]>>>24,start=addresses[i]&0xffffff;
    let privateLayer=false;
    for(let j=n-1;j>=0;j--){
      const tag=addresses[start+j]>>>28;
      if(tag>=5)privateLayer=true;
      if(tag<=3)assert.ok(!privateLayer,'Public way hidden in cell '+i);
    }
  }
  const cover=new Set();
  for(let j=0;j<items*4;j+=4){
    const x=xy[j]+xy[j+2]/2,z=xy[j+1]+xy[j+3]/2;
    const kind=streetAt(map,x,z);
    cover.add(kind);
    assert.ok(kind>=0,'Missing path '+j/4);
    const w=1/16384;
    assert.ok(touches(map,x/C+.5-w/2,z/L+.5-w/2,w),'Missing visible path '+j/4);
  }
  for(const kind of [0,1,2,3,4,5,6])assert.ok(cover.has(kind));
  const stations=[...json('express').stations,...json('rim').stations];
  let active=0;
  for(let i=0;i<map.marks;i++){
    const offset=(items+i)*4;
    const x=xy[offset],z=xy[offset+1];
    if(!xy[offset+2]&&!xy[offset+3])continue;
    active++;
    assert.equal(streetAt(map,x,z,.239),-1);
    for(const {point:[s,b]} of stations)assert.ok(Math.hypot(wrap(x-s,C),z-b)>19);
  }
  assert.ok(active/map.marks>.91);
  console.info({count,entrances,service:service.length,max,items,active,lookupBytes:xy.byteLength+addresses.byteLength});
});
test('Distant road filtering reaches both shoulders without widening the walking query',()=>{
  const map=indexStreets(raw('network/streets.bin'));
  const {xy,addresses,count}=map;
  const widths=new Uint8Array(count);
  const rows=640,items=cols*rows;
  for(let i=0;i<items;i++){
    const n=addresses[i]>>>24,start=addresses[i]&0xffffff;
    for(let k=start;k<start+n;k++){
      const ref=addresses[k];
      widths[ref&1048575]=(ref>>>20)&255;
    }
  }
  let checked=0;
  for(let i=0;i<count;i++){
    assert.ok(widths[i]);
    const ax=xy[4*i+2],az=xy[4*i+3],extent=(widths[i]*.05+3.495)/Math.hypot(ax,az);
    for(const t of [0,.5,1])for(const side of [-1,1]){
      const s=wrap(xy[4*i]+ax*t-az*side*extent,C);
      const z=xy[4*i+1]+az*t+ax*side*extent;
      if(Math.abs(z)>=L*.5)continue;
      const u=s/C+.5,v=z/L+.5;
      const cell=addresses[Math.floor(v*rows)*cols+Math.floor(u*cols)];
      const p=cell&0xffffff,n=cell>>>24;
      let found=false;
      for(let k=p;k<p+n;k++)if((addresses[k]&1048575)===i)found=true;
      assert.ok(found,'Missing filtered edge of '+i);
      const w=1/2048;
      assert.ok(touches(map,Math.floor(u/w)*w,Math.floor(v/w)*w,w,true));
      checked++;
    }
  }
  const seam=indexStreets(new ArrayBuffer(0),[[C*.5-1,0,C*.5-1,12,20,0]]);
  assert.equal(streetAt(seam,-C*.5+.74,6,3.5),0);
  assert.equal(streetAt(seam,-C*.5+.80,6,3.5),-1);
  assert.equal(streetAt(seam,-C*.5+3,6),-1);
  console.info({filteredEdges:checked});
});
test('Survey reader handles absent, corrupt and wrapped paths before texture upload',()=>{
  const empty=new ArrayBuffer(0),span=new ArrayBuffer(10),step=new DataView(span);
  assert.equal(indexStreets(empty).entrances,0);
  assert.throws(()=>indexStreets(empty,[],span.slice(1)),/Truncated/);
  assert.throws(()=>indexStreets(empty,[],span),/Invalid/);
  step.setUint8(0,5);step.setUint8(1,24);
  assert.throws(()=>indexStreets(empty,[],span),/Zero-length/);
  step.setInt16(2,24126,true);
  step.setInt16(6,24126,true);step.setInt16(8,-9,true);
  const map=indexStreets(empty,[],span);
  assert.equal(streetAt(map,8042,-1),5);
  assert.equal(streetAt(map,-8042,-1),5);
  assert.equal(streetAt(map,-8041,-1),-1);
});

function publicWorks(){
  const barriers=new Barriers(),user=new Player(new PerspectiveCamera(),barriers);
  const world=localWorld({height}),app={barriers,world,user},access=decks(app);
  for(const r of routes)portals(app,access,r);
  return {...app,access};
}
function anchor(user,r,t,q=0){
  user.pose([r.S(t,q),r.h(t,q),r.Z(t,q)],Math.atan2(-r.ds,-r.dz),0);
}
function walk(app,r,start,end,{side=0,dt=1/30,run=true,keep=false}={}){
  const {user,world}=app;
  if(!keep)anchor(user,r,start,side);
  const sign=Math.sign(end-start),target=sign*end;
  user.yaw=Math.atan2(-r.ds*sign,-r.dz*sign);
  const rate=run?4.28:1.54;
  const frames=Math.ceil((Math.abs(end-start)/rate+2.5)/dt);
  let worst=0,off=0,t=0;
  for(let j=0;j<frames;j++){
    user.tick(dt,{x:0,z:-1,run},world,true);
    const [u,q]=r.from(user.p.x,user.p.z);
    t=u;
    worst=Math.max(worst,Math.abs(r.h(u,q)-user.p.y));
    off=Math.max(off,Math.abs(q-side));
    if(t*sign>target)break;
  }
  assert.ok(t*sign>=target,r.id+' halted at '+t);
  assert.ok(worst<.00004,r.id+' walk height '+worst);
  assert.ok(off<.56,r.id+' walk offset '+off);
}

test('Rim coordinates, slope matching and traffic openings',()=>{
  const v=new Vector3();
  let widthMin=Infinity,head=Infinity,tieMax=0,gradeMax=0;
  for(const r of routes){
    for(let i=0;i<r.points.length;i++){
      const [x,z,h]=r.points[i];
      const p=toSHZ(r.point(r.t[i]),v);
      assert.ok(Math.hypot(p.x-x,p.y-h,p.z-z)<.00002);
    }
    for(let u=0;u<r.length;u+=.25){
      for(let j=0;j<=16;j++){
        const q=mix(-r.radius,r.radius,j/16),h=r.h(u,q);
        assert.ok(h-r.surveyed(u,q)>.059,r.id+' grade intrudes at '+u+', '+q);
        gradeMax=Math.max(gradeMax,Math.abs(r.grade(u+.1)-r.grade(u))/.1);
        if(r.clear&&u>=r.clear[0]&&u<=r.clear[1])head=Math.min(head,h-1.65+2.5);
      }
    }
    for(const t of [0,r.length]){
      if(r.east&&t>0||r.ramp&&t===0)continue;
      for(let j=-8;j<=8;j++){
        const q=j*r.radius/8;
        tieMax=Math.max(tieMax,Math.abs(r.h(t,q)-r.surveyed(t,q)));
      }
    }
    for(const u of bearings(r))
      assert.ok(u+1.49<r.clear[0]||u-1.49>r.clear[1],r.id+' exposed pier in navigation');
    if(r.clear)widthMin=Math.min(widthMin,r.clear[1]-r.clear[0]);
  }
  console.info({widthMin,head,tieMax,gradeMax});
  assert.ok(widthMin>=69.999&&head>6.20&&tieMax<.081&&gradeMax<.049);
});
test('East has a continuous ramp throat and a level transfer',()=>{
  const app=publicWorks();
  for(let x=-1.45;x<=1.45;x+=.02){
    const [t,q]=east.from(ramp.S(.3,x),ramp.Z(.3,x));
    assert.ok(Math.abs(t-353-x)<.00002);
    assert.ok(Math.abs(q+4.3)<.00002);
    assert.ok(Math.abs(east.h(t,q)-ramp.h(.3,x))<.00001);
  }
  for(let x=345;x<360;x+=.5){
    for(const q of [-3.9,0,3.9])assert.ok(Math.abs(east.h(x,q)-3.75)<.00001);
  }
  walk(app,east,2,353,{dt:1/63});
  app.user.velocity.set(0,0,0);
  walk(app,ramp,-4,23.4,{keep:true,dt:.095});
  const tag=app.world.describe(app.user);
  assert.equal(tag.title,ramp.name);
});
test('All crossing surfaces support walking and running, including return views',()=>{
  const app=publicWorks();
  for(const r of routes){
    walk(app,r,.2,r.length-.45,{dt:.095});
    walk(app,r,r.length-.1,.3,{side:r.radius*.48,dt:1/30,run:false});
  }
});
test('Parapets stop a running player and prevent continuing footfalls',()=>{
  const app=publicWorks();
  for(const r of routes){
    for(const side of [-1,1]){
      const t=r.length*.485;
      anchor(app.user,r,t);
      app.user.yaw=Math.atan2(r.dz*side,-r.ds*side);
      for(let i=0;i<60;i++)app.user.tick(.075,{x:0,z:-1,run:true},app.world);
      const [u,q]=r.from(app.user.p.x,app.user.p.z);
      assert.ok(q*side>r.radius-.525&&q*side<r.radius-.50,r.id+' edge clearance '+q);
      assert.ok(Math.abs(app.user.p.y-r.h(u,q))<.00002);
      assert.ok(app.user.speed<.012);
    }
  }
});

function geometryFixture(){
  // Shape and metric transforms are the production ones. The unit test
  // only replaces network image and canvas decoding with empty textures.
  const loader={load:()=>new Texture()},field=createFieldSurfaces(loader);
  const app={scene:new Group(),settings:{tier:2},barriers:new Barriers(),
    depot:{surface:createSurfaces(loader),field},rig:{uniforms:{}},shadows:{add(){}},
    quay:{m:{limestone:field('limestone'),paving:field('paving')},light:{decorate(){}}}};
  const ids=[...routes.map(r=>r.id),'toEast','toQuay','branch'];
  const signs={material:new MeshStandardMaterial(),rects:Object.fromEntries(ids.map(id=>[id,[0,0,1,1]]))};
  return {app,f:finishes(app),signs,light:sharedFinishes(app.quay.light)};
}
test('Raycast deck triangles agree with the walking surface on slopes and curves',()=>{
  const {app,f,signs,light}=geometryFixture(),rand=rng(81742);
  const ray=new Raycaster(),p=new Vector3(),up=new Vector3();
  let probes=0,largest=0;
  ray.far=.65;
  for(const r of routes){
    const item=structure(app,app.scene,r,f),high=detail(app,item,f,signs,light);
    const meshes=high.surfaces.filter(m=>m.geometry.attributes.railLimits);
    assert.ok(meshes.length>=1);
    item.root.updateMatrixWorld(true);
    for(let i=0;i<180;i++){
      const t=rand(r.start+.02,r.length-.02),q=rand(.08-r.radius,r.radius-.08);
      r.point(t,q,.33,p);upAt(r.S(t,q),up);
      ray.set(p,up.negate());
      const hit=ray.intersectObjects(meshes,false)[0];
      assert.ok(hit,r.id+' has no surface at '+t+' '+q);
      largest=Math.max(largest,Math.abs(hit.distance-.33));
      probes++;
    }
    high.release();item.root.removeFromParent();
  }
  console.info({probes,maxDeckError:largest});
  assert.ok(largest<.019);
});

function vertices(mesh,visit){
  const p=mesh.geometry.getAttribute('position');
  const pt=new Vector3(),m=new Matrix4(),s=new Vector3();
  for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++){
    if(mesh.isInstancedMesh)mesh.getMatrixAt(j,m);
    for(let i=0;i<p.count;i++){
      pt.fromBufferAttribute(p,i).applyMatrix4(m);
      toSHZ(pt,s);
      visit(s);
    }
  }
}
test('Arch fittings clear pedestrians and service hardware clears ferry traffic',()=>{
  const {app,f}=geometryFixture();
  let checked=0,outboard=Infinity,head=Infinity;
  for(const r of routes){
    if(!r.clear)continue;
    const k=works(app,{parent:app.scene,name:r.name});
    const arc=archForm(r);
    if(arc){
      framework(r,f,k);
      ironwork(r,f,k);
      const b=new Sheets(r);rib(r,b,f,false);
      b.commit(k.group,r.name);
    }
    services(r,f,k);k.commit();
    k.group.traverse(mesh=>{
      if(!mesh.isMesh)return;
      vertices(mesh,p=>{
        const [u,q]=r.from(p.x,p.z),h=p.y-r.h(u,q);
        assert.ok(Number.isFinite(u+q+h));
        checked++;
        if(h>.15&&h<1.94)outboard=Math.min(outboard,Math.abs(q)-r.radius);
        if(u>=r.clear[0]&&u<=r.clear[1])head=Math.min(head,p.y+2.5);
      });
    });
    k.group.removeFromParent();
  }
  console.info({checked,outboard,head});
  assert.ok(outboard>.036&&head>6.19);
});
