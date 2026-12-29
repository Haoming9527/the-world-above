import {Vector3} from 'three';
import {C,R,wrap,toSHZ} from '../base/space.js';
import {Frame} from '../quay/works.js';
import {stations,services} from '../railtime/names.js';

export const edge=3.65, back=8.5, sides=[-1,1],level=1.10;
export const squareTurn=Math.PI*.5,platformId=(place,side)=>place.id+'-'+(side<0?1:2);
export const tactile=4.344;
export function landing(line,stop){
  const route=line.route,{id:key,d}=stop;
  const id=route+'-'+key;
  const primary=key==='tamarind',transfer=key==='east';
  const rim=route==='rim',count=rim?3:5;
  const name=stations[key],brand=services[route];
  const [s0,z,h]=stop.point,s=wrap(s0,C),H=h+level;
  const metric=1-h/R;
  // Local X runs across the tracks, +Z follows increasing chainage and
  // Y=0 is the walking surface. Every open platform follows the actual
  // spline from which the rigid car chords are solved, including the seam.
  function point(x,t,y=0,out=new Vector3()){
    return line.point(d+t,x,level+y,out);
  }
  function bearing(x,t,y=0,out=new Vector3()){
    return toSHZ(point(x,t,y,out),out);
  }
  const basisX=bearing(1,0).sub(bearing(-1,0)).multiplyScalar(.5);
  const basisT=bearing(0,1).sub(bearing(0,-1)).multiplyScalar(.5);
  const length=stop.length||115;
  const [ds,dz]=stop.tangent;
  const angle=Math.atan2(basisT.x*metric,basisT.z);
  const half=length*.5*Math.hypot(ds*metric,dz);
  const det=basisX.x*basisT.z-basisX.z*basisT.x;
  const p0=bearing(0,0);
  function inverse(x,z,out=new Vector3()){
    const dx=wrap(x-p0.x,C),dy=z-p0.z;
    return out.set((basisT.z*dx-basisT.x*dy)/det,0,(basisX.x*dy-basisX.z*dx)/det);
  }
  function at(t=0,x=0,y=0,yaw=0){
    return Frame.matrix(line.matrix(d+t),angle).offset(x,level+y,0,yaw);
  }
  function footprint(access,x0,x1,t0,t1,solve,title,material='tile',priority=1){
    const corners=[bearing(x0,t0),bearing(x0,t1),bearing(x1,t1),bearing(x1,t0)];
    const u=corners.map(p=>p.x),v=corners.map(p=>p.z),q=new Vector3();
    return access.register(Math.min(...u)-.2,Math.max(...u)+.2,Math.min(...v)-.2,Math.max(...v)+.2,
      (x,z)=>{
        inverse(x,z,q);
        if(q.x<x0-.002||q.x>x1+.002||q.z<t0-.002||q.z>t1+.002)return -Infinity;
        return typeof solve==='function'?solve(q.x,q.z,x,z):solve;
      },title,material,priority);
  }
  const links=line.stations,i=links.indexOf(stop);
  const next=side=>links[(i-side+links.length)%links.length].id;
  const terminating=side=>!rim&&(side<0?i===links.length-1:i===0);
  const destination=side=>terminating(side)?null:rim?next(side):side<0?'south':'north';
  const shaft=primary?1.41:transfer&&rim?17.7:0;
  const mouth=primary?7.626:8.488;
  return {line,stop,key,id,name,brand,d,s,z,h,H,rim,route,count,primary,transfer,length,half,angle,
    point,bearing,inverse,at,footprint,shaft,mouth,next,terminating,destination};
}

