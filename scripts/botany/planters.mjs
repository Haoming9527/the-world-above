// Check actual quantized surfaces. Join tests are independent of exposure,
// while the sightline below measures the layers available to the renderer.
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {HOME} from '../../src/base/space.js';
import {Player} from '../../src/controls/physics.js';
import {defaultFov} from '../../src/controls/walk.js';

const origin = new T.Vector3(), direction = new T.Vector3();
const ray = new T.Ray(origin,direction);
const identity = new T.Matrix4();
const mm = n=>(n*1000).toFixed(2);
const radius = p=>Math.hypot(p.x,p.z);

// Use the interior chart boundaries, before the atlas gutters. The
// ornamental shoulder follows the same UV chart as the red clay body.
function chart(u,v){
  const x=u*2816,y=v*2048;
  if(y<1024)return 'leaf';
  if(y>=1792)return 'clay';
  if(x<672)return 'pot';
  if(x<768)return y<1168?'root':'grit';
  return y<1408?'bark':'soil';
}

function components(index,weld){
  const parent=new Map(),sets=new Map();
  if(weld){
    // Separate normals and UV seams duplicate the same quantized position.
    // Join the closing caps to their walls before classifying the saucer.
    const shared=new Map();
    for(const i of new Set(index)){
      const key=[weld.getX(i),weld.getY(i),weld.getZ(i)].join();
      if(shared.has(key))parent.set(i,shared.get(key));
      else shared.set(key,i);
    }
  }
  function id(k){
    if(!parent.has(k))parent.set(k,k);
    if(parent.get(k)!==k)parent.set(k,id(parent.get(k)));
    return parent.get(k);
  }
  for(let i=0;i<index.length;i+=3){
    const key=id(index[i]);
    parent.set(id(index[i+1]),key);
    parent.set(id(index[i+2]),key);
  }
  for(const i of index){
    const root=id(i);
    if(!sets.has(root))sets.set(root,[]);
    sets.get(root).push(i);
  }
  return [...sets.values()];
}

// Every open edge of each individual chip must lie below the compost.
// A single centre intersection could still leave a visible hole on a slope.
function checkEdges(indices,point,bed){
  const edges=new Map();
  for(let i=0;i<indices.length;i+=3){
    for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3];
      const key=Math.min(a,b)*65536+Math.max(a,b);
      if(edges.has(key))edges.delete(key);
      else edges.set(key,[point(a),point(b)]);
    }
  }
  let buried=Infinity;
  for(const [a,b] of edges.values())for(let j=0;j<9;j++){
    ray.set(origin.lerpVectors(a,b,j/9),direction.set(0,1,0));
    const hit=bed.raycastFirst(ray,T.DoubleSide);
    assert(hit,'exposed chip edge');
    buried=Math.min(buried,hit.distance);
  }
  return {count:edges.size,buried};
}

function inspect(name,g){
  const {position,uv,garden}=g.attributes;
  const point = i=>new T.Vector3().fromBufferAttribute(position,i);
  const groups = {};
  const pot=name==='pachira'?'clay':'pot';
  for(let i=0;i<g.index.count;i+=3){
    const t=Array.from(g.index.array.subarray(i,i+3));
    const tags=t.map(j=>chart(uv.getX(j),uv.getY(j)));
    assert(tags.every(a=>a===tags[0]),'chart crossing in '+name);
    const tag=tags[0];
    if(tag==='leaf')continue;
    if(tag!=='bark')for(const j of t){
      assert(garden.getX(j)===0&&garden.getY(j)===0&&garden.getZ(j)===0,
        'rigid surface assigned to wind or transmission');
    }
    (groups[tag]??=[]).push(...t);
  }
  // Separate the saucer from the foot by their actual mesh connectivity.
  if(pot==='clay'){
    assert(groups.bark?.length&&groups.root?.length,'missing roots or trunk');
    const parts=components(groups.clay,position);
    assert.equal(parts.length,2,'vessel and saucer');
    groups.tray=parts.find(t=>t.some(i=>position.getY(i)===0));
    groups.clay=parts.find(t=>t!==groups.tray);
    assert(groups.tray,'missing saucer ground contact');
  }
  function mesh(indices){
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',position);
    geom.setIndex(indices);
    return geom;
  }
  function tree(indices){return new MeshBVH(mesh(indices))}
  const wall=tree(groups[pot]),bed=tree(groups.soil);
  const bowl=Array.from(new Set(groups[pot]),point);
  const top=Math.max(...bowl.map(p=>p.y));
  const foot=Math.min(...bowl.map(p=>p.y));
  const belly=Math.max(...bowl.map(radius));
  const bearing=bowl.filter(p=>p.y===foot);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    assert(bearing.some(p=>sx*p.x>0&&sz*p.z>0),'unbalanced bearing');
  }
  if(groups.tray){
    const tray=tree(groups.tray);
    for(const p of bearing){
      ray.set(p.clone().setY(foot+.001),direction.set(0,-1,0));
      const h=tray.raycastFirst(ray,T.DoubleSide);
      assert(h&&Math.abs(h.point.y-foot)<=1/16384,'saucer bearing');
    }
  }else assert.equal(foot,0);
  // The outer contour of the compost must remain buried in the inner
  // wall all the way round. Sample both the corners and their chords.
  const soil=Array.from(new Set(groups.soil),point);
  const r=Math.max(...soil.map(radius));
  const rim=soil.filter(p=>radius(p)>r-.001)
    .sort((a,b)=>Math.atan2(a.z,a.x)-Math.atan2(b.z,b.x));
  let inside=Infinity,outside=Infinity,recess=Infinity;
  for(let i=0;i<rim.length;i++)for(let j=0;j<8;j++){
    const p=rim[i].clone().lerp(rim[(i+1)%rim.length],j/8);
    ray.set(origin.set(0,p.y,0),direction.set(p.x,0,p.z).normalize());
    const hits=wall.raycast(ray,T.DoubleSide).map(h=>h.distance).sort((a,b)=>a-b);
    assert(hits.length>=2,'uncovered line through wall '+name);
    inside=Math.min(inside,radius(p)-hits[0]);
    outside=Math.min(outside,hits.at(-1)-radius(p));
    // Runout makes the highest point of the opposite lip an unreliable
    // measure. Recover the actual crest along this direction to <0.05 mm.
    let lo=p.y,hi=top+.001;
    for(let k=0;k<11;k++){
      ray.origin.y=(lo+hi)/2;
      if(wall.raycastFirst(ray,T.DoubleSide))lo=ray.origin.y;
      else hi=ray.origin.y;
    }
    recess=Math.min(recess,lo-p.y);
  }
  assert(inside>0&&outside>0&&recess>0,'soil containment');
  const grit=components(groups.grit);
  const {count,buried}=checkEdges(groups.grit,point,bed);
  const loose=grit.filter(t=>!bed.intersectsGeometry(mesh(t),identity));
  console.log(name,'top',mm(top),'mm, radius',mm(belly),'mm, wall margins',
              mm(inside),mm(outside),'mm, least recess at wall',mm(recess),
              'mm, fragments',grit.length,'detached',loose.length,
              'open edges',count,'covered by ≥',mm(buried),'mm at samples');
  assert(count>0&&grit.length>0&&!loose.length,'loose surface fragments');
  assert(!wall.intersectsGeometry(mesh(groups.grit),identity),'chip through pot');
  if(groups.root){
    const bark=tree(groups.bark);
    const roots=components(groups.root);
    // A mere intersection cannot rule out an open ring protruding
    // through a junction. From inside a closed stem the first wall
    // in each tested direction must be an exit.
    function exits(body,p){
      return [[1,0,0],[-1,.13,0],[-.3,.3,1],[.5,-.02,-1]].every(dir=>{
        ray.set(p,direction.set(...dir).normalize());
        const hit=body.raycastFirst(ray,T.DoubleSide,.00008);
        return hit&&hit.face.normal.dot(direction)>0;
      });
    }
    const linked=new Set();
    for(const t of roots){
      assert(bed.intersectsGeometry(mesh(t),identity),'root above soil');
      const branches=tree(roots.filter(other=>other!==t).flat());
      const start=Math.min(...t.map(i=>uv.getY(i)));
      for(const i of new Set(t))if(uv.getY(i)===start){
        assert(exits(bark,point(i))||exits(branches,point(i)),'open root junction');
      }
      const end=Math.max(...t.map(i=>uv.getY(i)));
      for(const i of new Set(t))if(uv.getY(i)===end){
        ray.set(point(i),direction.set(0,1,0));
        assert(bed.raycastFirst(ray,T.DoubleSide),'exposed root end');
      }
      if(bark.intersectsGeometry(mesh(t),identity))linked.add(t);
    }
    const direct=linked.size;
    for(const t of linked){
      const branch=tree(t);
      for(const s of roots)if(!linked.has(s)&&branch.intersectsGeometry(mesh(s),identity))linked.add(s);
    }
    console.log('Roots at the trunk',direct,'side branches',linked.size-direct,'soil intersections',roots.length);
    assert(roots.length>0&&linked.size===roots.length,'missing root connection');
  }
}

function sightline(tree,width,height,aspect){
  // Reset the actual player and lens. Camera aspect follows the CSS
  // viewport, while the ray grid covers pixels in the output canvas.
  const {camera}=new Player(new T.PerspectiveCamera(defaultFov(aspect),aspect));
  camera.position.sub(new T.Vector3(-2.824,HOME,-2.775));
  camera.updateMatrixWorld();
  // Project the planting into the view and include the adjacent surfaces.
  const bounds=new T.Box2(),p=new T.Vector3(),q=new T.Vector2();
  const {position,uv}=tree.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const tag=chart(uv.getX(i),uv.getY(i));
    if(tag!=='soil'&&tag!=='grit'&&tag!=='root')continue;
    p.fromBufferAttribute(position,i).project(camera);
    bounds.expandByPoint(q.set((1+p.x)*width/2,(1-p.y)*height/2));
  }
  bounds.expandByScalar(2);
  const {min,max}=bounds;
  const area={};
  let joined=0;
  const step=.25;
  for(let x=Math.max(0,Math.floor(min.x));x<Math.min(max.x,width);x+=step){
    let last='',passing=false,visible=0,crossed=false;
    for(let y=Math.max(0,Math.floor(min.y));y<Math.min(max.y,height);y+=step){
      direction.set((2*x+step)/width-1,1-(2*y+step)/height,.5)
        .unproject(camera).sub(camera.position).normalize();
      const hit=tree.raycastFirst(ray.set(camera.position,direction),T.DoubleSide);
      if(!hit){last='';passing=false;visible=0;continue}
      const tag=chart(hit.uv.x,hit.uv.y);
      area[tag]=(area[tag]||0)+step*step;
      if(tag==='soil'||tag==='grit'){
        if(last==='bark'||last==='root')passing=true;
        if(passing)visible+=step;
      }else{
        if(tag==='clay'&&visible>=1)crossed=true;
        passing=false;
        visible=0;
      }
      last=tag;
    }
    if(crossed)joined+=step;
  }
  console.log('Wake',width+'×'+height,'projected soil',area.soil,'px², fragments',area.grit||0,
              'px², trunk to soil to rim with ≥1 px of fill',joined,'px across');
  assert(area.soil>0&&area.root>0&&joined>0,'front lip hides root collar');
}

export function checkPlanters(collection){
  const a=collection.get('pachira').geometry,b=collection.get('heart').geometry;
  inspect('pachira',a);
  inspect('heart',b);
  const tree=new MeshBVH(a,{indirect:true});
  sightline(tree,1920,1080,1920/1080);
  sightline(tree,499,1080,390/844);
}
