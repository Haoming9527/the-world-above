import * as T from 'three';
import {add,boxGeo,quad,material,luminary,turn as spin} from '../base/form.js';
import {rects} from './register.js';

export const H=Math.PI/2,flat=[-H,0,0],both=[-1,1];
export const v=(...p)=>new T.Vector3(...p);
export const timber=Object.freeze({swap:'x',detail:1});
export function palette({loader,surface,field,compact},m){
  const folder=compact?'/grafts/compact/':'/grafts/';
  function texture(key,col=true,pitch){
    const t=loader.load(key+'.webp');
    t.colorSpace=col?T.SRGBColorSpace:T.NoColorSpace;
    t.anisotropy=compact?4:8;
    if(pitch){
      t.wrapS=t.wrapT=T.RepeatWrapping;
      t.repeat.set(1/pitch[0],1/pitch[1]);t.updateMatrix();
    }
    t.name=key;
    return t;
  }
  const name=(a,label,albedo,power)=>{
    a.name=label;
    if(albedo)a.userData.albedo=albedo;
    if(power)a.userData.bakePower=power;
    return a;
  };
  const pigment=(label,albedo,roughness,metalness=0,params={})=>
    name(material(0xffffff,roughness,metalness,{vertexColors:true,...params}),label,albedo);
  const mapped=(id,gloss,label,c,span,attr={})=>name(material(0xffffff,gloss,0,{
    map:texture(folder+id,true,span),normalMap:texture(folder+id+'-n',false,span),...attr
  }),label,c);
  const metal=texture('/cafe/copper-rm',false,[.541,.541]);
  // Both finishes read different areas of one sheet. Share its GPU allocation.
  const register=texture(folder+'register');
  return {
    ...m,
    compost:field('bank',{color:0x846953,normalScale:1.12}),
    drawing:name(material(0xffffff,.797,0,{map:texture(folder+'boat')}),'School drawing',[.657,.595,.441]),
    mat:mapped('bench',.669,'Cutting rubber',[.046,.113,.092]),
    bark:mapped('bark',.56,'Pear bark',[.166,.064,.026],[.108,.212],{vertexColors:true}),
    apron:surface('linen',{vertexColors:true,side:T.DoubleSide}),
    claypot:mapped('pot',.79,'Earthenware',[.375,.118,.046],null,{vertexColors:true}),
    oakwork:surface('oak',{vertexColors:true}),
    quarry:surface('terrazzo',{vertexColors:true,normalScale:.67}),
    green:surface('plaster',{color:0x537365,normalScale:.62}),
    bronze:name(material(0xffffff,.944,1,{
      map:texture('/cafe/copper',true,[.541,.541]),
      normalMap:texture('/cafe/copper-n',false,[.541,.541]),roughnessMap:metal,metalnessMap:metal
    }),'Planished copper',[.505,.165,.073]),
    paint:pigment('Archive casework',[1,1,1],.674),
    hardware:pigment('Fittings',[1,1,1],.366,.695),
    enamelware:pigment('Fired slip',[.927,.901,.888],.329,.022,{
      map:texture('/library/ash',true,[.2816,.2816]),normalMap:texture('/library/relief',false,[.2816,.2816])
    }),
    growth:mapped('bloom',.78,'Spring foliage',[.283,.289,.134],null,{side:T.DoubleSide,vertexColors:true}),
    paper:name(material(0xffffff,.753,0,{map:register}),'Roll of trees',[.502,.456,.325]),
    inscribed:name(material(0xffffff,.402,.628,{map:register}),'Brass check',[.597,.341,.131]),
    opal:name(luminary(0xffd29a,3.51,0xf4e5c9),'Grafting Room pendant',null,22),
    grow:name(luminary(0xffe8bc,3.19,0xe8d8c5),'Trellis lamp',null,19)
  };
}

// Apply a pigment to a continuous finish. Colors are specified in sRGB.
export function dye(o,c){
  const g=o.geometry,p=g.getAttribute('position'),n=p.count,arr=new Float32Array(n*3),col=new T.Color();
  if(typeof c!=='function')col.set(c);
  for(let i=0;i<n;i++){
    if(typeof c==='function')col.set(c(p.getX(i),p.getY(i),p.getZ(i),i));
    col.toArray(arr,3*i);
  }
  g.setAttribute('color',new T.BufferAttribute(arr,3));
  return o;
}
export const paint=(g,p,c,pos,d,r=0,opts)=>dye(box(g,p.paint,pos,d,r,opts),c);
export const wood=(g,p,c,pos,d,r=0,opts=timber)=>dye(box(g,p.oakwork,pos,d,r,opts),c);
export const slip=(g,p,c,pos,d,r=0,opts)=>dye(box(g,p.enamelware,pos,d,r,opts),c);

export function registerUV(key,u,t){
  const [x,y,w,h]=rects[key];
  return [(x+.5+u*(w-1))/2048,1-(y+.5+(1-t)*(h-1))/2048];
}
export function print(g,p,key,pos,d,rot,metal=false){
  const label=quad(g,metal?p.inscribed:p.paper,pos,d,rot,false,key);
  const uv=label.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,...registerUV(key,uv.getX(i),uv.getY(i)));
  return label;
}

// Regular, curved surfaces. The first axis crossed with the second gives
// the front-face direction, also for the curled paper and the sink basin.
export function grid(g,m,cols,rows,sample,name){
  const pos=[],index=[],uv=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,t=j/rows,[x,y,z,a=u,b=t]=sample(u,t,i,j);
    pos.push(x,y,z);uv.push(a,b);
    if(i===0||j===0)continue;
    const k=i+j*(cols+1),a0=k-cols-2;
    index.push(a0,a0+1,k,a0,k,k-1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return add(g,geo,m,[0,0,0],null,name);
}

// Skip the collapsed half of each quad at a pole on the axis of a lathe.
// Every surviving triangle has three distinct physical vertices.
export function turn(g,m,pos,profile,segments=36){
  const o=spin(g,m,pos,profile,segments);
  if(profile.some(([r])=>r===0)){
    const a=o.geometry.index.array,kept=[];
    const pole=i=>profile[a[i]%profile.length][0]===0?1:0;
    for(let k=0;k<a.length;k+=3)if(pole(k)+pole(k+1)+pole(k+2)<2)kept.push(a[k],a[k+1],a[k+2]);
    o.geometry.setIndex(kept);
  }
  return o;
}

// A drawer front or a tile repeats its moulding, even if the finish
// varies. Keep one temporary shape per section during construction.
const sections=new Map();
export function box(parent,m,pos,dims,r=0,opts={}){
  const id=dims.join('/')+'/'+r+'/'+(opts.swap??'')+'/'+(opts.detail??'');
  let base=sections.get(id);
  if(!base){
    base=boxGeo(dims,r,{swap:opts.swap,detail:opts.detail});
    sections.set(id,base);
  }
  const geo=new T.BufferGeometry().copy(base);
  geo.userData={...base.userData};
  if(opts.u||opts.v){
    const uv=geo.attributes.uv.array;
    for(let i=0;i<uv.length;i+=2){
      uv[i]+=opts.u||0;uv[i+1]+=opts.v||0;
    }
  }
  return add(parent,geo,m,pos,opts.rot,opts.name);
}
export function clearSections(){sections.clear()}
