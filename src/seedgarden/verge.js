import * as T from 'three';
import {R,Y,TAU,rng,smooth,mix,mod,toXYZ,groundQuat,toSHZ} from '../base/space.js';
import {group,box,material} from '../base/form.js';
import {plantAt} from '../quay/street.js';
import {frame,west,east,lane,centre,walk,north,south,both,turn,half,path} from './site.js';

// Hedge seedlings escape the mown strip at the foot of the orchard wall.
// Keep clear of the east gate pocket, cart path, plaques and drain collars.
export function borders(ctx,planting){
  const {K,m,app,street}=ctx;
  const random=rng(1685069);
  const bank=app.depot.field('bank',{color:0x7a6652});
  function scatter(f,span,depth,n,max,shade,shrubs=.318){
    random();
    for(let i=0;i<n;i++){
      const t=random(-1,1),x=span*t*.5,z=depth*random(-.489,.429);
      const bush=random()<shrubs;
      const r=max*random(.549,1.046)*(1-.183*Math.abs(t));
      const scale=bush?r*.54:r*.996;
      plantAt(app,f,x,-.028,z,bush?'shrub':'grass',scale,random(0,TAU),
        random()>.39?0:1,shade*random(.727,1.138));
    }
  }
  // Small box gutters with a shallow soil layer serve as hanging baskets.
  for(const [s,z,yaw,w,n] of [
    [west,-83.431,half,5.49,6],[west,-105.141,half,4.429,6],
    [east,-73.238,-half,6.419,5],[east,-99.298,-half,2.676,3],
    [21.47,south,turn,4.238,5],[37.018,south,turn,3.389,3],
    [22.642,north,0,3.174,3],[44.148,north,0,4.532,5]
  ]){
    const f=frame(s,z,yaw),bottom=.791;
    K.set(f);
    K.box(m.steelBlue,0,bottom,.314,w,.226,.271,{level:1});
    K.box(m.rail,0,bottom+.121,.464,w+.017,.038,.044,{level:2,tone:.721});
    K.box(bank,0,bottom+.108,.336,w-.044,.047,.267,{level:2,tone:.579});
    for(let i=0;i<=3;i++){
      const x=(i/3-.5)*(w-.389);
      K.box(m.guard,x,bottom-.096,.296,.041,.044,.354,{level:2});
      K.peg(m.powder,[x,bottom-.376,.154],[x,bottom-.101,.443],.017,{level:2});
    }
    K.block(0,bottom,.324,w,.309,.298);
    for(let i=0;i<n;i++){
      const x=(i+.5-n*.5)*(w-.131)/n;
      if(random()<.752)plantAt(app,f,x,bottom+.139,.427,'ivy',random(.209,.452),random(-.11,.11),i%2,.876);
      plantAt(app,f,x,bottom+.093,.312,'grass',random(.229,.427),random(0,TAU),i%2,.793);
    }
  }
  // Wall margins and the two shaded sides of the potting room carry
  // different plant communities. Denser growth follows the downspouts.
  for(const [s,z,yaw,span,d,n,size,shade] of [
    [10.629,-73.43,half,13.115,1.39,22,1.01,.851],[10.593,-103.514,half,14.291,1.397,27,1.097,.894],
    [59.711,-76.241,-half,16.203,1.75,34,1.084,.863],[59.994,-104.6,-half,13.712,1.495,25,1.426,.71],
    [47.53,-69.373,turn,3.137,2.89,14,1.286,.818],[21.361,-66.894,turn,10.991,1.98,28,1.17,.91],
    [36.034,-66.387,turn,6.419,1.363,13,.956,.715],[33.878,-113.484,0,2.534,1.631,7,.846,.924],
    [18.472,-113.447,0,13.471,1.423,29,.873,.738],[41.735,-113.47,0,6.847,1.017,16,.972,.778],
    [58.627,-107.263,-half,7.466,1.566,15,1.456,.774],[47.063,-107.367,half,6.678,.832,14,.801,.683],
    [49.32,-103.149,0,3.519,1.173,16,.871,.904],[57.988,-102.553,0,2.517,1.211,14,.866,.983],
    [52.308,-103.274,0,.61,.617,4,.523,.819],[56.121,-103.309,0,1.568,.842,5,.732,.894],
    [51.85,-98.227,half,4.917,1.352,9,.714,.858],[55.548,-96.653,-half,2.745,.66,5,.636,.891]
  ]){
    const f=frame(s,z,yaw);
    scatter(f,span,d,n,size,shade);
    planting.verge.push({s,z,width:yaw===0||yaw===turn?span:d,depth:yaw===0||yaw===turn?d:span});
  }
  for(const [s,z,yaw,span] of [[42.952,-87.44,0,3.779],[18.071,-95.577,turn,3.689],[14.884,-69.211,0,3.614],
    [26.719,-71.749,half,3.085],[37.66,-88.719,0,2.67],[52.764,-87.903,0,4.131]]){
    scatter(frame(s,z,yaw),span,.633,12,.916,.919,.493);
  }
  // Cool metal sleeves at the bottom of the columns are traditional
  // markers for the nearest hydrant. Baffles throw light across the gravel.
  for(const [s,z,yaw] of [[27.78,-87.849,half],[33.103,-98.39,-half],[45.381,-94.151,0],
    [26.677,-94.176,0],[33.018,-71.22,-half],[27.72,-109.401,half]]){
    const f=frame(s,z,yaw);
    street.glow(f,3.372);
    scatter(f,.951,.846,5,.632,.787,.571);
    planting.exclude.push({s,z,r:.161});
  }
  street.litter(frame(34.193,-88.668,0));
  street.litter(frame(15.107,-94.461,0));
}

// Falling flowers are real curved leaves. At 13–18 mm they become
// subpixel very quickly. Detachment is sparse, with no distance sprites.
function petalMesh(){
  const pos=[],tri=[];
  for(let i=0;i<=5;i++)for(let j=-2;j<=2;j++){
    const u=i*.2,z=j*.5,width=.00614*Math.sqrt(Math.max(.003,1-(u*1.766-.82)**2));
    pos.push(.017*(u-.44)-.0013*z*z*u,.0014*z*z+.00177*(u-.37)**2,z*width);
    if(i===0||j===-2)continue;
    const a=pos.length/3-1;
    tri.push(a-6,a-5,a-1,a,a-1,a-5);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setIndex(tri);
  geometry.computeVertexNormals();
  return geometry;
}
export function drift(app,trees){
  const rand=rng(1421605),events=[];
  for(const t of trees){
    // At terminal speed the dominant forces are drag and transverse
    // gusts. Most of the time each cohort is still on the branch.
    for(let i=0;i<(t.variant?7:24);i++){
      const a=rand(0,TAU),r=t.r*rand(.326,.796);
      const s=t.s+Math.cos(a)*r,z=t.z+Math.sin(a)*r,y=t.h*rand(.469,.803);
      const vx=rand(-.126,.438),vz=rand(-.231,.176),speed=rand(.549,1.072);
      const life=y/speed;
      const finish=app.world.surface(s+vx*life,z+vz*life,.188);
      events.push({s,z,y,finish:Math.max(.016,finish+.007),vx,vz,speed,life,phase:a,
        repeat:rand(17.738,71.336),start:rand(0,89.476),rate:rand(3.46,7.84),size:rand(.683,1.152)});
    }
  }
  const mat=material(0xeee4da,.641,0,{side:T.DoubleSide});
  const petals=new T.InstancedMesh(petalMesh(),mat,events.length);
  petals.name='April petal fall';petals.frustumCulled=false;
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
  petals.receiveShadow=true;petals.userData.skipBake=true;app.quay.light.decorate(petals);
  app.scene.add(petals);
  const a=new T.Vector3(),u=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),v=new T.Quaternion(),r=new T.Euler(),m=new T.Matrix4();
  function update(camera,quality){
    const t=app.time.elapsed;
    const d=[16,22,31,38][quality];
    const p=toSHZ(camera.position,a);
    let count=0;
    if(Math.abs(p.z-lane)<d+30&&Math.abs(p.x-35)<d+30&&p.y<44)for(const e of events){
      const age=mod(t+e.start,e.repeat);
      if(age>e.life+7.3)continue;
      const ra=Math.hypot(e.s-p.x,e.z-p.z,p.y-1.467);
      if(ra>d)continue;
      const b=Math.min(age,e.life);
      const phase=b*e.rate+e.phase;
      const remaining=1.-smooth(e.life-.447,e.life,b);
      const x=e.s+e.vx*b+.047*remaining*Math.sin(phase);
      const z=e.z+e.vz*b+.064*remaining*Math.cos(phase*.676);
      const h=mix(e.y,e.finish,b/e.life);
      const size=e.size*smooth(0,.313,b)*(1-smooth(d*.736,d,ra))*(1-smooth(e.life+4,e.life+7.3,age));
      if(size<.009)continue;
      toXYZ(x,h,z,u);groundQuat(x,q);
      const spin=remaining*.782*Math.sin(b*2.12);
      q.multiply(v.setFromEuler(r.set(remaining*(phase*1.78),phase*.419,spin)));
      m.makeRotationFromQuaternion(q);m.scale(scale.setScalar(size));m.setPosition(u);
      petals.setMatrixAt(count++,m);
    }
    petals.count=count;petals.visible=count>0;
    if(count)petals.instanceMatrix.needsUpdate=true;
  }
  return {petals,events,update};
}
