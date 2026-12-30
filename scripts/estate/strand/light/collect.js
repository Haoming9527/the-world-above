import {BoxGeometry,Color,Matrix4,Quaternion,Vector3} from 'three';
import {toXYZ} from '../../../../src/base/space.js';
import {envelope} from '../../../../src/land/estate/yards/course.js';
import {edge} from '../../../../src/land/estate/yards/edge.js';
import {shelterWork} from '../../../../src/land/estate/yards/shelter.js';
import {cutting} from '../../../../src/land/estate/yards/strand/scarp.js';
import {reach,bankSite} from '../../../../src/land/estate/yards/strand/boundary.js';

import {serviceParts} from '../../../../src/peninsula/boxes.js';
import {streetAt} from '../../../../src/ways/survey.js';
import {pathDistance} from '../../../../src/land/estate/yards/strand/plan.js';

// Accumulate reflected daylight from the same lease, paving and
// revetment outlines as the scene, in metres along the curved surface.
// These are dry linear means. Tight lines of mortar remain in the
// interactive shaders and are not stamped into the irradiance.
const limestone=new Color(.526,.472,.391),granite=new Color(.248,.245,.225);
const brick=new Color(.398,.222,.143),earth=new Color(.314,.257,.166);
const bed=new Color(.079,.089,.039),riprap=new Color(.155,.161,.121);
const foot=new Color(.222,.173,.113),stone=new Color(.257,.226,.178);
const road=new Color(.106,.101,.088);
export function reflectance(app){
  const {riverFront,parcel}=app.land.city;
  const {frontages}=parcel;
  const tones=frontages?.albedo.map(v=>new Color().fromArray(v));
  const streets=app.ways.roads.map;
  const rectangles=new Map();
  for(const p of riverFront.plan.surface){
    if(p.kind>5)continue;
    const w=(Math.abs(p.c)*p.w+Math.abs(p.si)*p.d)*.5;
    const d=(Math.abs(p.si)*p.w+Math.abs(p.c)*p.d)*.5;
    for(let i=Math.floor((p.s-w)/8);i<=(p.s+w)/8;i++)
      for(let j=Math.floor((p.z-d)/8);j<=(p.z+d)/8;j++){
        const id=i+1024*j;
        if(!rectangles.has(id))rectangles.set(id,[]);
        rectangles.get(id).push(p);
      }
  }
  return (s,z,fallback)=>{
    const highway=streetAt(streets,s,z);
    if(highway===1||highway===2)return road;
    const bin=rectangles.get(Math.floor(s/8)+Math.floor(z/8)*1024);
    if(bin){
      let mask=0;
      for(const p of bin)if(pathDistance(p,s,z)<0)mask|=1<<(p.kind*2);
      if(mask&(1<<2))return limestone;
      if(mask&(1<<4))return brick;
      if(mask&(1<<6))return granite;
      if(mask&(1<<5))return earth;
      if(mask&(1<<7))return riprap;
      if(mask)return bed;
    }
    if(highway>=0)return highway===0||highway===6?foot:stone;
    const code=frontages?.at(s,z)??-1;
    return code<0?fallback:tones[code];
  };
}

// The offline browser records the exact plot trimmings before their
// arrays are compacted by distance. The low, clipped hedge body follows
// the same geometry as the public elevation. Wires and sprigs are omitted.
function gardens(app,meshPart){
  const grid=globalThis.northPlots;
  if(!grid)throw Error('Missing plot register');
  const {survey}=app.land;
  const mesh={geometry:new BoxGeometry(),material:{isMeshStandardMaterial:true,
    userData:{},color:new Color()},matrixWorld:new Matrix4(),userData:{},isMesh:true};
  const q=new Quaternion(),t=new Vector3(),scale=new Vector3();
  const {north,south,west,east}=bankSite;
  for(let id=0;id<grid.count;id++){
    const [s,z]=grid.fields.subarray(id*8,id*8+2);
    if(s<west-20||s>east+20||z<north-20||z>south+20)continue;
    const site=envelope(grid,id,survey);
    const build=site.kind<8?edge:shelterWork;
    const page=build(site,survey,0)[0];
    for(let j=0;j<(page?.length??0);j+=16){
      mesh.matrixWorld.compose(t.fromArray(page,j),q.fromArray(page,j+4),scale.fromArray(page,j+8));
      mesh.material.color.fromArray(page,j+12);
      meshPart(mesh);
    }
  }
  mesh.geometry.dispose();
}

function groundPoints({height},divisor){
  const {width,height:rows,u,v}=reach;
  const w=Math.ceil(width/divisor),h=Math.ceil(rows/divisor);
  const points=new Float32Array(w*h*6);
  const along=new Vector3(),cross=new Vector3(),a=new Vector3(),b=new Vector3();
  function level(s,z){return Math.max(-2.5,height(s,z))}
  const point=(s,z,out)=>toXYZ(s,level(s,z),z,out);
  let maximum=0;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const [s,z]=cutting(u+i*reach.step*divisor,v+j*reach.step*divisor);
    // The solver uses the one metre triangular survey. Account for its
    // diagonal where the run-time bilinear mesh is more finely divided.
    const x=Math.floor(s),y=Math.floor(z),ds=s-x,dz=z-y;
    const low=level(x,y),high=level(x+1,y+1);
    const prior=level(x+1,y),next=level(x,y+1);
    const facet=ds+dz<1?low+ds*(prior-low)+dz*(next-low):
      high+(1-ds)*(next-high)+(1-dz)*(prior-high);
    const real=level(s,z),alt=Math.max(real,facet)+.011;
    maximum=Math.max(maximum,alt-real);
    along.subVectors(point(s+.33,z,a),point(s-.33,z,b));
    cross.subVectors(point(s,z+.33,a),point(s,z-.33,b));
    const k=(i+j*w)*6;
    toXYZ(s,alt,z,a).toArray(points,k);
    cross.cross(along).normalize().toArray(points,k+3);
  }
  return {points,layout:[{name:'strand',first:0,count:w*h,w,h,maximum}]};
}

export function strand(app,divisor){
  return {
    surface:reflectance(app),bounds:bankSite,centre:toXYZ(285,7,-395),
    receivers:{hit(){},finalize:()=>groundPoints(app.land.survey,divisor)},
    add({ingest,group,meshPart}){
      ingest('Guideway',app.tracks.group);
      ingest('Viaduct walk',app.land.city.service.group);
      const shops=app.scene.getObjectByName('North strand · porches and shops');
      if(!shops)throw Error('Missing strand shelters');
      ingest('Shops',shops);
      const kit=globalThis.filterHouse;
      if(!kit?.parts)throw Error('Missing filter housing');
      ingest('Reservoir',kit.group);
      const parts=[],items=serviceParts(kit);
      const matrices=new Float32Array(items.reduce((n,p)=>n+p.matrices.length,0));
      for(const {mesh,matrices:batch,...item} of items){
        parts.push({...item,name:mesh.name,lamp:!!mesh.material.userData.lantern});
        matrices.set(batch,16*item.first);
      }
      globalThis.penHouses={parts,matrices};
      group('Boundary walls',()=>gardens(app,meshPart));
    }
  };
}
