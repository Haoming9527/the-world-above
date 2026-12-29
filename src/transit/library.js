import * as T from 'three';
import {Shop,m,railcar,halves,halfPi,seq} from './form.js';
import {seating} from './seating.js';
import {shell,leaf,join} from './hull.js';
import {cab} from './cab.js';
import {wheel,truck} from './drive.js';
import {vestibule,bellows,chair,straps,loop} from './salon.js';

// Remote vehicles preserve the skylight band, line colours, tail lamps and
// a separate set of cars, even on the opposite side of the river.
function remoteBody(g){
  for(const s of halves){
    const side=(mat,a,b,w=join*2,z=0,x=1.449)=>g.plane(mat,[s*x,.5*(a+b),z],[0,0,-s*w],[0,b-a,0]);
    side(m.green,.76,1.17);side(m.cream,1.17,1.66);
    side(m.darkGlass,1.66,3.22);side(m.green,3.22,3.48);
    for(const z of railcar.doorZ){
      side(m.door,1.095,3.286,2.837,z,1.45);
      side(m.darkGlass,1.949,2.872,1.347,z,1.451);
    }
    g.plane(m.cream,[s*1.176,3.588,0],[-s*.55,.22,0],[0,0,s*join*2]);
  }
  g.plane(m.darkGlass,[0,3.699,0],[1.806,0,0],[0,0,-2*join]);
  g.box(m.blackSteel,[0,.576,0],[2.587,.537,14.92]);
}
function remoteCab(g){
  const ring=seq(6,-halfPi,halfPi);
  const layer=(mat,p,q)=>g.grid(mat,ring,[p,q],(a,[y,x,z])=>
    [x*Math.sin(a),y,-join-z*Math.cos(a)],[-1,0,-1],(a,[y])=>[a*1.42,y]);
  layer(m.green,[.529,1.341,1.03],[1.184,1.449,1.233]);
  layer(m.cream,[1.184,1.449,1.233],[1.731,1.449,1.177]);
  layer(m.darkGlass,[1.731,1.449,1.177],[3.26,1.449,.658]);
  layer(m.green,[3.26,1.449,.658],[3.48,1.449,.544]);
  layer(m.cream,[3.48,1.449,.544],[3.7,.9,.003]);
  for(const s of halves)g.plane(m.head,[s*.891,1.41,-8.528],[-.352,0,-s*.188],[0,.28,0]);
}
function remoteVest(g){
  g.box(m.green,[0,2.149,-8.08],[2.896,2.708,1.24]);
  g.box(m.cream,[0,3.561,-8.08],[2.637,.289,1.24]);
}
function mediumBody(g,p,l){
  shell(g,p,l);
  // Continuous exterior wheel shadows at ranges above station scale.
  if(l===2)for(const z of railcar.bogieZ){
    g.box(m.frame,[0,.511,z],[2.403,.628,2.704]);
    for(const s of halves)for(const t of halves)g.rod(m.steel,[s*.821,.355,z+1.05*t],[s*.994,.355,z+1.05*t],.355,8);
  }
}
export function createLibrary(){
  const levels=[],parts=[];
  for(let l=0;l<4;l++){
    const level=Object.create(null);
    const add=(key,multiple,make)=>{
      const batch=level[key]=[];
      const solid=new Shop(),pane=new Shop();
      make(solid,pane,l);
      for(const shop of [solid,pane]){
        if(!shop.index.length)continue;
        const glass=shop===pane;
        const name='Aster '+key+(glass?' glass':'')+' '+l;
        const item={key,name,level:l,glass,multiple,geo:shop.geometry(name)};
        batch.push(item);parts.push(item);
      }
    };
    add('body',1,l===3?remoteBody:mediumBody);
    add('cab',1,l===3?remoteCab:cab);
    add('tail',2,l===3?remoteVest:g=>vestibule(g,l));
    add('passage',1,g=>bellows(g,l));
    if(l<2){
      add('wheel',4,g=>wheel(g,l));
      add('truck',2,g=>truck(g,l));
      add('leafA',4,(g,p)=>leaf(g,p,-1,l));
      add('leafB',4,(g,p)=>leaf(g,p,1,l));
      add('express',20,g=>chair(g,false,l));
      add('local',32,g=>chair(g,true,l));
    }
    if(l===0){
      add('straps',1,g=>straps(g));
      add('loop',24,g=>loop(g));
    }
    levels.push(level);
  }
  return {levels,parts};
}

const zero=new T.Vector3(),next=new T.Vector3(),from=new T.Quaternion(),to=new T.Quaternion();
const scale=new T.Vector3(),frame=new T.Matrix4(),pivot=new T.Matrix4(),local=new T.Matrix4();
const pitch=railcar.wheelbase*.5;
const expSeats=seating.express,rimSeats=seating.local;
const loops=[.286,1.149,1.719,2.255,6.222,6.677];
export const doorTravel=.777;
export const doorX=1.372;

// The expansion frame bisects both car attitudes, anchored between the two
// actual sill centres. Its rubber outer lip and sliding inner apron overlap
// the jambs by more than the worst shift at the design radius.
export function joinMatrix(a,b,out){
  const span=railcar.length*.5;
  zero.set(0,0,span).applyMatrix4(a); next.set(0,0,-span).applyMatrix4(b);
  const gap=zero.distanceTo(next);
  from.setFromRotationMatrix(a);to.setFromRotationMatrix(b);from.slerp(to,.5);
  if(!Number.isFinite(gap)||gap<.222||gap>1.2)return false;
  out.compose(zero.lerp(next,.5),from,scale.set(1,1,(gap+.23)/.83));
  return true;
}
// 'emit' must consume the matrices immediately. This shared arrangement
// is also used by the light baker and motion/clearance tests.
export function placeCar(car,following,l,emit,driveLOD=l,seatLOD=l){
  const M=car.matrix;
  const rim=car.line==='local';
  const push=(key,part=M,side=0,open=0,level=l)=>emit(level,key,part,side,open);
  const pose=(x,y,z,angle=0)=>frame.multiplyMatrices(M,local.makeRotationY(angle).setPosition(x,y,z));
  push('body',M,Math.min(4,Math.max(0,car.index||0)));
  for(const s of halves){
    const forward=s===car.end;
    push(forward?'cab':'tail',s<0?M:pose(0,0,0,Math.PI),forward&&car.lead===s?1:0);
  }
  if(car.end!==1&&following&&following.end!==-1&&joinMatrix(M,following.matrix,frame))push('passage',frame);
  if(l>1)return;
  for(const s of halves){
    const amount=Math.min(1,Math.max(0,car.doors?.[s>0?1:0]||0));
    for(const z of railcar.doorZ)for(const split of halves)
      push(split<0?'leafA':'leafB',pose(s*doorX,0,z+s*split*doorTravel*amount,s<0?Math.PI:0),z*s>0?1:0,amount);
    if(seatLOD<2){
      const plan=rim?rimSeats:expSeats;
      for(const t of halves)for(const v of plan.rows){
        const yaw=rim?s*halfPi:t<0?0:Math.PI;
        // Registers along successive cuts of the wool and veneer rolls.
        const cut=(car.index||0)*.44891+s*.25731+t*v*.37255;
        push(rim?'local':'express',pose(s*plan.x,0,v*t,yaw),-1,cut-Math.floor(cut),seatLOD);
      }
      if(rim&&!seatLOD){
        for(const t of halves)for(const v of loops)push('loop',pose(s*.759,0,t*v));
      }
    }
    if(driveLOD<2){
      const j=s<0?0:1;
      const point=car.bogies?.[j];
      if(point)pivot.copy(point);
      else pivot.copy(pose(0,0,railcar.bogieZ[j]));
      push('truck',pivot,0,0,driveLOD);
      // At positive displacement in +Z, +X rotation of the wheel carries
      // the point of contact in −Z relative to the wheel centre.
      const roll=(car.meters||0)/railcar.wheelRadius;
      for(const k of halves){
        local.makeRotationX(roll).setPosition(0,railcar.wheelRadius,pitch*k);
        push('wheel',frame.multiplyMatrices(pivot,local),0,0,driveLOD);
      }
    }
  }
  if(rim&&!seatLOD)push('straps');
}
