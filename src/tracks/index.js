import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh, Matrix4,
  Frustum, DoubleSide } from 'three';
import { clamp } from '../base/space.js';
import { Stream } from './mesh.js';
import { makePortals, installTrackCuts, cutBarriers } from './cuts.js';
import { makeCourse } from './course.js';
import { registerPiers } from './structure.js';
import { appendPage, detailBuilder, pageName, sizeOf } from './pages.js';
import { finishes } from './finish.js';
import { tiePool } from './hardware.js';
import { boreWindow, boreExposure } from './sight.js';
import { contactAccess } from './contact.js';

export {cutGLSL,skirtGLSL,makePortals,installTrackCuts} from './cuts.js';

const qualityBands=[[45,218],[72,366],[112,628],[164,888]];
const cacheBudget=[12,20,38,57];

function farGroup(app,group,batch,mat,stream){
  stream.reset();
  for(const page of batch){
    page.origin=stream.length;
    appendPage(stream,page,0);
    page.size=stream.length-page.origin;
  }
  const geo=stream.geometry(pageName(batch[0],0)),mesh=new Mesh(geo,mat);
  mesh.name=geo.name;mesh.matrixAutoUpdate=false;
  const full=geo.index.array;
  if(app.shadows) {
    // A static lightweight copy in the municipal solar pass continues to
    // cover the same bearings when a finer page replaces its visible part.
    const shade=new BufferGeometry();
    shade.setAttribute('position',geo.attributes.position);
    shade.setIndex(geo.index);
    shade.boundingSphere=geo.boundingSphere;
    const caster=new Mesh(shade,mat);
    caster.matrixAutoUpdate=false;
    app.shadows.add(caster,{side:DoubleSide});
  }
  geo.setIndex(new BufferAttribute(full.slice(),1).setUsage(DynamicDrawUsage));
  geo.setDrawRange(0,full.length);
  group.add(mesh);
  const layer={batch,mesh,full,dirty:false,bytes:sizeOf(geo)+full.byteLength};
  for(const page of batch)page.layer=layer;
  return layer;
}
function selectFar(layer){
  const {mesh,batch,full}=layer,g=mesh.geometry,index=g.index;
  let count=0;
  for(const page of batch){
    if(page.current)continue;
    index.array.set(full.subarray(page.origin,page.origin+page.size),count);
    count+=page.size;
  }
  if(count) {
    index.clearUpdateRanges();index.addUpdateRange(0,count);index.needsUpdate=true;
  }
  g.setDrawRange(0,count);mesh.visible=!!count;layer.dirty=false;
}
function distance(page,eye){
  const dx=eye.x-page.left.x,dy=eye.y-page.left.y,dz=eye.z-page.left.z;
  const line=page.slope;
  const f=clamp((dx*line.x+dy*line.y+dz*line.z)*page.inverse,0,1);
  const a=dx-line.x*f,b=dy-line.y*f,c=dz-line.z*f;
  return Math.sqrt(a*a+b*b+c*c)-6;
}

export async function createTracks(app,railtime) {
  const started=performance.now();
  const group=new Group();group.name='Aster · public guideways';
  const {network,survey}=app.land;
  const portals=makePortals(railtime,network.rim.tunnels,survey.height);
  cutBarriers(app.barriers,portals);
  const courses=Object.values(railtime.lines).map(line=>makeCourse(line,portals,survey.height));
  const contact=contactAccess(courses);
  installTrackCuts(app,portals,contact);
  const pages=courses.flatMap(c=>c.pages);
  const paint=finishes(app,railtime);
  const inside=boreWindow(portals);
  const {materials}=paint,layers=[];
  const stats={spans:0,feet:0,pages:pages.length,farBytes:0,cachedBytes:0,visible:[0,0,0],
    constructionMs:0,triangles:0,draws:0,queued:0,lastBuildMs:0,enclosed:false,inBore:0};
  let quality=app.settings.tier;
  let master=new Stream(12288);
  for(const course of courses) {
    registerPiers(app.barriers,course);
    stats.spans+=course.piers.length;
    for(const p of course.piers)stats.feet+=p.support.length+p.struts.length;
    for(const page of course.pages) {
      page.left=course.line.point(page.a);
      page.slope=course.line.point(page.b).sub(page.left);
      page.inverse=1/page.slope.lengthSq();
    }
    for(let i=0;i<course.pages.length;i+=12){
      const layer=farGroup(app,group,course.pages.slice(i,i+12),materials[0],master);
      stats.farBytes+=layer.bytes;
      layers.push(layer);
    }
  }
  master=null;
  const ties=tiePool(group,materials,quality);
  // Include non-instanced detail variants in the application's compileAsync
  // traversal. Invisible references share the first road mesh's buffers.
  for(const tier of [1,2]){
    const warm=new Mesh(layers[0].mesh.geometry,materials[tier]);
    warm.name='Guideway • shader preparation';warm.visible=false;
    warm.matrixAutoUpdate=false;
    group.add(warm);
  }
  const prepare=detailBuilder();
  let pending=null;
  const cache=new Set(),near=[],frustum=new Frustum(),vp=new Matrix4();
  const fasten=(page,tier,g=null)=>{
    const previous=page.cache[page.current];
    if(previous)group.remove(previous.mesh);
    if(!tier||!page.current)page.layer.dirty=true;
    if(tier) {
      let stock=page.cache[tier];
      if(!stock){
        if(!g)throw Error('Missing detail geometry');
        const mesh=new Mesh(g,materials[tier]);
        mesh.matrixAutoUpdate=false;mesh.name=g.name;
        stock=page.cache[tier]={mesh,page,tier,bytes:sizeOf(g)};
        stats.cachedBytes+=stock.bytes;
      }
      cache.delete(stock);cache.add(stock);
      // The room mask assigns the tunnel layer to this group at startup.
      // Three.js does not inherit layer bits when a streamed child joins.
      stock.mesh.layers.mask=group.layers.mask;
      group.add(stock.mesh);
    }
    page.current=tier;
  };
  function trim(){
    const budget=cacheBudget[quality]*1048576;
    if(stats.cachedBytes<=budget)return;
    for(const stock of cache){
      if(stock.page.current===stock.tier)continue;
      stats.cachedBytes-=stock.bytes;
      stock.mesh.geometry.dispose();
      stock.page.cache[stock.tier]=null;
      cache.delete(stock);
      if(stats.cachedBytes<=budget)break;
    }
  }
  const update=(camera,immediate=false)=>{
    camera.updateWorldMatrix(true,false);
    const eye=camera.position;
    contact.update(eye);
    const scale=camera.isPerspectiveCamera?clamp(camera.projectionMatrix.elements[5]*.556,.74,1.68):1;
    const limit=qualityBands[quality],close=limit[0]*scale,far=limit[1]*scale;
    near.length=0;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);
    for(const p of pages){
      const cheap=p.center.distanceToSquared(eye);
      if(cheap>(far*1.12+81)**2&&!p.current){p.wanted=0;continue;}
      const d=p.distance=distance(p,eye);
      const want=d<close*(p.current===2?1.18:1)?2:
        d<far*(p.current?1.1:1)?1:0;
      p.wanted=want;
      if(want)near.push(p);
      else if(p.current)fasten(p,0);
    }
    near.sort((a,b)=>a.distance-b.distance);
    const observer=paint.update(camera,near[0]);
    const closeToRim=near[0]?.course.line.closed&&near[0].distance<12;
    stats.inBore=closeToRim?boreExposure(portals,observer):0;
    const window=closeToRim&&inside(eye,observer.z);
    stats.enclosed=!!window;
    const begin=performance.now();
    const forced=immediate||app.settings.freeze;
    const deadline=forced?Infinity:begin+[.88,1.09,1.32,1.61][quality];
    const priority=Math.min(36,close*.41);
    if(pending&&pending.page.wanted!==pending.tier)pending=null;
    let jobs=0,queue=0;
    for(const page of near) {
      if(window&&(!page.course.line.closed||page.a>window.end||page.b<window.start)){
        if(page.current)fasten(page,0);
        if(pending?.page===page)pending=null;
        continue;
      }
      if(page.wanted!==page.current){
        const tier=page.wanted,urgent=forced||page.distance<priority;
        if(page.cache[tier])fasten(page,tier);
        else if(!urgent&&((pending&&pending.page!==page)||performance.now()>=deadline))queue++;
        else {
          if(pending?.page!==page)pending=prepare(page,tier);
          jobs++;
          const next=pending.advance(urgent?Infinity:deadline);
          if(next){
            pending=null;
            fasten(page,tier,next);
          }else queue++;
        }
      }
      if(page.current)page.cache[page.current].mesh.castShadow=page.distance<38;
    }
    trim();
    stats.queued=queue;
    stats.lastBuildMs=jobs?performance.now()-begin:0;
    stats.visible.fill(0);
    stats.triangles=ties.update(camera,near,scale);
    stats.draws=Number(ties.levels[0].visible)+Number(ties.levels[1].visible);
    for(const layer of layers){
      if(layer.dirty)selectFar(layer);
      const g=layer.mesh.geometry;
      layer.mesh.visible=g.drawRange.count>0&&(!window||(
        layer.batch[0].course.line.closed&&layer.batch[0].a<=window.end&&layer.batch.at(-1).b>=window.start));
      if(!layer.mesh.visible||!frustum.intersectsSphere(g.boundingSphere))continue;
      stats.triangles+=g.drawRange.count/3;stats.draws++;
      stats.visible[0]++;
    }
    for(const page of near){
      if(!page.current)continue;
      const g=page.cache[page.current].mesh.geometry;
      if(!frustum.intersectsSphere(g.boundingSphere))continue;
      stats.triangles+=g.index.count/3;stats.draws++;stats.visible[page.current]++;
    }
    return stats;
  };
  stats.constructionMs=performance.now()-started;
  const setQuality=n=>{quality=clamp(n|0,0,3);ties.setQuality(quality);};
  return {group,update,setQuality,stats,boreAt:portals.boreAt,shade:portals.shade};
}
