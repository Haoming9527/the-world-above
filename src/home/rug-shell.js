// Metered cloth surface, the compressed footprint of the actual woodwork,
// and the return of the bound edges. All coordinates here are rug local.
import * as T from 'three';
import {profile} from '../light/rug.js';
import {smooth,clamp,mix} from '../base/space.js';
const {sin,cos,abs,exp,hypot,PI}=Math;
const bump=(d,w)=>exp(-((d/w)**2));

export function bearings(rug,breakfast){
  const pads=[];
  rug.updateWorldMatrix(true,false);
  const inverse=rug.matrixWorld.clone().invert();
  for(const parent of [breakfast.table,breakfast.chair]){
    parent.updateWorldMatrix(true,true);
    for(const obj of parent.children){
      if(!obj.geometry||obj.geometry.userData.lmTop)continue;
      const relative=inverse.clone().multiply(obj.matrixWorld);
      const data=profile(obj.geometry,relative);
      if(!data)continue;
      const y=relative.elements[13];
      // The light uses the mean silhouette radius. Cloth bears against
      // the outside of the pad, including the corners of the felt polygon.
      const pos=obj.geometry.attributes.position,v=new T.Vector3();
      for(let k=0;k<data.length;k+=20){
        const x=data[k],z=data[k+1];
        let r=data[k+3];
        for(let i=0;i<pos.count;i++)if(abs(pos.getY(i))<1.e-6){
          v.fromBufferAttribute(pos,i).applyMatrix4(relative);
          const d=hypot(v.x-x,v.z-z);
          if(d<.035)r=Math.max(r,d);
        }
        pads.push({x,z,r,y});
      }
      break;
    }
  }
  return pads;
}

export class Skin {
  p=[];uv=[];colors=[];indices=[];
  add(x,y,z,u,v,a=1,b=a,c=a){
    this.uv.push(u,v);
    this.colors.push(a,b,c);
    return this.p.push(x,y,z)/3-1;
  }
  face(a,b,c){
    this.indices.push(a,b,c);
  }
  quad(a,b,c,d){
    this.indices.push(a,b,d,b,c,d);
  }
  finish(){
    const g=new T.BufferGeometry();
    for(const [name,data,n] of [['position',this.p,3],['uv',this.uv,2],['color',this.colors,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,n));
    g.setIndex(this.indices);g.computeVertexNormals();
    return g;
  }
}

// A washed wool warp shortens unevenly near its return. Fold memory is
// strongest in unweighted corners. The centre is bedded against the boards.
function cloth(config,pads){
  const {w,h,seed,t,body}=config;
  const bedside=body==='lichen';
  const a=w/2,b=h/2,phase=seed*1.088;
  return (x,z)=>{
    const dx=a-abs(x),dz=b-abs(z);
    const left=x<0,near=z>0;
    const sx=left?-1:1,sz=near?1:-1;
    const ribbon=Math.max(0,Math.min(dx,dz));
    const ex=1-smooth(0,.34,dx),ez=1-smooth(0,.28,dz);
    const corner=exp(-((dx/.076)**2+(dz/.102)**2));
    const cross=phase+.8*sx+.5*sz;
    const woven=.35*sin(8.3*x-3.7*z+phase)+.48*cos(11.8*z+3*x+phase)
       +.19*cos(36*z-6.32*x+phase)+.22*sin(32.5*x+27*z+.2);
    const warp=.0028*sin(z*4.1+phase)+.0019*cos(z*14.43+sx)+.00091*sin(z*34+sx*3.)
       +.00054*cos(z*73.5+phase);
    const weft=.0022*sin(5*x+phase)+.0023*cos(11*x+phase+sz*.3)
       +.00135*cos(x*27.09+sz)+.00082*sin(x*61+phase);
    let xx=x+ex*(warp-sx*.0023)-corner*sx*.0013;
    let zz=z+ez*(weft-sz*.0021)-corner*sz*.0012;
    xx=clamp(xx,x-.0085,x+.0085);
    zz=clamp(zz,z-.0085,z+.0085);

    // Low ridges left by folded storage, disturbed where the corner
    // catches a shoe. The fold dies away under the weight of the rug.
    let lift=0;
    if(bedside){
      lift+=.0015*bump(z-.23*x-.137,.061);
      lift+=.0094*bump(x+.126+.91*dz,.095)*bump(dz,.133)*(near?.5:1);
      lift+=.0044*bump(x-.282-.73*dz,.127)*bump(dz,.125);
      lift+=.0039*bump(z+.27-.62*dx,.071)*bump(dx,.127)*(!left?1:.33);
    }else{
      lift+=.0019*bump(x+.51-.055*z,.056)*bump(z-.726,.85);
      lift+=.0041*bump(z-.335+.31*dx,.072)*bump(dx,.195);
      lift+=.0117*bump(z-.794-.54*dx,.103)*bump(dx,.198)*(left?1:.44);
      lift+=.0046*bump(z+.9+.66*dx,.097)*bump(dx,.11)*(left?1:.37);
      lift+=.0074*bump(x+.842+1.24*dz,.135)*bump(dz,.16)*(near?1:.61);
      lift+=.0035*bump(x-.409-.38*dz,.086)*bump(dz,.148);
    }
    lift+=bump(ribbon,.059)*(.0008+.00056*weaveRipple(x,z,cross));
    lift+=corner*(left===near?.0094:.0038);
    const air=lift+.000070;
    const wool=t+(bedside?.0015:.00304)+.00081*woven-
      .0011*(1-smooth(0,.022,ribbon))-.0012*(1-smooth(0,.005,ribbon));
    let y=wool+air,down=air,pressure=0;
    for(const pad of pads){
      if(abs(x-pad.x)>.108||abs(z-pad.z)>.108)continue;
      const gap=hypot(x-pad.x,z-pad.z)-pad.r;
      const spread=smooth(.008,.04,gap);
      const reach=.0169+.0014*sin(152*x-109.71*z)+.0016*cos(163*z+97.1*x);
      const crush=1-smooth(.0011,reach,gap);
      xx=mix(x,xx,spread);zz=mix(z,zz,spread);
      // A raised shoulder sits beside the pressed wool. A small amount
      // of the displaced pile leans into the free part of the rug.
      const fold=.00087+.00029*sin(248*x-184.1*z+pad.z);
      y=mix(y,pad.y,crush)+fold*bump(gap-.9*reach,.0069)*(1-crush);
      pressure=crush;
      down*=1-crush;
    }
    const u=x+a;
    const v=b-z+.0011*sin(8*x+2.8*z)+.00076*cos(13*x-8*z)+.00032*sin(39*x+31*z+phase);
    return {x:xx,y,z:zz,u,v,down,pressure};
  };
}

function weaveRipple(x,z,p){
  return .97*sin(x*17.7+z*11+p)+.39*sin(42.33*z-29.88*x+3.7*p);
}

// Integrate the compressed pads into a regular grid with graded radial
// rings. An inscribed rim at least one felt radius wide prevents the
// projecting corners of a twelve-sided foot from lifting the fabric.
function stops(extent){
  const inner=extent/2-.086;
  const n=Math.ceil(2*inner/.031);
  const rim=[0,.0036,.0096,.019,.034,.056];
  return [...rim.map(u=>u-extent/2),
    ...Array.from({length:n+1},(_,i)=>mix(-inner,inner,i/n)),
    ...rim.slice().reverse().map(u=>extent/2-u)];
}

function patch(skin,sample,xs,zs,pads,w,h){
  const nx=xs.length,nz=zs.length;
  const write=(x,z)=>{
    const f=sample(x,z);
    return skin.add(f.x,f.y,f.z,f.u,f.v,1-.167*f.pressure);
  };
  const id=(i,j)=>j*nx+i;
  const skipped=new Uint8Array(nx*nz);
  const cells=new Uint8Array(nx*nz);
  const ix=new Uint32Array(nx*nz);
  const openings=[];
  for(const {x,z,r} of pads){
    const i0=xs.findLastIndex(q=>q<x-.041);
    const i1=xs.findIndex(q=>q>x+.041);
    const j0=zs.findLastIndex(q=>q<z-.041);
    const j1=zs.findIndex(q=>q>z+.041);
    if(i0<0||j0<0||i1<0||j1<0)throw Error('Foot off the rug');
    const border=[];
    for(let i=i0;i<i1;i++)border.push([i,j0]);
    for(let j=j0;j<j1;j++)border.push([i1,j]);
    for(let i=i1;i>i0;i--)border.push([i,j1]);
    for(let j=j1;j>j0;j--)border.push([i0,j]);
    for(let i=i0;i<i1;i++)for(let j=j0;j<j1;j++){
      const k=id(i,j);
      if(cells[k])throw Error('Overlapping foot sockets');
      cells[k]=1;
      if(i>i0&&j>j0)skipped[k]=1;
    }
    openings.push({border,x,z,r});
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)
    if(!skipped[id(i,j)])ix[id(i,j)]=write(xs[i],zs[j]);
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
    if(cells[id(i,j)])continue;
    const a=ix[id(i,j)],b=ix[id(i,j+1)],c=ix[id(i+1,j+1)],d=ix[id(i+1,j)];
    if((i+j)%2)skin.quad(b,c,d,a);
    else skin.quad(a,b,c,d);
  }
  for(const {border,x,z,r} of openings){
    // Ring directions follow the border with midpoint inserts on the
    // wide sectors. All rings are linked to the same outside indices.
    const outer=border.map(([i,j])=>ix[id(i,j)]);
    const angles=border.map(([i,j])=>Math.atan2(zs[j]-z,xs[i]-x));
    const dirs=[],joins=[];
    for(let i=0;i<angles.length;i++){
      const a=angles[i],b=angles[(i+1)%angles.length];
      const arc=(b-a+2*PI)%(2*PI);
      const n=Math.ceil(arc/.279);
      for(let j=0;j<n;j++){
        const u=a+j*arc/n;
        dirs.push([cos(u),sin(u)]);
        joins.push((i+Math.round(j/n))%outer.length);
      }
    }
    let prev=null;
    const centre=write(x,z);
    for(const d of [r+.00035,r+.0011,r+.0029,r+.0059,r+.0092,r+.0124,r+.016,r+.023]){
      const row=dirs.map(([xx,zz])=>write(x+d*xx,z+d*zz));
      for(let i=0;i<row.length;i++){
        const j=(i+1)%row.length;
        if(prev)skin.quad(prev[i],prev[j],row[j],row[i]);
        else skin.face(centre,row[j],row[i]);
      }
      prev=row;
    }
    for(let i=0;i<prev.length;i++){
      const j=(i+1)%prev.length;
      skin.face(prev[i],prev[j],outer[joins[i]]);
      if(joins[i]!==joins[j])skin.face(prev[j],outer[joins[j]],outer[joins[i]]);
    }
  }
}

// Sample the actual perimeter polyline. The binding attaches to identical
// boundary coordinates, including where the fringe starts or ends a knot.
function boundary(sample,along,offset,side){
  const at=(u)=>side?sample(offset,u):sample(u,offset);
  const pts=along.map(at);
  return u=>{
    let lo=0,hi=pts.length-1;
    while(hi-lo>1){
      const m=(hi+lo)>>1;
      if(along[m]<=u)lo=m;else hi=m;
    }
    const d=clamp((u-along[lo])/(along[hi]-along[lo]),0,1);
    const a=pts[lo],b=pts[hi];
    return {x:mix(a.x,b.x,d),y:mix(a.y,b.y,d),z:mix(a.z,b.z,d),down:mix(a.down,b.down,d)};
  };
}

export function dress(config,pads){
  const {w,h,t}=config;
  const sample=cloth(config,pads);
  const xs=stops(w),zs=stops(h);
  const top=new Skin();
  patch(top,sample,xs,zs,pads,w,h);
  const geo=top.finish();
  geo.userData.lmTop=[w,h,t+.00007];
  geo.userData.lmDrape=true;
  return {geo,sample,xs,zs,
    side:s=>boundary(sample,zs,s*w/2,true),
    end:s=>boundary(sample,xs,s*h/2,false)};
}

