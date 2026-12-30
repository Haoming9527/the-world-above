// Reconstruct the public stairways in the surveyed bank.
// Probe the packed instance triangles, not a copy of their profiles.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {measure} from '../survey.mjs';
import {Barriers} from '../../../src/controls/physics.js';
import {localWorld} from '../../../src/controls/walk.js';
import {decks} from '../../../src/quay/plinth.js';
import {works} from '../../../src/quay/works.js';
import {toXYZ,upAt,toSHZ,Y,groundQuat} from '../../../src/base/space.js';
import {conduitStairs,spillwaySteps} from '../../../src/land/estate/yards/strand/stair.js';
import {cutting} from '../../../src/land/estate/yards/strand/scarp.js';
import {stations} from '../../../src/land/estate/yards/boxes.js';
import {alignment,openings,radius} from '../../../src/land/estate/yards/service.js';
import {lightCounters} from '../../../src/land/estate/yards/strand/lamps.js';
import {drainagePlan} from '../../../src/land/estate/yards/strand/drainage.js';
import {rectangle,clearance} from '../../../src/understory/habitat.js';
import {GROVE} from '../../../src/grove/index.js';
import {decodeGrove} from '../../../src/grove/decode.js';

const survey=measure({river:true}),world=localWorld(survey),barriers=new Barriers();
const m={};
for(const mat of ['steel','limestone','rail','lamp','seal','brass','oil']){
  m[mat]=new T.MeshStandardMaterial({name:mat,map:new T.Texture()});
}
m.lamp.userData.lantern=true;
const app={land:survey,world,barriers,ward:{access:decks({world})},quay:{m},settings:{tier:2}};
const {access}=app.ward;
const b=works(app);
const reserve=[...conduitStairs(app,b),...spillwaySteps(app,b)].map(rectangle);
b.commit();
const stats={pieces:b.count,levels:[0,0,0,0],masks:reserve.length,walls:barriers.items.length,
  spaces:access.spaces.length,triangles:0,fixtures:lightCounters(b.parts.map(p=>p.mesh))};
assert.equal(stats.fixtures,4);

const instances=[],position=[],index=[],stone=[],matrix=new T.Matrix4(),v=new T.Vector3();
for(const {mesh,level} of b.parts){
  const g=mesh.geometry,mat=mesh.material.name.split(' · ')[1];
  stats.levels[level]+=mesh.count;
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);
    const base=position.length/3;
    for(let k=0;k<g.attributes.position.count;k++){
      v.fromBufferAttribute(g.attributes.position,k).applyMatrix4(matrix);
      position.push(v.x,v.y,v.z);
    }
    for(const k of g.index.array){
      index.push(base+k);
      if(mat==='limestone')stone.push(base+k);
    }
    instances.push({mat,matrix:matrix.clone(),size:new T.Vector3().setFromMatrixScale(matrix),
      cylinder:mesh.name.includes(' · t'),lit:g.attributes.shelfLight?.getW(i)>0});
  }
}
stats.triangles=index.length/3;
const g=new T.BufferGeometry();
g.setAttribute('position',new T.Float32BufferAttribute(position,3));
g.setIndex(index);
const tree=new MeshBVH(g);
const masonry=new T.BufferGeometry().setAttribute('position',g.attributes.position);
masonry.setIndex(stone);
const walls=new MeshBVH(masonry);
const ray=new T.Ray();
function hit(s,z,h,offset=1){
  toXYZ(s,h+offset,z,ray.origin);
  upAt(s,ray.direction).negate();
  const record=tree.raycastFirst(ray,T.FrontSide,0,offset+2.1);
  return record?h+offset-record.distance:-Infinity;
}

let external;
if(process.env.SITES){
  external=JSON.parse(readFileSync(process.env.SITES));
  for(const wall of external.solids){
    barriers.put(wall,(wall.r??Math.hypot(wall.a,wall.b))+.335);
  }
}

const details={probes:0,solid:0,metal:0,edge:0,lip:0,drift:0,rise:0,roof:0,worst:0,
  slots:0,collars:0,posts:0,embed:1,litCorners:0};
const issues=[],maxIssues=15;
function fail(kind,...args){if(issues.length<maxIssues)issues.push([kind,...args])}

// The pier drains and slotted grates must stay open. A stone key in
// the pitched bank may run beneath a footing, well below the finish.
const worksBelow=stats.existing={castings:0,keys:0,cover:Infinity};
for(const {f,w,d,top,kind} of drainagePlan(survey.height).plates){
  let covered=false;
  worksBelow.castings++;
  for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
    const q=f.intrinsic(w*i/16,top,d*j/16);
    const deck=access.floor(q.x,q.z,Infinity,true);
    if(!deck)continue;
    const cover=deck.h-q.y;
    if(kind!=='key'||cover<.1)fail('drainage',kind,q,cover);
    worksBelow.cover=Math.min(worksBelow.cover,cover);
    covered=true;
  }
  if(covered)worksBelow.keys++;
}
const service=alignment();
function keepClear(t,q){
  const {s,z}=service.shz(t,q);
  if(access.floor(s,z,Infinity,true))fail('original walk',t,q);
}
for(const [t,q,w] of stations){
  for(let i=-16;i<=16;i++)for(let j=-8;j<=8;j++)keepClear(t+(w+.28)*i/32,q+.238+.817*j/8);
}
for(const {start,end,count} of openings){
  for(let i=0;i<=32;i++)for(let j=0;j<=18;j++){
    keepClear(start+i/32*(end-start),-radius-(.367*count+.33)*j/18);
  }
}

const foundation=stats.foundation={supports:0,bearing:Infinity,margin:Infinity};
for(const p of instances){
  if(p.mat!=='limestone'||p.size.y<1.623)continue;
  foundation.supports++;
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
    v.set(i/8,-.5,j/8).applyMatrix4(p.matrix);
    toSHZ(v,v);
    const depth=survey.height(v.x,v.z)-v.y;
    foundation.bearing=Math.min(depth,foundation.bearing);
    if(depth<.035)fail('footing',v.clone(),depth);
    const margin=-Math.min(...reserve.map(r=>clearance(r,v.x,v.z)));
    foundation.margin=Math.min(margin,foundation.margin);
    if(margin<=0)fail('burial beyond mask',v.clone(),margin);
  }
}
// Prove each main and intermediate post is sunk in stone at one end
// and meets a continuous handhold at the other, including all bends.
const end=(p,y)=>new T.Vector3(0,y,0).applyMatrix4(p.matrix);
const grips=instances.filter(p=>p.cylinder&&p.mat==='steel'&&Math.abs(p.size.x-.052)<1e-5)
  .map(p=>new T.Line3(end(p,-.5),end(p,.5)));
for(const p of instances){
  if(p.lit&&p.mat==='limestone'&&Math.abs(p.size.y-.152)<1e-5&&p.size.x>2&&p.size.z>2)details.litCorners++;
  if(p.mat!=='steel')continue;
  const main=p.cylinder&&Math.abs(p.size.y-.819)<1e-5;
  if(!main&&(p.cylinder||Math.abs(p.size.y-.764)>1e-5))continue;
  const top=end(p,main?.369/.819:.5);
  const d=Math.min(...grips.map(line=>line.closestPointToPoint(top,true,v).distanceTo(top)));
  if(d>.015)fail('grip',top,d);
  ray.set(end(p,-.5+.13/p.size.y),Y.clone().transformDirection(p.matrix).negate());
  const depth=.13-walls.raycastFirst(ray,T.FrontSide,0,.18)?.distance;
  if(!(depth>.065&&depth<.12))fail('socket',ray.origin.clone(),depth);
  details.embed=Math.min(details.embed,depth);
  details[main?'posts':'collars']++;
}
assert.equal(details.litCorners,4);
assert(details.collars>70&&details.posts>20);

if(external){
  // Test the maximum crown bound first. Check both detailed tree
  // forms against the packed masonry if either might overhang it.
  const meshes=await decodeGrove(readFileSync('public/grove/grove.bin'));
  const check=stats.planting={plants:external.plants.length,clearance:Infinity,forms:0,headroom:Infinity};
  for(const p of external.plants){
    const a=Math.min(...reserve.map(r=>{
      const x=p.s-r.x,z=p.z-r.z;
      return Math.hypot(Math.max(0,Math.abs(x*r.c-z*r.s)-r.a),Math.max(0,Math.abs(x*r.s+z*r.c)-r.b));
    }));
    const {radius,trunk,variants}=GROVE[p.species];
    const gap=a-(trunk>.1?Math.max(.2,p.r):radius*p.size);
    check.clearance=Math.min(check.clearance,gap);
    if(gap<.07)fail('root',p,gap);
    if(a>radius*p.size+.07)continue;
    const q=groundQuat(p.s).multiply(new T.Quaternion().setFromAxisAngle(Y,p.theta));
    matrix.compose(toXYZ(p.s,p.h,p.z),q,new T.Vector3().setScalar(p.size));
    for(let i=0;i<variants;i++){
      const shape=meshes.get(p.species+i+'-0');
      shape.boundsTree??=new MeshBVH(shape);
      if(tree.intersectsGeometry(shape,matrix))fail('canopy',p,i);
      check.forms++;
      const pos=shape.attributes.position;
      for(let j=0;j<pos.count;j++){
        v.fromBufferAttribute(pos,j).applyMatrix4(matrix);
        toSHZ(v,v);
        const deck=access.floor(v.x,v.z,Infinity,true);
        if(deck)check.headroom=Math.min(check.headroom,v.y-deck.h);
      }
    }
  }
  if(check.headroom<2.1)fail('headroom',check.headroom);
}

const lines=[
  {deckStart:-4.2,deckEnd:6.60,sides:7,stride:.071,landing:q=>q<-.96||q>4&&q<6.8,
    line:[[3.12,-4.35],[3.12,6.82]]},
  {deckStart:7.08,deckEnd:38.56,sides:13,stride:.081,landing:q=>q<13.45||q>36.6,
    line:[[116.6,5.4],[116.6,22.124],[98.83,22.124],[98.83,29.329],[106.65,29.329],[106.65,39.1]]},
  {deckStart:8.958,deckEnd:19,sides:7,stride:.081,landing:q=>q<10.45||q>17.19,
    line:[[94.071,6.7],[94.071,19.46]]}
];
for(const {line,deckStart,deckEnd,sides,stride,landing} of lines){
  for(let j=1;j<line.length;j++){
    const [u,v]=line[j-1],[x,y]=line[j],length=Math.hypot(x-u,y-v);
    const count=Math.ceil(length/.0149);
    for(let k=-sides;k<=sides;k++){
      const side=k*stride;
      let prev;
      for(let n=0;n<=count;n++){
        const a=u+(x-u)*n/count+side*(y-v)/length;
        const q=v+(y-v)*n/count-side*(x-u)/length;
        const [s,z]=cutting(a,q),ground=survey.height(s,z);
        const deck=access.floor(s,z,Infinity,true);
        const h=deck?.h??ground;
        const walker={x:s,z,y:prev?.y??h};
        barriers.resolve(walker);
        const drift=Math.hypot(walker.x-s,walker.z-z);
        if(drift>.0001)fail('collision',a,q,drift);
        details.drift=Math.max(details.drift,drift);
        if(!world.support(walker,s,walker.y,z))fail('support',a,q,h);
        if(Math.abs(walker.y-h)>.0001)fail('floor',a,q,h,walker.y);
        details.probes++;
        if(prev){
          const dy=Math.abs(prev.y-h);
          if(landing(q)&&dy>details.lip){details.lip=dy;details.lipAt=[a,q];}
          details.rise=Math.max(details.rise,dy);
          if(dy>.158)fail('riser',a,q,dy);
        }
        prev=walker;
        if(!deck){
          if(q>deckStart&&q<deckEnd)fail('gap',a,q);
          continue;
        }
        const physical=hit(s,z,h);
        if(!reserve.some(r=>clearance(r,s,z)<0))fail('grass',a,q);
        if(ground>h+.001)fail('soil',a,q,ground,h);
        details.roof=Math.max(details.roof,h-ground);
        if(deck.surface==='metal'){
          if(Math.abs(physical-h)>.029)fail('drain',a,q,physical,h);
          details.metal++;
          details.slots=Math.max(details.slots,h-physical);
        }else{
          const distance=Math.abs(h-physical);
          if(distance>.002){
            // Mortar seams are bridged by the sole. A probe straddling
            // a nosing can be on either side of a submillimetre edge.
            let small=distance;
            for(const [ds,dz] of [[.004,0],[0,.004],[-.004,0],[0,-.004]]){
              small=Math.min(small,Math.abs(h-hit(s+ds,z+dz,h)));
            }
            if(small>.006)fail('surface',a,q,physical,h,small);
            details.edge++;
          }else details.worst=Math.max(details.worst,distance);
          details.solid++;
        }
      }
    }
  }
}
// A .25 mm station sweep on both sides and along the centre finds
// small holes that would fit between the body probes. In particular
// the rise projects slightly off vertical on the curved shell.
const noses={probes:0,steps:0,gaps:0};
for(const [x,w,a,b,n] of [[3.12,.48,-4.2,6.6,14],[116.6,1.05,7.08,21.38,22],[106.65,1.05,29.4,38.56,16],[94.071,.5,8.958,19,20]]){
  for(const q of [-w,0,w]){
    let last,steps=0;
    for(let t=a;t<=b;t+=.00025){
      const [s,z]=cutting(x+q,t),d=access.floor(s,z,Infinity,true);
      noses.probes++;
      if(!d){noses.gaps++;fail('joint',x+q,t);continue}
      const delta=last-d.h;
      if(delta>.09)steps++;
      if(delta<-.005||delta>.16)fail('nosing',x+q,t,delta);
      last=d.h;
    }
    if(steps!==n)fail('count',x+q,n,steps);
    noses.steps+=steps;
  }
}
console.log({stats,details,noses,issues});
assert.ok(details.lip<.031&&details.metal>1200);
assert.deepEqual(issues,[]);
