// Run with node scripts/soundings/check.mjs from the project root.
// Sanity checks for the modeled survey vehicle. Engineering assumptions
// below describe the fictional design.
import assert from 'node:assert/strict';
import * as T from 'three';
import {toXYZ,R,OMEGA} from '../../src/base/space.js';
import {station,length,radius,motor,outlet,state,place,podMatrix,profile} from '../../src/soundings/flight.js';
import {airframe} from '../../src/soundings/airframe.js';

const v=(...args)=>new T.Vector3(...args);
const bounds=(x,min,max,label)=>assert(x>=min&&x<=max,label+' = '+x+' outside ['+min+', '+max+']');
const report={};
const {PI,sqrt,hypot}=Math;

// Integrate both the prescribed airfoil and the signed tetrahedra of the
// actual high-resolution, seamed gas cell. This catches winding, metre
// conversion and pole errors independently of the rendered image.
const cut=16384;
let volume=0,area=0,moment=0;
for(let i=0;i<cut;i++){
  const u=i/cut,w=1/cut,dx=length*w,r=profile(u),s=profile(u+w);
  const dv=PI*dx*(r*r+r*s+s*s)/3;
  volume+=dv;area+=PI*(r+s)*hypot(dx,s-r);
  moment+=dv*length*(u+.5*w-.5);
}
const center=moment/volume;
const levels=[0,1,2].map(airframe);
report.geometry=levels.map(g=>{
  const {position:p,normal:n,panel:part}=g.attributes;
  const a=v(),b=v(),c=v(),q=v(),x=v(),y=v();
  let meshArea=0,meshVolume=0;
  for(let i=0;i<p.count;i++){
    assert(Number.isFinite(a.fromBufferAttribute(p,i).lengthSq()));
    assert(Number.isFinite(a.fromBufferAttribute(n,i).lengthSq()));
    assert(a.fromBufferAttribute(p,i).length()<15.6);
  }
  for(let j=0;j<g.index.count;j+=3){
    const i=g.index.getX(j);
    if(part.getZ(i)!==1)continue;
    a.fromBufferAttribute(p,i);
    b.fromBufferAttribute(p,g.index.getX(j+1));
    c.fromBufferAttribute(p,g.index.getX(j+2));
    meshVolume+=a.dot(q.crossVectors(b,c))/6;
    meshArea+=.5*q.crossVectors(x.subVectors(b,a),y.subVectors(c,a)).length();
  }
  const bytes=Object.values(g.attributes).reduce((a,p)=>a+p.array.byteLength,g.index.array.byteLength);
  return {vertices:p.count,triangles:g.index.count/3,bytes,meshArea,meshVolume};
});
bounds(report.geometry[2].meshVolume/volume,.998,1.002,'fine displacement ratio');
bounds(report.geometry[2].meshArea/area,.998,1.002,'fine surface area ratio');
report.profile={volume,area,center};

// Isothermal rotating atmosphere. Lower effective gravity changes both
// buoyancy and weight. The ballonet contains local air at cell pressure.
const h=station.h,g=OMEGA**2*(R-h),Tgas=295.15,overpressure=400;
const pressure=101325*Math.exp(-9.80665*(h-h*h/(2*R))/(287.05*Tgas));
const rho=pressure/(287.05*Tgas);
const helium=(pressure+overpressure)/(2077*Tgas),ballonet=(pressure+overpressure)/(287.05*Tgas);
const budget=[
  ['skin',area*.189,-1.01],['doublers and load tapes',11.4,-1.2],['pressure control',18,-1.7],
  ['tail',14,8.6],['nose and keel fittings',14,-5],['PV and charger',13.4,-1.62],
  ['motors and ducts',24.8,-.45],['car and skids',23.3,-1.88],['avionics',11.2,-1.52],
  ['reel and probe',12.4,-2.64],['battery',88,-2.54],['wiring and reserve',5,-1],
];
const mass=budget.reduce((acc,[,kg])=>acc+kg,0);
const balance=budget.reduce((acc,[,kg,x])=>acc+x*kg,0)/mass;
const fraction=(mass/volume+ballonet-rho)/(ballonet-helium);
const heKg=helium*volume*fraction,bKg=ballonet*volume*(1-fraction);
const netForce=(rho*volume-mass-heKg-bKg)*g;
bounds(fraction,.77,.95,'helium fraction');
bounds(netForce,-1e-8,1e-8,'residual vertical force');
bounds(balance-center,-.03,.03,'untrimmed longitudinal offset');
report.lift={h,g,pressure,rho,overpressure,skinTension:radius*overpressure,mass,balance,heKg,bKg,fraction,
  buoyancy:rho*volume*g,netForce};

// Drag and power use free stream speed at the station, two equal rotor
// discs and an actuator-disc estimate with explicit losses.
const D=2*motor.r,A=PI*motor.r**2,cdA=2.47,rotorEfficiency=.67,hotelLoad=90,pack=88*.24*.80;
const range={};
const log=(key,x)=>{
  const r=range[key]??(range[key]=[x,x]);
  if(x<r[0])r[0]=x;
  if(x>r[1])r[1]=x;
};
let energy=0;
const root=new T.Group(),probe=new T.Matrix3(),end=v(),down=v(0,-1,0),line=v();
const centre=toXYZ(station.s,h,station.z);
for(let i=0;i<86400;i++){
  const st=state(i);
  const {speed:U,rps:n}=st;
  const F=.5*rho*U*U*cdA;
  const induced=.5*(sqrt(U*U+F/(rho*A))-U);
  const power=F*(U+induced)/rotorEfficiency+hotelLoad;
  const ct=F/(2*rho*n*n*D**4);
  log('airspeed',U);log('thrust',F);log('rps',n);log('thrustCoefficient',ct);
  log('tip',PI*D*n);log('power',power);log('drop',st.drop);
  energy+=power/3600000;
  place(root,st);
  log('drift',root.position.distanceTo(centre));
  const slack=line.copy(st.cable).normalize();
  assert(slack.dot(end.copy(down).applyMatrix3(podMatrix(st,probe)))>.9999999);
  const anchor=end.copy(st.cable).add(outlet);
  log('span',anchor.length());
  const lowest=root.localToWorld(anchor.addScaledVector(slack,.937));
  log('podHeight',R-hypot(lowest.x,R-lowest.y));
}
bounds(range.drift[1],0,2.65,'centre excursion');
bounds(range.podHeight[0],214,223,'lowest sonde');
bounds(range.thrustCoefficient[1],0,.22,'thrust coefficient');
bounds(energy,0,pack,'daily battery load');
report.power={energy,pack,range};

// Check the real Egret inclination and circular CSS stop over the full
// height cycle. Project every far vertex on 1 s intervals for 12 minutes,
// including both extremities of the moving cable and instrument.
const eye=v(2.4348981550927182,55.565372277469606,-5.6865404609774375);
const camera=new T.PerspectiveCamera(4.27,1,.038,26000);
camera.position.copy(eye);camera.rotation.set(.29,-.32,0,'YXZ');camera.updateMatrixWorld();
const transform=new T.Matrix4(),current=v(),k=1/(2*Math.tan(4.27*PI/360));
const g1=levels[1],p=g1.attributes.position,part=g1.attributes.panel;
let least=1,greatest=0,rmax=0,hullLimit=0,epoch=0;
for(let t=0;t<=720;t++){
  const st=state(t);place(root,st);podMatrix(st,probe);
  const offset=end.copy(st.cable).add(outlet);
  transform.multiplyMatrices(camera.matrixWorldInverse,root.matrixWorld);
  let left=1,right=-1;
  for(let i=0;i<p.count;i++){
    const drive=part.getW(i);
    current.fromBufferAttribute(p,i);
    if(drive===3)current.applyMatrix3(probe).add(offset);
    else if(drive===2)continue;
    current.applyMatrix4(transform);
    const x=-k*current.x/current.z,y=-k*current.y/current.z;
    left=Math.min(left,x);right=Math.max(right,x);
    const r2=x*x+y*y;
    if(r2>rmax){rmax=r2;epoch=t}
    if(drive===0)hullLimit=Math.max(hullLimit,r2);
  }
  least=Math.min(least,right-left);greatest=Math.max(greatest,right-left);
}
bounds(least,.33,.5,'narrowest projection');
bounds(greatest,.33,.5,'widest projection');
bounds(sqrt(rmax),0,.87*.482,'portrait field radius');
bounds(sqrt(hullLimit),0,.87*.39,'unvignetted hull in portrait');
report.ocular={range:centre.distanceTo(eye),width:[least,greatest],portraitRadius:sqrt(rmax),epoch,
  hull:sqrt(hullLimit),clearPortraitRadius:.87*.39,portraitEdge:.87*.482};
for(const g of levels)g.dispose();
console.log(JSON.stringify(report,(_,x)=>typeof x==='number'?+x.toFixed(6):x,2));
