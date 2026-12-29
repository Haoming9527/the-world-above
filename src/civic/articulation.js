import * as T from 'three';
import {BB,FRONT,REAR,CENTER,PITCH} from '../cycles/drive.js';
import {HUB,WHEELBASE} from '../cycles/wheels.js';
import {patterns} from './patterns.js';

const {clamp}=T.MathUtils;
const twoPi=Math.PI*2;
const delta=Math.asin((FRONT-REAR)/CENTER),uphill=Math.asin(.06/CENTER);
const top=delta-uphill,bottom=Math.PI-delta-uphill;
const vec=([x,y,z])=>new T.Vector3(x,y,z);
const head=vec([0,.742,.168]),axis=vec([0,1,.364]).normalize();
const rear=vec([0,HUB,WHEELBASE]),front=vec([0,HUB,0]),crankCentre=vec(BB);
const axle=vec([1,0,0]);
export const cargoHub=[.363,.259,1.49];
const port=vec(cargoHub);port.x*=-1;
const starboard=vec(cargoHub);

export const joints=Object.freeze({
  frame:0,steer:1,front:2,rear:3,crank:4,driven:5,left:6,right:7,seat:8,port:9,starboard:10,fork:11
});
const restAngle=utility=>utility?.68:2.32;
const shift=new T.Vector3();

function around(m,p,a,angle){
  m.makeRotationAxis(a,angle);
  shift.copy(p).applyMatrix4(m);
  m.setPosition(p.x-shift.x,p.y-shift.y,p.z-shift.z);
}

export function mechanism(utility,trike,drop=0){
  const bones=Object.entries(joints).map(([key])=>{
    const b=new T.Bone();
    b.name=key;return b;
  });
  const matrix=Object.fromEntries(bones.map(b=>[b.name,b.matrixWorld]));
  const skeleton=new T.Skeleton(bones);
  const u={value:new T.Vector4(1,0,0,0)};
  const initial=restAngle(utility);
  const pin=side=>new T.Vector3(side*.145,BB[1]+side*.17*Math.cos(initial),BB[2]+side*.17*Math.sin(initial));
  const leftPin=pin(-1),rightPin=pin(1);
  function drive({spin=0,frontSpin=spin,yawTotal=0,crank=0,steer=0,leftPitch=0,rightPitch=0,saddleDrop=drop,coverage=1,lamps=0}={}){
    const compression=clamp(saddleDrop,0,.055);
    matrix.seat.makeTranslation(0,-compression,-.301*compression);
    around(matrix.steer,head,axis,steer);
    // Caster induces wheel camber. Allow the fork to extend a few mm
    // along the steering tube as the projected rolling radius decreases.
    const a=matrix.steer.elements;
    const sag=a[5]*HUB+a[13]-HUB*Math.sqrt(Math.max(0,1-a[1]*a[1]));
    matrix.fork.copy(matrix.steer);
    matrix.fork.elements[13]-=sag;
    matrix.fork.elements[14]-=.364*sag;
    around(matrix.front,front,axle,frontSpin);
    matrix.front.premultiply(matrix.fork);
    const turn=crank-initial;
    around(matrix.rear,rear,axle,trike?turn*50/22:spin);
    around(matrix.driven,rear,axle,turn*50/22);
    around(matrix.crank,crankCentre,axle,turn);
    const dy=.17*(Math.cos(crank)-Math.cos(initial)),dz=.17*(Math.sin(crank)-Math.sin(initial));
    around(matrix.left,leftPin,axle,leftPitch);around(matrix.right,rightPin,axle,rightPitch);
    matrix.left.elements[13]-=dy;matrix.left.elements[14]-=dz;
    matrix.right.elements[13]+=dy;matrix.right.elements[14]+=dz;
    if(trike){
      const carried=spin*HUB/cargoHub[1];
      // An axle sweeps an extra arc on the outside of a corner. This
      // ratio is unchanged when the complete vehicle is resized.
      const differential=yawTotal*cargoHub[0]/cargoHub[1];
      around(matrix.port,port,axle,carried+differential);
      around(matrix.starboard,starboard,axle,carried-differential);
    }
    const teeth=turn*50/twoPi;
    u.value.set(clamp(coverage,0,1),PITCH*(teeth-Math.round(teeth)),teeth/12%1,clamp(lamps,0,1));
  }
  drive();
  return {skeleton,drive,u};
}

// The parked cycle already carries contact compression. Recover the free
// casing by reflection from its opposite half, then reapply the 3 mm load
// in the vertex program *after* each rotation.
function restore(position,normal,a,b){
  const top=new Map(),key=i=>Math.round(position.getX(i)*1e5)*1e6+Math.round(position.getZ(i)*1e5);
  for(let i=a;i<b;i++)if(position.getY(i)>=HUB*2-.00001)top.set(key(i),i);
  for(let i=a;i<b;i++)if(position.getY(i)<=.000001){
    const opposite=top.get(key(i));
    if(opposite===undefined)continue;
    position.setY(i,2*HUB-position.getY(opposite));
    normal.setXYZ(i,normal.getX(opposite),-normal.getY(opposite),normal.getZ(opposite));
  }
}

// The parked market basket has upper stays fixed at the head tube.
// On a steerable carrier the stays terminate at the fork crown. Keep
// the original swages and tube radius while redirecting each tube.
function forkBrace(p,n,[first,end,a,b,c]){
  const start=vec(a),was=vec(b).sub(start),now=vec(c).sub(start);
  const turn=new T.Quaternion().setFromUnitVectors(was.clone().normalize(),now.clone().normalize());
  const q=new T.Vector3();
  for(let i=first;i<end;i++){
    q.fromBufferAttribute(p,i).sub(start);
    const t=q.dot(was)/was.lengthSq();
    q.addScaledVector(was,-t).applyQuaternion(turn).addScaledVector(now,t).add(start);
    p.setXYZ(i,q.x,q.y,q.z);
    q.fromBufferAttribute(n,i).applyQuaternion(turn);
    n.setXYZ(i,q.x,q.y,q.z);
  }
}

function baseCycle(geo,pattern){
  const p=geo.attributes.position.clone(),n=geo.attributes.normal.clone();
  if(p.count!==pattern.n)throw new Error('Refresh moving cycle joints with scripts/civic/joints.mjs');
  for(const stay of pattern.stays)forkBrace(p,n,stay);
  // Raise only the bracket of the moving courier lamp, leaving the
  // lens and beam at their calibrated height over the loaded wheel.
  if(pattern.bracket){
    const [first,end]=pattern.bracket;
    for(let i=first;i<end;i++)p.setY(i,p.getY(i)+.0018);
  }
  const ids=new Uint8Array(p.count*4),weights=new Uint8Array(p.count*4);
  for(const [a,b,k] of pattern.lenses)for(let j=a;j<b;j++)ids[4*j+1]=k;
  for(let k=0;k<pattern.parts.length;k++){
    const [a,key]=pattern.parts[k],b=pattern.parts[k+1]?.[0]??p.count;
    if(key==='front'||key==='rear')restore(p,n,a,b);
    for(let i=a;i<b;i++){
      let id=joints[key]??0;
      if(key==='pulley')id=p.getZ(i)>.956?joints.driven:joints.crank;
      if(key==='post')id=p.getY(i)>.792?joints.seat:joints.frame;
      ids[4*i]=id;weights[4*i]=255;
      if(key==='beltTop')ids[4*i+3]=1;
      else if(key==='beltReturn')ids[4*i+3]=2;
      else if(key==='belt')ids[4*i+3]=3;
    }
  }
  return {position:p,normal:n,skinIndex:new T.BufferAttribute(ids,4),
    skinWeight:new T.BufferAttribute(weights,4,true)};
}

// Rear triangles retain their original vertex ordering. A separate set of
// visible faces lets both vehicles share the restored casings and joint data.
function rideIndex(geo,pattern,trike){
  const removed=new Uint8Array(pattern.n);
  for(const [i,[a,key]] of pattern.parts.entries()){
    if(key==='omit')removed.fill(1,a,pattern.parts[i+1]?.[0]??pattern.n);
  }
  if(trike)for(const [a,b] of pattern.skip)removed.fill(1,a,b);
  const source=geo.index.array,out=new Uint16Array(source.length);
  let m=0;
  for(let i=0;i<source.length;i+=3){
    const a=source[i],b=source[i+1],c=source[i+2];
    if(removed[a])continue;
    out[m++]=a;out[m++]=b;out[m++]=c;
  }
  return new T.BufferAttribute(out.slice(0,m),1);
}

const structures=new WeakMap(),paints=new WeakMap();
export function articulate(source,design,level,trike){
  const key=trike?'parcel':'cycle';
  if(!paints.has(source))paints.set(source,{});
  const cache=paints.get(source);
  if(cache[key])return cache[key];
  const base=source.attributes.position;
  if(!structures.has(base))structures.set(base,{});
  const shapes=structures.get(base);
  const pattern=patterns[design+level];
  const attrs=shapes.attrs??=baseCycle(source,pattern);
  const index=shapes[key]??=rideIndex(source,pattern,trike);
  const g=new T.BufferGeometry();
  g.setIndex(index);
  for(const [id,a] of Object.entries(attrs))g.setAttribute(id,a);
  g.setAttribute('color',source.attributes.color);
  g.setAttribute('uv',source.attributes.uv);
  g.boundingBox=source.boundingBox.clone().expandByScalar(.16);
  g.boundingSphere=source.boundingSphere.clone();g.boundingSphere.radius+=.22;
  cache[key]=g;
  return g;
}

const tangent=a=>'vec2('+(-Math.sin(a)).toFixed(9)+','+Math.cos(a).toFixed(9)+')';
const rigid=/*glsl*/`
  transformed=(boneMatX*vec4(transformed,1.)).xyz;
  if(skinIndex.w==1.)transformed.yz+=uRide.y*${tangent(top)};
  if(skinIndex.w==2.)transformed.yz+=uRide.y*${tangent(bottom)};
  transformed.y=max(transformed.y,0.);
`;
const cover=/*glsl*/`
  if(uRide.x<1.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>=uRide.x)discard;
`;

// One rigid joint per vertex. This replaces the standard four-bone blend
// (four texture reads instead of sixteen), including in the depth pass.
export function rideFinish(base,u,paint=null){
  const m=base?base.clone():new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  const cpuColor=paint?new T.Color(paint):null;
  m.name='Aster road · '+(paint?'freight':base?'cycle':'depth');
  m.customProgramCacheKey=()=>paint?'ride-cargo-4':base?'ride-cycle-4':'ride-depth-4';
  m.onBeforeCompile=shader=>{
    shader.uniforms.uRide=u;
    const head='uniform vec4 uRide;\n';
    shader.vertexShader=head+shader.vertexShader
      .replace('#include <skinbase_vertex>','mat4 boneMatX=getBoneMatrix(skinIndex.x);')
      .replace('#include <skinnormal_vertex>','objectNormal=mat3(boneMatX)*objectNormal;')
      .replace('#include <skinning_vertex>',rigid);
    shader.fragmentShader=head+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      ${cover}
    `);
    if(base){
      const lens='varying float vLamp;\n';
      shader.vertexShader=lens+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vLamp=skinIndex.y;
      `);
      // Only moulded lenses illuminate. Reflective strips, pedal inserts
      // and amber reflectors still require incoming light.
      shader.fragmentShader=lens+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if(vLamp>.5&&uRide.w>.0){
          float viewCos=clamp(dot(normalize(vViewPosition),normal),0.,1.);
          float axial=viewCos*viewCos*viewCos;
          vec3 source=vLamp<1.5?
            vec3(1.,.755,.488)*(.69+4.19*axial)*(.7+.47*diffuseColor.r):
            vec3(.284,.0034,.00041)*(.5+.63*axial)*(vLamp>2.5?.545:1.)*(.57+1.2*diffuseColor.r);
          totalEmissiveRadiance+=source*uRide.w;
        }
      `);
    }
    if(paint){
      shader.uniforms.uFreight={value:cpuColor};
      shader.vertexShader='uniform vec3 uFreight;\n'+shader.vertexShader
        .replace('#include <color_vertex>','vColor=vec4(color.rgb*mix(vec3(1.),uFreight,color.a),1.);');
    }
    if(base&&!paint){
      // On the inner belt print, 12 ribs occupy a single chart width.
      // Wrap in the fragment, so triangles spanning a seam do not stretch.
      shader.vertexShader='varying float vBelt;\n'+shader.vertexShader
        .replace('#include <uv_vertex>',`
          #include <uv_vertex>
          vBelt=skinIndex.w==3.?1.:0.;
        `);
      shader.fragmentShader='varying float vBelt;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          vec2 rollingUv=vMapUv;
          if(vBelt>.5&&vMapUv.x>.75&&vMapUv.y>.326&&vMapUv.y<.495)
            rollingUv.x=(780.+232.*fract((vMapUv.x*1024.-780.)/232.-uRide.z))/1024.;
          ${T.ShaderChunk.map_fragment.replaceAll('vMapUv','rollingUv')}
        `);
    }
  };
  return m;
}

export function movable(geometry,material,skeleton,depth){
  const mesh=new T.SkinnedMesh(geometry,material);
  mesh.bindMode=T.DetachedBindMode;
  mesh.bind(skeleton,new T.Matrix4());
  mesh.boundingSphere=geometry.boundingSphere.clone();
  mesh.customDepthMaterial=depth;
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.skipBake=true;
  return mesh;
}
