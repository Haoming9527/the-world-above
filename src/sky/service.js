import {nativeTextures} from '../base/images.js';
import * as T from 'three';
import {primaryFinish} from './rivets.js';
import {supportRings} from './anchors.js';
import {vertexHeader,vertexBody,whenDistant,endDistant,fragmentHeader,fragmentBody,linkFinish} from './coating.js';

// Read the tangent of the installed barrel, including the lateral and
// longitudinal component of each oblique terminal. There is one physical
// rod batch per ring. The spare style component is 1 on these rods and
// zero on all support pipework. Keep the original transforms untouched.
function seats(parent){
  return supportRings.map((_,k)=>{
    const mesh=parent.getObjectByName('Circumferential rail '+(k+1)+' rod28_1');
    if(!mesh)return null;
    const sockets=[],glands=[],m=new T.Matrix4();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      const radius=new T.Vector3().setFromMatrixColumn(m,0).length()*.5;
      if(radius<2.5&&Math.abs(radius-1.367)>.0001)continue;
      const axis=new T.Vector3().setFromMatrixColumn(m,1);
      const origin=new T.Vector3().setFromMatrixPosition(m).addScaledVector(axis,-.5);
      const length=axis.length();
      (radius<2.5?glands:sockets).push({origin,length,axis:axis.normalize(),radius});
    }
    return {mesh,stock:mesh.material,sockets,glands};
  });
}

const array=(n,cls=T.Vector4)=>({value:Array.from({length:n},()=>new cls())});
const vector=()=>({value:new T.Vector4()});
function point(out,p,w){out.set(p.x,p.y,p.z,w)}

function register(u,connections,part){
  const base=u.sDatum.value,axis=u.sSocket.value;
  base.set(0,0,0,0);axis.set(0,1,0,0);
  if(!part)return;
  const link=connections[part.k];
  point(base,part.axis,part.wide?2:1);
  if(!link)return;
  for(const p of link.sockets){
    // The first 5 m are embedded in the casting. The retaining collars
    // start at the far end of the barrel and must not define the seat.
    if(p.origin.distanceToSquared(part.axis)>25.05)continue;
    point(axis,p.axis,p.radius);
    u.sLength.value=p.length;
    const neck=p.origin.clone().addScaledVector(p.axis,p.length);
    const arms=link.glands.filter(g=>g.origin.distanceToSquared(neck)<9.);
    if(arms.length!==2)return;
    arms.forEach(({origin,radius,axis,length},i)=>{
      point(u.sBranch.value[i],origin,radius);
      point(u.sPin.value[i],axis,length);
    });
    return link;
  }
}

function locate(u,station,details){
  u.sWalk.value.set(0,0,0,0);
  u.sSpan.value.set(0,0,0,0);
  u.sBase.value.set(0,0,0,0);
  for(let i=0;i<4;i++)u.sEntry.value[i].set(0,0,0,0);
  if(!station)return;
  u.sBase.value.set(station.r,station.pair[0].bearing,station.pair[1].bearing,station.slot+1);
  details.entries.forEach(({center,u:across,v},i)=>{
    point(u.sEntry.value[i],center,i<2?.695:.74);
    u.sJamb.value[i].copy(across);
    u.sHeight.value[i].copy(v);
  });
  if(!details.rails.length)return;
  const {a,b,width}=station.ties.at(-1);
  const height=Math.max(1.86,Math.min(3.48,width*.245))*.48+.23;
  const center=a.clone().lerp(b,.5).addScaledVector(station.up,height);
  const axis=b.clone().sub(a).normalize();
  point(u.sWalk.value,center,details.rails[0].trim);
  point(u.sSpan.value,axis,a.distanceTo(b)*.5);
  details.rails.forEach(({a,b,count},i)=>{
    const pitch=a.distanceTo(b)/count;
    const start=a.clone().sub(center).dot(axis)+.5*pitch;
    u.sPosts.value[i].set(start,pitch,count-1);
  });
}

async function prepare(host,template,material){
  const {renderer,camera,scene,target}=host;
  const sample=new T.InstancedMesh(template.geometry,material,0);
  sample.instanceColor=template.instanceColor;
  const saved=renderer.getRenderTarget();
  let compilation;
  try{
    renderer.setRenderTarget(target);
    compilation=renderer.compileAsync(sample,camera,scene);
  }finally{renderer.setRenderTarget(saved)}
  await compilation;
  // r188 reflects attributes and uniforms lazily. Complete both tables
  // here while the gate is still well outside the occupied envelope.
  const linked=renderer.properties?.get(material)?.currentProgram;
  linked?.getUniforms?.();
  linked?.getAttributes?.();
}

async function decode(texture){
  const original=texture.image;
  if(typeof createImageBitmap==='function'){
    try{
      const bitmap=await createImageBitmap(original,{
        imageOrientation:'none',colorSpaceConversion:'none',premultiplyAlpha:'none'
      });
      return {texture,original,bitmap};
    }catch{
      // A browser without bitmap support uploads the decoded element.
    }
  }
  return {texture,original};
}

export async function condition({ground,depot,parent,host,group,coat,template}){
  const links=seats(parent);
  const mat=primaryFinish(ground,depot,{vertexHeader,vertexBody,whenDistant,endDistant,fragmentHeader,fragmentBody,linkFinish});
  mat.name='Maintenance • sealed enclosures and walked plate';
  mat.defaultAttributeValues.facing=[-2,1,1];
  const field=depot.field;
  const active=depot.compact?'shelter-small':'shelter';
  const atlas=nativeTextures().loadAsync('/sky/'+active+'.webp').then(decode);
  // The scans already serve the streets. Share exactly the same textures,
  // including the compact equivalents and their linear roughness channels.
  const u=mat.uniforms;
  Object.assign(u,{
    facingFoot:coat.uniforms.facingFoot,facingHead:coat.uniforms.facingHead,
    sOxide:{value:field.texture('corten','c')},
    sPaint:{value:field.texture('alloy','c')},
    sScuff:{value:field.texture('alloy','n')},
    sMicro:{value:field.texture('alloy','r')},
    sSky:{value:null},sReady:{value:0},
    sBase:vector(),sDatum:vector(),sSocket:vector(),sLength:{value:0},
    sBranch:array(2),sPin:array(2),
    sWalk:vector(),sSpan:vector(),sPosts:array(2,T.Vector3),
    sEntry:array(4),sJamb:array(4,T.Vector3),sHeight:array(4,T.Vector3)
  });
  const [{texture,original,bitmap}]=await Promise.all([atlas,prepare(host,template,mat)]);
  texture.flipY=false;texture.colorSpace=T.NoColorSpace;
  texture.name='Maintenance • two local ranges and precipitation';
  texture.anisotropy=depot.compact?2:4;
  u.sSky.value=texture;
  try{
    if(bitmap)texture.image=bitmap;
    host.renderer.initTexture(texture);
  }finally{
    texture.image=original;
    bitmap?.close();
  }
  let prior=null,zone=null,last=null,hanger=null;
  const acquired=performance.now();
  return (station,part,details)=>{
    if(u.sReady.value<1)u.sReady.value=T.MathUtils.smoothstep(performance.now()-acquired,0,197);
    if(prior===station&&zone===part&&details===last)return;
    if(hanger)hanger.mesh.material=hanger.stock;
    hanger=register(u,links,part);
    if(hanger)hanger.mesh.material=mat;
    locate(u,station,details);
    for(const mesh of group.children)mesh.material=station||part?mat:coat;
    prior=station;zone=part;last=details;
  };
}
