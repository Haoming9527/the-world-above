import {archForm,framework,rib,ironwork} from './arch.js';
import {services} from './services.js';
import {fittingReach} from './reach.js';
import {group} from '../base/form.js';
import {mix,smooth} from '../base/space.js';
import {works} from '../quay/works.js';
import {bearings} from './alignment.js';
import {Sheets} from './surfaces.js';
import {pickets} from './pickets.js';
import {fittings,seating,seatDetails} from './furniture.js';

const sides=[-1,1];
const deep=0x365f53,shade=0x203d36,cap=0xd0a363;
const brass={metal:.77,rough:.915};
const nearby={level:3};
const close={level:4};
const roadColor={
  east:0x847f70,weir:0x806c5f,locks:0x666b66,works:0x706c63,
  gardens:0x8a7f72,nursery:0x7e736b,island:0x6d7064
};

// The river opening is supported from outside the ferry reservation.
// The main spans carry a pair of closed edge boxes. They climb above the
// walkway in the middle. The longer reaches also have a tied bowstring.
function crown(r,t){
  if(!r.clear)return 0;
  const [a,b]=r.clear;
  return smooth(-.38,1,1-Math.abs(2*t-a-b)/(b-a));
}
function underbody(r,sheet,f,rows,distant){
  const w=r.radius;
  const c=t=>crown(r,t);
  const crownRise=archForm(r)?.57:1.038;
  const wing=t=>-.216+crownRise*c(t);
  const throat=t=>w+.013+.286*c(t);
  const m=distant?f.wash:f.rail;
  const base=distant?0x274239:deep;
  for(const side of sides){
    const opt={reverse:side<0};
    const q=side*w;
    // Deck edge, water channel and projecting drip. The bronze edge folds
    // over a slight bevel and reflects a different slice of the sky.
    const out=t=>side*throat(t),top=t=>wing(t);
    if(distant)sheet.strip(m,rows,[q,0],[out,top],base,opt);
    else{
      sheet.strip(m,rows,[q,.004,0],[q,top,top],shade,opt);
      sheet.strip(m,rows,[q,top,0],[out,top,.126],cap,{...opt,...brass});
      sheet.strip(m,rows,[out,top,0],[out,t=>top(t)-.041,-.041],cap,{...opt,...brass});
    }
    sheet.strip(m,rows,[out,distant?top:t=>top(t)-.041,top],[q,-.54,-.54,.8],base,opt);
    sheet.strip(m,rows,[q,-.54],[q*.624,-1.5,undefined,.55],base,opt);
    if(!distant&&!r.ramp){
      const drip=q+side*.044;
      sheet.section(m,rows,[[q,-.545,0],[drip,-.56,.044],[drip,-.601,.084],[q*.956,-.608,.277]],
        0x507661,opt);
      sheet.strip(m,rows,[q*.828,-.995],[q*.766,-1.154],0x295248,opt);
      sheet.section(m,rows,[[q*.611,-1.494],[q*.586,-1.561],[q*.559,-1.561],[q*.545,-1.494]],
        0x3f6954,opt);
    }
  }
  sheet.strip(m,rows,[w*.624,-1.5],[-w*.624,-1.5],distant?0x373c35:0x45534d,{tone:.76});
}

// Pick a bearing width independent of the approach pitch. Each stainless
// shoe seats on a steel cap. The stone shaft extends into the river bed.
function pier(app,r,u,f,k){
  const w=r.radius;
  const h=r.grade(u),land=r.surveyed(u);
  const depth=h-land+.7;
  const s=r.S(u),z=r.Z(u);
  const submerged=land< -2.53;
  k.set(r.frame(u)).detail(0);
  if(depth<2.8){
    k.box(f.masonry,0,-1.03,0,1.47,1.19,w*1.5,{tone:.75});
    return;
  }
  const os=w*.49;
  const capY=-1.947,top=-Math.min(depth-.29,4.28);
  const d=w*.69+.66,dx=2.045;
  k.box(f.masonry,0,(top-depth)*.5,0,dx,depth+top,d,{tone:.642});
  const shoe=.285;
  k.box(f.paint,0,top-.03,0,dx+.13,.27,d+.16);
  k.box(f.char,0,capY,0,1.54,.37,w*1.35);
  k.box(f.paint,0,capY-.214,0,1.61,.082,w*1.30,nearby);
  for(const sign of sides){
    const dz=sign*(os-w*.219),dy=capY-top;
    const y=(capY+top)/2,z1=sign*os;
    k.box(f.paint,0,y,z1-dz*.5,1.223,Math.hypot(dy,dz)+.05,.398,{rot:[Math.atan2(dz,dy),0,0]});
    k.box(f.pad,0,-1.626,z1,.964,shoe,.782);
    k.box(f.copper,0,-1.544,z1,1.16,.058,.858,{level:1});
    k.box(f.grit,0,-1.735,z1,1.13,.073,.915,{level:1});
  }
  if(submerged){
    // The stone armour has a splash band and a replaceable timber fender.
    const line=-2.5-h;
    k.box(f.masonry,0,line-.21,0,dx+.37,.972,d+.456,{tone:.376});
    k.box(f.char,0,line+.325,0,dx+.49,.146,d+.56);
    for(const sign of sides){
      const plane=sign*(d*.5+.367);
      for(const ax of [-.686,.686]){
        k.box(f.char,ax,line+.13,plane,.252,2.14,.255,{level:1});
        k.box(f.marker,ax,line+.839,plane,.267,.21,.269,{level:2});
      }
      k.box(f.char,0,line+.086,plane+sign*.133,1.954,.26,.128,{level:1});
    }
  }else app.barriers.box(s,z,dx+.12,d+.22,land-.6,h+top+.17,r.angle);
}

export function structure(app,parent,r,f){
  const root=group(parent,r.name);
  const k=works(app,{parent:root,name:r.name+' • foundations'});
  for(const u of bearings(r))pier(app,r,u,f,k);
  framework(r,f,k);
  // Close each abutment against the bank with a solid block.
  for(const u of [r.start+.226,r.length-.226]){
    k.set(r.frame(u)).detail(0);
    k.box(f.char,0,-.846,0,.45,1.315,r.width-.04);
  }
  seating(app,r);
  k.commit();
  const low=group(root,r.name+' • distant');
  const shell=new Sheets(r);
  const coarse=(a,z)=>{
    const n=Math.ceil((z-a)/8);
    return Array.from({length:n+1},(_,i)=>mix(a,z,i/n));
  };
  const rows=coarse(r.start,r.length);
  underbody(r,shell,f,rows,true);
  rib(r,shell,f,true);
  shell.strip(f.wash,rows,[-r.radius,0],[r.radius,0],0x8a8376);
  for(const side of sides){
    const q=side*(r.radius-.117);
    for(const [a,b] of r.rails(side)){
      const rail=coarse(a,b);
      shell.strip(f.wash,rail,[q,.957],[q,1.216],0x4d5546,{reverse:side>0});
      shell.strip(f.wash,rail,[q,1.216],[q,.957],0x4d5546,{reverse:side>0});
    }
  }
  const basic=shell.commit(low,r.name,app.shadows);
  app.quay.light.decorate(low);
  const bounds=basic[0].geometry.boundingSphere;
  const center=bounds.center.clone(),radius=bounds.radius;
  return {r,root,basic,k,low,center,radius};
}

function walkway(r,f,b){
  const rows=r.cuts(r.start,r.length,2.02),w=r.radius;
  const q=roadColor[r.id]?Math.min(w*.425,1.745):0;
  if(q>0)b.strip(f.lane,rows,[-q,0],[q,0],roadColor[r.id],{kind:0});
  for(const side of sides){
    let inset=q;
    const reverse=side<0;
    const pave=(m,next,c,kind=1,tone=1)=>{
      if(next<=inset)return;
      b.strip(m,rows,[side*inset,0],[side*next,0],c,{reverse,kind,tone});
      inset=next;
    };
    if(q>0){
      pave(f.lane,q+.09,0xe9c58e);
      pave(f.lane,q+.14,0x645347);
    }
    const panels=Math.max(1,Math.round((w-inset-.55)/1.4));
    const margin=inset;
    for(let i=1;i<=panels;i++)
      pave(f.foot,mix(margin,w-.55,i/panels),0xffffff,1,r.id==='wetlands'?.83:.993);
    pave(f.lane,w-.274,0xad9e85);
    pave(f.lane,w,0x756b55);
  }
}

function coping(r,f,sheet,a,b,sign){
  const q=r.radius,reverse=sign<0;
  const rows=r.cuts(a,b,2.48);
  const band=(profile,tint,params={})=>{
    let v=0;
    const pts=profile.map(([x,y],i)=>{
      if(i)v+=Math.hypot(x-profile[i-1][0],y-profile[i-1][1]);
      return [(q-x)*sign,y,v];
    });
    sheet.section(f.rail,rows,pts,tint,{reverse,...params});
  };
  // Each shoe sits above the stone curb. Warm lenses are recessed under
  // a metal return. The cap and the inner grip have different edge radii.
  band([[.284,-.012],[.284,.076],[.243,.103]],0x6c745e);
  band([[.243,.103],[.243,.119]],0xffd595,{light:2.05});
  band([[.243,.119],[.286,.125],[.286,.152],[.257,.171],[.024,.171],[.001,.147],[.001,0]],deep);
  band([[.158,1.117],[.158,1.162],[.144,1.178],[.008,1.178],[.008,1.105],[.158,1.117]],shade);
  band([[.162,1.167],[.162,1.192],[.156,1.205],[.141,1.215],[.02,1.215],[.008,1.205],[.002,1.192],[.002,1.167]],
    cap,{...brass,patina:1});
}

function balustrade(r,f,k,a,b,side){
  const w=r.radius;
  const q=side*(w-.103),tilt=side*.085;
  const capLine=side*(w-.081);
  for(let j=Math.max(1,Math.ceil((a-.075)/6));j*6+.325<b-.23;j++){
    const u=j*6+.325;
    const slope=Math.atan((r.h(u+.08,capLine)-r.h(u-.08,capLine))/.16);
    const pad={rot:[0,0,slope],level:3};
    k.set(r.frame(u,capLine));
    k.box(f.copper,0,1.197,0,.09,.046,.168,pad);
    k.box(f.gold,0,1.219,0,.079,.007,.144,pad);
    for(const sign of sides){
      k.post(f.char,0,1.222,sign*.043,.009,.004,{...pad,seg:6,level:4});
      k.post(f.gold,0,1.224,sign*.043,.005,.003,{...pad,seg:6,level:4});
    }
  }
  const posts=[a+.047];
  for(let i=Math.ceil((a+.21)/2.16);i*2.16<b-.21;i++)posts.push(i*2.16);
  posts.push(b-.047);
  for(let j=0;j<posts.length;j++){
    const u=posts[j],v=posts[j+1];
    k.set(r.frame(u,q));
    k.box(f.paint,0,.655,0,.083,1.012,.104,{level:2,rot:[tilt,0,0]});
    k.box(f.char,0,.201,-side*.039,.166,.063,.142,nearby);
    k.box(f.copper,0,.234,-side*.038,.142,.017,.126,nearby);
    // The grip is fixed to a fork, not tangent to an unsupported end.
    k.box(f.paint,0,.849,-side*.069,.069,.062,.208,nearby);
    k.box(f.gold,0,.886,-side*.147,.068,.067,.045,nearby);
    for(const sign of sides)k.post(f.gold,sign*.057,.249,-side*.065,.011,.022,{...close,seg:6});
    if(j===posts.length-1)continue;
    const q1=side*(w-.263);
    const p=r.frame(u,q1);
    const grade=(r.h(v,q1)-r.h(u,q1))/(v-u);
    k.set(p);
    k.peg(f.gold,[-.007,.945,0],[v-u+.007,.945+grade*(v-u),0],.034,{seg:12,level:2});
    if((j%3)===0)k.peg(f.copper,[-.043,.945-.043*grade,0],[.043,.945+.043*grade,0],.037,{seg:12,level:3});
  }
}

export function detail(app,item,f,signs,light){
  const {root,r}=item;
  const g=group(root,r.name+' • walks');
  const b=new Sheets(r);
  walkway(r,f,b);
  underbody(r,b,f,r.cuts(),false);
  rib(r,b,f,false);
  const k=works(app,{parent:g,name:r.name+' • parapet',light});
  for(const sign of sides)for(const [a,z] of r.rails(sign)){
    coping(r,f,b,a,z,sign);
    balustrade(r,f,k,a,z,sign);
  }
  ironwork(r,f,k);
  services(r,f,k);
  const sign=fittings(app,k,r,f,signs);
  k.commit();
  const arms=seatDetails(k,r,f);
  const select=fittingReach(k);
  const surfaces=b.commit(g,r.name);
  const blades=item.blades??=pickets(app,g,r,f.paint);
  g.add(blades.solid,blades.distant);
  app.quay.light.decorate(g);
  function release(){
    root.remove(g);
    for(const mesh of surfaces)mesh.geometry.dispose();
    sign?.geometry.dispose();
    arms?.geometry.dispose();arms?.dispose();
    for(const part of k.stock){
      // Only the instance buffers belong to this crossing. Primitive vertex
      // and index arrays are shared with the other civic buildings.
      const geometry=part.geometry;
      for(const name of ['position','normal','uv'])geometry.deleteAttribute(name);
      geometry.setIndex(null);
      part.dispose();geometry.dispose();
    }
    g.clear();
  }
  return {group:g,surfaces,k,blades,sign,arms,release,select};
}

export function prepareFinishes(app,parent,item,f){
  // Include these shader variants in the application's asynchronous
  // compilation. The actual spans are constructed once they approach.
  if(!item)return;
  const g=group(parent,'Public ways • shader preparation');
  g.visible=false;
  const samples=new Sheets(item.r);
  for(const m of [f.foot,f.lane,f.rail])samples.strip(m,[0,1],[-.5,0],[.5,0],0xffffff);
  samples.commit(g,'Section');
  item.blades=pickets(app,g,item.r,f.paint);
}

export function sharedFinishes(light){
  const cache=new Map();
  return {decorate(root){
    root.traverse(o=>{
      if(!o.isInstancedMesh)return;
      const mat=o.material;
      const key=[mat.customProgramCacheKey(),mat.map?.id,mat.normalMap?.id,mat.roughnessMap?.id,
        mat.emissive.getHex(),mat.emissiveIntensity,mat.side,mat.transparent].join('.');
      const known=cache.get(key);
      if(!known)cache.set(key,mat);
      else o.material=known;
    });
    light.decorate(root);
  }};
}
