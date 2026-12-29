import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {C,L,clamp,smooth,toSHZ,toXYZ,upAt,wrap} from '../base/space.js';
import {makeSurface} from '../understory/habitat.js';
import {cols,rows} from './survey.js';

// Work up to the last whole stone on each approach. A full block on
// either side of an opening slopes down into the flush paving course.
const pitch=.873,halfBlock=.4325,halfWidth=.0675;
const col=s=>Math.floor((s/C+.5)*cols);
const row=z=>clamp(Math.floor((z/L+.5)*rows),0,rows-1);

export function kerbRuns({xy,addresses,count},clearance=()=>Infinity){
  const stamps=new Uint16Array(count);
  let sweep=0;
  // Samples are at most 109 mm apart from a test point on the axis.
  // Adding the half breadth leaves 400 mm clear at a route and more
  // than 230 mm clear of any private apron.
  function free(self,s,z){
    if(clearance(s,z)<.426)return false;
    const header=addresses[row(z)*cols+(col(s)&511)];
    const a=header&0xffffff,b=a+(header>>>24);
    for(let k=a;k<b;k++){
      const rec=addresses[k];
      if((rec>>>28)>6)continue;
      const index=rec&1048575;
      if(index===self)continue;
      const j=index*4;
      const x=wrap(s-xy[j],C),y=z-xy[j+1],u=xy[j+2],v=xy[j+3];
      const t=clamp((x*u+y*v)/(u*u+v*v),0,1);
      const margin=((rec>>>20)&255)*.05+.582;
      if((x-u*t)**2+(y-v*t)**2<margin*margin)return false;
    }
    return true;
  }
  function street(index,half,s,z,radius,put){
    const j=index*4,ox=xy[j],oz=xy[j+1],u=xy[j+2],v=xy[j+3];
    const len=Math.sqrt(u*u+v*v);
    const tx=u/len,tz=v/len;
    const x=wrap(s-ox,C),y=z-oz,t=x*tx+y*tz;
    if(t< -radius||t>len+radius||Math.abs(x*tz-y*tx)>radius+half)return;
    const phase=ox*tx+oz*tz;
    const a=Math.ceil((phase+Math.max(halfBlock,t-radius))/pitch);
    const b=Math.floor((phase+Math.min(len-halfBlock,t+radius))/pitch);
    if(b-a<2)return;
    const walk=.68+.52*smooth(2.9,4.72,half);
    const line=half-walk-.057;
    for(let side=-1;side<=1;side+=2){
      const sx=ox-side*tz*line,sz=oz+side*tx*line;
      let first=a;
      for(let k=a;k<=b+1;k++){
        let good=k<=b;
        const centre=k*pitch-phase;
        for(let p=-2;good&&p<=2;p++){
          const at=centre+p*(pitch*.25);
          good=free(index,sx+tx*at,sz+tz*at);
        }
        if(good)continue;
        if(k-first>=3)for(let m=first;m<k;m++){
          const at=m*pitch-phase;
          const cs=sx+tx*at,cz=sz+tz*at;
          if(Math.abs(wrap(cs-s,C))**2+(cz-z)**2>radius*radius)continue;
          put(cs,cz,tx,tz,m===first,m===k-1,index);
        }
        first=k+1;
      }
    }
  }
  return function visit(s,z,radius,put){
    if(++sweep>65535){stamps.fill(0);sweep=1}
    const a=col(s-radius),b=col(s+radius),c=row(z-radius),d=row(z+radius);
    for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){
      const header=addresses[j*cols+(i&511)];
      const begin=header&0xffffff,end=begin+(header>>>24);
      for(let k=begin;k<end;k++){
        const ref=addresses[k],index=ref&1048575;
        if((ref>>>28)!==1||stamps[index]===sweep)continue;
        stamps[index]=sweep;
        const dm=(ref>>>20)&255;
        if(dm>=56)street(index,dm*.05,s,z,radius,put);
      }
    }
  };
}

function block(){
  const h=.102;
  const g=new RoundedBoxGeometry(halfBlock*2,h,halfWidth*2,1,.006);
  g.translate(0,-.5*h,0);
  const {position:p,normal:n,uv}=g.attributes,shade=new Uint8Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    uv.setXY(i,.63+x+z*Math.abs(n.getX(i)),.348+z+y);
    const w=.284+.716*smooth(-.062,.002,y);
    shade[i*3]=Math.round(255*w);
    shade[i*3+1]=Math.round(255*w*w**.083);
    shade[i*3+2]=Math.round(255*w*w**.18);
  }
  g.setAttribute('color',new T.BufferAttribute(shade,3,true));
  return g;
}

export function kerbs(app,group,survey){
  const {land}=app;
  const visit=kerbRuns(survey,(s,z)=>land.city.parcel?.clearance(s,z)??Infinity);
  const height=makeSurface(land.survey);
  const old=new T.Vector3(Infinity,0,0),here=new T.Vector3(),place=new T.Vector3(),color=new T.Color();
  const a=new T.Vector3(),b=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3();
  const measure=[0,0,0],matrix=new T.Matrix4();
  const limit=576;
  const material=app.quay.m.limestone.clone();
  material.name='Pitch-faced limestone';material.vertexColors=true;
  const mesh=new T.InstancedMesh(block(),material,limit);
  mesh.name='Dressed kerbs • lowered crossings';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0,color);
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.visible=false;mesh.count=0;mesh.frustumCulled=false;
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.matrixAutoUpdate=false;
  group.add(mesh);
  let range=0;
  const stats={placed:0,overflow:0,updates:0};
  function stone(s,t,ds,dt,low,high){
    height(s,t,measure);
    const [h,gx,gz]=measure;
    if(h< -1.9||gx*gx+gz*gz>.061)return;
    toXYZ(s,h,t,place);
    const d=place.distanceTo(here);
    if(d>=range)return;
    if(mesh.count>=limit){stats.overflow++;return}
    const weight=1-smooth(range*.65,range,d);
    const seed=Math.sin(s*13.66+t*98.7)*31907.12;
    const variation=seed-Math.floor(seed);
    const rise=.0035+(.0315+.006*variation)*weight;
    const ds0=s-ds*halfBlock,dt0=t-dt*halfBlock;
    const ds1=s+ds*halfBlock,dt1=t+dt*halfBlock;
    height(ds0,dt0,measure);
    const ha=measure[0];
    height(ds1,dt1,measure);
    const hb=measure[0];
    if(Math.abs(ha-hb)>.192||Math.abs(h-(ha+hb)*.5)>.017)return;
    toXYZ(ds0,ha+(low?.0035:rise),dt0,a);
    toXYZ(ds1,hb+(high?.0035:rise),dt1,b);
    x.subVectors(b,a).multiplyScalar(.5/halfBlock);
    upAt(s,y);
    y.set(y.x-y.y*gx,y.y+y.x*gx,-gz);
    z.crossVectors(x,y).normalize();
    y.crossVectors(z,x).normalize();
    matrix.makeBasis(x,y,z).setPosition(place.lerpVectors(a,b,.5));
    const v=.412+.114*variation;
    color.setRGB(v,v*1.041,v*1.095);
    mesh.setColorAt(mesh.count,color);
    mesh.setMatrixAt(mesh.count++,matrix);
  }
  function update(camera){
    if(old.distanceToSquared(camera.position)<5.76)return;
    here.copy(camera.position);old.copy(here);toSHZ(here,place);
    mesh.count=0;
    if(Math.abs(place.y-land.height(place.x,place.z))<range+14)
      visit(place.x,place.z,range+3.5,stone);
    mesh.visible=mesh.count>0;
    stats.placed=mesh.count;stats.updates++;
    if(!mesh.visible)return;
    for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,mesh.count*attr.itemSize);
      attr.needsUpdate=true;
    }
  }
  function setQuality(tier){range=[18,24,32,39][tier];old.x=Infinity}
  setQuality(app.settings.tier);
  return {mesh,stats,update,setQuality};
}
