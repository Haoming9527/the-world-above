import { DataTexture, FloatType, RGFormat, Vector4 } from 'three';
import { C, R, smooth, toSHZ, wrap } from '../base/space.js';
import { railcar } from '../transit/form.js';
import { contactGLSL } from './contact.js';
import { crownReach } from './clearance.js';

export const cutGLSL=/*glsl*/`
uniform vec4 railCutAxes[4];
uniform vec4 railCutCurves[4];
bool railCut(vec2 sz){
  // Bounds in the unrolled survey reject the open country cheaply. The
  // four cuts occupy three separate districts either side of the seam.
  if(abs(sz.y)>1390.)return false;
  if(abs(sz.x)<480.)return false;
  for (int i=0;i<4;i++){
    vec4 axis=railCutAxes[i], curve=railCutCurves[i];
    vec2 v=sz-axis.xy;
    float t=dot(v,axis.zw)/curve.x;
    if(t<0.||t>1.)continue;
    float lateral=dot(v,vec2(axis.w,-axis.z));
    float centre=t*(1.-t)*(curve.y+curve.z*t);
    if(abs(lateral-centre)<curve.w)return true;
  }
  return false;
}
`;

// The ground mesh uses narrow skirts at its quadtree boundaries. A skirt
// can be deeper than the earth cover. Clamp only those vertices and leave
// the real top surface and the overland view completely intact. s increases
// throughout each bore, so a two-channel cross section is sufficient.
const boreWidth=2048;
export const skirtGLSL=/*glsl*/`
uniform highp sampler2D railRoof;
float clearCrown(vec2 sz,float height,float skirt){
  if(skirt>=0.||abs(sz.y)>1800.)return skirt;
  int i=int(floor(mod(sz.x,16084.95438638)*.125));
  vec2 roof=texelFetch(railRoof,ivec2(i,0),0).rg;
  float edge=smoothstep(${crownReach.toFixed(1)},65.,abs(sz.y-roof.x));
  return mix(min(0.,max(skirt,roof.y-height)),skirt,edge);
}
`;
function roofRaster(line,tunnels){
  const map=new Float32Array(boreWidth*2);
  for(let k=0;k<boreWidth;k++)map[2*k]=1e5;
  for(const t of tunnels){
    const at=i=>toSHZ(line.point(line.distances[i]));
    for(let j=t.start;j<t.end;j++){
      const p=at(j),q=at(j+1);
      if(p.x<0)p.x+=C;
      if(q.x<0)q.x+=C;
      const a=Math.floor(p.x*.125),b=Math.floor(q.x*.125);
      for(let i=a;i<=b;i++){
        const h=Math.max(p.y,q.y)+7.38,init=map[2*i]===1e5;
        map[2*i]=init?(p.z+q.z)*.5:(map[2*i]+q.z)*.5;
        map[2*i+1]=init?h:Math.max(h,map[2*i+1]);
      }
    }
  }
  const tex=new DataTexture(map,boreWidth,1,RGFormat,FloatType);
  tex.name='Railways • tunnel clearance by unwrapped chainage';tex.needsUpdate=true;
  return tex;
}

// Straight wall pours follow an upper envelope of the two banks. A raw
// sample of the terrain at each profile would put divots in the coping.
function wallProfile(line,height,start,mouth,crown,sign){
  const length=Math.abs(mouth-start);
  const levels=[];
  for(let d=0;d<length;d+=.5){
    let highest=-1e4;
    for(const side of [-6.81,6.81]){
      const p=toSHZ(line.point(start+sign*d,side));
      highest=Math.max(highest,height(p.x,p.z)-p.y);
    }
    levels.push([d,highest+.83]);
  }
  const rise=levels.find(r=>r[1]>.33)?.[0]??0;
  const startRise=Math.max(0,Math.floor((rise-6)/4)*4);
  const points=[[startRise,.71]];
  // Use a small number of planar sections. Retain every high point by
  // replacing any convex bend with the chord spanning its neighbours.
  const push=item=>{
    while(points.length>=2){
      const [l,p]=points[points.length-2],[m,q]=points[points.length-1];
      if((q-p)*(item[0]-m)>(item[1]-q)*(m-l))break;
      points.pop();
    }
    points.push(item);
  };
  for(const row of levels)if(row[0]>startRise&&row[0]<length-1.2)push(row);
  push([length,crown-.084]);
  // Omit sub-four-centimetre deviations from each new straight pour.
  const refine=(a,b)=>{
    let split=-1,error=.039;
    for(let i=a+1;i<b;i++){
      const l=points[a],r=points[b],p=points[i];
      const dh=p[1]-l[1]-(p[0]-l[0])*(r[1]-l[1])/(r[0]-l[0]);
      if(dh>error){error=dh;split=i;}
    }
    if(split<0)return [points[a]];
    return refine(a,split).concat(refine(split,b));
  };
  const final=refine(0,points.length-1).concat([points.at(-1)]);
  points.splice(0,points.length,...final);
  const wallTop=d=>{
    const t=(d-start)*sign;
    if(t<=startRise)return .71;
    for(let i=1;i<points.length;i++){
      const l=points[i-1],r=points[i];
      if(t<=r[0])return l[1]+(r[1]-l[1])*(t-l[0])/(r[0]-l[0]);
    }
    return crown-.084;
  };
  return {wallTop,knees:points.slice(0,-1).map(p=>start+sign*p[0])};
}

// A cubic in a 2D chord frame is sufficient for these gentle, short cuts.
// Each end lies under a solid cap. Curved wing walls enclose the cut edges.
function makeCut(line,a,b,sign,height,id) {
  const p=toSHZ(line.point(a)),q=toSHZ(line.point(b));
  const length=Math.hypot(q.x-p.x,q.z-p.z);
  const u=(q.x-p.x)/length,v=(q.z-p.z)/length;
  const at=d=>{
    const r=toSHZ(line.point(d)),dx=r.x-p.x,dz=r.z-p.z;
    const t=(dx*u+dz*v)/length;
    return [t,(dx*v-dz*u)/(t*(1-t))];
  };
  const [t0,y0]=at((a*2+b)/3),[t1,y1]=at((a+b*2)/3);
  const gain=(y1-y0)/(t1-t0);
  const width=6.24*Math.hypot(v*2560/(2560-(p.y+q.y)*.5),u);
  const axis=new Vector4(p.x,p.z,u,v);
  const curve=new Vector4(length,y0-t0*gain,gain,width);
  const mouth=sign===1?b-4.8:a+4.8;
  let crown=8.2;
  for (let d=-1;d<=5;d++) for(const side of [-6.9,0,6.9]){
    const r=toSHZ(line.point(mouth+sign*d,side));
    crown=Math.max(crown,height(r.x,r.z)-r.y+.72);
  }
  const start=sign===1?a-1.45:b+1.45;
  return {axis,curve,a,b,mouth,crown,sign,id,start,
    ...wallProfile(line,height,start,mouth,crown,sign),
    open:sign===1?b:a};
}
export function makePortals(railtime,tunnels,height){
  const line=railtime.lines.rim;
  const cuts=[],bores=[];
  for(const t of tunnels) {
    const d=line.distances;
    const first=makeCut(line,d[t.start]+1.45,d[t.inside[0]]+1.4,1,height,t.id);
    const last=makeCut(line,d[t.inside[1]]-1.4,d[t.end]-1.45,-1,height,t.id);
    cuts.push(first,last);
    bores.push({id:t.id,first,last,start:first.mouth,end:last.mouth});
  }
  const uniforms={railRoof:{value:roofRaster(line,tunnels)},railCutAxes:{value:cuts.map(c=>c.axis)},railCutCurves:{value:cuts.map(c=>c.curve)}};
  const trains=new Map(railtime.states.map(s=>[s.id,s]));
  const boreAt=(route,d)=>{
    if(route!=='rim')return 0;
    for(const t of bores){
      const distance=Math.min(d-t.start,t.end-d);
      if(distance>-5)return smooth(-5,18,distance);
    }
    return 0;
  };
  function shade(cars){
    for(const car of cars) {
      const train=trains.get(car.trainId);
      if(!train||train.route!=='rim'){car.bore=0;car.boreDistance=0;continue;}
      const path=line.running[train.dir];
      const u=train.u+(car.index-1)*railcar.pitch;
      car.boreDistance=path.center(u);
      car.bore=boreAt('rim',car.boreDistance);
    }
    return cars;
  }
  return {line,cuts,bores,uniforms,boreAt,shade};
}

export function installTrackCuts(app,portals,contact=null){
  const {ground}=app.land;
  const landShaders=new Set();
  const patched=new Set();
  const inject=(mat,shadow)=>{
    if(patched.has(mat))return;
    patched.add(mat);
    Object.assign(mat.uniforms,portals.uniforms);
    if(mat.fragmentShader.includes('bool railCut('))return;
    const main=/void\s+main\s*\(\s*\)\s*\{/;
    if(!main.test(mat.fragmentShader))throw Error('Terrain has no fragment entry point');
    const skirt=/float\s+skirt\s*=\s*([^;]+);/;
    if(!skirt.test(mat.vertexShader))throw Error('Expected terrain skirt expression');
    mat.vertexShader=mat.vertexShader.replace(main,skirtGLSL+'\nvoid main(){')
      .replace(skirt,'float skirt=clearCrown(sz,h,$1);');
    mat.fragmentShader=mat.fragmentShader.replace(main,
      (shadow?'varying vec2 vT;\n':'')+cutGLSL+`
      void main(){
        #ifndef CONTINUOUS_GROUND
          if(railCut(vec2(16084.95438638,20480.)*(vT-.5)))discard;
        #endif
      `);
    if(contact&&!shadow&&mat.fragmentShader.includes('sky*=shelter.x;')){
      Object.assign(mat.uniforms,contact.uniforms);
      mat.fragmentShader=mat.fragmentShader
        .replace(main,contactGLSL+'\nvoid main(){')
        .replace('sky*=shelter.x;','sky*=shelter.x*railShelter(vP,dist);');
    }
    mat.needsUpdate=true;
  };
  for(const {mesh} of ground.parts){
    landShaders.add(mesh.material.vertexShader);
    inject(mesh.material,false);
  }
  // The solar depth atlas has its own material but shares the survey vertex
  // program. Removing the same triangles there admits light into the ramps.
  for(const caster of app.shadows?.scene?.children??[]) {
    if(landShaders.has(caster.material?.vertexShader))inject(caster.material,true);
  }
  app.shadows?.dirty();
}

export function cutBarriers(barriers,portals) {
  if(!barriers)return;
  for(const cut of portals.cuts) {
    // The retaining wall extends beyond the actual discard at both ends.
    // Include its end plates and the full back of the portal headwall.
    const start=cut.start-.26*cut.sign,end=cut.open+1.37*cut.sign;
    const a=Math.min(start,end),b=Math.max(start,end);
    const n=Math.ceil((b-a)/5),step=(b-a)/n;
    for(let j=0;j<n;j++) {
      const d=a+step*(j+.5),p=toSHZ(portals.line.point(d)),q=toSHZ(portals.line.point(d+.2));
      const yaw=Math.atan2(q.x-p.x,q.z-p.z);
      const scale=R/(R-p.y);
      barriers.box(p.x,p.z,14.02*scale,step*scale+.34,p.y-8,p.y+cut.crown+1,yaw);
    }
  }
}

// Evaluate the shader's mask in report scripts without a GPU.
export function insideCut(cut,s,z){
  const a=cut.axis,c=cut.curve;
  const x=wrap(s-a.x,C),y=z-a.y;
  const t=(x*a.z+y*a.w)/c.x;
  return t>=0&&t<=1&&Math.abs(x*a.w-y*a.z-t*(1-t)*(c.y+t*c.z))<c.w;
}
