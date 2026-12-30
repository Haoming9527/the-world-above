// Rebuild from the same survey, gravity-wave simulation and parcel schedules as desktop.
// Run from the-world-above with node src/pocket/arc/bake.mjs
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Color} from 'three';
import {estate} from '../../land/estate/plans.js';
import {highRise} from '../../land/estate/landmarks.js';
import {C,L,smooth,mix,rng} from '../../base/space.js';

const save=(name,array)=>fs.writeFileSync('public/pocket/arc/'+name+'.bin',new Uint8Array(array.buffer));
const bytes=gunzipSync(fs.readFileSync('public/geography/ground.bin'));
const w=bytes.readUInt32LE(4),n=w*w,terrain=new Int16Array(n);
for(let j=0;j<w;j++){
  let value=0;
  for(let i=j*w;i<(j+1)*w;i++){
    const code=bytes[i+8]|(bytes[i+n+8]<<8);
    value+=(code>>>1)^-(code&1);
    terrain[i]=value+(terrain[i-w]||0);
  }
}
function survey(s,z){
  return terrain[Math.round((s/C+.5)*(w-1))+Math.round((z/L+.5)*(w-1))*w]*.1;
}
function height(s,z){
  const bank=9*Math.sin(s*.025)+4*Math.sin(s*.048+.75)+3*Math.sin(s*.12);
  const river=smooth(-120,-130,z)*smooth(-320+bank,-296+bank,z);
  const apron=Math.max(smooth(250,550,Math.abs(s)),smooth(180,420,z),smooth(-320,-420,z));
  return mix(.119-river*5.238,survey(s,z),apron);
}
function axis(parts){
  const out=[parts[0]];
  for(let i=1;i<parts.length;i++){
    const [end,count]=parts[i],start=out.at(-1);
    for(let j=1;j<=count;j++)out.push(mix(start,end,j/count));
  }
  return out;
}
const x=axis([-C*.5,[-1100,59],[-250,18],[250,50],[1100,18],[C*.5,59]]);
const z=axis([-L*.5,[-1450,71],[-420,28],[-340,5],[-276,10],[-130,4],[-120,1],[180,14],[420,12],[L*.5,83]]);
const data=[x.length,z.length,...x,...z]; for(const b of z)for(const a of x)data.push(height(a,b));
save('rim',Float32Array.from(data));
const source=fs.readFileSync('public/geography/homes.bin');
function home(i){
  const j=i*8;
  return {id:i,x:source.readInt16LE(j)*.5,z:source.readInt16LE(j+2)*.5,
    w:source[j+4],d:source[j+5],yaw:-source[j+6]*Math.PI/256,kind:source[j+7]};
}
const blocks=[],towns=[];
for(let i=0;i<source.length/8;i++){
  const p=home(i),a=Math.abs(p.x),b=p.z;
  if(a<250&&b>-324&&b<192||height(p.x,b)<-.8)continue;
  const e=estate({home,height},i);
  towns.push([e,e.major?Infinity:e.sw*e.sd*e.h/(2e5+a*a+b*b)]);
}
towns.sort((a,b)=>b[1]-a[1]);
for(const [e] of towns){
  if(blocks.length>=4800*10)break;
  const {x,z,yaw,sw,sd,h,mass}=e;
  function part(kind,tone,w,H,d,u,y,v,profile,rise,foot,level){
    if(level||H<.98||Math.max(w,d)<.85)return;
    const a=x+u*Math.cos(yaw)+v*Math.sin(yaw),b=z+v*Math.cos(yaw)-u*Math.sin(yaw);
    const c=tone?.isColor?tone:new Color(tone);
    blocks.push(a,b,yaw,w,H,d,y,c.r,c.g,c.b);
  }
  if(e.major)highRise({part},e);
  else part(0,mass,sw,h,sd,0,0,0);
}
save('courts',Float32Array.from(blocks));
// Original wave slopes take 2 channels. Box filter into a 64 x 64 periodic volume.
const waves=gunzipSync(fs.readFileSync('public/river/waves.bin')),slope=new Uint8Array(64*64*48*2);
for(let i=0;i<waves.length;i++)if(i%128)waves[i]+=waves[i-1];
for(let c=0;c<2;c++)for(let i=0;i<slope.length/2;i++){
  const j=c*128*128*48+(i>>6)*256+(i%64)*2;
  slope[2*i+c]=Math.round((waves[j]+waves[j+1]+waves[j+128]+waves[j+129])*.25);
}
save('waves',slope);
console.log(x.length,z.length,blocks.length/10);

// Bake local diffuse occlusion and the streets around each building footprint.
// The second channel distinguishes mineral access aprons from planted ground.
const N=768,field=new Uint8Array(N*N*2),grove=[],rand=rng(56634);
function footprint(x,z,w,d,r,opacity,margin,paved){
  const c=Math.cos(r),s=Math.sin(r),a=x*.5+N*.5,b=z*.5+N*.5+180;
  const radius=(Math.hypot(w,d)*.5+margin)*.5;
  for(let j=Math.max(0,Math.floor(b-radius));j<Math.min(N,b+radius);j++){
    for(let i=Math.max(0,Math.floor(a-radius));i<Math.min(N,a+radius);i++){
      const u=i+.5-a,v=j+.5-b;
      const edge=Math.hypot(Math.max(0,2*Math.abs(u*c-v*s)-w*.5),Math.max(0,2*Math.abs(u*s+v*c)-d*.5));
      if(edge>margin)continue;
      const k=(i+j*N)*2,p=smooth(margin,0,edge);
      field[k]=Math.max(field[k],Math.round(255*p*p*opacity));
      if(paved)field[k+1]=Math.max(field[k+1],Math.round(255*smooth(margin*.66,margin*.55,edge)));
    }
  }
}
for(const [e] of towns){
  if(Math.abs(e.x)>900||Math.abs(e.z+360)>900)continue;
  footprint(e.x,e.z,e.sw,e.sd,e.yaw,.95,Math.max(11,Math.min(24,e.h)),true);
}
function plant(x,z,size){
  if(height(x,z)<-1.4)return;
  grove.push(x,z,size);
  footprint(x,z,size*.3,size*.3,0,.81,size*.58,false);
}
for(let i=0;i<780;i++){
  const x=rand(-565,565),b=-326-15*Math.sin(x*.027);
  const z=rand(b-79,b);
  plant(x,z,rand(6,21)*(1+.22*Math.sin(.073*x)));
}
for(let i=0;i<600;i++){
  const x=rand(-750,750),z=rand(-1100,-357);
  if(!field[2*(Math.floor(x*.5+384)+Math.floor(z*.5+564)*N)+1])plant(x,z,rand(7,21));
}
for(let i=0;i<150;i++){
  const x=rand(-375,375),z=-313+8*Math.sin(x*.024)+rand(-15,-1);
  plant(x,z,rand(2,8));
}
save('shore',field);save('woods',Float32Array.from(grove));
