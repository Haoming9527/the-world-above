// Run from the project root with node scripts/linen/validate.mjs
import {readFile} from 'node:fs/promises';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {lightRig} from '../../src/base/day.js';
import {cutPanels} from '../../src/home/fabric-strip.js';

const bytes=await readFile(process.argv[2]??'public/linen/flax.bin');
await MeshoptDecoder.ready;
const panels=cutPanels(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const {max,min,abs,sqrt,sin}=Math;
const smooth=(lo,hi,x)=>{const u=min(1,max(0,(x-lo)/(hi-lo)));return u*u*(3.-2.*u)};
const check=(ok,what)=>{if(!ok)throw new Error(what)};
const curve=(a,b,c,g)=>a+(c-a)*g+4*g*(1-g)*(b-.5*(a+c));

// Mirror the live wind in fabric.js. Edge weighting vanishes above the tape.
function breeze(q,p,slide,time){
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2];
    const drop=min(1,max(0,(2.792-y)/2.792));
    const belly=drop*drop*(2.16-1.16*drop);
    const freeEdge=abs(x);
    const gap=1.-smooth(1.26,3.76,freeEdge);
    const pressure=(.151+.849*gap)*(.179+.821*slide);
    const a=sin(1.088*time+.932*x-1.893*y);
    const b=sin(1.617*time-1.858*freeEdge+1.406*y);
    const pulse=.64+.22*sin(.421*time+.391*x)+.14*sin(.762*time-1.219*x+.415*y);
    const flutter=sin(2.781*time-4.082*freeEdge+4.036*y+.55*a);
    const gust=(.61*a+.39*b)*pulse;
    const drag=smooth(.008,.717,y);
    const free=belly*pressure*(.078+.922*drag);
    q[i]=x+.027*free*(.78*a-.45*b+.22*flutter*drag)*pulse;
    q[i+1]=y+free*(.0035+.003*gust)*(.63+.37*pulse);
    q[i+2]=z+free*(.046*slide+.061*gust+.014*flutter*pulse);
  }
}

function strain(){
  let hist=new Uint32Array(2501),n=0,largest=0;
  return {
    add(value){
      n++;const s=abs(value);
      largest=max(largest,s);
      hist[min(2500,Math.round(1e3*s))]++;
    },
    report(){
      let acc=0;
      for(let j=0;j<hist.length;j++){
        acc+=hist[j];
        if(acc>=n*.99)return {p99:j/1000,maximum:largest};
      }
    }
  };
}

function inspect({geo,side,hooks,track,top}){
  const {position,positionHalf,positionClose,uv}=geo.attributes;
  const a=position.array,b=positionHalf.array,c=positionClose.array;
  const p=new Float32Array(a.length),q=new Float32Array(a.length);
  let cols=1;while(uv.getY(cols)===0)cols++;
  const rows=position.count/cols,du=uv.getX(1);
  const weft=strain(),warp=strain(),shear=strain(),principals=strain();
  let minDx=Infinity,minDy=Infinity,minD=Infinity,flips=0,minFold=Infinity;
  const slope=y=>.34*min(1,max(0,(2.908-y-.143)/.851));
  let wall=Infinity,floor=Infinity,glass=Infinity,beam=Infinity,leaf=Infinity,trackGap=Infinity;
  let maxPinOffset=0,edgeError=0,frames=0;
  const tag=side<0?'West':'East';
  for(let j=0;j<=48;j++){
    const gather=j/48;
    for(let i=0;i<a.length;i++)p[i]=curve(a[i],b[i],c[i],gather);
    for(const slide of [0,.427,.789,1])for(let frame=0;frame<11;frame++){
      const t=frame*3.717+j*.271;
      breeze(q,p,slide,t);
      frames++;
      for(const i of hooks){
        const x=curve(a[3*i],b[3*i],c[3*i],gather);
        maxPinOffset=max(maxPinOffset,abs(x-q[3*i]),abs(top-q[3*i+1]),abs(track-q[3*i+2]));
      }
      const sample=frame===0&&(slide===0||slide===1);
      for(let row=0;row<rows;row++){
        const dv=row+1<rows?uv.getY(cols*(row+1))-uv.getY(cols*row):0;
        for(let col=0;col<cols;col++){
          const i=3*(row*cols+col),x=q[i],y=q[i+1],z=q[i+2];
          floor=min(floor,y);
          wall=min(wall,3.8495-abs(x));
          // The moving handle is the nearest element of either cassette.
          glass=min(glass,z+3.651);
          if(y>2.65)beam=min(beam,z+3.651,-3.3835-z);
          trackGap=min(trackGap,2.9235-y);
          leaf=min(leaf,-3.2084-z);
          if(row+1<rows&&col+1<cols){
            const l=i+3,w=i+3*cols,h=w+3;
            const ux=(q[l]-x)/du,uy=(q[l+1]-y)/du;
            const vx=(q[w]-x)/dv,vy=(q[w+1]-y)/dv;
            const ux2=(q[h]-q[w])/du,uy2=(q[h+1]-q[w+1])/du;
            const vx2=(q[h]-q[l])/dv,vy2=(q[h+1]-q[l+1])/dv;
            const uz=(q[l+2]-z)/du,vz=(q[w+2]-z)/dv;
            const uz2=(q[h+2]-q[w+2])/du,vz2=(q[h+2]-q[l+2])/dv;
            const a=slope(max(y,q[w+1],q[l+1],q[h+1])),b=slope(min(y,q[w+1],q[l+1],q[h+1]));
            const u0=uz*vy-uy*vz,u1=uz2*vy2-uy2*vz2;
            const d0=side*(ux*vy-uy*vx)-max(a*u0,b*u0);
            const d1=side*(ux2*vy2-uy2*vx2)-max(a*u1,b*u1);
            minDx=min(minDx,-side*ux+slope(y)*uz,-side*ux2+slope(q[h+1])*uz2);
            minFold=min(minFold,-side*ux,-side*ux2);
            minDy=min(minDy,-vy,-vy2);
            minD=min(minD,d0,d1);
            if(d0<=0||d1<=0)flips++;
            if(!sample)continue;
            const A=ux*ux+uy*uy+uz*uz,B=vx*vx+vy*vy+vz*vz;
            weft.add(sqrt(A)-1);warp.add(sqrt(B)-1);
            const dot=ux*vx+uy*vy+uz*vz;
            shear.add(dot/sqrt(A*B));
            const delta=sqrt((A-B)*(A-B)+4.*dot*dot);
            principals.add(sqrt(max(0,.5*(A+B+delta)))-1);
            principals.add(sqrt(max(0,.5*(A+B-delta)))-1);
          }
        }
      }
    }
    const expected=side*(3.933-(3.933-(side<0?1.37:1.62))*(1.-.61*gather));
    const i=3*(cols-1);
    edgeError=max(edgeError,abs(p[i]-expected));
  }
  const metric={warp:warp.report(),weft:weft.report(),shear:shear.report(),principal:principals.report()};
  const info={tag,frames,rows,cols,minDx,minDy,minD,minFold,flips,maxPinOffset,edgeError,wall,floor,glass,beam,leaf,trackGap,metric};
  console.log(JSON.stringify(info,null,2));
  check(minD>0&&minDx>0&&minDy>0&&!flips,tag+' lost its projection');
  check(maxPinOffset<.0055&&edgeError<.011,tag+' runner alignment');
  check(min(wall,floor,glass,beam,leaf,trackGap)>0.,tag+' architectural or botanical clash');
  check(metric.warp.p99<.028&&metric.weft.p99<.028,tag+' yarn extension');
  check(metric.shear.maximum<.35&&metric.principal.p99<.07,tag+' bias distortion');
}
// Step one minute of boundary and body motion at 60 Hz. The same sample
// sequence contains every other 30 Hz frame, so we can measure the largest
// single displacement and check the restrained ends separately.
function motion({geo,side,columns:cols}){
  const pos=geo.attributes;
  const a=pos.position.array,b=pos.positionHalf.array,c=pos.positionClose.array;
  const indices=[0,6,19,30,42,pos.position.count/cols-1].flatMap(row=>
    [1,Math.floor(.25*cols),Math.floor(.5*cols),Math.floor(.75*cols),cols-1]
      .flatMap(col=>[0,1,2].map(axis=>3*(row*cols+col)+axis)));
  const p=new Float64Array(indices.length),q=p.slice(),last=p.slice(),even=p.slice();
  let peak=0,speed=0,shift30=0,top=0,base=0;
  const free=[0,0];
  for(const gather of [0,.5,1])for(const slide of [0,1]){
    for(let j=0;j<indices.length;j++){
      const i=indices[j];
      p[j]=curve(a[i],b[i],c[i],gather);
    }
    for(let frame=0;frame<=3600;frame++){
      breeze(q,p,slide,frame/60);
      for(let j=0;j<p.length;j+=3){
        const distance=v=>Math.hypot(q[j]-v[j],q[j+1]-v[j+1],q[j+2]-v[j+2]);
        const shift=distance(p);
        peak=max(peak,shift);
        if(j<15)top=max(top,shift);
        if(j>=p.length-15)base=max(base,shift);
        if(!gather)free[slide]=max(free[slide],shift);
        if(frame)speed=max(speed,60*distance(last));
        if(frame&&!(frame%2))shift30=max(shift30,distance(even));
      }
      last.set(q);
      if(!(frame%2))even.set(q);
    }
  }
  const tag=side<0?'West':'East';
  console.log(JSON.stringify({tag,peak,speed,shift30,top,base,free}));
  check(top<1.e-6&&base<.012&&peak<.128,tag+' drift');
  check(speed<.18&&shift30<.006&&free[1]>free[0]*1.5,tag+' wind response');
}
// Complement the geometric checks with the light path used by applyVeil.
// Cast all vertices of each row onto its reference plane, including a
// return which may obscure the sewn edge. Inspect a range of sun positions.
function shadow(panel){
  const {geo,columns,side}=panel;
  const {position,positionHalf,positionClose}=geo.attributes;
  const a=position.array,b=positionHalf.array,c=positionClose.array;
  const p=a.slice(),q=p.slice(),rig=lightRig();
  const error=[];
  for(let j=0;j<=6;j++){
    const g=j/6;
    for(let i=0;i<p.length;i++)p[i]=curve(a[i],b[i],c[i],g);
    const top=3.933-(3.933-(side<0?1.37:1.62))*(1.-.61*g);
    for(const t of [1.625,4.2,6.3,10.7,18.2,25.7])for(const slide of [0,.789,1]){
      breeze(q,p,slide,t);
      for(const hour of [6.3,7.3,8.3,9.1]){
        rig.set(hour,t);
        const sun=rig.uniforms.uSun.value;
        for(let i=0;i<q.length;){
          let edge=Infinity,y=0;
          for(let k=0;k<columns;k++,i+=3){
            const d=(-3.512-q[i+2])/sun.z;
            const x=abs(q[i]+d*sun.x);
            if(x<edge){edge=x;y=q[i+1]+d*sun.y}
          }
          if(y<0||y>2.92)continue;
          const heel=1.-smooth(-.04,.175,y),turn=1.-smooth(.02,.60,y);
          const body=1.-smooth(.74,1.59,y),tape=1.-smooth(1.48,2.96,y);
          const free=.4*body+.6*tape;
          const reach=(side<0?-.070*heel-.033*turn+.046*body+.038*tape:
            -.023*heel+.039*turn+.023*body+.036*tape)+g*(.041*heel+.020*free);
          const projected=top-reach-side*sun.x/sun.z*(.022+.137*free);
          error.push(abs(projected-edge));
        }
      }
    }
  }
  const tag=side<0?'West':'East';
  error.sort((a,b)=>a-b);
  const at=f=>error[Math.floor((error.length-1)*f)];
  console.log(JSON.stringify({tag,edges:error.length,p50:at(.5),p90:at(.9),p99:at(.99),maximum:at(1)}));
  check(at(.9)<.018&&at(1)<.05,tag+' light path');
}
for(const panel of panels){inspect(panel);motion(panel);shadow(panel)}
