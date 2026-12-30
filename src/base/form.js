import {leanStart} from './budget.js';
// Small construction primitives used for the hand-detailed parts of the set.
// Centred, in metres. Grains and grout are measured in the actual plane of the face.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {Y,TAU,rng} from './space.js';

export const group=(parent,name='',xyz=[0,0,0],yaw=0)=>{
  const g=new T.Group();
  g.position.set(...xyz);g.rotation.y=yaw;g.name=name;parent?.add(g);return g;
};
export function material(color,roughness=.62,metalness=0,params={}){
  return new T.MeshStandardMaterial({color,roughness,metalness,...params});
}
export function luminary(color,power,shadeColor=0xc8c2af){
  return material(shadeColor,.6,0,{emissive:color,emissiveIntensity:power});
}
export function add(parent,geo,mat,xyz=[0,0,0],rot,name){
  const m=new T.Mesh(geo,mat);
  if(xyz)m.position.set(...xyz);
  if(rot)m.rotation.set(...rot);
  m.name=name||mat.name||'part';
  m.castShadow=!mat.transparent;
  m.receiveShadow=true;
  parent?.add(m);
  return m;
}
export function quad(parent,mat,pos,[w,h],rot,metric=true,name){
  const g=new T.PlaneGeometry(w,h);
  if(metric)scaleUV(g,w,h);g.userData.lmPlane=[w,h];
  return add(parent,g,mat,pos,rot,name);
}
export function scaleUV(g,w,h,x=0,y=0){
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w+x,uv.getY(i)*h+y);
  return g;
}
export function boxGeo([w,h,d],r=0,uvOpts={}){
  const {u=0,v=0,swap=false,normalised=false,detail=r>.014?2:1}=uvOpts;
  const g=r?new RoundedBoxGeometry(w,h,d,detail,Math.min(.499*Math.min(w,h,d),r)):new T.BoxGeometry(w,h,d);
  if(!normalised){
    const t=g.attributes.uv;
    for(let i=0;i<t.count;i++){
      const f=Math.floor(6*i/t.count);
      const a=t.getX(i)*(f<2?d:w),b=t.getY(i)*(f===2||f===3?d:h);
      const cross=swap===true || (swap==='x'&&f>1) || (swap==='z'&&f<2);
      t.setXY(i,u+(cross?b:a),v+(cross?a:b));
    }
  }
  // Keep chart identity at a rounded corner even if texture coordinates coincide.
  const last=g.attributes.position.count;
  if(w*h+w*d+h*d>.068){
    const id=new Uint8Array(last);
    for(let i=0;i<last;i++)id[i]=Math.floor(i*6/last);
    g.setAttribute('chartFace',new T.BufferAttribute(id,1));
  }
  g.clearGroups();
  // mergeVertices starts by cloning its argument. Cloning a rounded box
  // constructs a fresh fillet before copying the input attributes. The
  // ungrouped positions, UVs, normals and face IDs are sufficient here.
  let output=g;
  if(r){
    const source=new T.BufferGeometry();
    source.index=g.index;source.attributes=g.attributes;
    output=mergeVertices(source,1e-6);
  }
  if(output.hasAttribute('chartFace'))output.userData.lmBox=[w,h,d];
  return output;
}
export function box(parent,mat,pos,size,r=0,opts={}){
  return add(parent,boxGeo(size,r,opts),mat,pos,opts.rot,opts.name);
}
export function cyl(parent,mat,pos,rad,height,segments=32,top=rad,rot){
  const g=new T.CylinderGeometry(top,rad,height,segments,1);
  scaleUV(g,TAU*(rad+top)*.5,height);
  g.clearGroups();return add(parent,g,mat,pos,rot);
}
export function peg(parent,mat,a,b,radius,segments=20,r2=radius){
  const av=new T.Vector3(...a),bv=new T.Vector3(...b);
  const m=cyl(parent,mat,av.clone().lerp(bv,.5).toArray(),radius,av.distanceTo(bv),segments,r2);
  m.quaternion.setFromUnitVectors(Y,bv.sub(av).normalize());
  return m;
}
export function ball(parent,mat,pos,rad,segments=24){
  const g=new T.SphereGeometry(1,segments,Math.round(segments*.67));
  const sizes=Array.isArray(rad)?rad:[rad,rad,rad];
  g.scale(...sizes);
  scaleUV(g,TAU*sizes[0],Math.PI*sizes[1]);
  return add(parent,g,mat,pos);
}
export function wire(parent,mat,points,radius,sides=9,segments=0,closed=false){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed);
  const g=new T.TubeGeometry(path,segments||Math.max(18,points.length*5),radius,sides,closed);
  scaleUV(g,path.getLength(),TAU*radius);
  return add(parent,g,mat);
}
export function ring(parent,mat,pos,rad,thickness,rot=[Math.PI/2,0,0],steps=40){
  const g=new T.TorusGeometry(rad,thickness,9,steps);
  scaleUV(g,TAU*rad,TAU*thickness);
  return add(parent,g,mat,pos,rot);
}
// Profile follows the exterior upwards from the underside, then folds back
// down the inside to produce a hollow, closed shell with a real lip.
export function turn(parent,mat,pos,profile,segments=48){
  const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),segments);
  let length=0;const lengths=[0];
  for(let i=1;i<profile.length;i++){
    const [x,y]=profile[i-1],[u,v]=profile[i];
    length+=Math.hypot(u-x,v-y);lengths.push(length);
  }
  const uv=g.attributes.uv, w=Math.max(...profile.map(p=>p[0]))*TAU;
  for(let i=0;i<uv.count;i++)uv.setXY(i,w*uv.getX(i),lengths[i%profile.length]);
  return add(parent,g,mat,pos);
}
export function roundShape(w,h,r=0){
  const a=w/2,b=h/2,shape=new T.Shape();
  shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);
  shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);
  shape.lineTo(-a+r,b);shape.quadraticCurveTo(-a,b,-a,b-r);
  shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);shape.closePath();
  return shape;
}
export function panel(parent,mat,pos,[w,h,thick],radius,bevel=.001,rot){
  const g=new T.ExtrudeGeometry(roundShape(w-bevel*2,h-bevel*2,radius),{depth:thick-bevel*2,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:6});
  g.translate(0,0,-thick*.5+bevel);
  g.clearGroups();return add(parent,mergeVertices(g),mat,pos,rot);
}
function raster(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  if(!ctx){
    canvas.width=canvas.height=1;
    throw Error('Canvas memory exhausted');
  }
  draw(ctx,w,h);return canvas;
}
export function painted(w,h,draw){
  const texture=new T.CanvasTexture(raster(w,h,draw));texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
  return texture;
}
// Uploaded enamel has a complete GPU copy, including mips. Keep its
// drawing instructions instead of pinning another full RGBA canvas. The
// shared source can paint synchronously for a re-upload, clone or export.
// Live boards and non-repeatable painters retain their ordinary canvases.
function unpin(map,w,h,draw){
  const {source}=map;
  let image=new WeakRef(map.image);
  map.onUpdate=()=>{
    map.onUpdate=null;
    if(source.data!==image.deref()||!Object.getOwnPropertyDescriptor(source,'data')?.configurable)return;
    Object.defineProperty(source,'data',{
      configurable:true,enumerable:true,
      get(){
        const current=image.deref();
        if(current)return current;
        const canvas=raster(w,h,draw);
        image=new WeakRef(canvas);
        return canvas;
      },
      set(value){
        Object.defineProperty(this,'data',{configurable:true,enumerable:true,writable:true,value});
      }
    });
  };
}
// WebKit can hold canvas backing stores past the end of a frame. Paint a
// reproducible print only when Three actually asks for its pixels. WebGL
// has copied the source by onUpdate, so reset its backing store immediately.
// A later upload (including a shared clone) can request the same pixels.
function stagedPrint(w,h,draw){
  const map=new T.CanvasTexture(null);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  let pending;
  Object.defineProperty(map.source,'data',{
    configurable:true,enumerable:true,
    get(){return pending??=raster(w,h,draw)},
    set(value){
      pending=undefined;
      map.onUpdate=null;
      Object.defineProperty(this,'data',{configurable:true,enumerable:true,writable:true,value});
    }
  });
  map.onUpdate=()=>{
    if(!pending)return;
    pending.width=pending.height=1;
    pending=undefined;
  };
  return map;
}
// Draw static signs in their original design coordinates. A coarse pointer
// selects a smaller backing store independently of orientation or HUD state.
// Use fullResolution for fine type and retainCanvas for a painter that
// cannot reproduce its pixels on a fresh context.
export function paper(w,h,draw,{fullResolution=false,retainCanvas=false,...params}={}){
  const lean=leanStart();
  const coarse=w*h>=65536&&(lean||globalThis.matchMedia?.('(pointer: coarse)').matches);
  const small=!fullResolution&&coarse&&w>512&&w*h>=300000;
  const scale=lean&&coarse?Math.min(1,Math.sqrt((fullResolution?196608:81920)/(w*h))):small?2/3:1;
  const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
  const render=scale<1?g=>{
    g.save();g.scale(width/w,height/h);draw(g,w,h);g.restore();
  }:draw;
  const staged=lean&&!retainCanvas;
  const map=staged?stagedPrint(width,height,render):painted(width,height,render);
  if(!staged&&coarse&&!retainCanvas&&typeof WeakRef==='function')unpin(map,width,height,render);
  const mat=material(0xffffff,.78,0,{map,...params});
  mat.userData.albedo=[.49,.45,.38];
  return mat;
}
export function leaf(parent,mat,pos,size,rot,name){
  return quad(parent,mat,pos,size,rot,false,name);
}
export function axisLabel(parent,str,pos,w,color,base,rot,h=w*.23){
  const w0=512,h0=Math.max(32,Math.round(w0*h/w));
  const m=paper(w0,h0,(g,ix,iy)=>{
    g.fillStyle=base;g.fillRect(0,0,ix,iy);g.fillStyle=color;
    g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.round(iy*.62)+'px sans-serif';
    g.fillText(str,ix/2,iy*.51,ix*.92);
  });
  return leaf(parent,m,pos,[w,h],rot,str);
}
export const mobile=(o)=>{o.userData.dynamic=true;return o};
export const visualOnly=(o)=>{o.userData.skipBake=true;return o};
export function staticTree(tree,visit){
  if(!tree.visible||tree.userData.dynamic||tree.userData.skipBake)return;
  if(tree.isMesh&&!tree.isInstancedMesh&&!tree.isSkinnedMesh)visit(tree);
  for(const o of tree.children)staticTree(o,visit);
}
