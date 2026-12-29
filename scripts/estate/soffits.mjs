// Independent cosine-weighted ray integral for each sky bridge.
// Compare the projected solid angle with the analytic values and
// against the stored bilinear data that the shader actually sees.
import {measure} from './survey.mjs';
import {design} from '../../src/land/estate/near.js';
import {cladding as F,estate,wall} from '../../src/land/estate/plans.js';
import {factors} from '../../src/land/estate/soffit.js';
import {parseArgs} from 'node:util';
import {writeFileSync} from 'node:fs';

const {values:opt}=parseArgs({options:{report:{type:'string'},inspect:{type:'boolean'}}});
const report={links:0,seats:0,plates:0,pieces:0,emitter:0,clearance:Infinity,embedded:Infinity,
  light:0,lightError:0,lightMean:0,decodeError:0,interpolation:0,variation:0,samples:0,courts:[],faults:[]};
const survey=measure();
const N=65536;
const ray=new Float64Array(2*N);
for(let i=0;i<N;i++){
  const s=(i+.5)/N,r=Math.sqrt(s/(1.-s)),a=i*2.399963229728653;
  ray[2*i]=r*Math.cos(a);ray[2*i+1]=r*Math.sin(a);
}
function estimate(section,x,z){
  const {north,south,drop}=section;
  let n=0,s=0;
  for(let i=0;i<N;i++){
    const dx=ray[2*i],dz=ray[2*i+1],face=dz>0?north:south;
    const h=(dz>0?face[0]-z:-face[0]-z)/dz;
    if(h>=drop||h<=0)continue;
    if(Math.abs(x+dx*h-face[1])<.5*face[2]){
      if(dz>0)n++;
      else s++;
    }
  }
  return [s/N,n/N];
}
const decode=v=>[v%4096/8190,Math.floor(v/4096)/8190];
const fault=(id,name,value)=>{if(report.faults.length<30)report.faults.push({id,name,value})};
function compare(e,section,base,items){
  const turn=items[0].options.turn,c=Math.cos(turn),s=Math.sin(turn),id=e.a.id;
  const project=k=>{
    const x=k.x-base.x,z=k.z-base.z;
    return [c*x-s*z,c*z+s*x];
  };
  // Exchange the width and depth of the wings for links spanning X.
  // The nearest bearing face can be the riser in front of the glazing.
  const y=base.lift-.24;
  const walls=e.details.filter(k=>wall(k.kind)&&k.lift<=y&&k.lift+k.h>=y);
  const anchors=items.filter(k=>Math.abs(k.h-.485)<1.e-6);
  for(const side of [-1,1]){
    const found=walls.map(k=>{
      const [u,q]=project(k);
      const w=k.w*c+k.d*s,d=k.d*c+k.w*s;
      return [Math.abs(q)-d*.5,u,w,Math.sign(q)];
    }).filter(a=>a[3]===side&&Math.abs(a[1])<.5*(section.width+a[2])).sort((a,b)=>a[0]-b[0])[0];
    const end=side>0?section.north:section.south;
    if(!found||end.some((v,i)=>Math.abs(v-found[i])>1.e-6))fault(id,'bearing face',[end,found]);
    const bearing=anchors.find(k=>Math.sign(project(k)[1])===side);
    if(!bearing){fault(id,'missing seat',side);continue}
    const [u,v]=project(bearing);
    const depth=side*v+bearing.d*.5-end[0],reach=side*v-bearing.d*.5;
    const margin=.5*end[2]-Math.abs(end[1]-u)-.5*bearing.w;
    if(depth<.137||reach>section.span*.5||margin<.236)fault(id,'bearing contact',[depth,margin]);
    report.embedded=Math.min(report.embedded,depth);report.seats++;
  }
  report.links++;
  report.pieces+=items.length;
  const intake=report.plates;
  const pad=A=>Math.max(...A.map(Math.abs));
  const {south,north}=section;
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    const u=section.opening*((i+.5)/6-.5),v=-south[0]+(j+.5)/6*(south[0]+north[0]);
    const probe=estimate(section,u,v),analytic=factors(section,u,v);
    report.light+=N;
    const err=pad(probe.map((n,k)=>n-analytic[k]));
    report.lightError=Math.max(report.lightError,err);
    report.lightMean+=err;
    if(err>.0021)fault(id,'form factor',[err,u,v]);
  }
  for(const k of items){
    const {transfer:words,inlay:style}=k.options;
    const [x,z]=project(k),v=words.map(n=>decode(Math.fround(n)));
    for(let j=0;j<4;j++){
      const p=factors(section,x+((j&1)-.5)*k.w,z+((j>>1)-.5)*k.d);
      const err=pad(p.map((u,i)=>u-v[j][i]));
      report.decodeError=Math.max(err,report.decodeError);
      if(err>.0000611||v[j][0]+v[j][1]>1.00001)fault(id,'weights',words);
    }
    if(style>3.5)report.emitter++;
    if(style<1.5||style>=2.5)continue;
    report.plates++;
    const clear=Math.min(south[0]+z-.5*k.d,north[0]-z-.5*k.d);
    report.clearance=Math.min(report.clearance,clear);
    if(clear<.202)fault(id,'plate intrudes',clear);
    for(let i=1;i<=3;i++)for(let j=1;j<=3;j++){
      const a=i*.25,b=j*.25;
      const actual=factors(section,x+(a-.5)*k.w,z+(b-.5)*k.d);
      const weights=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b];
      const err=pad(actual.map((n,d)=>n-weights.reduce((s,t,m)=>s+t*v[m][d],0)));
      report.interpolation=Math.max(report.interpolation,err);
      report.variation+=err*err;report.samples++;
    }
  }
  if(report.plates-intake!==section.count*section.columns)fault(id,'plate schedule',report.plates-intake);
  report.courts.push({id,y:base.lift,sections:items.length,plates:report.plates-intake});
}
for(let id=0;id<survey.homeCount;id++){
  if(survey.excludes.has(id)||estate(survey,id).family!=='fork')continue;
  const e=design(survey,id);
  if(!e.a.links?.length)continue;
  let i=0;
  for(const section of e.a.links){
    while(i<e.details.length&&e.details[i].kind!==F.soffit)i++;
    const base=e.details[i-1],items=[];
    while(i<e.details.length&&e.details[i].kind===F.soffit)items.push(e.details[i++]);
    if(!items.length||base.kind!==F.cap){fault(id,'missing deck',0);break}
    compare(e,section,base,items);
  }
}
report.variation=Math.sqrt(report.variation/report.samples);
report.lightMean/=report.light/N;
if(!report.links||report.emitter<2*report.links||report.variation>.016)fault(-1,'insufficient data or fit',report.variation);
const {courts,...brief}=report;
console.log(brief);
if(opt.report)writeFileSync(opt.report,JSON.stringify(report,null,2));
if(report.faults.length&&!opt.inspect)process.exitCode=1;
