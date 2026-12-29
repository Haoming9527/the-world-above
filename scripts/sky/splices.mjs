import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {wheelPoint} from '../../src/sky/alloy.js';
import {Box3,Vector3} from 'three';
import {ringSplices,spliceLevel,splice} from '../../src/sky/splice.js';
import {Z,TAU} from '../../src/base/space.js';
import {supportRings} from '../../src/sky/anchors.js';

const sites=ringSplices();
assert.equal(sites.length,144);
const V=(x,y,z)=>new Vector3(x,y,z);
function geometry(site,level){
  const all=[],frame=[site.across,site.up,Z];
  const local=p=>{
    const d=p.clone().sub(site.axis);
    return V(d.dot(site.across),d.dot(site.up),d.z);
  };
  function add(lo,hi,type,touching=false){
    all.push({box:new Box3(lo,hi).expandByScalar(.0001),type,touching});
  }
  add(V(-10.5,-9.5,-16),V(10.5,9.5,16),'head',true);
  add(V(-9,8.5,-9.5),V(9,13.5,9.5),'joint',true);
  const counts={plates:0,pins:0,collars:0};
  splice({
    box(p,axes,w,h,d){
      assert.ok(axes.every((x,i)=>x.dot(frame[i])>.999999));
      assert.ok(Math.min(w,h,d)>.001);
      const e=V(w,h,d).multiplyScalar(.5);
      add(local(p).sub(e),local(p).add(e),'plate');
      counts.plates++;
    },
    rod(a,b,r){
      const A=local(a),B=local(b),dir=B.clone().sub(A).normalize();
      assert.ok(dir.lengthSq()>.9999&&r>.001);
      const extent=x=>r*Math.sqrt(Math.max(0,1-x*x));
      const e=V(extent(dir.x),extent(dir.y),extent(dir.z));
      add(A.clone().min(B).sub(e),A.clone().max(B).add(e),'pin');
      counts[r>1?'collars':'pins']++;
    }
  },site,level);
  if(site.index===0||site.index===18){
    // Every spacing, hole and attachment is the same in this local frame.
    // Walk the bounding volumes from the two castings through each joint.
    const obs=all.filter(a=>a.touching);
    for(let i=0;i<obs.length;i++)for(const e of all){
      if(!e.touching&&e.box.intersectsBox(obs[i].box)){
        e.touching=true;obs.push(e);
      }
    }
    const missing=all.filter(e=>!e.touching);
    assert.equal(missing.length,0,'Detached parts '+JSON.stringify(missing.slice(0,4)));
  }
  return counts;
}

const report={margin:Infinity};
for(const site of sites){
  for(const detail of [1,2]){
    const counts=geometry(site,detail);
    const name=detail===1?'regular':site.wide?'broad':'close';
    if(report[name])assert.deepEqual(counts,report[name]);else report[name]=counts;
  }
  const loc=h=>site.center.clone().addScaledVector(site.up,h);
  for(const [range,initial,expected] of [[220.01,0,0],[219.99,0,1],[244.01,1,0],[243.99,1,1],
      [116.01,1,1],[115.99,1,2],[136.01,2,1],[135.99,2,2]]){
    assert.equal(spliceLevel(site,loc(range),initial),expected);
  }
  assert.equal(spliceLevel(site,V(0,54,0),2),0);
  // Follow the exact 240-segment ceramic hoop. Rays to the torus vertices
  // include each of the seven original facets and every sampled phase along
  // the local compression sleeve. The sleeve bore has 56 facets.
  const r=supportRings[site.k][1]-10,x0=9.59,x1=21.09,h=x=>x*x*.5/r;
  for(const v of [-1,1])for(let i=0;i<=96;i++){
    const t=i/96,x=v*(x0+t*(x1-x0)),rise=.08+(1-t)*h(x0)+t*h(x1);
    for(let j=0;j<7;j++){
      const b=j*TAU/7,d=r+1.46*Math.cos(b),z=1.46*Math.sin(b);
      const da=TAU/240,s=TAU*site.j/36,theta=Math.asin(x/d);
      const a=(Math.floor((theta+s)/da)+.5)*da-s;
      const y=r-(d*Math.cos(da*.5)-x*Math.sin(a))/Math.cos(a);
      const clearance=1.588*Math.cos(TAU/112)-Math.hypot(y-rise,z);
      assert.ok(clearance>.02);
      report.margin=Math.min(report.margin,clearance);
    }
  }
}

// The integrated collector branch supplies its actual split stay sockets.
// Measure each oblique cylinder's full horizontal section, including the
// secant expansion of the radius under inclination.
const branch=new URL('../../src/sky/sunline.js',import.meta.url);
if(existsSync(branch)){
  const {stays}=await import(branch.href);
  let number=0,gap=Infinity,rim=Infinity,rings=0;
  for(const [k,[z,r]] of supportRings.entries()){
    stays({rod(a,b,radius){
      if(radius<2.5)return;
      const site=sites.find(n=>n.k===k&&n.axis.distanceTo(a)<5.001);
      if(!site){
        const attach=sites.find(n=>n.k===k&&n.axis.distanceTo(a)<44);
        assert.ok(attach,'No cast seat for gland');
        const u=attach.up;
        const center=Math.min(a.clone().sub(attach.axis).dot(u),b.clone().sub(attach.axis).dot(u));
        const cosine=Math.abs(a.clone().sub(b).normalize().dot(u));
        rim=Math.min(rim,center-radius*Math.sqrt(1-cosine*cosine)-13.966);
        rings++;return;
      }
      const shaft=b.clone().sub(a);
      const rise=shaft.dot(site.up),ax=shaft.dot(site.across)/rise,az=shaft.z/rise;
      const dx=radius*Math.hypot(1,ax),dz=radius*Math.hypot(1,az);
      for(const [h,xMax,zMax] of [
        [14.09,site.wide?8.077:4.077,site.wide?4.636:4.915],
        [14.78,8.469,8.958]
      ]){
        const x=xMax-dx-Math.abs(ax)*(h-5);
        const q=zMax-dz-Math.abs(az)*(h-5);
        gap=Math.min(gap,x,q);
      }
      number++;
    }},z,r,(t,s=r,w=z)=>wheelPoint(s,t,w));
  }
  assert.ok(number===24||number===12);
  assert.ok(gap>.12,'Sleeve encroaches on access covers '+gap);
  if(number===12){assert.equal(rings,24);assert.ok(rim>.18,'Trapped split gland '+rim)}
  report.stays={number,gap,rings,rim};
}

console.log(JSON.stringify({junctions:sites.length,...report}));
