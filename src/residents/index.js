import * as T from 'three';
import {clamp,fract,groundQuat,rng,smooth,toXYZ,Y} from '../base/space.js';
import {residentsData} from './load.js';
import {skinMaterial} from './material.js';
import {streetMaterial} from './street.js';
import {contactShadows} from './shadows.js';
import {readingRoom} from './reading.js';
import {counterProbe} from './counter.js';
import {spectacles} from './lenses.js';
import {expression,attend,greeting} from './expression.js';
import {clearApron,glanceAtRider,passClearance,plantFeet,upright} from './turn.js';
import {gradeRotation} from './grade.js';
import {whistle} from './whistle.js';
import {fleet,bicycleLimit,align,setupRide,placeRider,seatedPedal} from './pedal.js';
import {depthLayer} from '../light/rigid.js';

const LIMIT=386;
const looks=[
  ['c5b69d','495157'],['797e72','b0a791'],['546674','3a3732'],
  ['8f4939','6c7171'],['c6c7ba','6d6761'],['333c40','847b6b'],
  ['7e8a88','35414a'],['a5805b','3a4145'],['424439','909286'],
  ['b3a699','554d48'],['706770','c1b9a1'],['473b32','5c6b72']
];
// Indigo and charcoal outer layers, unbleached cotton, the occasional
// bright oilskin. Keep exactly the same dye when the visitor walks up.
const workwear=[
  ['202d39','202326'],['36413e','30272b'],['e2bf72','262f34'],
  ['ad492d','313439'],['282932','5d5c52'],['2d393e','19262c'],
  ['244953','423c37'],['b3b8ae','25384b'],['842f32','262b2c'],
  ['29455e','48433b'],['ebe4cc','3f4850'],['433533','232427']
];
const canvas=[
  ['e8d390','1c2632'],['f2e6d0','244551'],['243d4f','313e47'],
  ['ce5429','29282d'],['e2e4d0','323631'],['c99437','403a36'],
  ['244953','253d46'],['dbccae','25384b'],['8f3238','18202e']
];
const streetRange=[424,451,517,581];
const range=[
  [5.6,12,28,113],[7,17,38,150],[8.7,23,51,207],[11,28,66,277]
];
const sq=x=>x*x;

const hairTints=[
  [[.63,.63,.66],[2.4,1.51,1.1],[4.2,3.9,3.6]],
  [[.86,.74,.71],[2.6,1.27,.94],[1.74,1.5,1.36]],
  [[.48,.39,.31],[1.35,1.29,1.24],[3.3,2.75,2.3]],
  [[.51,.41,.33],[1.63,1.73,1.36],[.19,.23,.31]],
  [[.54,.44,.4],[1.23,.86,.71],[2.45,2.37,2.19]],
  [[.182,.133,.102],[.458,.204,.134],[.063,.062,.072]],
  [[.49,.34,.25],[1.52,1.47,1.19],[.26,.24,.22]],
  [[1.91,1.52,1.35],[3.76,2.78,2.18],[.81,.78,.69]]
];
// The four skinning attributes, two UV/normal maps and instancing leave
// little room on a phone. Place small integer multiples of 1/64 in the
// integral part of dye colours. Dye always occupies the fractional part.
function tint(dye,gain){
  const c=new T.Color('#'+dye);
  c.r+=Math.round(64*gain[0]);c.g+=Math.round(64*gain[1]);c.b+=Math.round(64*gain[2]);
  return c;
}
export function wardrobe(id,models){
  const type=((id%models.length)+models.length)%models.length;
  const m=models[type],random=rng(id*15485863+1831);
  const width=id<models.length?1:random(.96,1.04);
  const cloth=id>=82073&&id<82200?canvas:id>=82000&&id<82073?workwear:looks;
  const dyes=id===63?['495c60','404742']:id<models.length?[m.coat,m.pants]:cloth[Math.floor(random(0,cloth.length))];
  const phase=random(0,1),breath=random(4.8,7.23),lids=random(3.13,5.53);
  // The promenade walkers have variable stature. A fixed seat, cabin
  // matrix or hand support always keeps its surveyed dimensions.
  const measure=id>=8&&id<51?random(.967,1.042):1;
  const depth=random(.729,1.067),warm=random(-.11,.11);
  const change=id>=8&&(id<51||id>56);
  const skin=!change?[1,1,1]:id===63?[.926,.84,.76]:
    [depth*(1.+.49*warm),depth*(1.-.167*warm),depth*(1.-warm)];
  const choice=id===13?2:id===21?1:Math.floor(random(0,3));
  const locks=!change||id===63?[1,1,1]:hairTints[type][choice];
  return {type,stride:m.stride*measure,height:m.height*measure,speed:m.speed*measure,
    style:id===63?'Mei':m.style,scale:new T.Vector3(width,1,1),
    stroll:new T.Vector3(measure*width,measure,measure),phase,breath,lids,
    coat:tint(dyes[0],skin),pants:tint(dyes[1],locks)};
}

// Interpolate by travelled distance so a speed change adjusts cadence, not
// stride. There is no gait time accumulator to lose when a person is culled.
export function sample(header,look,target,time,a,hello){
  const {walk,idle,rise,rest,models}=header;
  const f=models[look.type].motion,n=target.length;
  function add(start,count,phase,mix){
    const cursor=phase*count,frame=Math.floor(cursor);
    const x=(start+frame)*n,y=(start+(frame+1)%count)*n,q=(cursor-frame),r=1-mix;
    if(mix===1){
      for(let k=0;k<n;k++)target[k]=f[x+k]+q*(f[y+k]-f[x+k]);
    }else if(mix>0){
      for(let k=0;k<n;k++)target[k]=r*target[k]+mix*(f[x+k]+q*(f[y+k]-f[x+k]));
    }
  }
  const seat=clamp(a.seat||0,0,1);
  const travel=a.travel||0;
  const walking=clamp(a.walk??(travel?1:0),0,1)*(1-seat);
  const breathe=fract(time/look.breath+look.phase);
  const reader=(a.id===55||a.id===56)&&a.matrix&&a.carriage===false;
  const trade=a.id===51||a.id===53;
  const action=reader?'study':a.service?(trade?'trade':'counter'):a.converse?(seat===1?'table':'visit'):null;
  const cue=models[look.type].cues?.[action];
  if(cue&&walking===0&&(seat===0||seat===1)){
    add(cue[0],cue[1],fract(time/(2.*look.breath)+look.phase),1);
    return;
  }
  if(walking<1){
    if(seat===0)add(walk,idle,breathe,1);
    else if(seat===1)add(walk+idle+rise+1,rest,breathe,1);
    else{
      add(walk+idle,rise+1,seat*rise/(rise+1),1);
      if(seat<.12)add(walk,idle,breathe,1-smooth(0,.12,seat));
      if(seat>.88)add(walk+idle+rise+1,rest,breathe,smooth(.88,1,seat));
    }
  }
  if(walking>0)add(0,walk,fract(travel/look.stride+look.phase),walking);
  if(hello>0&&hello<1){
    const cue=models[look.type].cues?.hello;
    if(cue)add(cue[0],cue[1],hello,smooth(.0,.11,hello)*(1.-smooth(.89,1.,hello)));
  }
}

function batch(model,lod,material,depth,occluder=false,capacity=LIMIT){
  const g=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(model.attributes))g.setAttribute(name,attr);
  g.setIndex(model.indices[lod]);
  const coat=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const pants=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const cabin=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const expression=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('coat',coat);g.setAttribute('trousers',pants);g.setAttribute('saloon',cabin);
  g.setAttribute('express',expression);
  const mesh=new T.InstancedMesh(g,material,capacity);
  mesh.name=model.style+' • '+lod;
  mesh.count=0;mesh.visible=false;
  mesh.customDepthMaterial=depth;
  mesh.castShadow=occluder;mesh.receiveShadow=!occluder;
  if(occluder)mesh.layers.set(depthLayer);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  function put(look,instance,row,blink,interior,eye,signals){
    const i=mesh.count++;
    mesh.setMatrixAt(i,instance);
    const e=instance.elements;
    // Subtract in JS doubles to avoid losing sub-millimetre features at
    // the distant end of the cylinder, especially inside moving railcars.
    cabin.setXYZW(i,e[12]-eye.x,e[13]-eye.y,e[14]-eye.z,interior);
    // The fractional parts carry mean gaze. Signed whole numbers
    // carry half the difference between the eyes in units of 1/8192.
    expression.setXYZW(i,signals[0],signals[1],signals[2]+Math.round(8192*signals[4]),
      signals[3]+Math.round(8192*signals[5]));
    coat.setXYZW(i,look.coat.r,look.coat.g,look.coat.b,row);
    // A walker and a cyclist in the same clothes use the same hem and
    // sole measurements. Closure occupies [0,1] of each two-unit slot.
    pants.setXYZW(i,look.pants.r,look.pants.g,look.pants.b,2*look.type+blink);
  }
  function flush(){
    mesh.visible=mesh.count>0;
    if(mesh.visible){
      for(const b of [mesh.instanceMatrix,coat,pants,cabin,expression]){
        b.clearUpdateRanges();
        b.addUpdateRange(0,mesh.count*b.itemSize);
        b.needsUpdate=true;
      }
    }
  }
  return {mesh,put,flush};
}

export async function createResidents({depot,rig,shadows,civic,cycles,survey,quality=2}){
  const data=await residentsData(depot);
  const {header}=data,{models,bones}=header;
  const known=new Map();
  const rowWidth=bones*8;
  const pose=new Float32Array(rowWidth+8);
  const joints=pose.subarray(0,rowWidth);
  const frames=new Float32Array(rowWidth*LIMIT);
  const palette=new T.DataTexture(frames,bones*2,LIMIT,T.RGBAFormat,T.FloatType);
  palette.name='Quay • joint palette';
  const counter=counterProbe(header,rig);
  const {material,depth,eye,gripMap,fibre,reply,cuff,detail}=skinMaterial(data,palette,counter.texture,!!civic,cycles?.hide);
  const signals=new Float32Array(6);
  const group=new T.Group();group.name='Tamarind • passers-by';
  const outdoor=streetMaterial(data,palette);
  const batches=[],casters=[],streets=[];
  for(const m of models){
    for(let l=0;l<4;l++){
      const b=batch(m,l,material,depth);
      batches.push(b);group.add(b.mesh);
    }
    // One caster batch per pattern. At 14 mm per directional-shadow
    // texel the second mesh retains the silhouette and the moving hands.
    // On the compact tier a shadow texel is ~28 mm. The smaller
    // silhouette retains the same tread shape at that sampling rate.
    const proxy=batch(m,quality===0?2:1,material,depth,true);
    casters.push(proxy);group.add(proxy.mesh);
  }
  for(const m of models){
    const b=batch(m,3,outdoor,depth);
    b.mesh.name=m.style+' • street';
    streets.push(b);batches.push(b);group.add(b.mesh);
  }
  const answer=batch(models[63%models.length],0,material,depth);
  answer.mesh.name='Mei • whistle';
  answer.mesh.geometry.setIndex(detail);
  batches.push(answer);group.add(answer.mesh);
  const study=readingRoom(group,data,counter.reading);
  const glass=spectacles(group,models,eye,!!civic,LIMIT);
  const vehicles=cycles&&models[0].ride?await fleet(group,cycles,depot,quality,civic?.u):null;
  civic?.decorate(group);
  const contact=contactShadows(group,rig,shadows,LIMIT,survey);
  const sphere=new T.Sphere(),frustum=new T.Frustum(),mat=new T.Matrix4();
  const p=new T.Vector3(),q=new T.Quaternion(),turn=new T.Quaternion(),tilt=new T.Quaternion();
  function retrieve(id){
    if(!known.has(id))known.set(id,wardrobe(id,models));
    return known.get(id);
  }
  function describe(id){
    const {height,stride,phase,speed,style,type}=retrieve(id);
    // Wheel noise and surveyed axle heights need the frame scale even
    // when the bicycle has just gone out of the camera's view.
    const bikeFrame=models[type].ride?.frame??1;
    return {height,stride,phase,speed,style,bikeFrame};
  }
  // One independently controlled cyclist shares the high-detail clothing,
  // hand shapes and sun caster of the street population. Keep the slot
  // independent of the traffic pool so a busy station cannot cull it.
  let cyclist,cockpit,visitor,riderShadow;
  function prepareCyclist(fit){
    // Prepare the visitor's mesh without adding them to the street or
    // occupying a draw slot. The fitted costume is cached by model.
    fit(models[retrieve(0).type]);
  }
  function setCyclist(person,active){
    if(!active){
      if(cyclist===person)cyclist=null;
      return;
    }
    cyclist=person;
    if(!cockpit){
      const model=person.tailor(models[retrieve(person.id).type]);
      visitor=batch(model,0,material,depth,false,1);
      visitor.mesh.name='Aster • cyclist';
      cockpit=batch(model,0,material,depth,false,1);
      cockpit.mesh.name='Aster • cockpit';
      cockpit.mesh.geometry.setIndex(person.cockpitIndex(model));
      // The fleet proxy has a thicker sleeve and a closed fist. Cast the
      // fitted hand and the same cloth folds as the visible cyclist.
      riderShadow=batch(model,0,material,depth,true,1);
      riderShadow.mesh.name='Aster • cyclist shadow';
      batches.push(visitor,cockpit,riderShadow);
      group.add(visitor.mesh,cockpit.mesh,riderShadow.mesh);
    }
  }
  function drawCyclist(time){
    const look=retrieve(cyclist.id),model=models[look.type];
    cuff.value.set(cyclist.signal.reach,cyclist.signal.pressure,cyclist.signal.cloth);
    cyclist.sample(pose,model,mat,time);
    const blink=expression(signals,look,time,cyclist,true);
    attend(signals,pose,model,mat,eye,time,look,cyclist,1);
    frames.set(joints,0);
    const mode=3+look.type;
    const {first,coverage,ride,keepHands}=cyclist;
    const row=first&&(coverage>0||keepHands)?1:0;
    const details=mode+.25*cyclist.brake+(keepHands?.5:0);
    if(coverage>0||keepHands){
      if(first){
        cyclist.cockpit(pose,model);
        frames.set(joints,rowWidth);
        // Retain the complete head and torso for the shadow. In cockpit
        // view only, the arms must follow the rider's eye-space reach.
        for(const start of [7*8,15*8])frames.copyWithin(start,rowWidth+start,rowWidth+start+3*8);
      }
      const target=first?cockpit:visitor;
      const slot=row+(coverage<1?.6875+.25*coverage:0);
      target.put(look,mat,slot,blink,details,eye,signals);
    }
    if(contact.keyEdge(mat,1)<15.35)riderShadow.put(look,mat,0,blink,details,eye,signals);
    contact.headlamp(ride,0);
    return 1+row;
  }
  function update(camera,time,actors){
    reply.value=0;
    const radii=range[quality];
    const lamps=smooth(.024,.66,rig.uniforms.uNight.value);
    // Use projected stature. The same street may be viewed through the
    // balcony's long lens as well as on foot.
    const focal=Math.min(1,1.86/Math.abs(camera.projectionMatrix.elements[5]));
    frustum.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth);
    eye.copy(camera.position);
    vehicles?.reset();
    contact.reset(camera);
    counter.update();study?.reset();glass.reset();
    for(const b of batches)b.mesh.count=0;
    for(const b of casters)b.mesh.count=0;
    let row=0;
    if(cyclist)row=drawCyclist(time);
    for(const a of actors){
      // Time the response at its source, even when the bell ringer still
      // has their back turned or the host is outside the shadow radius.
      const hello=a.id===63?greeting(retrieve(a.id),a,time):-1;
      if(row>=LIMIT)break;
      if(a.matrix)p.setFromMatrixPosition(a.matrix);
      else toXYZ(a.s,a.h,a.z,p);
      const d2=p.distanceToSquared(camera.position);
      // The central circuits stay resident. For regional traffic keep the
      // farthest fade inside the 369 m streaming radius minus one reload
      // interval. Cabins and fixed interiors keep their original limits.
      const range=a.cycle?bicycleLimit[quality]:a.local?streetRange[quality]
        :a.local===false?Math.min(316,streetRange[quality]):radii[3];
      if(d2>sq(range))continue;
      const look=retrieve(a.id),model=models[look.type];
      if(a.cycle&&!vehicles)continue;
      const rider=a.cycle?(look.bike??=setupRide()):null;
      const distance=Math.sqrt(d2),fade=1.-smooth(.846*range,range,distance);
      if(a.matrix)mat.copy(a.matrix).scale(look.scale);
      else{
        groundQuat(a.s,q).multiply(turn.setFromAxisAngle(Y,a.yaw||0));
        if(rider)mat.makeRotationFromQuaternion(q).setPosition(p);
        else mat.compose(p,q,a.bench||a.seat?look.scale:look.stroll);
      }
      const e=mat.elements;
      // A measured 34 cm setback from standing to sitting. The baked
      // ankles travel the opposite distance, keeping both soles in place.
      if(a.bench||(a.seat>0&&a.seat<1)){
        const f=.34*(1-smooth(.05,.82,a.seat||0));
        e[12]+=e[8]*f;e[13]+=e[9]*f;e[14]+=e[10]*f;
      }
      sphere.center.set(e[12]+.85*e[4],e[13]+.85*e[5],e[14]+.85*e[6]);
      sphere.radius=rider?2.22:1.28;
      // Keep offscreen walkers for near shadows.
      const visible=frustum.intersectsSphere(sphere);
      const edge=contact.keyEdge(mat,d2);
      const casting=edge<15.35;
      // The leading pool of a light can enter view before the bicycle.
      if(!visible&&!casting&&!(rider&&lamps>0&&distance<9))continue;
      const viewD2=d2*focal*focal;
      const lod=viewD2<sq(radii[0])?0:viewD2<sq(radii[1])?1:viewD2<sq(radii[2])?2:3;
      if(rider){
        rider.lamps=lamps;
        align(rider,time,look,a,model,mat,fade);
        if(!vehicles.show(a,rider,mat,distance))continue;
        placeRider(mat,rider);
        seatedPedal(pose,rider,model);
      }else{
        sample(header,look,pose,time,a,hello);
        if(a.brace)passClearance(pose,model,a,look);
        if(a.glance)glanceAtRider(pose,model,a.glance);
        if(a.footing){
          gradeRotation(a,tilt);
          if(tilt.w<.99999999){
            mat.compose(p,q.multiply(tilt),look.stroll);
            upright(pose,model,tilt);
          }
        }
      }
      const pressure=a.id===63&&a.service&&lod<2?whistle(a.replyAge):0;
      if(pressure)reply.value=pressure;
      const blink=expression(signals,look,time,a,lod<2,pressure);
      attend(signals,pose,models[look.type],mat,eye,time,look,a,d2);
      if(a.id===63){
        if(a.plant){
          plantFeet(pose,model,a);
          groundQuat(a.s,q).multiply(turn.setFromAxisAngle(Y,a.plant.anchor));
          mat.compose(p,q,look.stroll);
        }
        clearApron(pose,model,a);
      }
      frames.set(joints,row*rowWidth);
      const cabin=a.carriage??Boolean(a.matrix&&a.seat===1);
      const open=hello<0?0:smooth(.113,.291,hello)*(1.-smooth(.668,.905,hello));
      const staff=a.id===63?-6-open:a.id===51?-4:a.id===53?-5:look.type===5?-2:-1;
      // The open interval (0, .5) is free below the passenger codes.
      // Pass the finger closure to both the surface and caster instances.
      const walker=a.footing?.04+.41*Math.abs(a.brace||0):0;
      const where=rider?3+look.type:cabin?1+clamp(a.bore||0,0,1):a.service?staff:a.converse?-3:walker;
      // The integral part of coat.w selects the pose palette row.
      // A sixteenth encodes the fixed lighting station for non-riders.
      const slot=row+(fade<1?.6875+.25*fade:counter.code(a));
      if(visible&&lod===0)glass.put(look.type,mat,pose);
      if(visible&&d2<36*36&&a.matrix&&a.carriage===false&&(a.id===55||a.id===56)){
        study?.show(a,look,models[look.type],pose);
      }
      if(visible){
        const remote=a.footing&&!a.service&&!a.matrix&&lod===3&&viewD2>78*78;
        const batch=remote?streets[look.type]:pressure&&lod===0?answer:batches[look.type*4+lod];
        batch.put(look,mat,slot,blink,where,eye,signals);
      }
      if(casting)casters[look.type].put(look,mat,row,blink,where,eye,signals);
      contact.put(mat,distance,pose,rowWidth,a,model,edge,visible,rider,fade);
      row++;
    }
    if(row>0)palette.needsUpdate=true;
    for(const b of batches)b.flush();
    for(const b of casters)b.flush();
    contact.flush();glass.flush();
  }
  function dispose(){
    for(const {mesh} of [...batches,...casters]){mesh.geometry.dispose();mesh.dispose()}
    contact.dispose();study?.dispose();glass.dispose();
    vehicles?.dispose();
    known.clear();
    group.removeFromParent();
    outdoor.dispose();material.dispose();depth.dispose();palette.dispose();counter.texture.dispose();gripMap.dispose();fibre.dispose();
    for(const t of [data.albedo,data.weave]){t.dispose();t.image.close?.()}
  }
  function setQuality(n){
    quality=n;
    vehicles?.setQuality(n);
    for(let i=0;i<casters.length;i++)casters[i].mesh.geometry.setIndex(models[i].indices[n===0?2:1]);
  }
  return {group,update,describe,dispose,setQuality,setCyclist,prepareCyclist,
    get cockpit(){return cockpit?.mesh},get cyclistShadow(){return riderShadow?.mesh}};
}
