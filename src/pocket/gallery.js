import * as T from 'three';
import {box,group,material,luminary} from '../base/form.js';
import {connectGallery,HALL,COURT,AXIS,FRONT} from '../quay/address.js';
import {galleryActions} from '../quay/gallery.js';
import {topDeck} from '../quay/top.js';

// This landing uses the same castings, clearances, and live call stations
// as the full building. Borrow only the diffuse maps already in the flat.
function finishes(home){
  const m={...home.m};
  const tint=(base,color)=>material(color,.65,0,{map:m[base]?.map??null});
  Object.assign(m,{
    ash:m.light,limestone:m.plaster,ribbed:m.steel,
    walnut:tint('oak',0x826558),rail:tint('steel',0xc1baa8),
    tread:tint('tile',0xe2d8c0),cinder:tint('tile',0x656863),
    sable:material(0x292c28),guard:material(0x553f30),
    steelBlue:material(0x3a5755),powder:material(0x2d3c38),
    resin:material(0x384136),hessian:material(0x8f7a55),
    ochre:material(0xc07832),lamp:luminary(0xffc383,3.25),
    glass:new T.MeshBasicMaterial({color:0x9ab4b3,transparent:true,opacity:.087,side:T.DoubleSide,depthWrite:false})
  });
  return m;
}

function canopy(root,m){
  const slab=group(root,'Quay entrance',[0,COURT,0]);
  box(slab,m.concrete,[0,3.151,6.275],[10.26,.27,4.23]);
  box(slab,m.powder,[0,3.107,4.13],[10.29,.254,.083]);
  box(slab,m.champagne,[0,3.09,4.081],[10.31,.025,.019]);
  for(const side of [-1,1]){
    box(slab,m.lamp,[side*2.56,2.96,5.18],[4.72,.047,.089]);
    box(slab,m.powder,[side*2.56,2.994,5.18],[4.79,.05,.142]);
    for(let i=0;i<10;i++) box(slab,m.walnut,[side*2.56,2.98,5.45+i*.293],[5.1,.031,.181]);
  }
  return slab;
}

// Pack a rigid assembly in its own coordinate system. Car, door leaves,
// counterweight, ropes and switch faces all keep their own transforms.
// Bake diffuse light at each original vertex including the bevels. Only
// mapped surfaces need UVs, and no normal or shadow buffers are retained.
function press(root,zone,shades){
  const batches=new Map(),drop=[];
  const p=new T.Vector3(),n=new T.Vector3(),normal=new T.Matrix3();
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert();
  function visit(o){
    if(o!==root&&o.userData.dynamic){
      if(!o.isMesh)press(o,'door',shades);
      else o.material=new T.MeshBasicMaterial({map:o.material.map,color:o.material.color});
      return;
    }
    if(o.userData.depthOnly){drop.push(o);return}
    if(o.userData.botanical){
      o.material=new T.MeshBasicMaterial({map:o.material.map,side:T.DoubleSide,alphaTest:.42});
      shades.push(o.material);
      return;
    }
    if(o.isMesh){
      const mat=o.material;
      if(mat.transparent)return;
      // The switch halo changes intensity directly with the drive signal.
      if(mat.emissive?.getHex()===0xffb35b){
        const ring=new T.MeshBasicMaterial();
        o.material=ring;
        o.onBeforeRender=()=>ring.color.copy(mat.emissive).multiplyScalar(mat.emissiveIntensity);
        return;
      }
      const key=mat.emissiveIntensity>1&&mat.emissive?.getHex()?mat:mat.map;
      if(!batches.has(key))batches.set(key,{parts:[],count:0,indices:0});
      const bucket=batches.get(key),g=o.geometry;
      bucket.parts.push({g,mat,xform:new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)});
      bucket.count+=g.attributes.position.count;
      bucket.indices+=g.index?.count??g.attributes.position.count;
      drop.push(o);
    }
    for(const child of o.children)visit(child);
  }
  visit(root);
  for(const item of drop)item.removeFromParent();
  for(const [key,{parts,count,indices}] of batches){
    const map=parts[0].mat.map,lit=key?.isMaterial;
    const xyz=new Float32Array(3*count),rgb=new Uint8Array(3*count);
    const uv=map?new Float32Array(count*2):null;
    const index=count<65536?new Uint16Array(indices):new Uint32Array(indices);
    let offset=0,j=0;
    for(const {g,mat,xform} of parts){
      const a=g.attributes;
      const c=lit?(map?new T.Color(0xffffff):mat.emissive):mat.color;
      normal.getNormalMatrix(xform);
      for(let i=0;i<a.position.count;i++){
        const k=i+offset;
        p.fromBufferAttribute(a.position,i).applyMatrix4(xform).toArray(xyz,k*3);
        n.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
        const facing=zone==='hall'?n.z:-n.z;
        const sky=Math.max(0,.73*n.y+.23*n.x+.61*facing);
        const edge=zone==='hall'?Math.min(5.45-Math.abs(p.x),p.z-4.36,8.31-p.z):1;
        const shade=.57+.43*Math.min(1,Math.max(0,edge*2.4));
        // Occlusion at the sill and trim, then a soft pool under the
        // head light. Daylight at deck height falls off under the roof.
        const nearFloor=1-.44*Math.exp(-Math.max(0,p.y)*4.1)*(1-Math.abs(n.y));
        const header=zone==='landing'||zone==='door'||zone==='cab';
        const lamp=header ? .24/(1+8*(p.y-2.62)**2):0;
        const reveal=zone==='hall' ? .57+.49*Math.min(1,Math.max(0,(p.z-4.39)/3.6)):1;
        const light=((.42+.63*sky+.086*n.y)*shade*reveal+lamp)*nearFloor;
        const gain=lit?1:light+.15*(mat.emissiveMap?1:0);
        rgb[k*3]=Math.min(255,Math.round(255*c.r*gain));
        rgb[k*3+1]=Math.min(255,Math.round(249*c.g*gain));
        rgb[k*3+2]=Math.min(255,Math.round(234*c.b*gain));
        if(uv){
          uv[2*k]=a.uv.getX(i);
          uv[2*k+1]=a.uv.getY(i);
        }
      }
      if(g.index)for(const ix of g.index.array)index[j++]=offset+ix;
      else for(let i=0;i<a.position.count;i++)index[j++]=offset+i;
      offset+=a.position.count;
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(xyz,3));
    g.setAttribute('color',new T.BufferAttribute(rgb,3,true));
    if(uv)g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setIndex(new T.BufferAttribute(index,1));
    const paint=new T.MeshBasicMaterial({map,vertexColors:true});
    if(lit)paint.color.setScalar(1.85);
    else shades.push(paint);
    root.add(new T.Mesh(g,paint));
  }
}

export async function buildGallery(app){
  const {home,scene,actions}=app;
  const {well}=connectGallery(app);
  const m=finishes(home),root=group(scene,'Tamarind Quay');
  const {shaft,gallery}=topDeck(root,m,home.plants,well.motor);
  const awning=canopy(root,m);
  const shades=[];
  press(gallery.root,'hall',shades);
  press(awning,'street',shades);
  for(const landing of shaft.stops)press(landing.fixed,'landing',shades);
  press(shaft.moving.cab,'cab',shades);
  for(const part of Object.values(shaft.plant))if(part.isObject3D)press(part,'shaft',shades);
  galleryActions(actions);
  function update(camera=app.camera){
    const p=camera.position,inside=p.z<4.118&&p.z>-7.21&&p.y>53.57&&p.y<57.12&&Math.abs(p.x)<4.5;
    const near=Math.hypot(p.x-AXIS,p.z-FRONT)<210;
    root.visible=near&&(!inside||home.state.front>.0002||home.state.door);
    if(!root.visible)return;
    gallery.root.visible=p.y>HALL-16||Math.abs(p.x)>6||p.z>FRONT;
    shaft.stops[0].fixed.visible=p.y<COURT+24;
    shaft.stops[1].fixed.visible=p.y>HALL-24;
    shaft.update();
    const night=app.rig.uniforms.uNight.value;
    for(const paint of shades)paint.color.setRGB(.96-.34*night,.96-.43*night,.96-.52*night);
  }
  update();
  return {well,root,gallery,shaft,update};
}
