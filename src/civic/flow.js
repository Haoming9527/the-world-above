import * as T from 'three';
import {OMEGA,R,TAU} from '../base/space.js';
import {civicFrame} from './sites.js';
import {civicTap} from './fountain.js';

const velocity=.92;
const bottom=civicTap.drain[1]-.0015;
const open=.074,shut=civicTap.duration-.284;
const {smoothstep}=T.MathUtils;

// Inertial free flight, transformed back to the rotating tap. A stream
// inherits the actual velocity of the nozzle at its own radius, resulting
// in a few millimetres of cross-drift by the time it strikes the grille.
export function jetPath(site){
  const f=civicFrame(site),inverse=f.mat.clone().invert();
  const o=f.point(...civicTap.outlet);
  const initial=new T.Vector3(0,-velocity,0).applyQuaternion(f.q);
  const dx=initial.x-(o.y-R)*OMEGA,dy=initial.y+o.x*OMEGA;
  function place(t,out){
    const x=o.x+dx*t,y=o.y-R+dy*t,angle=OMEGA*t;
    const c=Math.cos(angle),s=Math.sin(angle);
    return out.set(x*c+y*s,R+y*c-x*s,o.z+initial.z*t).applyMatrix4(inverse);
  }
  let low=0,high=.5;
  const point=new T.Vector3();
  for(let i=0;i<24;i++){
    const mid=(low+high)*.5;
    if(place(mid,point).y>bottom)low=mid;else high=mid;
  }
  const impact=place(high,point);
  // Rotation preserves the length of the velocity relative to this
  // moving chart. Different radii and grades have different fall rates.
  const speed=t=>Math.hypot(initial.x+OMEGA*dy*t,initial.y-OMEGA*dx*t,initial.z);
  return {f,place,speed,impact,flight:high};
}

// Trace two air / water interfaces against the local street probe. For
// a round jet the underwater chord in the cross-section fixes the exit
// normal. A detached splash is almost spherical and uses the full chord.
function refractingWater(material){
  material.side=T.FrontSide;
  material.userData.civicGlass=false;
  material.customProgramCacheKey=()=>'Aster-jet-1';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vJetAxis;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vJetAxis=modelMatrix[1].xyz;
    `);
    if(shader.instancing)shader.defines={...shader.defines,ASTER_SPLASH:1};
    shader.fragmentShader='varying vec3 vJetAxis;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 insideRay=refract(wEye,wNor,1./1.333);
      vec3 chord=insideRay;
      vec3 entry=wNor;
      #ifndef ASTER_SPLASH
        vec3 axis=normalize(vJetAxis);
        vec3 radial=wNor-dot(wNor,axis)*axis;
        if(dot(radial,radial)>.02){
          entry=normalize(radial);
          chord-=dot(chord,axis)*axis;
        }
      #endif
      vec3 farNormal=entry-2.*dot(entry,chord)*chord/max(1.e-7,dot(chord,chord));
      vec3 through=refract(insideRay,-farNormal,1.333);
      float transmission=step(.1,dot(through,through));
      float angle=clamp(-dot(wEye,wNor),0.,1.);
      float F=.02038+.97962*pow(1.-angle,5.);
      float passThrough=(1.-F)*(1.-F)*transmission;
      vec3 transmitted=sampleLane(place,-farNormal,mix(ray,through,transmission),.038);
      // Reserve some true transmitted background at close range where
      // parallax limits the probe, and for the softer aerated skin.
      float fraction=mix(.53,.79,1.-angle);
      diffuseColor.a=1.-passThrough*(1.-fraction);
      vec3 flux=(1.-passThrough)*reflected+fraction*passThrough*transmitted;
      flux+=.49*min(vec3(3.),reflectedLight.directSpecular);
      outgoingLight=flux/diffuseColor.a;
      #include <opaque_fragment>
    `);
  };
}

function streamMesh(probe){
  const rings=24,sides=14,topPin=rings*sides,tip=topPin+1;
  const positions=new T.BufferAttribute(new Float32Array((tip+1)*3),3);
  positions.setUsage(T.DynamicDrawUsage);
  const indices=[];
  for(let j=0;j<rings-1;j++)for(let i=0;i<sides;i++){
    const a=j*sides+i,b=j*sides+(i+1)%sides;
    indices.push(a,b,a+sides,a+sides,b,b+sides);
  }
  for(let i=0;i<sides;i++){
    const next=(i+1)%sides,end=(rings-1)*sides;
    indices.push(topPin,next,i,tip,end+i,end+next);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',positions);geo.setIndex(indices);
  geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(positions.array.length),3).setUsage(T.DynamicDrawUsage));
  const mat=new T.MeshStandardMaterial({
    color:0xa4c9c3,roughness:.078,metalness:0,depthWrite:false,transparent:true,
    opacity:.52,side:T.DoubleSide,forceSinglePass:true
  });
  mat.name='Drinking water';mat.userData.civicGlass=true;
  if(probe)refractingWater(mat);
  const stream=new T.Mesh(geo,mat);
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,6,4),mat,24);
  stream.frustumCulled=drops.frustumCulled=false;
  stream.receiveShadow=drops.receiveShadow=true;
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const group=new T.Group();
  group.visible=false;group.name='Timed tap · drinking water';group.userData.skipBake=true;
  group.add(stream,drops);
  const point=new T.Vector3(),matrix=new T.Matrix4();
  function update(path,t){
    const top=Math.max(0,t-shut),end=Math.min(path.flight,t-open);
    stream.visible=top+.00035<end;
    if(stream.visible){
      for(let j=0;j<rings;j++){
        const age=T.MathUtils.lerp(top,end,j/(rings-1));
        path.place(age,point);
        // Constant volume flux gives radius proportional to 1/sqrt(speed).
        const speed=path.speed(age);
        const radius=.0063*Math.sqrt(velocity/speed);
        const when=t-age;
        const filling=.39+.61*smoothstep(when,open,open+.033)*(1-smoothstep(when,shut-.063,shut));
        if(j===0)positions.setXYZ(topPin,point.x,point.y+.00074,point.z);
        if(j===rings-1)positions.setXYZ(tip,point.x,point.y-.00093,point.z);
        const phase=when*181.3;
        for(let i=0;i<sides;i++){
          const theta=i*TAU/sides;
          const ripple=1+.039*Math.sin(phase+theta*3)+.059*Math.sin(phase*.69+1.7);
          const r=radius*filling*ripple;
          positions.setXYZ(j*sides+i,point.x+r*Math.cos(theta),point.y,point.z+r*Math.sin(theta));
        }
      }
      positions.needsUpdate=true;geo.computeVertexNormals();
    }
    const impact=path.impact;
    let k=0;
    for(let i=0;i<24;i++){
      const vy=.184+.33*Math.abs(Math.cos(i*4.374)),speed=.089+.139*Math.sin(i*2.234)**2;
      const life=2*vy/9.807;
      const local=t-open-path.flight-i*.00367;
      const age=local%life;
      if(local<0||t-age>shut+path.flight)continue;
      const theta=i*2.399+Math.floor(local/life)*3.446;
      const size=.00094+.00131*Math.cos(i*71.997)**2;
      const radial=speed*age;
      matrix.makeScale(size,size*1.32,size).setPosition(
        impact.x+Math.cos(theta)*radial,impact.y+vy*age-4.9035*age*age,impact.z+Math.sin(theta)*radial);
      drops.setMatrixAt(k++,matrix);
    }
    drops.count=k;drops.visible=k>0;
    if(k)drops.instanceMatrix.needsUpdate=true;
    group.visible=stream.visible||drops.visible;
  }
  return {group,update};
}

export function timedTap(plan,root,probe=false){
  if(!plan.names.has('valve'))return {pour:()=>false,step:()=>false};
  const jet=streamMesh(probe);
  root.add(jet.group);
  let active=null;
  function pour(site){
    if(active||site?.kind!=='fountain')return false;
    const item=plan.fountains.find(p=>p.tap===site||site.s!=null&&p.tap.s===site.s&&p.tap.z===site.z&&(p.tap.h??0)===(site.h??0));
    if(!item)return false;
    const valve=item.parts.find(p=>p.key==='valve'),path=jetPath(item.tap);
    active={valve,path,time:0,last:performance.now(),home:valve.mat.slice(12,15),pressed:0};
    path.f.align(jet.group);
    return true;
  }
  function step(dt){
    if(!active)return false;
    const a=active,now=performance.now();
    a.time+=Math.max(0,dt??(now-a.last)*.001);a.last=now;
    const t=a.time;
    jet.update(a.path,t);
    const pressed=.0067*smoothstep(t,0,.091)*(1-smoothstep(t,shut-.21,shut+.087));
    const dirty=a.pressed!==pressed;
    if(dirty){
      const v=a.valve;
      for(let i=0;i<3;i++)v.mat[12+i]=a.home[i]-pressed*v.mat[i+8];
      v.rev=(v.rev||0)+1;a.pressed=pressed;
    }
    if(t>=civicTap.duration){active=null;jet.group.visible=false;}
    return dirty;
  }
  return {pour,step};
}
