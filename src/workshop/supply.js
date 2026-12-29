import * as T from 'three';
import {add,box,quad,peg,cyl,wire,turn,scaleUV,material,luminary} from '../base/form.js';
import {rects} from './press.js';

export const PI=Math.PI,TAU=PI*2,H=PI/2;
export const AX=[0,0,-H],AZ=[H,0,0],flat=[-H,0,0],right=[0,H,0],left=[0,-H,0];
export const V=p=>new T.Vector3(...p);
export const move=(p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
export const signs=[-1,1];

function swatch(mat,color){
  return {mat,rgb:color===undefined?null:new T.Color(color).toArray()};
}

export function finishes(depot,m) {
  const {surface,loader,compact}=depot;
  function load(id,period=0,srgb=false){
    const t=loader.load('/workshop/'+id+'.webp');
    t.name='LOOP · '+id;
    t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
    t.anisotropy=compact?3:6;
    if(period) {
      t.wrapS=t.wrapT=T.RepeatWrapping;
      t.repeat.setScalar(1/period);t.updateMatrix();
    }
    return t;
  }
  const dyed=(name,mat,reflectance)=>{
    mat.name='LOOP · '+name;mat.vertexColors=true;
    if(reflectance)mat.userData.albedo=reflectance;
    return tint=>swatch(mat,tint);
  };
  const coat=dyed('kiln enamel',material(0xffffff,1,.071,{
    map:load('powder',1.275,true),normalMap:load('powder-n',1.275),
    roughnessMap:load('powder-r',1.275)
  }),[.847,.847,.847]);
  const alloy=dyed('tool steel',surface('steel',{roughness:.7,normalScale:.57,metalness:.83}));
  const oak=dyed('quarter-sawn stock',surface('oak'));
  const fibre=dyed('shop cotton',surface('linen',{normalScale:.76}));
  const matte=dyed('vulcanised rubber and card',material(0xffffff,.763));
  const paper=material(0xffffff,.617,0,{map:load(compact?'stock-small':'stock',0,true)});
  paper.name='LOOP · printed stock';
  paper.userData.albedo=[.388,.357,.281];
  const holes=material(0x36505b,.49,.105,{
    map:load('holes',.10,true),normalMap:load('holes-n',.10)
  });
  holes.name='LOOP · perforated tool board';
  holes.userData.albedo=[.021,.047,.055];
  const tread=material(0x373b37,.773,.012,{
    map:load('tread',.16,true),normalMap:load('tread-n',.16)
  });
  tread.name='LOOP · ribbed mat';
  tread.userData.albedo=[.03,.033,.03];
  const lamp=luminary(0xffedcf,11.8,0xffedd5);
  lamp.name='LOOP · work lights';lamp.userData.bakePower=15.2;lamp.userData.lantern=.62;
  const floor=surface('terrazzo',{color:0x9c9d9c,normalScale:.76,roughness:1.08});
  const paint=surface('plaster',{color:0xe2dbcd});
  const roof=surface('concrete',{color:0xddd9cf,normalScale:.61});
  return {
    coat,alloy,oak,fibre,matte,paper,
    floor:swatch(floor),wall:swatch(paint),ceiling:swatch(roof),holes:swatch(holes),tread:swatch(tread),
    indigo:coat(0x26434e),deep:coat(0x182a33),ink:coat(0x262f30),navy:coat(0x20394a),
    teal:coat(m.teal?.color??0x215754),blue:coat(0x317376),oxide:coat(0xb35937),
    honey:coat(0xd78d3f),cream:coat(m.enamel?.color??0xeadfc4),red:coat(0x98412d),
    sage:coat(0x839986),fog:coat(0xb9c6bf),steel:alloy(0xffffff),dark:alloy(0x515256),
    bronze:alloy(0xbb8951),gold:alloy(0xf7cb88),iron:alloy(0x8e8980),nickel:alloy(0xe7e8df),
    rubber:matte(0x353634),shadow:matte(0x161b19),cork:matte(0x97684a),
    stock:matte(0xe5dcc4),card:matte(0xb6946e),umber:matte(0x644738),
    wood:oak(0xffeee0),birch:oak(0xfff9ee),aged:oak(0xb78b6b),stain:oak(0x846550),
    canvas:fibre(0xfbf7e3),linen:fibre(0xafa891),duck:fibre(0x486160),
    lamp:swatch(lamp),
  };
}

export function color(mesh,s) {
  if(!s.rgb)return mesh;
  const n=mesh.geometry.attributes.position.count;
  const a=new Float32Array(n*3);
  for(let i=0;i<n;i++)a.set(s.rgb,i*3);
  mesh.geometry.setAttribute('color',new T.BufferAttribute(a,3));
  return mesh;
}
export function B(g,s,pos,size,r=0,opts={}) {
  return color(box(g,s.mat,pos,size,r,{detail:1,...opts}),s);
}
export function Q(g,s,pos,size,rot=undefined){
  return color(quad(g,s.mat,pos,size,rot),s);
}
export function P(g,s,a,b,r,n=10,r2=r) {
  return color(peg(g,s.mat,a,b,r,n,r2),s);
}
export function C(g,s,pos,r,h,n=16,rot,r2=r) {
  return color(cyl(g,s.mat,pos,r,h,n,r2,rot),s);
}
export function R(g,s,pos,r,t,rot,steps=28,sides=6) {
  const geo=new T.TorusGeometry(r,t,sides,steps);
  scaleUV(geo,TAU*r,TAU*t);
  return color(add(g,geo,s.mat,pos,rot),s);
}
export function W(g,s,points,r,n=6,length=15,loop=false){
  return color(wire(g,s.mat,points,r,n,length,loop),s);
}
export function lathe(g,s,pos,profile,n=16,rot=undefined){
  const m=color(turn(g,s.mat,pos,profile,n),s);
  if(rot)m.rotation.set(...rot);
  return m;
}
export function art(g,p,id,pos,w,h=null,rot=null) {
  const [x,y,width,height]=rects[id];
  const mesh=quad(g,p.paper,pos,[w,h||w*height/width],rot,false,'Print · '+id);
  const uv=mesh.geometry.attributes.uv;
  for(let i=0;i<uv.count;++i){
    uv.setXY(i,(x+1+(width-2)*uv.getX(i))/2048,
      1-(y+1+(1-uv.getY(i))*(height-2))/2048);
  }
  return mesh;
}
// General surface grid. The two coordinates in each sample follow the actual
// cut of the stock, allowing the weave to continue over folded fabric.
export function patch(g,s,cols,rows,point,flip=false) {
  const pos=[],uv=[],index=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,y,z,u,v]=point(i/cols,j/rows,i,j);
    pos.push(x,y,z);uv.push(u??i/cols,v??j/rows);
    if(i===0||j===0)continue;
    const d=j*(cols+1)+i,a=d-cols-2,b=a+1,c=d-1;
    if(flip)index.push(a,c,b,b,c,d);else index.push(a,b,c,b,d,c);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);geo.computeVertexNormals();
  return color(add(g,geo,s.mat),s);
}

export function bar(g,s,a,b,w,h,r=0){
  const axis=V(b).sub(V(a));
  const mesh=B(g,s,V(a).lerp(V(b),.5).toArray(),[w,axis.length(),h],r);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  return mesh;
}

// Blank cut from a flat plate. Keep a hard edge between the steel sheet and
// its cut edge, with metric UVs around that edge as well as across both faces.
export function plate(g,s,at,points,d,rot){
  const pts=points.map(v=>new T.Vector2(...v));
  if(T.ShapeUtils.isClockWise(pts))pts.reverse();
  const N=pts.length,pos=[],uv=[],index=[];
  for(const sign of signs)for(const v of pts){
    pos.push(v.x,v.y,sign*d*.5);uv.push(v.x,v.y);
  }
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(pts,[])){
    index.push(a,c,b,N+a,N+b,N+c);
  }
  let t=0;
  for(let i=0;i<N;i++){
    const a=pts[i],b=pts[(i+1)%N],offset=pos.length/3,len=b.distanceTo(a);
    for(const sign of signs){
      pos.push(a.x,a.y,sign*d*.5,b.x,b.y,sign*d*.5);
      uv.push(t,sign*d*.5,t+len,sign*d*.5);
    }
    index.push(offset,offset+1,offset+2,offset+2,offset+1,offset+3);
    t+=len;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);geo.computeVertexNormals();
  return color(add(g,geo,s.mat,at,rot),s);
}

export function inkUV(id,u,v){
  const [x,y,w,h]=rects[id];
  return [(x+1+(w-2)*u)/2048,1-(y+1+(h-2)*(1-v))/2048];
}
