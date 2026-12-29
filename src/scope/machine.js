import * as T from 'three';
import {group,box,cyl,turn,add,peg,material} from '../base/form.js';
import {TAU,Y} from '../base/space.js';

// Small fittings on this drawing are dimensioned in mm. Geometry and all
// transforms enter the scene in metres, including UVs on all turned parts.
export const metric=xyz=>xyz.map(x=>x*.001);
const zero=[0,0,0];

export function finishes(assets,m){
  const map=(id,srgb=false,mm=0)=>{
    const t=assets.loader.load('/scope/'+id+'.webp');
    t.name='Egret · '+id;
    // Bump height lives in red. Three reads roughness from green.
    if(id==='marks-i'||id.endsWith('-r'))t.format=T.RGFormat;
    if(srgb)t.colorSpace=T.SRGBColorSpace;
    if(mm){
      t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1000/mm);t.updateMatrix();
    }
    t.anisotropy=mm?4:8;
    return t;
  };
  const cut={
    map:map('cut-c',true,144),
    normalMap:map('cut-n',false,144),
    roughnessMap:map('cut-r',false,144)
  };
  const peel={
    map:map('peel-c',true,62.4),
    normalMap:map('peel-n',false,62.4),
    roughnessMap:map('peel-r',false,62.4)
  };
  function spun(name,color,roughness,metalness,n,maps=cut){
    const mat=material(color,roughness,metalness,{...maps,normalScale:new T.Vector2(n,n),name});
    mat.userData.albedo=mat.color.toArray().map(v=>v*.88);
    return mat;
  }
  const recess=map('marks-i');
  const indices=material(0xffffff,.64,.71,{
    name:'Blackened brass etching',map:map('marks-c',true),
    bumpMap:recess,bumpScale:-.000085,roughnessMap:recess
  });
  indices.userData.albedo=[.67,.405,.122];
  return {
    ...m,indices,
    gold:spun('Drawn brass',0xe4ba78,.51,.91,.85),
    blue:spun('Peacock anodizing',0x406867,.645,.60,.60),
    ivory:spun('Stove enamel',0xefe8d7,.555,.014,.77,peel),
    grip:spun('Vulcanite',0x353632,1.12,.012,1.58,peel),
    flock:material(0x131515,.89,0,{name:'Flocked baffles'}),
    point:material(0xcc5429,.54,.05,{name:'Vermilion index'}),
    heart:assets.surface('ash',{name:'Oiled ash fork',color:0xe3bd9c,roughness:.73}),
  };
}

export function at(p,name,xyz=zero,axis=Y){
  const g=group(p,name,metric(xyz));
  if(axis!==Y)g.quaternion.setFromUnitVectors(Y,new T.Vector3(...axis).normalize());
  return g;
}
export function roll(g,m,profile,n=48,name){
  const lathe=turn(g,m,zero,profile.map(metric),n);
  if(name)lathe.name=name;
  return lathe;
}
function endgrain(mesh){
  if(!mesh.material.map)return mesh;
  const {position:p,normal,uv}=mesh.geometry.attributes;
  for(let j=0;j<p.count;j++)if(Math.abs(normal.getY(j))>.999)
    uv.setXY(j,p.getX(j),p.getZ(j)*Math.sign(-normal.getY(j)));
  return mesh;
}
export const rod=(g,m,a,b,r,n=16,r2=r)=>endgrain(peg(g,m,metric(a),metric(b),r*.001,n,r2*.001));
export const disc=(g,m,xyz,r,h,n=24)=>endgrain(cyl(g,m,metric(xyz),r*.001,h*.001,n));
export const block=(g,m,xyz,dim,r=0,uv)=>box(g,m,metric(xyz),metric(dim),r*.001,uv);
export function screw(p,m,point,axis,r=3.1,slot=0,finish=m.gold){
  const a=at(p,'Slotted head',point,axis);a.rotateY(slot);
  rod(a,finish,[0,-.5,0],[0,1.1,0],r,12,r*.91);
  block(a,m.metal,[0,1.153,0],[r*1.7,.13,r*.226]);
  return a;
}

// Subtractive fluting. Continuous shoulder to valley, broken normals along
// each ridge and physically separate outer and bore radii.
export function flutes(g,m,r,y0,y1,teeth=52,deep=.93){
  const profile=[[r-deep,y0],[r,y0+.9],[r,y1-.9],[r-deep,y1]];
  const lathe=roll(g,m,profile,teeth*2);
  const geo=lathe.geometry;
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const crest=Math.floor(i/profile.length)%2===0;
    if(crest||i%4===0||i%4===3)continue;
    const v=(r-deep)/r;p.setXYZ(i,p.getX(i)*v,p.getY(i),p.getZ(i)*v);
  }
  lathe.geometry=geo.toNonIndexed();
  lathe.geometry.computeVertexNormals();geo.dispose();
  return lathe;
}

// Map each unwrapped strip once. The maker's plate occupies a partial arc.
export const etchings={
  azimuth:[32,23,1984,73],
  power:[32,136,1984,125],
  maker:[30,286,1280,410],
  rule:[32,768,1984,104]
};
function locate(g,name){
  const uv=g.attributes.uv,[x,y,w,h]=etchings[name];
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(x+uv.getX(i)*w)/2048,1-(y+h-uv.getY(i)*h)/896);
  }
}
export function band(g,m,name,r,mid,h,n,center=0,angle=TAU){
  const geo=new T.LatheGeometry([new T.Vector2(.001*r,-.0005*h),new T.Vector2(.001*r,.0005*h)],n,0,angle);
  locate(geo,name);
  return add(g,geo,m.indices,[0,mid*.001,0],[0,center-angle/2,0],name);
}
export function gauge(g,m,point){
  const geo=new T.PlaneGeometry(.250,.013);
  locate(geo,'rule');
  return add(g,geo,m.indices,metric(point),[0,0,Math.PI*.5],'rule');
}
