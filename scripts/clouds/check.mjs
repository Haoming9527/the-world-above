// Run with node scripts/clouds/check.mjs. Independent 10 m optical integration
// checks the inexpensive four-layer shadow approximation against the assets.
import assert from 'node:assert/strict';
import {aperture} from '../../src/base/day.js';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { R,L,TAU,rng,smooth } from '../../src/base/space.js';
import { columnOpacity,directVisibility,axialSpeed,driftRate } from '../../src/clouds/shadow.js';
import { cloudSampling } from '../../src/clouds/index.js';

const phone=cloudSampling(412,893,0);
assert(phone.width>=206 && phone.height>=446);
assert.deepEqual(cloudSampling(893,412,0),{width:phone.height,height:phone.width});
assert.deepEqual(cloudSampling(1920,1080,2),{width:960,height:540});
for(const [w,h] of [[320,568],[412,893],[893,412],[1080,720],[1920,1080],[3840,2160]]){
  let minimum=0;
  for(let quality=0;quality<=3;quality++){
    const {width,height}=cloudSampling(w,h,quality);
    assert(width<=w&&height<=h&&width*height>=minimum);
    minimum=width*height;
  }
}

// Self-shadow rays stay within the angular range of the local expansion.
// The tangent to the furthest probe gives the extreme angular excursion.
const angle=Math.asin(343/(R-1344)),x=Math.tan(angle);
const probeError=Math.abs(x-x**3/3+x**5/5-angle)*10240/TAU;
assert(probeError<.05);
// The bound for the clear-air jump includes the finest displacement.
// Check the early exit around a curl and the dry interval from which a
// whole sequence of samples can safely be skipped.
for(let step=4.8;step<=34;step+=.125){
  const shape=smooth(8,28,step),scale=1-.44*shape;
  const blur=3.1*(1-scale*scale),curl=1-smooth(5,11,step);
  const detail=21*(1-.12*curl)+6.5*curl;
  assert(37-21*scale>=16+blur-1e-10);
  assert(-69+95*.5-7+detail*scale<=-2-blur);
  const curlAtLimit=curl*(1-smooth(17,28,25));
  assert(-25+(21*(1-.12*curlAtLimit)+6.5*curlAtLimit)*scale<=-2-blur);
}

const load=async name=>gunzipSync(await readFile(new URL('../../public/clouds/'+name+'.bin',import.meta.url)));
const banks=await load('banks'), eddies=await load('eddies');
assert.equal(banks.length,256*512*32);
assert.equal(eddies.length,96**3);
const map=columnOpacity({image:{width:256,height:512,depth:32,data:banks}});
let wet=0,low=Infinity,high=-Infinity;
for(let i=0;i<256*512;i++){
  let hit=false;
  for(let k=0;k<32;k++){
    const sdf=2*banks[k*256*512+i]-336;
    if(k===0||k===31)assert(sdf < -69,'Upper or lower boundary can contain droplets');
    if(sdf<=0)continue;
    hit=true;
    const h=640+(k+.5)*22;
    low=Math.min(low,h); high=Math.max(high,h);
  }
  wet+=Number(hit);
}
const footprint=wet/(256*512);
assert(footprint>.10&&footprint<.24);
assert(low>=699&&high<=1290);
const wrap=(n,m)=>((n%m)+m)%m;
function trilinear(field,w,h,d,u,v,t){
  const x=u*w-.5,y=v*h-.5,z=t*d-.5;
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
  const a=x-ix,b=y-iy,c=z-iz;
  let r=0;
  for(let k=0;k<=1;k++)for(let j=0;j<=1;j++){
    const n=(wrap(iz+k,d)*h+wrap(iy+j,h))*w;
    const f=(1-a)*field[n+wrap(ix,w)]+a*field[n+wrap(ix+1,w)];
    r+=f*(j?b:1-b)*(k?c:1-c);
  }
  return r;
}
function noise(x,y,z,scale){
  return trilinear(eddies,96,96,96,x/scale,y/scale,z/scale)/255-.5;
}
function directPath(p,l,sec){
  const dx=l.x-p.x,dy=l.y-p.y,dz=l.z-p.z;
  const path=Math.hypot(dx,dy,dz);
  const steps=Math.ceil(path/10);
  const s=Math.sin(-driftRate*sec),c=Math.cos(-driftRate*sec);
  let mass=0;
  for(let i=0;i<steps;i++){
    const t=(i+.5)/steps;
    const px=p.x+t*dx,py=p.y-R+t*dy;
    const h=R-Math.sqrt(px*px+py*py);
    if(h<651||h>1333)continue;
    const x=c*px-s*py,y=s*px+c*py,z=p.z+t*dz-sec*axialSpeed;
    const u=.5+Math.atan2(x,-y)/TAU,v=.5+z/L;
    const f=trilinear(banks,256,512,32,u,v,(h-640)/704);
    const sdf=f*2-336;
    if(sdf < -69)continue;
    // Full liquid-water profile before distance and sampling filters.
    const large=95*noise(x+.18*sec,y+.43*sec,z-.31*sec,619);
    const body=sdf+large-7;
    if(body< -25)continue;
    const fine=42*noise(y+.37*sec,z-.72*sec,x-.51*sec,127);
    const curl=noise(z-.12*sec,x+.42*sec,y-.51*sec,71);
    const detail=fine+(1-smooth(17,28,Math.abs(body)))*(13*curl-.12*fine);
    const below=trilinear(banks,256,512,32,u,v,Math.max(.5/32,(h-640-63)/704))*2-336;
    const condensed=.85+1.08*smooth(-27,52,below);
    mass+=condensed*(.33+.67*smooth(-13,40,sdf))*smooth(-2,16,body+detail);
  }
  return .16+.84*Math.exp(-.052*mass*(path/steps));
}
const random=rng(330794),p=new Vector3();
const sources=[
  [1700,1940,-10240], [690,2320,-7750], [0,R,-4410], [0,R,0], [-1700,1940,10240],
].map(a=>new Vector3(...a));
let delta=0,squared=0,n=0;
for(const source of sources){
  for(let i=0;i<2400;i++){
    const angle=random(-Math.PI,Math.PI);
    p.set(R*Math.sin(angle),R-R*Math.cos(angle),random(-L*.5,L*.5));
    const t=i%3===0?137:0;
    const ref=directPath(p,source,t),estimate=directVisibility(map,p,source,t);
    assert(estimate>=.16&&estimate<=1);
    delta+=Math.abs(estimate-ref);
    squared+=(estimate-ref)**2;
    n++;
  }
}
// Carry both endpoints with the wind, through polar and axial wrap. The
// projected transmission must be invariant in this moving frame.
const dt=6427,a=dt*driftRate,c=Math.cos(a),s=Math.sin(a);
function advect(q){
  return new Vector3(c*q.x-s*(q.y-R),R+s*q.x+c*(q.y-R),q.z+dt*axialSpeed);
}
let driftError=0;
for(let i=0;i<360;i++){
  const angle=random(-Math.PI,Math.PI);
  p.set(R*Math.sin(angle),R-R*Math.cos(angle),random(-L*.5,L*.5));
  const l=sources[i%sources.length];
  const before=directVisibility(map,p,l,0),after=directVisibility(map,advect(p),advect(l),dt);
  driftError=Math.max(driftError,Math.abs(before-after));
}
assert(driftError<1e-8);
const dawnEye=p.set(0,55.6,-6.1);
const dawn=directPath(dawnEye,sources[0],0);
assert(dawn>.99);
assert(directVisibility(map,dawnEye,sources[0],0)>.99);
const firstMinutes=Array.from({length:121},(_,i)=>directVisibility(map,dawnEye,sources[0],i));
assert(Math.min(...firstMinutes)>.9);
// Check the actual launch as both the source and the fields advance.
let startFlux=1;
for(let t=0;t<=120;t++){
  const sun=aperture(6.3+t/3600);
  for(const x of [-3,0,3]){
    const q=p.set(x,55.62,-5.61);
    const estimate=directVisibility(map,q,sun,t);
    const reference=directPath(q,sun,t);
    startFlux=Math.min(startFlux,estimate,reference);
  }
}
assert(startFlux>.9);
const speedAt900m=Math.hypot((R-900)*driftRate,axialSpeed);
assert(delta/n<.08 && Math.sqrt(squared/n)<.2);
console.log(JSON.stringify({footprint,coreLow:low,coreHigh:high,dawn,phone,speedAt900m,
  maxSolarProbeErrorMetres:probeError,maxShadowDriftError:driftError,
  startFlux,clearStart:Math.min(...firstMinutes),paths:n,meanAbsoluteError:delta/n,rms:Math.sqrt(squared/n)},null,2));
map.dispose();
