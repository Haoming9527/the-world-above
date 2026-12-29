// Does the opaque moving cassette actually cover the bearing strip and
// shadow its adjacent shoulders? Sample the same sections as the GPU
// from their physical positions and test against the original meshes.
import * as T from 'three';
import assert from 'node:assert/strict';
import {windowWall} from '../../src/home/glazing.js';
import {HOME} from '../../src/base/space.js';
import {lightRig} from '../../src/base/day.js';

const room=new T.Group(),state={slide:0},rig=lightRig();
room.position.y=HOME;
const names=['seal','oil','champagne','dark','steel','fumed','metal'];
const mat=Object.fromEntries(names.map(name=>[name,new T.MeshStandardMaterial({name,side:T.DoubleSide})]));
const {update}=windowWall(room,mat,null,rig.uniforms,state,{box:()=>({})});
const casters=[];
room.traverse(o=>{
  if(!o.isMesh||o.material.transparent||o.parent.name!=='Argon cassette')return;
  if(o.position.y<.1)casters.push(o);
});
assert.equal(casters.length,18);

// Validate the projected sill profile independently of shading. Take
// the centre cross-section of the Three.js extrusion and intersect
// rays from both sides of the actual door aperture in world metres.
function profile({material,position,geometry}){
  const name=['seal','champagne','steel'].indexOf(material.name);
  assert.ok(name>=0);
  const {position:p,normal:n}=geometry.attributes;
  const {y,z}=position;
  const verts=new Map();
  for(let i=0;i<p.count;i++){
    if(Math.abs(n.getX(i))>1e-6||p.getX(i)<0)continue;
    const a=p.getZ(i),b=p.getY(i);
    verts.set(a.toFixed(7)+','+b.toFixed(7),{angle:Math.atan2(b,a),d:-(z+3.797+a),h:y+b});
  }
  const v=[...verts.values()].sort((a,b)=>a.angle-b.angle);
  assert.equal(v.length,12);
  return v.map(({h,d},i)=>{
    const w=v[(i+1)%v.length];
    return {name,h,d,H:w.h,D:w.d};
  });
}
const shapes=[];
let count=0;
room.traverse(o=>{
  if(!o.isMesh||o.parent.name!=='Three tracks • four leaves')return;
  if(o.position.y>.03||Math.abs(o.position.x)>1e-6)return;
  shapes.push(...profile(o));
  count++;
});
assert.equal(count,7);
// A first-intersection ray solve uses actual segment positions,
// including hidden back, vertical and bottom faces.
function hit(s,q,t){
  let found=0,nearest=Infinity;
  for(const {name,h,d,H,D} of shapes){
    const dh=H-h,dz=D-d;
    const denom=dh+s*dz*t;
    if(Math.abs(denom)<1e-12)continue;
    const v=(q-h-s*d*t)/denom;
    if(v<0||v>1)continue;
    const depth=s*(d+v*dz);
    if(depth<nearest){nearest=depth;found=name}
  }
  return found;
}
function integrate(q,t,w,n,Z){
  let start=0,metal=0,liner=0;
  function cdf(h,d){
    const x=(h+t*d-q)/(1+d/Z),tail=Math.min(n,Math.max(0,.5*(w+n)-Math.abs(x)));
    return .5+Math.sign(x)*(Math.min(Math.abs(x),.5*(w-n))+.5*(n-tail*tail/n))/w;
  }
  function part(c){const weight=Math.max(0,c-start);start+=weight;return weight}
  for(let i=-1;i<2;i++){
    const d=i*.052;
    part(cdf(.0135,d-.022));
    liner+=part(cdf(.018,d-.0045));
    metal+=part(Math.max(cdf(.026,d+.0025),cdf(.02541421,d+.00391421),cdf(.024,d+.0045)));
    liner+=part(Math.max(cdf(.018,d+.020),cdf(.01741421,d+.02141421),cdf(.016,d+.022)));
  }
  return [1-liner-metal,liner,metal];
}
const N=72;
const test=[
  [1,5.463,.928,.0088,.00047],
  [1,5.463,.928,.0058,.00039],
  [-1,4.2,.141,.0076,.0014],
  [1,3.1,1.612,.0067,.0026],
  [-1,2.38,.652,.0038,.00017],
  [1,3.813,1.608,.0055,.00022],
  [-1,4.2,2.412,.0083,.0067],
];
for(const [s,Z,Y,w,n] of test){
  let worst=0,total=0;
  const k=97;
  for(let i=0;i<k;i++){
    const q=.0135-.074*(Y-.0135)/(Z-.074)-w+(i+.37)/k*(.014+.129*Y/Z+2*w);
    const t=(Y-q)/Z;
    const ray=[0,0,0];
    for(let x=0;x<N;x++)for(let y=0;y<N;y++){
      const a=q+((x+.5)/N-.5)*w+((y+.5)/N-.5)*n;
      ray[hit(s,a,(Y-a)/Z)]++;
    }
    const e=.5*integrate(q,t,w,n,Z).reduce((sum,m,j)=>sum+Math.abs(m-ray[j]/(N*N)),0);
    worst=Math.max(worst,e);
    total+=e;
  }
  assert.ok(worst<.0007);
  assert.ok(total/k<.00011);
  console.log({s,Z,Y,worst,average:total/k});
}

// Check the moving seat horizon against the opaque cassette meshes.
const ray=new T.Raycaster(),p=new T.Vector3();
ray.near=.000001;ray.far=.15;
const stats={all:0,blocked:0,clear:0,specimen:0,apron:{tests:0,grazing:0,blocked:0,visible:0,errors:0,extraShadows:0,leaks:0}};
for(const slide of [0,.08,.475,.789,1]){
  state.slide=slide;update();
  room.updateMatrixWorld(true);
  for(const sign of [1,-1])for(let i=0;i<3;i++){
    const support=sign*1.289*(i?i+.5:.503+slide);
    const z=-3.745-.052*i;
    const own=casters.filter(o=>Math.abs(o.parent.position.x-support)<.00001&&Math.abs(o.parent.position.z-z+.002)<.00001);
    assert.equal(own.length,3);
    for(const h of [6.3,6.9,7.9,8.6,10,12,15,16.5,17.25,17.7]){
      rig.set(h);
      const L=rig.uniforms.uSun.value;
      const line=rig.uniforms.uSun.value.z<0?1:-1;
      stats[h]??={steel:[0,0],shoulder:[0,0],outer:[0,0]};
      for(const [part,y,k] of [['steel',.026,0],['shoulder',.018,.01225],['outer',.018,-.01225]]){
        for(let j=-40;j<=40;j++){
          const x=support+.0156*j;
          const count=stats[h][part];
          ray.set(p.set(x,HOME+y,z+k*line),L);
          const hit=ray.intersectObjects(casters,false).length>0;
          count[Number(!hit)]++;
          stats.all++;
          if(hit)stats.blocked++;else stats.clear++;
          if(part!=='steel'&&Math.abs(x-support)<.60){
            const s=k>0?line:-line;
            const distances=[.0185,.01991421,.0205],heights=[.002,.00258579,.004];
            const margin=Math.min(...heights.map((rise,r)=>s*L.z*rise-L.y*(distances[r]-.01225-.002*s)));
            const proxy=margin<0;
            const check=stats.apron;
            if(Math.abs(margin)<.00005)check.grazing++;
            else {
              check.tests++;
              check[proxy?'blocked':'visible']++;
              const local=ray.intersectObjects(own,false).length>0;
              if(proxy!==local)check.errors++;
              if(!proxy&&hit)check.extraShadows++;
              if(proxy&&!hit)check.leaks++;
            }
          }
          if(part==='steel'){
            assert.ok(hit,'Tread inside wheel seat missed the body');
            stats.specimen++;
          }else if(part==='shoulder'){
            // At the shoulder on the shade side the ray meets the wheel seat.
            if(!hit&&Math.abs(x-support)<.60)throw Error('sun reached shielded shoulder');
          }
        }
      }
    }
  }
}
assert.equal(stats.apron.errors,0);
assert.equal(stats.apron.leaks,0);
assert.equal(stats.specimen,24300);
console.log(stats);
