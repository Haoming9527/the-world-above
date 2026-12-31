import {loadBinary} from '../base/binary.js';
import * as T from 'three';
import {assemble,DESIGNS,prepareCycles,yieldTask} from './assembly.js';
import {PITCH,SLOT} from './dock.js';
import {wheelDirt,guardDirt,serviceAge} from './service.js';

export {PITCH as CYCLE_PITCH,SLOT as cycleSlot};
const silt=[.161,.104,.063];

function paintBook(m) {
  const colors=[
    [m.teal?.color??0x28675d,0xe0e5c7,0xbc7950,0x736244],
    [0xaf6041,0x3d4c47,0xb6664a,0x747858],
    [m.enamel?.color??0xe9dfcc,0x287068,0xa16646,0x8c624a],
    [0x37475d,0xdbad73,0x99503c,0xb68850],
    [0xbda15c,0x2b4640,0x895239,0xb9b9aa],
    [0x628988,0xe6d4a6,0xaf6041,0x705446],
  ];
  return colors.map(row=>[0xffffff,...row].map(c=>new T.Color(c).toArray()));
}

function finishSet(loader,compact) {
  const load=(name,srgb=false)=>{
    const t=loader.load('/cycles/'+name+'.webp');
    t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
    t.anisotropy=compact?2:4;
    t.name='Cycles · '+name;
    return t;
  };
  const packed=load('rm');
  // Signal lights occupy tiny islands. An atlas-wide low mip would spill
  // the green charger glow onto adjacent paint and metal at street scale.
  const light=load('e',true);
  light.generateMipmaps=false;
  light.minFilter=T.LinearFilter;
  light.anisotropy=1;
  const material=new T.MeshStandardMaterial({
    name:'Tamarind · cycle works',vertexColors:true,
    map:load('c',true),normalMap:load('n'),normalScale:new T.Vector2(.72,.72),
    roughnessMap:packed,metalnessMap:packed,metalness:1,roughness:1,
    emissive:0xffffff,emissiveMap:light,emissiveIntensity:1.16,
  });
  material.userData.albedo=[.142,.134,.112];
  return material;
}

function paint(source,colors,shade,age,level) {
  const geometry=new T.BufferGeometry();
  geometry.setIndex(source.geometry.index);
  for(const [name,attr] of Object.entries(source.geometry.attributes))geometry.setAttribute(name,attr);
  geometry.boundingSphere=source.geometry.boundingSphere;
  geometry.boundingBox=source.geometry.boundingBox;
  const values=new Uint16Array(source.tint.length);
  const xyz=geometry.attributes.position.array, normals=geometry.attributes.normal.array;
  const uv=geometry.attributes.uv;
  let section=0;
  for(let i=0,k=0;i<source.palette.length;++i) {
    while(source.ranges[section+1]?.[1]<=i)++section;
    const part=source.ranges[section][0],tile=source.coating[i];
    const rgb=colors[source.palette[i]],a=shade ? shade[i]/255 : 1;
    const x=Math.abs(xyz[k]),y=xyz[k+1],z=xyz[k+2],ny=normals[k+1]/32767;
    let stain=1,dust=0,oil=0;
    // Fine grit rotates with the casing. Stationary parts catch more spray
    // near the ground, particularly behind the first wheel.
    if(part==='front tyre' || part==='rear tyre') {
      dust=age*(tile===8?.14:tile===2?.07:0);
      if(level<2&&tile===2){
        const rear=part==='rear tyre';
        const r=Math.hypot(y-.35,z-(rear?1.14:0));
        const tape=source.tint[k]>.5;
        const deposit=wheelDirt(r,tape,uv.getX(i),age,rear,xyz[k]>0);
        if(source.tint[k]<.1)dust+=.21*deposit;
        else stain-=deposit;
      }
    } else if(part==='front rim'||part==='rear rim') {
      dust=.035*age;
    } else if(level<2&&(part==='front fender'||part==='rear fender')&&(tile===0||tile===2)){
      const rear=part==='rear fender';
      dust=guardDirt(x,y,tile===2,uv.getX(i),age,rear);
    } else if(tile===4) {
      // Re-oiling darkens the oak, especially the protected inside board.
      // The distant deck is one slab. Give it the mean of all the boards.
      const rear=part==='rear carrier',board=Math.round(x/(rear?.045:.061));
      const absorb=level===2?(rear?.98:.92):board?.83:1.28;
      oil=(rear?.26:.135)*(.63+.68*age)*absorb;
      stain-=oil+(1-ny)*.076;
    } else if(part==='drive belt'){
      // The exposed backing is black. Only the fabric on the tooth
      // faces is abraded to pale fibres. Keep the moving ribs legible.
      stain=tile===11?.86:.59+.16*age;
    } else if(y<.55 && (tile===0 || tile===1 || tile===7)) {
      const splash=1-y/.55;
      dust=age*splash*(z>.34&&z<.86?.21:.14)*(.83-ny*.17);
    } else if(tile===3 && y>.90) {
      // Oil darkens the leather at the palms and the two saddle pressure points.
      let stress=0;
      if(part==='handlebars')stress=Math.max(0,1-((x-.264)/.058)**2);
      if(part==='leather sling')stress=Math.max(0,1-((x-.046)/.055)**2-((z-.898)/.064)**2);
      stain-=.36*age*stress*Math.max(0,.5+.5*ny);
    } else if(tile===5 && part==='waxed pannier' && y<.547) {
      dust=age*(.547-y)*1.55;
    }
    for(let j=0;j<3;++j,++k) {
      const color=source.tint[k]*rgb[j]*(stain-.34*j*oil)*(1-dust)+silt[j]*dust;
      values[k]=Math.min(65535,Math.round(color*a*65535));
    }
  }
  geometry.setAttribute('color',new T.BufferAttribute(values,3,true));
  return geometry;
}

export function unpackCycles(buffer) {
  const bytes=new Uint8Array(buffer),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint32(0,false)!==0x43414f31)throw new Error('Unknown cycle lighting format.');
  const shades=new Map();
  let offset=4+12*DESIGNS.length, cursor=4;
  for(const model of DESIGNS)for(let level=0;level<3;++level){
    const count=view.getUint32(cursor,true);
    shades.set(model+'-'+level,bytes.subarray(offset,offset+count));
    offset+=count;
    cursor+=4;
  }
  if(offset!==bytes.length)throw new Error('Incomplete cycle lighting data.');
  return shades;
}

/**
 * Return factories for a complete dock or one bicycle. Origin on the ground
 * under the front hub. All bays face -Z and share the same Z station.
 */
export async function createCycles(assets,m={}) {
  const compact=!!assets.compact,material=finishSet(assets.loader,compact);
  const colors=paintBook(m);
  const models=new Map(),paints=new Map();
  const browser=typeof document!=='undefined';
  const load=browser&&assets.cycleOcclusion===undefined ?
    loadBinary(assets.manager||assets.loader.manager,'/cycles/indirect.bin') : assets.cycleOcclusion;
  const [data]=await Promise.all([load,browser&&prepareCycles(models)]);
  const shades=data?unpackCycles(data):new Map();

  function geometry(design,index,level) {
    const key=design+'-'+level;
    const colorKey=key+'-'+index;
    if(!paints.has(colorKey)) {
      if(!models.has(key))models.set(key,assemble(design,level));
      const source=models.get(key),shade=shades.get(key);
      // Editing geometry can change the index count. Never assign stale contact
      // lighting to an edited part while its cache is being regenerated.
      const available=shade?.length===source.palette.length;
      if(shade && !available)console.warn('Refresh cycle lighting for '+key+' with scripts/cycles/bake.mjs.');
      paints.set(colorKey,paint(source,colors[index],available?shade:null,serviceAge[index],level));
    }
    return paints.get(colorKey);
  }

  function parked(design,index,count=1) {
    const group=new T.Group();
    const station=design==='dock';
    group.name=station?'Tamarind · charging rail':(design==='market'?'Quay · grocery cycle':'Quay · courier cycle');
    group.userData.skipBake=true;
    group.userData.cycle=design;
    const lod=new T.LOD();
    const distances=compact?[0,3.3,10,54]:[0,5.9,17,86];
    group.add(lod);
    for(let level=0;level<3;++level) {
      const geo=geometry(design,index,level);
      const mesh=station?new T.InstancedMesh(geo,material,count):new T.Mesh(geo,material);
      if(station) {
        const transform=new T.Matrix4();
        for(let i=0;i<count;i++)mesh.setMatrixAt(i,transform.makeTranslation(...SLOT(i,count)));
        mesh.computeBoundingSphere();
        mesh.computeBoundingBox();
      }
      mesh.name=group.name+' · '+['detail','street','distant'][level];
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.userData.cycleLevel=level;
      mesh.visible=level===1;
      lod.addLevel(mesh,distances[level],.11);
    }
    lod.addLevel(new T.Group(),distances[3],.12);
    lod.levels[3].object.visible=false;
    return group;
  }

  function bicycle(index=0) {
    const k=T.MathUtils.euclideanModulo(Math.floor(index),colors.length);
    return parked(DESIGNS[k%2],k);
  }
  function rack(count=1) {
    if(!Number.isInteger(count)||count<=0)throw new RangeError('A rail needs at least one whole parking bay.');
    const stand=parked('dock',0,count);
    stand.userData.slots=Array.from({length:count},(_,i)=>SLOT(i,count));
    return stand;
  }
  if(browser) {
    // Only the per-finish color buffer changes between matching bicycles.
    // Drop the construction arrays as soon as their colors have been made.
    let t=performance.now();
    for(const level of [2,1,0]){
      geometry('dock',0,level);
      for(let i=0;i<colors.length;i++){
        geometry(DESIGNS[i%2],i,level);
        if(performance.now()-t>5) {
          await yieldTask();
          t=performance.now();
        }
      }
    }
    models.clear();
  }
  // The fitted gloves use the same scanned leather as the saddle. Keep
  // texture ownership here so residents never re-load or release a map.
  return {bicycle,rack,hide:{colour:material.map,finish:material.roughnessMap}};
}
