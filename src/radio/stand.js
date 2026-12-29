import * as T from 'three';
import {supportMaterial} from './contact.js';
import {group,box,cyl,turn} from '../base/form.js';
import {board,printAreas as atlas,X90} from './materials.js';
export const TOP=.534;
const shelf=.129;

// Insert a shoulder loop before tapering. Moving only the four bottom
// corners would taper the entire leg and open a gap at the shelf rail.
function taper(g){
  const {position:p,normal:n,uv}=g.attributes;
  const index=g.index.array,cut=.096-.2535;
  const points=[],normals=[],maps=[];
  function emit(v){
    const [x,y,z,nx,ny,nz,u,w]=v;
    const below=y<cut-1e-6;
    const slope=below?.128/.096:0;
    const size=1+slope*(y-cut);
    points.push(x*size,y,z*size);
    const normal=new T.Vector3(nx,ny*size-slope*(nx*x+nz*z),nz).normalize();
    normals.push(...normal.toArray());
    maps.push(u,w);
  }
  function cross(a,b){
    const t=(cut-a[1])/(b[1]-a[1]);
    return a.map((q,k)=>q+(b[k]-q)*t);
  }
  for(let i=0;i<index.length;i+=3){
    const tri=[index[i],index[i+1],index[i+2]].map(j=>[
      p.getX(j),p.getY(j),p.getZ(j),n.getX(j),n.getY(j),n.getZ(j),uv.getX(j),uv.getY(j)
    ]);
    for(const sign of [-1,1]){
      const area=[];
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3];
        if(sign*(a[1]-cut)>=0)area.push(a);
        if((a[1]-cut)*(b[1]-cut)<0)area.push(cross(a,b));
      }
      for(let k=1;k+1<area.length;k++){
        emit(area[0]);emit(area[k]);emit(area[k+1]);
      }
    }
  }
  g.setIndex(null);
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(maps,2));
}

export function table(room,m){
  const g=group(room,'Dovewing • night cabinet');
  // Planks follow their span. Two cuts through the same tree never use
  // identical portions of the veneer map.
  let j=0;
  function plank(name,mat,p,size,r=.0023,grain='x'){
    const k=++j;
    return box(g,mat,p,size,r,{name,u:k*.327%1.207,v:k*.643%1.16,swap:grain});
  }
  const top=plank('Nightstand top',supportMaterial(m.oilOak,m.contact),[0,TOP-.012,.253],[.642,.024,.496],.0056);
  // Linearize the upper face to remove the fraction of a millimetre of
  // distortion from the rounded plank's automatic edge-length unwrap.
  const {position,chartFace,uv}=top.geometry.attributes;
  for(let i=0;i<position.count;i++)if(chartFace.getX(i)===2){
    uv.setXY(i,.575-position.getZ(i),.964+position.getX(i));
  }
  // Four continuous posts, with a subtle taper below the lower rail. The
  // felt discs carry the load without the grain rubbing against the floor.
  const pads=[];
  for(const sx of [-1,1]){
    for(const z of [.043,.457]){
      const x=sx*.285;
      const post=plank('Leg',m.oilOak,[x,.2565,z],[.045,.507,.045],.0044,false);
      taper(post.geometry);
      pads.push(cyl(g,m.rubber,[x,.0015,z],.017,.003,22));
      if(z>.4)for(const y of [.119,.395,.481]){
        cyl(g,m.fumed,[x,y,.4796],.0041,.0008,16,undefined,X90);
      }
    }
    plank('Top rail',m.oilOak,[sx*.285,.439,.25],[.022,.142,.369],.0018,'z');
    plank('Shelf rail',m.oilOak,[sx*.275,.117,.25],[.025,.04,.369],.0016,'z');
  }
  plank('Back stile',m.fumed,[0,.439,.043],[.525,.142,.022]);
  plank('Drawer box',m.dark,[0,.434,.25475],[.516,.128,.3875]);
  plank('Running surface',m.oilOak,[0,.364,.246],[.525,.012,.425],.0014);
  plank('Drawer front',m.oilOak,[0,.439,.462],[.519,.135,.027],.0028);
  plank('Shelf cleat',m.oilOak,[0,.113,.045],[.525,.038,.023]);
  plank('Shelf lip',m.oilOak,[0,.113,.457],[.525,.038,.029]);
  const base=plank('Bookshelf',m.oilOak,[0,shelf-.009,.2495],[.525,.018,.386],.0016);
  // Two small mounting shoes hold the grip clear of the drawer front.
  for(const s of [-1,1]){
    const x=s*.06;
    cyl(g,m.oil,[x,.442,.4765],.011,.002,24,.0103,X90);
    cyl(g,m.brass,[x,.442,.489],.005,.024,20,undefined,X90);
    cyl(g,m.brass,[x,.442,.501],.008,.009,20,undefined,[0,0,Math.PI/2]);
    cyl(g,m.oil,[x,.434,.501],.002,.002,12);
  }
  const grip=turn(g,m.fumed,[0,.442,.501],[
    [0,-.0555],[.0069,-.0555],[.0084,-.0535],[.0089,-.039],
    [.0089,.039],[.0084,.0535],[.0069,.0555],[0,.0555]],24);
  grip.rotation.z=Math.PI/2;
  return {top,base,pads};
}

export function reading(room,m){
  // The books face spine-out. A thin solid page block is bound into
  // each pair of covers. Keep actual thickness changes between volumes.
  const books=[];
  let y=shelf;
  const volumes=[
    // width, thickness, depth, x, z, yaw, cloth
    [.317,.037,.225,-.023,.283,.027,m.leather],
    [.283,.034,.206,-.041,.277,-.058,m.lacquer],
    [.224,.023,.171,-.027,.286,.118,m.white]
  ];
  for(let i=0;i<volumes.length;i++){
    const [w,h,d,x,z,angle,pigment]=volumes[i];
    const b=group(room,['The Upper River','Garden ledgers','The old roads'][i],[x,y,z],angle);
    const t=i===2?.00126:.00243;
    box(b,pigment,[0,t*.5,0],[w,t,d],.00036);
    if(i===2)board(b,m.ink,[0,h-t*.5,0],[w,t,d],atlas.book,2);
    else box(b,pigment,[0,h-t*.5,0],[w,t,d],.00048);
    board(b,m.ink,[0,h*.5,-.0006],[w-.006,h-2*t,d-.007],atlas.pages,null);
    box(b,pigment,[0,h*.5,d*.5-.0021],[w-.0007,h-2*t,.0042],.00048);
    board(b,m.ink,[0,h*.5,d*.5+.00018],[w-.0013,h-.001,.00036],atlas.spines[i]);
    books.push(b);y+=h;
  }
  const sleeve=group(room,'Orchard at Night • sleeve',[.131,TOP,.352],-.174);
  const w=.177,d=.176;
  box(sleeve,m.lacquer,[0,.0005,0],[w,.001,d],.00021);
  box(sleeve,m.seal,[-.001,.0021,0],[w-.004,.0022,d-.004],.00062);
  board(sleeve,m.ink,[0,.0037,0],[w,.001,d],atlas.album,2,undefined,'Orchard at Night • East Bank');
  // Thin wrapped spine and slightly proud edge of the insert.
  box(sleeve,m.lacquer,[-w*.5-.0003,.0021,0],[.0006,.0042,d],.00023);
  box(sleeve,m.fumed,[w*.5-.0019,.0021,.003],[.0058,.0022,.141],.00038);
  return {books,sleeve};
}
