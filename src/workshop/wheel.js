import * as T from 'three';
import {group,mobile} from '../base/form.js';
import {HUB} from '../cycles/wheels.js';
import {count,spans,inflated,rubber,spokes} from './joints.js';
import {TAU,move} from './supply.js';

export const center=[-2.27,1.364,-1.37];
export const contactAngle=2.12;
export const contact=[.015,.3105*Math.cos(contactAngle),.3105*Math.sin(contactAngle)];
// Measured laterally at the machined rim, in metres. This particular wheel
// is within the 0.10 mm workshop tolerance. The dial resolves 10 micrometres.
export const runout=angle=>.000064*Math.cos(2*angle-.81)+.000022*Math.sin(5*angle+.41);

function split(src,id) {
  const ranges=spans[id];
  const g=new T.BufferGeometry();
  const size=ranges.reduce((n,[a,b])=>n+b-a,0);
  for(const [key,attr] of Object.entries(src.attributes)){
    const k=attr.itemSize,values=new attr.array.constructor(size*k);
    let out=0;
    for(const [a,b] of ranges){
      values.set(attr.array.subarray(a*k,b*k),out);
      out+=k*(b-a);
    }
    g.setAttribute(key,new T.BufferAttribute(values,k,attr.normalized));
  }
  const indices=new Uint16Array(ranges.reduce((n,[,,i,j])=>n+j-i,0));
  const {position:p,normal:n,color:tint}=g.attributes;
  let k=0,base=0;
  for(const [a,b,i,j] of ranges){
    for(let srcIndex=i;srcIndex<j;srcIndex++)indices[k++]=src.index.array[srcIndex]-a+base;
    // Recover the uncompressed toroidal casing and remove only the contact
    // shadow associated with the floor and the disconnected front mudguard.
    for(const [index,y,nx,ny,nz] of inflated)if(a<=index && index<b){
      const dest=index-a+base;
      p.setY(dest,y);
      n.array.set([nx,ny,nz],dest*3);
    }
    for(const [first,last,tile,r,g,b0] of rubber) {
      const dirt=tile===8?.136:tile===2?.068:0;
      for(let v=Math.max(a,first);v<Math.min(b,last);v++){
        const dest=v-a+base;
        if(id==='bicycle'&&p.getY(dest)>.175)continue;
        const h=.954*(1-dirt);
        tint.setXYZ(dest,r*h+.161*dirt,g*h+.104*dirt,b0*h+.063*dirt);
      }
    }
    base+=b-a;
  }
  if(['wheel','axle','spokes'].includes(id))for(let i=0;i<p.count;i++){
    const y=p.getY(i)-HUB,z=p.getZ(i),r=Math.hypot(y,z);
    const fraction=T.MathUtils.clamp((r-.057)/.237,0,1);
    p.setXYZ(i,p.getX(i)+fraction*runout(Math.atan2(z,y)),y,z);
  }
  g.setIndex(new T.BufferAttribute(indices,1));
  g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}

function element(parent,name,g,mat) {
  const mesh=new T.Mesh(g,mat);
  mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

// Each moving spoke sweeps a crossed, slightly conical strip. Evaluate the
// time a 2.06 mm wire overlaps the pixel during an open shutter. Only the
// wire is blurred. The nipples, valve and tyre stay on the rotating wheel.
function sweep() {
  const pos=[],normal=[],uv=[],index=[];
  const width=6,sections=8;
  for(const [a,b] of spokes){
    const dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dy,dz);
    for(let j=0;j<=sections;j++){
      const f=j/sections;
      const x=a[0]+f*(b[0]-a[0]),y=a[1]+f*dy,z=a[2]+f*dz;
      const normalVelocity=Math.abs((y*dy+z*dz)/len);
      const half=.00103/normalVelocity;
      for(let k=0;k<=width;k++){
        const v=pos.length/3;
        pos.push(x+f*runout(Math.atan2(z,y)),y,z);normal.push(1,0,0);
        uv.push(k/width*2-1,half);
        if(k&&j){
          const left=v-width-2;
          index.push(left,v-1,left+1,left+1,v-1,v);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  g.boundingSphere=new T.Sphere(new T.Vector3(),.317);
  const exposure={value:0};
  const mat=new T.MeshStandardMaterial({
    color:0x948f80,metalness:.61,roughness:.414,side:T.DoubleSide,
    transparent:true,depthWrite:false
  });
  mat.name='LOOP · rotating spoke exposure';mat.forceSinglePass=true;
  mat.customProgramCacheKey=()=> 'loop-spoke-exposure-1';
  mat.onBeforeCompile=s=>{
    s.uniforms.spokeSweep=exposure;
    const common='uniform float spokeSweep; varying vec2 vTrail;\n';
    s.vertexShader=common+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float arc=uv.x*(spokeSweep+uv.y);
      vTrail=vec2(arc,uv.y);
      float sn=sin(arc), cs=cos(arc);
      transformed.yz=mat2(cs,sn,-sn,cs)*transformed.yz;
    `);
    s.fragmentShader=common+s.fragmentShader.replace('#include <opaque_fragment>',`
      float span=min(spokeSweep,vTrail.x+vTrail.y)-max(-spokeSweep,vTrail.x-vTrail.y);
      float foreshortening=max(.20,abs(dot(geometryNormal,geometryViewDir)));
      diffuseColor.a*=clamp(span/(max(2.*spokeSweep,1e-6)*foreshortening),.0,1.);
      #include <opaque_fragment>
    `);
  };
  const mesh=new T.Mesh(g,mat);
  mesh.name='Time-integrated spokes';
  mesh.visible=false;mesh.receiveShadow=true;
  return {mesh,exposure};
}

export function disassemble(cycles,room,frame,hook) {
  const donor=cycles.bicycle(1).children[0].levels[0].object;
  const g=donor.geometry;
  if(g.attributes.position.count!==count)throw Error('Refresh the repair joints with scripts/workshop/cuts.mjs.');
  const mat=donor.material.clone();
  mat.name='LOOP · service cycle';
  // The small running lamps occupy a separate atlas cell. The light baker
  // sees only scalar emission, so it must not treat the bicycle as a lamp.
  mat.userData.bakePower=0;
  mat.userData.albedo=[.74,.705,.652];
  mat.metalness=.89;
  const bike=element(frame,'Courier 0263',split(g,'bicycle'),mat);
  const bag=element(hook,'Removed pannier',split(g,'luggage'),mat);
  const support=group(room,'Truing spindle',center);
  const axle=element(support,'Fixed axle and contact',split(g,'axle'),mat);
  const spinner=mobile(group(support,'Balanced front wheel'));
  const wheel=element(spinner,'Tyre, rim, hub and disc',split(g,'wheel'),mat);
  const wires=element(spinner,'Thirty-two crossed spokes',split(g,'spokes'),mat);
  const trail=sweep();spinner.add(trail.mesh);
  return {spinner,wheel,wires,trail,bike,bag,axle,support};
}

export function movement({spinner,wires,trail},{needle,plunger}) {
  const state={angle:0,omega:0,reading:0};
  function show(){
    const delta=runout(contactAngle-state.angle);
    state.reading=delta;
    spinner.rotation.x=state.angle;
    needle.rotation.x=-delta*TAU/.0005;
    plunger.position.x=delta;
    // The physical aperture of a 1/60 s exposure is independent of frame rate.
    trail.exposure.value=state.omega/120;
    trail.mesh.visible=state.omega>.57;
    wires.visible=!trail.mesh.visible;
  }
  function spin() {
    state.omega=state.omega>0?Math.min(13.6,state.omega+6.3):10.8;
    show();
  }
  // Constant resistance at the feeler and viscous drag at the hub. Integrate
  // the speed and phase analytically, clipping the final interval at rest.
  const a=.68,b=.118,offset=a/b;
  function update(dt) {
    if(!(dt>0)||!state.omega)return;
    const stop=Math.log1p(state.omega/offset)/b;
    const t=Math.min(dt,stop),speed=state.omega+offset;
    state.angle=(state.angle-speed*Math.expm1(-b*t)/b-offset*t)%TAU;
    state.omega=t>=stop?0:Math.max(0,speed*Math.exp(-b*t)-offset);
    show();
  }
  show();
  return {spin,update,running:()=>state.omega>0,wheel:[...center],state,
    inspect:{eye:move(center,1.067,.208,.383),target:[...center],vertical:53,horizontal:45}};
}
