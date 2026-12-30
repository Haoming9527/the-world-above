// Snapshot the static, metrically bent parts of the live application. All
// buffers are local to this offline browser and never ship with the site.
import { BoxGeometry, Color, Matrix4, Vector3 } from 'three';
import { aperture } from '../../src/base/day.js';
import { toXYZ, toSHZ } from '../../src/base/space.js';
import { Frame } from '../../src/quay/works.js';
import { civicPlan } from '../../src/civic/place.js';
import { surfaceCatalog } from '../../src/surfaces/catalog.js';
import { fieldCatalog } from '../../src/fieldmats/catalog.js';
import { estate } from '../../src/land/estate/plans.js';
import { beds,air } from '../../src/peninsula/layout.js';
import { receivers } from './receivers.js';
import { windowEmission } from './windows.js';

const peninsula={west:-328,east:276,north:-271,south:259};
const zero=new Color(0),tone=new Color(),tint=new Color(),shade=new Color();
const u=new Vector3(),v=new Vector3(),w=new Vector3(),tmp=new Vector3();
const W=new Matrix4(),I=new Matrix4();
const black=new Color(0),leaf=new Color(),bark=new Color(.13,.086,.061);
const packed=new Float32Array(9);

function photographs(surface) {
  // Average measured opacity within each thin leaf. Shrink its proxy
  // triangle about the centroid to retain that projected area on average.
  const source=surface.image;
  const canvas=document.createElement('canvas'),width=source.width,height=source.height;
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0);
  const rgba=ctx.getImageData(0,0,width,height).data;
  const linear=Float32Array.from({length:256},(_,i)=>{
    const x=i/255;return x>.04045?((x+.055)/1.055)**2.4:x/12.92;
  });
  const samples=[[.333,.333],[.797,.102],[.101,.8],[.105,.095],[.489,.034],[.04,.464],[.459,.513]];
  return function material(uv,i,j,k){
    const x=uv.getX(i),y=uv.getY(i);
    const a=uv.getX(j)-x,b=uv.getY(j)-y,c=uv.getX(k)-x,d=uv.getY(k)-y;
    let count=0,r=0,g=0,bl=0;
    for(const [s,t] of samples){
      const col=(x+s*a+t*c)*width|0,row=(y+s*b+t*d)*height|0;
      const p=4*(col+width*row);
      if(!rgba[p+3]||rgba[p+3]<95)continue;
      count++;r+=linear[rgba[p]];g+=linear[rgba[p+1]];bl+=linear[rgba[p+2]];
    }
    if(!count)return 0;
    leaf.setRGB(r/count,g/count,bl/count);
    return Math.sqrt(.77*count/samples.length);
  };
}

export function collect(app,divisor=1,square=false,site=null){
  const {west,east,north,south}=site?.bounds??peninsula;
  const {camera,land,settings}=app;
  const {survey}=land;
  const sample=site?.receivers??receivers(app,divisor,square);
  const windows=windowEmission(app);
  const groups={},plants={};
  const atlas=new Map();
  let count=0,lights=0,bad=0,energy=0;
  let buffer=new Float32Array(15*2000000);
  const inside=(p,extra=0)=>p.x>=west-extra&&p.x<=east+extra&&p.z>=north-extra&&p.z<=south+extra&&p.y<135;
  function triangle(a,b,c,albedo,emitter,probe=false){
    if(!(inside(a)||inside(b)||inside(c)))return;
    if(buffer.length<count+15){
      const copy=new Float32Array(Math.floor(buffer.length*1.45));copy.set(buffer);buffer=copy;
    }
    a.toArray(packed,0);b.toArray(packed,3);c.toArray(packed,6);
    if(!Number.isFinite(packed[0]+packed[1]+packed[2]+packed[3]+packed[4]+packed[5]+packed[6]+packed[7]+packed[8])){
      bad++;return;
    }
    if(probe)sample.hit(packed);
    buffer.set(packed,count);
    buffer[count+9]=Math.max(0,Math.min(.925,albedo.r));
    buffer[count+10]=Math.max(0,Math.min(.925,albedo.g));
    buffer[count+11]=Math.max(0,Math.min(.925,albedo.b));
    emitter.toArray(buffer,count+12);
    if(!Number.isFinite(albedo.r+albedo.g+albedo.b+emitter.r+emitter.g+emitter.b))bad++;
    if(emitter.r+emitter.g+emitter.b>1e-7){
      const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,dx=c.x-a.x,dy=c.y-a.y,dz=c.z-a.z;
      const area=.5*Math.hypot(y*dz-z*dy,z*dx-x*dz,x*dy-y*dx);
      const power=area*(.2126*emitter.r+.7152*emitter.g+.0722*emitter.b);
      if(power>0){
        lights++;energy+=power;
      }
    }
    count+=15;
  }
  const group=(id,fn)=>{
    const first=count/15,prior=lights,old=energy;
    fn();
    groups[id]={first,count:count/15-first,lights:lights-prior,energy:energy-old};
  };

  const source=new Color(),emitter=new Color(),white=new Color(0xffffff);
  const matrix=new Matrix4(),trackCentre=site?.centre??toXYZ(-25,5,-38);
  // fittingReach keeps every matrix in the buffer and only swaps the
  // visible prefix. Trace the complete neighbourhood at every distance.
  const complete=new Set();
  for(const kit of [app.district?.residents?.kit,app.district?.kit]){
    for(const part of kit?.parts??[])complete.add(part.mesh);
  }
  const displays=[];
  function display({matrix,width,height,radiance}){
    if(!matrix?.isMatrix4||!(width>0&&height>0)||radiance.length!==3||
       !radiance.every(v=>Number.isFinite(v)&&v>=0))throw Error('Invalid display emission');
    const area=width*height;
    const dx=width*.5,dy=height*.5;
    // The detailed model is loaded near the viewer. Integrate a single
    // equivalent exit aperture at every case, including distant cases.
    // The 2 mm backing suppresses rearward light like occupied glazing.
    const tint=new Color(.043,.057,.062),glow=new Color().fromArray(radiance);
    const first=count/15;
    for(const z of [0,-.002]){
      const a=new Vector3(-dx,-dy,z).applyMatrix4(matrix);
      const b=new Vector3(dx,-dy,z).applyMatrix4(matrix);
      const c=new Vector3(dx,dy,z).applyMatrix4(matrix);
      const d=new Vector3(-dx,dy,z).applyMatrix4(matrix);
      const signal=z===0?glow:black;
      triangle(a,b,c,tint,signal);triangle(a,c,d,tint,signal);
    }
    if(count/15===first+4){
      displays.push({first,area,radiance,centre:new Vector3().setFromMatrixPosition(matrix).toArray()});
    }
  }
  function meshPart(mesh){
    if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.userData.depthOnly||mesh.userData.peninsulaIgnore)return;
    if(mesh.parent?.isLOD&&mesh.parent.levels[Math.min(1,mesh.parent.levels.length-1)]?.object!==mesh)return;
    const g=mesh.geometry,mat=mesh.material;
    if(!mat||mat.transparent||mat.userData?.peninsulaIgnore||!g.attributes.position)return;
    const {position:p,color:colour,panelFinish:panel,surface,patina}=g.attributes;
    const rail=g.attributes.way&&surface;
    if(rail){
      if(!mesh.visible||mesh.isInstancedMesh)return;
      const b=g.boundingSphere;
      if(b&&b.center.distanceTo(trackCentre)>b.radius+366)return;
    }else if(!mat.isMeshStandardMaterial)return;
    const fixed=globalThis.penIndices?.get(mesh);
    const indexed=fixed??g.index?.array;
    const start=fixed?0:g.drawRange.start,end=fixed?fixed.length:Math.min(start+g.drawRange.count,indexed?.length??p.count);
    const n=mesh.isInstancedMesh?(complete.has(mesh)?mesh.instanceMatrix.count:mesh.count):1;
    // Works batches move the surface tint to instanceColor. Taking the
    // pre-tinted mean as well would darken the same stain twice.
    const finish=mat.userData.surface;
    const native=surfaceCatalog[finish]??fieldCatalog[finish];
    const albedo=(panel&&native?native.albedo:mat.userData.albedo);
    if(albedo)source.fromArray(albedo);else source.copy(mat.color||white);
    if(mat.userData.inhabited)source.setRGB(.046,.067,.082);
    if(mat.emissive){
      const gain=mat.userData.bakePower??mat.emissiveIntensity;
      emitter.copy(mat.emissive).multiplyScalar(gain*(mat.emissiveMap?.17:1));
    }else emitter.copy(black);
    // Charging LEDs cover a minute fraction of the shared cycle atlas.
    // A triangle-wide texture average here would turn each tyre into a lamp.
    if(mat.name==='Tamarind · cycle works')emitter.copy(black);
    const colored=colour&&mat.vertexColors;
    for(let i=0;i<n;i++){
      if(mesh.isInstancedMesh){
        mesh.getMatrixAt(i,I);W.multiplyMatrices(mesh.matrixWorld,I);
        if(!inside(tmp.setFromMatrixPosition(W),84))continue;
      }else W.copy(mesh.matrixWorld);
      let metal=mat.metalnessMap?.29:(mat.metalness||0);
      tint.copy(source);
      if(mesh.instanceColor){
        mesh.getColorAt(i,shade);tint.multiply(shade);
      }
      if(panel)metal=Math.abs(panel.getW(i));
      if(patina)metal=0;
      tint.multiplyScalar(Math.max(.024,1-metal));
      if(mat.userData.inhabited){
        windows.panels(mesh,i,W,radiance=>{
          for(let k=start;k+2<end;k+=3){
            u.fromBufferAttribute(p,indexed[k]).applyMatrix4(W);
            v.fromBufferAttribute(p,indexed[k+1]).applyMatrix4(W);
            w.fromBufferAttribute(p,indexed[k+2]).applyMatrix4(W);
            triangle(u,v,w,tint,radiance);
          }
        });
        continue;
      }
      for(let k=start;k+2<end;k+=3){
        // Match the projected vine opacity in scripts/lido/export.mjs.
        if(mat.userData?.lidoLeaf&&((k*2654435761)>>>0)/2**32>.358)continue;
        const a=indexed?indexed[k]:k,b=indexed?indexed[k+1]:k+1,c=indexed?indexed[k+2]:k+2;
        u.fromBufferAttribute(p,a).applyMatrix4(W);
        v.fromBufferAttribute(p,b).applyMatrix4(W);
        w.fromBufferAttribute(p,c).applyMatrix4(W);
        if(rail){
          const kind=Math.round(surface.getW(a)*255)%32;
          tint.fromBufferAttribute(surface,a).convertSRGBToLinear();
          if([7,8,9,10,13,22,25].includes(kind))tint.multiplyScalar(.17);
          if(kind===14||kind===24)emitter.copy(tint).multiplyScalar(2.15);
          else emitter.copy(black);
        }
        tone.copy(tint);
        if(colored){
          shade.fromBufferAttribute(colour,a).add(leaf.fromBufferAttribute(colour,b))
            .add(leaf.fromBufferAttribute(colour,c)).multiplyScalar(1/3);
          tone.multiply(shade);
          if(mesh.civicTint&&colour.itemSize===4){
            const k=(colour.getW(a)+colour.getW(b)+colour.getW(c))/3;
            tone.multiply(shade.copy(white).lerp(mesh.civicTint,k));
          }
        }
        if(patina){
          const metal=(patina.getY(a)+patina.getY(b)+patina.getY(c))/3;
          tone.multiplyScalar(Math.max(.024,1-metal));
        }
        triangle(u,v,w,tone,emitter,!rail);
      }
    }
  }
  function ingest(name,root){
    if(!root)return;
    root.updateWorldMatrix(true,true);
    const visit=o=>{
      if(omit.has(o)||o.userData?.peninsulaIgnore)return;
      // The Falling Minute has its own animated solve for the travelling
      // head, dropped sphere, warning lights, handle and clock hand. Keep
      // its stationary opal lamps, screens and steel supports here.
      if(o.name==='Minute • Mechanics'||o.name==='Minute • Operator')return;
      if(o.userData?.displaySpill)display(o.userData.displaySpill);
      meshPart(o);
      for(const child of o.children??[])visit(child);
    };
    group(name,()=>visit(root));
  }
  // Build from a fixed camera and lamp state. Leave static geometry in the
  // transport solution even when its frame-specific render visibility is off.
  settings.freeze=true;
  Object.assign(app.time,{hour:22.1,elapsed:12,snap:true});
  toXYZ(-24,2,-60,camera.position);camera.updateMatrixWorld(true);
  if(site)camera.position.copy(site.centre);
  app.rig.set(22.1,12);
  app.quay.light.update(app.quay.well);
  app.tracks.update(camera,true);
  // Render distance can replace high-detail groups with stand-ins. Only
  // trace one representation of a wall, luminaire or floor.
  const omit=new Set([app.ward.cafe?.distant]);
  for(const name of ['archive','workshop','grafts'])omit.add(app.ward.market?.[name]?.distant);
  const skip=new Set([app.civic?.group,app.home.room,app.transit.group,app.fleet.group,app.crowd.group,
    app.stations.group,land.ground.group,land.city.group,app.woods.grove?.group,app.herbs?.group]);
  // Pending interiors can finish in either order. Keep ray indices stable
  // across repeated exports by ordering the named roots before ingestion.
  const ordered=app.scene.children.slice().sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  if(site)site.add({ingest,group,meshPart,triangle});
  else for(const [i,root] of ordered.entries()){
    if(skip.has(root)||!root.name)continue;
    if(/17D|passers-by|School orchard •|Tamarind · Reed Line|shore interlock|Watershed •|Tamarind • planted canopy|The orchard valleys|Spin axis|Seed-garden sparrow|Passenger stations|Rooftop weather post/.test(root.name))continue;
    ingest(i+' '+root.name,root);
  }
  if(!site)ingest('Rim station',app.stations.get('rim-tamarind')?.detail?.local);

  // The runtime furniture pools hold only camera-visible instances. Use
  // their middle-detail prototypes at every site in the approved plan.
  if(app.civic?.sites)group('Street furnishings',()=>{
    const plan=civicPlan(app.civic.sites),lookup=new Map();
    for(const m of app.civic.group.children)lookup.set(m.name,m);
    const civicTint=new Color();
    for(const cell of plan.bins)for(const site of cell.items){
      if(!inside(site.centre,8))continue;
      for(const item of site.parts){
        const source=lookup.get('Aster Works · '+item.key+' · 1');
        if(!source)throw Error('Missing furniture '+item.key);
        const {material,geometry}=source;
        matrix.fromArray(item.mat);
        civicTint.fromArray(item.rgb);
        meshPart({isMesh:true,userData:{},geometry,material,matrixWorld:matrix,civicTint});
      }
    }
  });

  group('Land and water',()=>{
    const ground=(s,z)=>{
      const alt=survey.height(s,z);
      return toXYZ(s,Math.max(-2.5,alt),z);
    };
    const row=z=>Array.from({length:east-west+1},(_,i)=>ground(west+i,z));
    const landColour=new Color().fromArray(fieldCatalog.meadow.albedo),water=new Color(.029,.053,.051);
    let previous=row(north);
    for(let z=north+1;z<=south;z++){
      const now=row(z);
      for(let i=1;i<now.length;i++){
        const a=previous[i-1],b=now[i-1],c=previous[i],d=now[i];
        const cell=site?.surface;
        const sample=q=>cell(west+i-q,z-q,landColour);
        const wet=toSHZ(a,tmp).y< -2.4;
        triangle(a,b,c,wet?water:cell?sample(2/3):landColour,zero,true);
        triangle(c,b,d,wet?water:cell?sample(1/3):landColour,zero,true);
      }
      previous=now;
    }
  });

  group('Outer district shells',()=>{
    const box=new BoxGeometry(),mesh={isMesh:true,geometry:box,userData:{},
      material:{isMeshStandardMaterial:true,userData:{},color:new Color()},matrixWorld:matrix};
    const scale=new Matrix4();
    for(let j=0;j<survey.homeCount;j++){
      if(land.network.exclude.has(j))continue;
      const h=survey.home(j);
      if(h.x<west-30||h.x>east+30||h.z<north-30||h.z>south+30)continue;
      const b=estate(survey,j);
      matrix.multiplyMatrices(new Frame(b.x,b.level+b.h/2-.71,b.z,b.yaw).mat,
        scale.makeScale(b.sw,b.h+1.44,b.sd));
      mesh.material.color.copy(b.mass).multiplyScalar(.71);
      meshPart(mesh);
    }
    box.dispose();
  });

  group('Vegetation',()=>{
    for(const row of globalThis.penCanopy||[]){
      const {geo,photo,matrix,species}=row;
      if(!inside(tmp.setFromMatrixPosition(matrix),14))continue;
      if(!atlas.has(photo))atlas.set(photo,photographs(photo));
      const lookup=atlas.get(photo);
      plants[species]=(plants[species]||0)+1;
      const {position:p,twig,uv}=geo.attributes;
      const idx=geo.index.array;
      for(let i=0;i<idx.length;i+=3){
        const a=idx[i],b=idx[i+1],c=idx[i+2];
        u.fromBufferAttribute(p,a).applyMatrix4(matrix);
        v.fromBufferAttribute(p,b).applyMatrix4(matrix);
        w.fromBufferAttribute(p,c).applyMatrix4(matrix);
        const tissue=(Math.round(twig.getZ(a)*255)&7)>=4;
        if(tissue){
          const k=lookup(uv,a,b,c);
          if(!k)continue;
          tmp.copy(u).add(v).add(w).multiplyScalar(1/3);
          u.lerp(tmp,1-k);v.lerp(tmp,1-k);w.lerp(tmp,1-k);
        }
        triangle(u,v,w,tissue?leaf:bark,zero,false);
      }
    }
  });
  const centre=site?.centre??toXYZ(-26,1.61,-48);
  const sunHours=[6.3,7.93,11.8,17.7];
  const apertures=sunHours.map(h=>aperture(h).toArray());
  const suns=apertures.map(p=>new Vector3().fromArray(p).sub(centre).normalize().toArray());
  if(!count||bad||(!lights&&!site)||!Object.keys(plants).length)throw Error(JSON.stringify({count,lights,bad,plants}));
  const {points,layout,yard}=sample.finalize();
  const info={groups,lights,plants,energy,count:count/15,points:points.length/6,suns,sunHours,layout,divisor,beds,air,
    windows:windows.stats,displays,apertures};
  const result={tri:buffer.subarray(0,count),receivers:points};
  if(yard){
    info.yard=yard.meta;
    result.yard=yard.data;
  }
  if(globalThis.penHouses){
    info.houses=globalThis.penHouses.parts;
    result.houses=globalThis.penHouses.matrices;
  }
  globalThis.penExport=result;
  return info;
}
