// Run with node scripts/clouds/check.mjs. Integrate through the assets at
// 2 m pitch for self-shadow and 10 m for the projected ground shadow.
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
// The 127 m field displaces a boundary by at most 21 m. At the first
// solar probe it can only affect the transition between -2 and 30 m.
assert(-23+21<=-2 && 51-21>=30);
// The viewing ray can take shorter steps at either face of the shell.
// Bound the dry-edge exit even when the 71 m curl is still resolved.
for(let step=0;step<=34;step+=.125){
  const scale=1-.46*smooth(0,22,step);
  const blur=8.5*(1-scale*scale),curl=1-smooth(5,11,step);
  const detail=21*(1-.12*curl)+6.5*curl;
  assert(-69+95*.5-7+detail*scale<=-2-blur);
  const curlAtLimit=curl*(1-smooth(17,28,25));
  assert(-25+(21*(1-.12*curlAtLimit)+6.5*curlAtLimit)*scale<=-2-blur);
}

// Convolving two normalized Henyey–Greenstein lobes multiplies their g
// parameters. Enumerate orders 2–4 to check the cheaper broad angular fit.
function broadPhase(){
  const single=[[.495,.807],[.278,.57],[.227,-.31]];
  const few=[[.357,.57],[.121,-.31],[.522,0]];
  const reference=[];
  let previous=single;
  for(const share of [.5,.3,.2]){
    previous=previous.flatMap(([a,g])=>single.map(([b,h])=>[a*b,g*h]));
    for(const [a,g] of previous)reference.push([share*a,g]);
  }
  function value(terms,mu){
    let sum=0;
    for(const [weight,g] of terms){
      const d=1+g*g-2*g*mu;
      sum+=weight*(1-g*g)/(d*Math.sqrt(d));
    }
    return sum;
  }
  const steps=8192;
  let square=0,peak=0;
  for(let i=0;i<=steps;i++){
    const mu=2*i/steps-1;
    const ratio=value(few,mu)/value(reference,mu)-1;
    peak=Math.max(peak,Math.abs(ratio));
    square+=ratio*ratio;
  }
  return {relativeRMS:Math.sqrt(square/(steps+1)),peak};
}
const angular=broadPhase();
assert(angular.relativeRMS<.016&&angular.peak<.04);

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
function transmission(p,l,sec,spacing){
  const dx=l.x-p.x,dy=l.y-p.y,dz=l.z-p.z;
  const path=Math.hypot(dx,dy,dz);
  const steps=Math.ceil(path/spacing);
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
  return Math.exp(-.052*mass*(path/steps));
}
function directPath(p,l,sec){
  return .16+.84*transmission(p,l,sec,10);
}
const random=rng(330794),p=new Vector3();
const sources=[
  [1700,1940,-10240], [690,2320,-7750], [0,R,-4410], [0,R,0], [-1700,1940,10240],
].map(a=>new Vector3(...a));

// Resolve 418 m towards the aperture at 2 m pitch. Use the unfiltered
// droplet profile for the reference and the shader's five probes for the
// estimate. Include sparse rims as well as dense, heavily shadowed cores.
function localProbes(){
  const pick=rng(913417),site=new Vector3();
  const line=new Vector3();
  const along=t=>site.clone().addScaledVector(line,t);
  function bank({x,y,z},below=0){
    const h=R-Math.hypot(x,y-R)-below;
    const radial=Math.min(31.5/32,Math.max(.5/32,(h-640)/704));
    const u=.5+Math.atan2(x,R-y)/TAU;
    return 2*trilinear(banks,256,512,32,u,.5+z/L,radial)-336;
  }
  function droplet(t){
    const point=t===0?site:along(t);
    const {x,y,z}=point;
    const sdf=bank(point);
    const crest=sdf+95*noise(x,y-R,z,619);
    const fine=42*noise(y-R,z,x,127);
    const liquid=.33+.67*smooth(-13,40,sdf);
    if(t===15)return liquid*smooth(-2,30,crest+fine);
    if(t===45)return liquid*smooth(-4,34,crest);
    const curl=13*noise(z,x,y-R,71),body=crest-7;
    const detail=fine+(1-smooth(17,28,Math.abs(body)))*(curl-.12*fine);
    return liquid*smooth(-2,16,body+detail);
  }
  let paths=0,total=0,square=0;
  // Sample radius, angle and axial position independently at t=0.
  // Keep each relay at least 418 m away.
  for(let i=0;i<240000&&paths<3000;i++){
    const r=pick(R-1344,R-640),a=pick(-Math.PI,Math.PI);
    site.set(r*Math.sin(a),R-r*Math.cos(a),pick(-L/2+420,L/2-420));
    if(bank(site)<-69)continue;
    const rho=droplet(0);
    if(rho<.002)continue;
    line.subVectors(sources[paths%sources.length],site).normalize();
    const sigma=.052*(.85+1.08*smooth(-27,52,bank(site,63)));
    const near=7.5*rho+22.5*droplet(15)+44*droplet(45)+75*smooth(-9,55,bank(along(103)));
    const far=120*smooth(-17,93,bank(along(195)))+149*smooth(-21,101,bank(along(343)));
    const estimate=Math.exp(-sigma*near-.1*far);
    const reference=transmission(site,along(418),0,2);
    const e=estimate-reference;
    total+=Math.abs(e);
    square+=e*e;
    paths++;
  }
  return {paths,meanAbsoluteError:total/paths,rms:Math.sqrt(square/paths)};
}
const local=localProbes();
assert.equal(local.paths,3000);
assert(local.meanAbsoluteError<.04 && local.rms<.09);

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
console.log(JSON.stringify({footprint,coreLow:low,coreHigh:high,local,angular,dawn,phone,speedAt900m,
  maxSolarProbeErrorMetres:probeError,maxShadowDriftError:driftError,
  startFlux,clearStart:Math.min(...firstMinutes),paths:n,meanAbsoluteError:delta/n,rms:Math.sqrt(squared/n)},null,2));
map.dispose();
