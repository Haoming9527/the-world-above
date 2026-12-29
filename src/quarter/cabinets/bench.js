// The cabinet draughtsman is shared by the shop fitter and irradiance bake.
// Coordinates in metres from centre of the stone sill. Positive Z faces out.
import * as T from 'three';
import {rng} from '../../base/space.js';
export const tau=2*Math.PI,side=[-1,1],half=Math.PI/2;
export const paint=(hex,rough=.58,metal=0,kind=0,card=-1)=>({hex,rough,metal,kind,card});
export const wood=(hex)=>paint(hex,.565,0,1),lime=hex=>paint(hex,.916,0,2);
export const cloth=hex=>paint(hex,.88,0,3),ink=card=>paint(0xffffff,.674,0,4,card);
export const glaze=(hex,r=.182)=>paint(hex,r,0,5),tin=(hex,m=.73)=>paint(hex,.321,m);
export const oak=wood(0xb57a49),ash=wood(0xce9d60),walnut=wood(0x704229),ebony=wood(0x352a24);
export const brass=tin(0xd3a259),black=tin(0x33332f,.45),silver=tin(0xc2bfad,.84);
export const ivory=0xefe4ca,pitch=0x262424;
const {cos,sin,hypot,round,ceil,max}=Math;
const yAxis=new T.Vector3(0,1,0),euler=new T.Euler();
export function tile(k){
  // Graphics share a single sheet. A two-pixel unprinted gutter lies
  // inside the edge of every card.
  const large=k<12,col=large?(k%6)*2:k%12,row=large?3*Math.floor(k/6):6+Math.floor((k-12)/12);
  const w=large?2:1,h=large?3:1;
  return [col/12,row/12,w/12,h/12];
}
export function bench(id,capacity=65535){
  const rand=rng(130677+4507*id);
  const choose=list=>list[(rand()*list.length)|0];
  // The bake header contains exact per-shop capacities. Fill the final
  // typed streams in place to avoid garbage collection on first approach.
  // Keep animated clock normals and the offline transport input in
  // full precision. Other static display normals use normalized shorts.
  const packed=capacity!==65535&&id!==0;
  const pos=new Float32Array(capacity*3),norm=packed?new Int16Array(capacity*3):new Float32Array(capacity*3);
  const uv=new Float32Array(capacity*2),colors=new Uint16Array(capacity*3);
  const material=new Uint8Array(capacity*3),triangles=new Uint16Array(capacity*6);
  let vertices=0,cursor=0;
  const index={
    get length(){return cursor},
    push(a,b,c,d,e,f){
      triangles[cursor++]=a;triangles[cursor++]=b;triangles[cursor++]=c;
      if(d!==undefined){triangles[cursor++]=d;triangles[cursor++]=e;triangles[cursor++]=f}
    }
  };
  let mat=new T.Matrix4(),start=0;
  const V=new T.Vector3(),N=new T.Vector3(),M=new T.Matrix4(),Q=new T.Quaternion();
  const color=new T.Color();
  const strips=[],hands=[],ornament=[];
  const count=()=>vertices;
  function at(x,y,z,rot,f){
    if(rot?.isQuaternion)M.makeRotationFromQuaternion(rot);
    else if(Array.isArray(rot))M.makeRotationFromEuler(euler.set(...rot,'YXZ'));
    else M.makeRotationY(rot||0);
    M.setPosition(x,y,z);
    const old=mat;
    mat=new T.Matrix4().multiplyMatrices(old,M);
    f();mat=old;
  }
  let red,green,blue,kind,rough,metal,left,bottom,W,H;
  function use(m){
    if(typeof m==='number')m=paint(m);
    color.setHex(m.hex);
    red=round(65535*color.r);green=round(65535*color.g);blue=round(65535*color.b);
    kind=m.kind;rough=round(255*m.rough);metal=round(255*m.metal);
    if(kind===4){
      const [x,y,w,h]=tile(Array.isArray(m.card)?m.card[0]:m.card);
      left=x+.0014;bottom=1-y-h+.0014;W=w-.0028;H=h-.0028;
      if(Array.isArray(m.card)){H*=.5;if(!m.card[1])bottom+=H}
    }
    start=count();
  }
  function v(x,y,z,nx,ny,nz,u,t){
    V.set(x,y,z).applyMatrix4(mat);
    N.set(nx,ny,nz).transformDirection(mat);
    const j=vertices*3,k=vertices*2;
    vertices++;
    pos[j]=V.x;pos[j+1]=V.y;pos[j+2]=V.z;
    if(packed){
      norm[j]=round(N.x*32767);norm[j+1]=round(N.y*32767);norm[j+2]=round(N.z*32767);
    }else{
      norm[j]=N.x;norm[j+1]=N.y;norm[j+2]=N.z;
    }
    uv[k]=kind===4?left+u*W:u;uv[k+1]=kind===4?bottom+t*H:t;
    colors[j]=red;colors[j+1]=green;colors[j+2]=blue;
    material[j]=kind;material[j+1]=rough;material[j+2]=metal;
  }
  function grid(a,b,stride){
    const c=a+stride,d=b+stride;
    index.push(a,b,d,a,d,c);
  }
  // A finite sheet with normal along local +Z. U,V follow its width and height.
  function panel(m,x,y,z,w,h,step=0,swap=false){
    use(m);
    const cols=step?ceil(w/step):1,rows=step?ceil(h/step):1;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,t=j/rows;
      const a=x+(u-.5)*w,b=y+(t-.5)*h;
      v(a,b,z,0,0,1,kind===4?u:swap?b+z:a,kind===4?t:swap?a:b+z);
      if(i<cols&&j<rows){const n=start+i+j*(cols+1);grid(n,n+1,cols+1)}
    }
  }
  function box(m,x,y,z,w,h,d,step=0){
    // The longest axis follows the timber grain; shorter end grain is
    // implicit. Map offsets remain continuous across a row of joinery.
    use(m);
    const size=[w,h,d],p=[x,y,z];
    for(let a=0;a<3;a++)for(let s=-1;s<2;s+=2){
      const subdivision=typeof step==='number'?step:a===1&&s>0?step.top:step.other;
      const b=(a+1)%3,c=(a+2)%3,nb=subdivision?ceil(size[b]/subdivision):1,nc=subdivision?ceil(size[c]/subdivision):1;
      const q=[x,y,z],r=[0,0,0];
      q[a]+=s*size[a]/2;r[a]=s;
      const offset=count(),swap=size[b]>size[c]&&kind===1;
      for(let j=0;j<=nc;j++)for(let i=0;i<=nb;i++){
        q[b]=p[b]+s*(i/nb-.5)*size[b];q[c]=p[c]+(j/nc-.5)*size[c];
        const u=q[b]+a*.311,t=q[c]+q[a];
        v(q[0],q[1],q[2],r[0],r[1],r[2],swap?t:u,swap?u:t);
        if(i<nb&&j<nc){const n=offset+j*(nb+1)+i;grid(n,n+1,nb+1)}
      }
    }
  }
  // Wheel thrown parts use open or closed meridians. The foot and lip
  // meet at crisp edges where slope changes discontinuously.
  function turn(m,x,y,z,profile,n=22,depth=1,deform){
    use(m);
    let cap=false,offset=0;
    for(let j=0;j<profile.length;j++){
      const p=profile[j],[r,h]=p,base=count(),pole=r===0;
      const a=profile[j-1]||p,b=profile[j+1]||p;
      let dr=b[0]-a[0],dh=b[1]-a[1];
      if(j&&j+1<profile.length){
        const da=hypot(r-a[0],h-a[1])||1,db=hypot(b[0]-r,b[1]-h)||1;
        dr=(r-a[0])/da+(b[0]-r)/db;dh=(h-a[1])/da+(b[1]-h)/db;
      }
      if(p[2]!=null){dr=p[2];dh=p[3]}
      if(pole)v(x,y+h,z,0,dr<0?1:-1,0,h,0);
      else for(let i=0;i<=n;i++){
        const angle=tau*(i===n?0:i/n),s=sin(angle),c=cos(angle);
        const scale=deform?deform(angle,h,r):1;
        v(x+r*s*scale,y+h,z+r*c*depth*scale,s*dh,-dr,c*dh/depth,
          i/n*tau*r,h);
      }
      if(j&&!(h===a[1]&&r===a[0]))for(let i=0;i<n;i++){
        if(cap)index.push(offset,base+i+1,base+i);
        else if(pole)index.push(offset+i,offset+i+1,base);
        else grid(offset+i,offset+i+1,n+1);
      }
      cap=pole;offset=base;
    }
  }
  function cyl(m,x,y,z,r,h,n=14,t=r){
    turn(m,x,y,z,[[0,0],[r,0,1,0],[r,0,t-r,h],[t,h,t-r,h],[t,h,-1,0],[0,h]],n);
  }
  // Short paper bands follow the actual staves of the bottle.
  function band(key,x,y,z,r,h,n=18,half=2){
    use(ink(key));
    for(let j=0;j<3;j++)for(let i=-half;i<=half;i++){
      const a=tau*i/n,dx=sin(a),dz=cos(a),a0=count();
      v(x+r*dx,y+h*(.5*j-.5),z+r*dz,dx,0,dz,.5*(i/half+1),j*.5);
      if(i<half&&j<2)grid(a0,a0+1,half*2+1);
    }
  }
  function peg(m,a,b,r,n=7,t=r){
    N.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const h=N.length();
    at(a[0],a[1],a[2],Q.setFromUnitVectors(yAxis,N.normalize()),()=>{
      turn(m,0,0,0,[[0,0],[r,0,t-r,h],[t,h,t-r,h],[0,h]],n);
    });
  }
  function ell(m,x,y,z,w,h=w,d=w,n=12,k=8,deform){
    const path=[[0,-h]];
    for(let j=1;j<k;j++){
      const a=j*Math.PI/k;
      path.push([w*sin(a),-h*cos(a),w*cos(a),h*sin(a)]);
    }
    path.push([0,h]);
    turn(m,x,y,z,path,n,d/w,deform);
  }
  function tube(m,points,r,n=7,steps=16,loop=false){
    use(m);
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),loop);
    // Parallel transport, without the high-resolution arc table required
    // by Three's general-purpose spline sampler.
    const prev=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3(),P=new T.Vector3(),Tg=new T.Vector3();
    let dist=0;
    for(let i=0;i<=steps;i++){
      curve.getPoint(i/steps,P);
      curve.getTangent(i/steps,Tg);
      if(i===0)A.set(0,0,1);
      else dist+=prev.distanceTo(P);
      if(Math.abs(A.dot(Tg))>.999)A.set(0,1,0);
      B.crossVectors(Tg,A).normalize(); A.crossVectors(B,Tg).normalize();prev.copy(P);
      const a=typeof r==='function'?r(i/steps):r;
      for(let j=0;j<n;j++){
        const c=cos(tau*j/n),s=sin(tau*j/n);
        const dx=A.x*c+B.x*s,dy=A.y*c+B.y*s,dz=A.z*c+B.z*s;
        v(P.x+dx*a,P.y+dy*a,P.z+dz*a,dx,dy,dz,tau*j/n*a,dist);
        if(i<steps)grid(start+i*n+j,start+i*n+(j+1)%n,n);
      }
    }
  }
  function strip(x,y,z,width,strength){
    V.set(x,y,z).applyMatrix4(mat);strips.push(V.x,V.y,V.z,width,strength);
    if(width<0){
      const s=Math.sign(x);
      box(black,x+s*.011,y,z,.023,-width+.038,.039);
      box(paint(0xffdea5,.74,0,6),x+s*.001,y,z,.005,-width,.017);
      return;
    }
    box(black,x,y+.012,z,width+.038,.022,.045);
    box(paint(0xffdea5,.76,0,6),x,y+.003,z,width,.008,.025);
  }
  // Printed finishes, moving hands and hairline inlays receive the
  // precomputed illumination but never cast a static ghost shadow.
  function decal(fn){
    const a=index.length;fn();
    ornament.push([a,index.length]);
  }
  function hand(x,y,frequency,fn){
    const offset=count();decal(fn);
    hands.push({offset,end:count(),x,y,frequency});
  }
  function finish(){
    const g=new T.BufferGeometry();
    const add=(key,a,size=3,normalized=false)=>g.setAttribute(key,new T.BufferAttribute(a,size,normalized));
    if(vertices>capacity||cursor>triangles.length||vertices>65535)throw Error('Outdated cabinet stream dimensions');
    const useAll=(a,width=3)=>capacity===vertices?a:a.slice(0,vertices*width);
    add('position',useAll(pos));add('normal',useAll(norm),3,packed);add('uv',useAll(uv,2),2);
    add('color',useAll(colors),3,true);add('ware',useAll(material),3,true);
    g.setIndex(new T.BufferAttribute(triangles.slice(0,cursor),1));
    g.computeBoundingBox();g.computeBoundingSphere();
    return {g,hands,strips,ornament};
  }
  return {id,at,box,panel,band,peg,cyl,ell,turn,tube,strip,hand,decal,finish,rand,choose,use,v,index,count};
}
