import * as T from 'three';
import {strict as assert} from 'node:assert';
import {S,Z,grade,ground,station,position,absolute} from '../../src/fold/route.js';
import {upAt,toSHZ,tangentAt} from '../../src/base/space.js';
import {cableNodes,ribHeight,ribOffset} from '../../src/fold/span.js';
import {apronWidth,landingHeight} from '../../src/fold/landing.js';

function triangles(mesh,face){
  const g=mesh.geometry;
  const count=mesh.isInstancedMesh?mesh.instanceMatrix.count:1;
  const M=new T.Matrix4();
  const p=g.attributes.position,points=[];
  for(let i=0;i<p.count;i++)points.push(new T.Vector3());
  const index=g.index?.array;
  for(let j=0;j<count;j++){
    if(mesh.isInstancedMesh)mesh.getMatrixAt(j,M).premultiply(mesh.matrixWorld);
    else M.copy(mesh.matrixWorld);
    for(let i=0;i<p.count;i++)points[i].fromBufferAttribute(p,i).applyMatrix4(M);
    if(index)for(let i=0;i<index.length;i+=3)face(points[index[i]],points[index[i+1]],points[index[i+2]]);
    else for(let i=0;i<points.length;i+=3)face(points[i],points[i+1],points[i+2]);
  }
}

function clippedY(a,b,c,z0,z1){
  if(Math.max(a.z,b.z,c.z)<z0||Math.min(a.z,b.z,c.z)>z1)return Infinity;
  const p=new T.Vector3();
  const height=q=>toSHZ(q,p).y;
  let low=Infinity;
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
    if(u.z>=z0&&u.z<=z1)low=Math.min(low,height(u));
    for(const z of [z0,z1]){
      if((u.z-z)*(v.z-z)<0){
        const pt=u.clone().lerp(v,(z-u.z)/(v.z-u.z));
        low=Math.min(low,height(pt));
      }
    }
  }
  return low;
}

// A long hanger approaches the crown over the deck. Clip its two tall
// edges to the pedestrian prism before testing the transverse coordinate.
// Include 30 mm for curvature between the endpoints of those diagonals.
function occupiesPrism(xyz){
  let path=xyz.map(p=>[p.x-S,p.y-grade(station(p.z))]);
  for(const [axis,direction,limit] of [[0,1,-2.79],[0,-1,2.79],[1,1,.025],[1,-1,2.26]]){
    if(!path.length)return false;
    let a=path.at(-1);
    const out=[];
    for(const b of path){
      const start=direction*(a[axis]-limit),end=direction*(b[axis]-limit);
      if(end*start<0){
        const f=start/(start-end);
        out.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]);
      }
      if(end>=0)out.push(b);
      a=b;
    }
    path=out;
  }
  return !!path.length;
}

function cableCheck(group){
  let rods;
  group.traverse(o=>{if(o.material?.userData.hanger)rods=o});
  assert.equal(rods.instanceMatrix.count,76);
  const m=new T.Matrix4(),delta=new T.Vector3(),end=new T.Vector3();
  let socketError=0;
  let n=0,length=Infinity,pass=Infinity;
  for(const {base,head,side,sign} of cableNodes()){
    for(const p of [base,head]){
      const delta=Math.abs(p.x-side*ribOffset(p.h));
      assert.ok(Math.abs(delta-.071)<.00001);
      assert.ok(Math.sign(p.x-side*ribOffset(p.h))===side*sign);
    }
    const a=absolute(base.t,base.x,base.h),b=absolute(head.t,head.x,head.h);
    // Check the manufactured cylinders, including the portions hidden
    // inside both sockets, independently of the design centreline.
    rods.getMatrixAt(n,m);
    for(const axis of [0,2]){
      assert.ok(Math.abs(end.setFromMatrixColumn(m,axis).length()-.044)<1e-6);
    }
    delta.subVectors(b,a).normalize();
    for(const [centre,offset,y] of [[a,-.156,-.5],[b,.189,.5]]){
      const point=end.set(0,y,0).applyMatrix4(m).addScaledVector(delta,-offset);
      socketError=Math.max(socketError,point.distanceTo(centre));
    }
    length=Math.min(length,a.distanceTo(b));
    const incline=(head.t-base.t)/(head.h-base.h);
    assert.ok(Math.abs(incline-sign*.832)<.000003);
    assert.ok(Math.abs(head.h+.406-ribHeight(head.t))<.000001);
    assert.ok(Math.abs(base.h-ground(base.t)-.532)<.000001);
    for(let i=0;i<=100;i++){
      const p=toSHZ(a.clone().lerp(b,i*.01));
      if(p.y-ground(station(p.z))<2.15)pass=Math.min(pass,Math.abs(p.x-S)-.072);
    }
    ++n;
  }
  // Keep room for both swages even on the shortest diagonal.
  assert.ok(n===76&&length>.84&&pass>2.875);
  assert.ok(socketError<.00004,'Manufactured socket offset '+socketError);
  return {pairs:n,minLength:length,minLowSocketOffset:pass,socketError};
}

// Both shells share a finish. Check the coarse shell at the vertices,
// then sample its rolled section and parabolic arch between stations.
function distantProfile(group){
  const walk=group.getObjectByName('Long footway');
  const bow=group.getObjectByName('Long span');
  assert.equal(walk.material,group.getObjectByName('Oiled boards').material);
  assert.equal(bow.material,group.getObjectByName('Ribs, girders and cap rails').material);
  const g=walk.geometry.attributes,actual=new T.Vector3();
  for(let i=0;i<g.position.count;i++){
    const t=g.millFinish.getX(i),x=g.millFinish.getY(i);
    assert.equal(g.uv.getX(i),t);assert.equal(g.uv.getY(i),x);
    assert.ok(actual.fromBufferAttribute(g.position,i).distanceTo(position(t,x))<.00005);
  }
  const ray=new T.Raycaster();
  let grip=0,arch=0;
  for(const side of [-1,1]){
    for(let i=0;i<80;i++){
      const t=(i+.457)*2.5;
      absolute(t,side*2.697,grade(t)+.951,ray.ray.origin);
      tangentAt(S+side*2.697,ray.ray.direction).multiplyScalar(side);
      const hit=ray.intersectObject(bow,false)[0];
      assert.ok(hit,'Grip absent at '+t);
      grip=Math.max(grip,Math.abs(toSHZ(hit.point).x-S-side*2.82));
    }
    for(let i=0;i<40;i++){
      const t=46+(i+.5)*2.7,h=ribHeight(t)+.298,x=side*ribOffset(h);
      absolute(t,x,h+.3,ray.ray.origin);
      upAt(S+x,ray.ray.direction).negate();
      const hit=ray.intersectObject(bow,false)[0];
      assert.ok(hit,'Arch absent at '+t);
      arch=Math.max(arch,Math.abs(hit.distance-.3));
    }
  }
  assert.ok(grip<.0025&&arch<.008,'Reduced profile '+[grip,arch]);
  return {grip,arch};
}

export function geometry(app){
  const bins=Array.from({length:219},()=>[]);
  const vec=new T.Vector3();
  let opening=Infinity,primary=Infinity,n=0;
  const xyz=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const label=new Set(['Ribs, girders and cap rails','Oiled boards','Paving']);
  app.bridge.group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(const attr of Object.values(mesh.geometry.attributes)){
      assert.ok(attr.array.every(Number.isFinite),'Malformed attribute in '+mesh.name);
    }
    const track=label.has(mesh.name);
    triangles(mesh,(a,b,c)=>{
      ++n;
      // Half-space clipping takes the minimum over points and the crossings
      // of each edge with the ends of the canal reservation.
      opening=Math.min(opening,clippedY(a,b,c,-280,-181));
      primary=Math.min(primary,clippedY(a,b,c,-253,-211));
      // A conservative envelope around every triangle. Keep even small
      // fittings outside a 5.58 m × 2.23 m circulation prism.
      if(Math.max(a.z,b.z,c.z)>Z(199.5)&&Math.min(a.z,b.z,c.z)<Z(.5)){
        toSHZ(a,xyz[0]);toSHZ(b,xyz[1]);toSHZ(c,xyz[2]);
        let x0=Infinity,x1=-Infinity,h0=Infinity,h1=-Infinity;
        for(const p of xyz){
          const q=p.x-S,dy=p.y-grade(station(p.z));
          x0=Math.min(x0,q);x1=Math.max(x1,q);
          h0=Math.min(h0,dy);h1=Math.max(h1,dy);
        }
        if(x0<2.79&&x1>-2.79&&h0<2.26&&h1>.025&&occupiesPrism(xyz)){
          assert.fail('Encroachment by '+mesh.name+' near '+[x0,x1,a.z,h0,h1]);
        }
      }
      if(track){
        const first=Math.max(0,Math.floor(station(Math.max(a.z,b.z,c.z))));
        const last=Math.min(bins.length-1,Math.floor(station(Math.min(a.z,b.z,c.z))));
        const triangle=new T.Triangle(a.clone(),b.clone(),c.clone());
        for(let i=first;i<=last;i++)bins[i].push(triangle);
      }
    });
  });
  assert.ok(opening>=3.75,'Underside below ferry envelope '+opening);
  let heightError=0,lateralError=0,count=0;
  const ray=new T.Ray();
  function support(x,t){
    const h=t<200?ground(t,x):landingHeight(app.land.height,t,x);
    const p=absolute(t,x,h);
    const up=upAt(S+x);
    ray.origin.copy(p).addScaledVector(up,.018);ray.direction.copy(up).negate();
    let best=Infinity;
    for(const f of bins[Math.floor(t)]){
      if(ray.intersectTriangle(f.a,f.b,f.c,true,vec)){
        const error=p.distanceTo(vec);
        if(error<best)best=error;
      }
    }
    const access=app.access.floor(S+x,Z(t),h);
    assert.ok(access&&Math.abs(access.h-h)<.00001,'Missing support '+[x,t]);
    assert.ok(best<.0049,'Surface error '+[x,t,best]);
    heightError=Math.max(heightError,best);
    count++;
  }
  for(let i=0;i<858;i++){
    const t=(i+.373)*200/858;
    for(const x of [-2.57,-1.641,-.739,-.022,.381,1.456,2.577])support(x,t);
  }
  for(const marker of [0,46,154,200]){
    for(const delta of [-.053,-.013,.013,.053]){
      const t=marker+delta;
      if(t>0&&t<200)support(.527,t);
    }
  }
  for(let i=0;i<87;i++){
    const t=200+18*((i+.21)/87);
    for(const q of [-.25,-.1,0,.34])support(apronWidth(t)*q+.001,t);
  }
  // Approach both handrails from inside, sampling between every pair
  // of uprights. Include a rolled joint in every eighth metre.
  let rails=0,maxRailError=0;
  for(const side of [-1,1])for(let i=0;i<1595;i++){
    const t=.375+i/8;
    for(const [elevation,edge] of [[.951,2.82],[1.196,2.839]]){
      absolute(t,side*2.697,grade(t)+elevation,ray.origin);
      tangentAt(S+side*2.697,ray.direction).multiplyScalar(side);
      let nearest=Infinity,x=0;
      for(const face of bins[Math.floor(t)]){
        if(ray.intersectTriangle(face.a,face.b,face.c,false,vec)){
          const d=vec.distanceToSquared(ray.origin);
          if(d<nearest){nearest=d;x=Math.abs(toSHZ(vec).x-S)}
        }
      }
      const diff=Math.abs(x-edge);
      assert.ok(diff<.00455,'Break in cap or handrail '+[t,x,edge]);
      maxRailError=Math.max(maxRailError,diff);
      rails++;
    }
  }
  // Across each bay the loaded grip may not kink away from the centreline.
  let steep=0,step=0;
  for(let i=1;i<20000;i++){
    const t=i*.01;
    const slope=(ground(t+.01)-ground(t))/.01;
    steep=Math.max(steep,Math.abs(slope));
    step=Math.max(step,Math.abs(ground(t-.01)+ground(t+.01)-2*ground(t)));
    const q=toSHZ(position(t,0));
    lateralError=Math.max(lateralError,Math.abs(q.x-S));
  }
  assert.ok(steep<.083&&step<.000018&&lateralError<1e-7);
  return {triangles:n,opening,primary,probes:count,heightError,rails,maxRailError,steep,step,lateralError,cables:cableCheck(app.bridge.group),distant:distantProfile(app.bridge.group)};
}

