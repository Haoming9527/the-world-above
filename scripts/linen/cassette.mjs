// Check the supplemental direct-light test against actual caster meshes.
// Use the room builder and the moving extrusion seats on real materials.
// Run from the project root with node scripts/linen/cassette.mjs
import * as T from 'three';
import {windowWall} from '../../src/home/glazing.js';
import {lightRig} from '../../src/base/day.js';
import {HOME} from '../../src/base/space.js';

const {sign,abs,floor,max,min}=Math;
const room=new T.Group();
room.position.y=HOME;
const surfaces=['dark','oil','seal','champagne','steel','fumed','metal'];
const materials=Object.fromEntries(surfaces.map(name=>[name,new T.MeshStandardMaterial({name,side:T.DoubleSide})]));
const rig=lightRig(),state={slide:0};
const {update}=windowWall(room,materials,null,rig.uniforms,state,{box:()=>({})});
const ray=new T.Raycaster();
ray.near=.000001;
ray.far=.5;
const test=(p,s,uniforms)=>{
  const {apertureSlide:{value:slide},seat:{value:c},seatSize:{value:h}}=uniforms;
  const lane=floor((-3.747-p.z)/.052+.5);
  const center=sign(p.x)*1.289*(lane+.5+(lane===0?.003+slide:0));
  const q=new T.Vector3(.641-abs(p.x-center),p.y-HOME-2.737*.5,p.z+3.747+lane*.052);
  const l=new T.Vector3(sign(center-p.x)*s.x,s.y,s.z);
  let a=0,b=Infinity;
  for(const k of ['x','y','z']){
    const d=(l[k]<0?-1:1)/max(abs(l[k]),1e-5);
    const t=(c[k]-q[k])*d,e=h[k]*abs(d);
    a=max(a,t-e); b=min(b,t+e);
  }
  return b-a;
};

const el=new T.Vector3(),al=new T.Vector3(),bl=new T.Vector3(),cl=new T.Vector3(),normal=new T.Vector3();
const subjects=[];
room.traverse(o=>{
 if(!o.material||!Object.hasOwn(o.material,'onBeforeCompile')||!['oil','champagne','dark'].includes(o.material.name))return;
 const shader={uniforms:{},fragmentShader:'',vertexShader:''};
 o.material.onBeforeCompile(shader);
 if(!shader.uniforms.seat)return;
 const inset=o.material.name!=='oil';
 const target=o.parent.children.find(t=>t.material?.name===(inset?'oil':'seal')&&abs(t.position.x-o.position.x)<.024);
 if(!target)throw Error('missing recessed support');
 subjects.push({o,target,uniforms:shader.uniforms});
});
if(subjects.length!==36)throw Error('Twelve stiles, twelve liners and twelve beads expected');
const count={};
const dawn=6.30;
const eyes=[
 new T.Vector3(-2.028,HOME+.928,1.666),
 new T.Vector3(-1.704,HOME+.928,1.61),
 new T.Vector3(.19,HOME+1.64,-5.957)
];
const toward=new T.Vector3();
const sight={rays:0,blocked:0,excess:0};
let total=0,blocked=0,trimmed=0,excess=0,admitted=0,missed=0;
for(const slide of [0,.427,.789,1]){
 state.slide=slide;
 update();
 room.updateMatrixWorld(true);
 for(const hour of [dawn,7.24,8.7,11.8,15.9,17.7]){
  rig.set(hour,0);
  const sun=rig.uniforms.uSun.value;
  for(const {o,target,uniforms} of subjects){
   const {index,attributes:{position}}=o.geometry;
   const name=o.material.name;
   const stats=count[name]??={rays:0,blocked:0,missed:0,excess:0};
   for(let i=0;i<index.count;i+=3){
    al.fromBufferAttribute(position,index.getX(i)).applyMatrix4(o.matrixWorld);
    bl.fromBufferAttribute(position,index.getX(i+1)).applyMatrix4(o.matrixWorld);
    cl.fromBufferAttribute(position,index.getX(i+2)).applyMatrix4(o.matrixWorld);
    T.Triangle.getNormal(al,bl,cl,normal);
    if(normal.dot(sun)<.018)continue;
    for(const [wa,wb] of [[.333,.333],[.057,.887],[.887,.057],[.057,.057]]){
      el.copy(al).multiplyScalar(wa).addScaledVector(bl,wb).addScaledVector(cl,1-wa-wb);
      ray.set(el,sun);
      const tracer=ray.intersectObject(target,false).length>0;
      const span=test(el,sun,uniforms);
      if(hour===dawn)for(const eye of eyes){
        toward.subVectors(eye,el).normalize();
        if(normal.dot(toward)<.018)continue;
        ray.set(el,toward);
        sight.rays++;
        if(ray.intersectObject(target,false).length)sight.blocked++;
        else if(test(el,toward,uniforms)>.00009)sight.excess++;
      }
      total++;stats.rays++;
      // The canopy excludes rays rising above its lip, including those
      // that graze the end fillet trimmed from the conservative blocker.
      if(tracer&&sun.z<-.01&&el.y-HOME+sun.y*(-5.62-el.z)/sun.z<2.854){
        admitted++;
        if(span<.00009)missed++;
      }
      if(tracer){
       blocked++;stats.blocked++;
       if(span<.00002){trimmed++;stats.missed++}
      }else if(span>.00009){excess++;stats.excess++}
    }
   }
  }
 }
}
console.log(JSON.stringify({total,blocked,trimmed,excess,admitted,missed,sight,count},null,2));
if(!blocked||excess||!admitted||missed||!sight.blocked||sight.excess)throw Error('Unsupported local shadow');

