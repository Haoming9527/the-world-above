// Inspect actual quantized GPU geometry rather than the source curves alone.
// The exhaustive pass covers the 39 km of guideway in all three detail levels.
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRailTime } from '../../src/railtime/index.js';
import { makePortals } from '../../src/tracks/cuts.js';
import { makeCourse } from '../../src/tracks/course.js';
import { makeDetail, sizeOf } from '../../src/tracks/pages.js';
import { survey, json } from './survey.mjs';

export function schedules(){
  const rim=json('rim'),express=json('express'),net=createRailTime({rim,express});
  const {height}=survey();
  const portals=makePortals(net,rim.tunnels,height);
  const courses=Object.values(net.lines).map(line=>makeCourse(line,portals,height));
  return {net,portals,courses,height};
}
export function report(){
  return {pages:0,triangles:0,vertices:0,byteCount:0,minArea:Infinity,small:0,flipped:0,
    worstNormal:0,minRoom:50,minStandoff:50,maxLateral:0,maxVertical:0,maxSag:0,
    obs:[],worstOutside:null,degenerate:[],crossed:{},byKind:{}};
}
const point=new Vector3(),lin=new Vector3(),origin=new Vector3();
function record(arr,obj){if(arr.length<8)arr.push(obj);}
function project(line,vertex,d,s,tier,kind){
  let f=line.frame(d),dx=lin.subVectors(vertex,f.p).dot(f.z);
  if(Math.abs(dx)>.004){
    d+=dx;f=line.frame(d);lin.subVectors(vertex,f.p);
  }
  const x=Math.abs(lin.dot(f.x)),y=lin.dot(f.y);
  if(!line.closed&&(d<12||d>line.length-12))return;
  if(x<3.745&&y>.005){
    s.minRoom=Math.min(s.minRoom,y);
    if(y<3.94)record(s.obs,{id:line.route,d,x,y,tier,kind});
  }
  if(y>.004&&y<3.94)s.minStandoff=Math.min(s.minStandoff,x);
}
export function measure(page,tier,s,checkProjection=true){
  const geometry=makeDetail(page,tier);
  const {line}=page.course;
  const g=geometry.attributes,v=g.position.array,u=g.way.array;
  const n=g.normal.array,i=geometry.index.array,m=g.surface.array;
  s.pages++;s.triangles+=i.length/3;s.vertices+=v.length/3;
  s.byteCount+=sizeOf(geometry);
  const issue=(kind,row)=>({kind,tier,page:page.i,id:line.route,lane:row});
  for(let j=0;j<v.length;j+=3){
    const index=j/3,kind=m[index*4+3]%32;
    if(!Number.isFinite(v[j]+v[j+1]+v[j+2]+u[j]+u[j+1]+u[j+2]))
      throw new Error('Non-finite '+geometry.name+' vertex '+index);
    const dt=Math.abs((n[j]**2+n[j+1]**2+n[j+2]**2)/(32767**2)-1);
    if(dt>s.worstNormal){s.worstNormal=dt;s.worstOutside=issue(kind,u.slice(j,j+3));}
    const d=u[j+2];
    if(checkProjection){
      point.fromArray(v,j);
      if(!page.sphere.containsPoint(point))
        throw Error('Visibility bound missed '+geometry.name+' by '+page.sphere.distanceToPoint(point)+' m');
      project(line,point,d,s,tier,kind);
    }
    if(kind===7&&u[j+1]===0&&tier===2&&m[index*4+3]===7){
      const x=u[j];
      const nominal=Math.abs(Math.abs(x)-2.15);
      if(Math.abs(nominal-.7525)>.0001)throw Error('Gauge '+geometry.name+' at '+d);
      const f=line.frame(d,x);
      lin.subVectors(point.fromArray(v,j),f.p);
      s.maxLateral=Math.max(s.maxLateral,Math.abs(lin.dot(f.x)));
      s.maxVertical=Math.max(s.maxVertical,Math.abs(lin.dot(f.y)));
    }
  }
  for(let j=0;j<i.length;j+=3){
    const a=i[j]*3,b=i[j+1]*3,c=i[j+2]*3;
    if(a>=v.length||b>=v.length||c>=v.length)throw Error('Index overrun '+geometry.name);
    const stamp=m[i[j]*4+3],kind=stamp%32;
    if(m[i[j+1]*4+3]!==stamp||m[i[j+2]*4+3]!==stamp)
      throw Error('Mixed coating inside triangle '+geometry.name);
    s.byKind[kind]=(s.byKind[kind]||0)+1;
    const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2];
    const l=v[c]-v[a],r=v[c+1]-v[a+1],h=v[c+2]-v[a+2];
    const nx=y*h-z*r,ny=z*l-x*h,nz=x*r-y*l;
    const norm=nx*nx+ny*ny+nz*nz;
    s.minArea=Math.min(s.minArea,norm*.25);
    if(norm<=1e-18) {
      s.small++;record(s.degenerate,issue(kind,Array.from(u.slice(a,a+3))));
    }
    const dot=nx*(n[a]+n[b]+n[c])+ny*(n[a+1]+n[b+1]+n[c+1])+nz*(n[a+2]+n[b+2]+n[c+2]);
    if(dot<0){
      s.flipped++;
      s.crossed[kind]??={count:0,issue:issue(kind,Array.from(u.slice(a,a+3)))};
      s.crossed[kind].count++;
    }
    if(tier===2&&stamp===7){
      if(!u[a+1]&&!u[b+1])sag(a,b);
      if(!u[b+1]&&!u[c+1])sag(b,c);
      if(!u[a+1]&&!u[c+1])sag(a,c);
    }
  }
  function sag(a,b){
    if(u[a+2]===u[b+2])return;
    const d=(u[a+2]+u[b+2])*.5,x=.5*(u[a]+u[b]);
    point.fromArray(v,a).lerp(origin.fromArray(v,b),.5);
    const f=line.frame(d,x);
    const delta=lin.subVectors(point,f.p);
    s.maxSag=Math.max(s.maxSag,Math.abs(delta.dot(f.x)),Math.abs(delta.dot(f.y)));
  }
  geometry.dispose();
  return s;
}
export function assertSound(s){
  assert.equal(s.small,0,'Degenerate triangles');
  assert.equal(s.flipped,0,'Reversed winding');
  assert(s.worstNormal<.0005,'Invalid normal');
  assert.equal(s.obs.length,0,'Hardware intrudes in the loading gauge');
  assert(s.maxSag<.0015&&s.maxLateral<.00061&&s.maxVertical<.00061);
}
if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
  const {courses}=schedules(),check=!process.argv.includes('--skip-projection');
  const s=report(),start=performance.now();
  for(const course of courses){
    for(const tier of [0,1,2]){
      let n=0;
      const pageStart=performance.now(),tri=s.triangles;
      for(const p of course.pages){
        measure(p,tier,s,check);
        n++;
      }
      console.log(course.line.route,tier,n,s.triangles-tri,Math.round(performance.now()-pageStart)+' ms');
    }
  }
  s.minArea=Math.sqrt(s.minArea);
  console.log(JSON.stringify(s,null,2),Math.round(performance.now()-start)+' ms');
  assertSound(s);
}
