import * as T from 'three';
import {add,box,boxGeo,quad,cyl,group,material} from '../base/form.js';
import {layouts,atelierPrintSize} from './plates.js';

export const TURN=Math.PI/2, TOP=.898;
export const alongX=[0,0,-TURN],alongZ=[TURN,0,0],up=[-TURN,0,0];
export function finishes(assets,m){
  const page=assets.loader.load('/atelier/print.webp');
  page.colorSpace=T.SRGBColorSpace;
  page.anisotropy=assets.compact?4:8;
  page.name='The South Orchard · plate book';
  const ink=material(0xffffff,.82,0,{map:page,vertexColors:true});
  ink.name='Intaglio on rag paper';ink.userData.albedo=[.67,.56,.37];
  const leaf=material(0xd2bf96,.86);leaf.name='Paper edges';
  const shade=assets.surface('plaster',{color:0x345650,roughness:.44,normalScale:.038});
  const celadon=assets.surface('plaster',{color:0xabc9b7,roughness:.30,normalScale:.175});
  const rust=assets.surface('plaster',{color:0xa45c3c,roughness:.42,normalScale:.255});
  const roll=assets.surface('linen',{color:0x9d986c});
  const binding=assets.surface('linen',{vertexColors:true});
  const thread=material(0x836743,.93);thread.name='Hemp';
  const scion=assets.surface('ash',{color:0x603632,roughness:.86,normalScale:.34});
  const bark=assets.surface('oak',{color:0x674639,roughness:.63});
  const wax=material(0xe7dfad,.48);wax.name='Grafting tape';
  const oiled=assets.surface('oak',{color:0xd7c3ad,roughness:.88});
  return {...m,ink,leaf,shade,celadon,rust,roll,binding,thread,scion,bark,wax,oiled};
}

export function glaze(o,factor){
  // Slip and the plaster finish share a fine mineral grain. Reorient the mold
  // seam to the rear and reduce its physical repeat at the scale of a vessel.
  const uv=o.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*factor+.09,uv.getY(i)*factor+.37);
  o.rotation.y=Math.PI;
  return o;
}
export function tint(o,color){
  const geo=o.geometry;
  const c=new T.Color(color),data=new Float32Array(geo.attributes.position.count*3);
  for(let i=0;i<data.length;i+=3)c.toArray(data,i);
  geo.setAttribute('color',new T.BufferAttribute(data,3));
  return o;
}
export function print(o,id,color=0xffffff){
  const [x,y,w,h]=layouts[id];
  const uv=o.geometry.attributes.uv,H=atelierPrintSize;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+w*uv.getX(i))/H,1-(y+h*(1-uv.getY(i)))/H);
  return tint(o,color);
}
export function sheet(root,m,id,pos,w,h,rot,color){
  return print(quad(root,m.ink,pos,[w,h],rot,false,id),id,color);
}

// Grid winding follows du x dv. Coordinates are reused for the printing plate,
// so curving a page does not cause its writing to move across the stock.
export function grid(root,mat,cols,rows,point,uv=(s,t)=>[s,t],name){
  const p=[],q=[],ix=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows;
    p.push(...point(u,v));q.push(...uv(u,v));
    if(i&&j){const k=j*(cols+1)+i;ix.push(k-cols-2,k-cols-1,k,k,k-1,k-cols-2)}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(q,2));g.setIndex(ix);g.computeVertexNormals();
  return add(root,g,mat,[0,0,0],undefined,name);
}
export function mark(root,m,x,y,z,r=.003){
  return cyl(root,m,[x,y,z+.0006],r,.0012,10,r-.0004,alongZ);
}
export function tintedBox(root,m,pos,size,rad,color,opt={}){
  return tint(box(root,m,pos,size,rad,opt),color);
}
// The long edge rolls down to the underside over a 39 mm chamfer. On the
// short end, taper toward the middle to keep the timber above each fin thick.
export function worktop(root,m){
  const tray=group(root,'Hand-planed top');
  const w=1.89,d=.562,h=.039,lip=.013,r=.0048;
  const stock=boxGeo([w,h,d],r,{swap:'x',u:.368,v:.133,detail:2});
  const p=stock.attributes.position,n=stock.attributes.normal,uv=stock.attributes.uv;
  const A=.041,B=.028;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),t=Math.max(0,(h/2-lip-y)/(h-lip));
    const x=p.getX(i)*(1-2*A*t/w),z=p.getZ(i)*(1-2*B*t/d);
    p.setXYZ(i,x,y,z);
    // Inverse transpose of the sloped fascia's shear.
    if(t>0){
      const nx=n.getX(i)/(1-2*A*t/w),nz=n.getZ(i)/(1-2*B*t/d);
      const ny=n.getY(i)-(2*A*x/w*nx+2*B*z/d*nz)/(h-lip);
      const L=Math.hypot(nx,ny,nz);n.setXYZ(i,nx/L,ny/L,nz/L);
    }
    const face=stock.attributes.chartFace.getX(i);
    if(face===2||face===3)uv.setXY(i,.689-z,1.26+x);
    if(face>=4)uv.setXY(i,.689-d/2-(h*.5-y)-t*B*.27,1.26+x);
    if(face<2)uv.setXY(i,.689-z,1.26+(face===0?1:-1)*(w*.5-(h*.5-y)-t*A*.25));
  }
  // Spend the high-density rectangular light chart on the surface carrying
  // thin objects. Use per-vertex transport on the taper and underside.
  const ids=stock.attributes.chartFace;
  for(let i=0;i<ids.count;i++)ids.setX(i,ids.getX(i)===2?4:0);
  stock.userData.lmTop=[w,d,h/2];
  const surface=add(tray,stock,m.oiled,[0,TOP-h/2,.309],undefined,'Worktop');
  return surface;
}
