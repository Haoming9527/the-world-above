import * as T from 'three';
import {smooth} from '../base/space.js';
import {HUB,WHEELBASE} from '../cycles/wheels.js';
import {joints} from '../civic/articulation.js';
import {treadCap} from './rubber.js';

const half=WHEELBASE/2,identity=new T.Matrix4(),rotation=new T.Matrix4();
const casing=[[0,.353],[.003,.3528],[.007,.352],[.012,.3492],[.0155,.3458],[.0188,.341],[.0206,.335],[.0211,.329]];
const plane=new T.PlaneGeometry(2.32,2.55).rotateX(-Math.PI*.5);

// The caster shifts the axle laterally. Find the support point of the
// free tyre profile at the current camber before applying the load. The
// visual correction never feeds back into the suspension simulation.
function wheel(mat,z,s,c,result){
  const e=mat.elements;
  const ax=e[0],ay=e[1],az=e[2],cx=e[4]*HUB+e[12],cy=e[5]*HUB+e[13];
  const axleY=ax*s+ay*c,axleX=ax*c-ay*s;
  const radial=Math.sqrt(1-axleY*axleY),k=1/radial;
  let reach=0;
  for(const [w,r] of casing)reach=Math.max(reach,r*radial+w*Math.abs(axleY));
  // Centre the contact lobe on the neutral tread, so its direction and
  // centre stay continuous as the load rolls across two shoulder rings.
  result.set(cx*c-cy*s+.33*axleY*axleX*k,z+e[6]*HUB+e[14]+.33*axleY*az*k,axleX*k,az*k);
  return s*cx+c*cy-reach;
}

// The parked mesh was moulded against a horizontal plane. Both the
// camera and sun depth passes now use the road plane in bicycle space.
// A slight outward bulge where the load meets the rubber conserves the
// rounded shoulder while the lowest arc flattens against the pavement.
function loadTyres(material,road,load){
  const key=material.customProgramCacheKey(),before=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+'-load-3';
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.uTyrePlane=road;
    shader.uniforms.uTyreLoad=load;
    shader.vertexShader='uniform vec4 uTyrePlane; uniform vec2 uTyreLoad;\n'+shader.vertexShader
      .replace('mat4 boneMatX=getBoneMatrix(skinIndex.x);',`
        mat4 boneMatX=getBoneMatrix(skinIndex.x);
        if(skinIndex.z>0.)boneMatX+=(mat4(1.)-boneMatX)*(skinIndex.z/255.);
      `)
      .replace('transformed.y=max(transformed.y,0.);',`
        if(skinIndex.x==2.||skinIndex.x==3.){
          float gap=dot(uTyrePlane,vec4(transformed,1.));
          if(gap<.035){
            vec3 n=uTyrePlane.xyz;
            vec3 axis=boneMatX[0].xyz;
            vec3 lateral=axis-n*dot(axis,n);
            float deflection=skinIndex.x==2.?uTyreLoad.x:uTyreLoad.y;
            float bulge=clamp(.044+32.*(deflection-.003),.0,.175);
            float t=max(0.,gap/.035),scale=bulge*(1.-t*t*(3.-2.*t));
            transformed+=lateral*position.x*scale-min(.0,gap)*n;
            #if defined(STANDARD) && !defined(FLAT_SHADED)
              // Transform the casing normal by the inverse transpose
              // of the lateral bulge, then flatten the contact itself.
              float slope=-6.*t*(1.-t)*bulge/.035;
              vec3 grad=scale*axis+n*(position.x*slope);
              vec3 bent=objectNormal-grad*(dot(lateral,objectNormal)/(1.+dot(lateral,grad)));
              vNormal=normalize(normalMatrix*mix(-n,bent,smoothstep(-.0005,.0025,gap)));
              // The road closes off the lower hemisphere. The tape and
              // bead lose less skylight than the shoulder above the tread.
              vColor.rgb*=.22+.78*smoothstep(.0,.035,gap);
            #endif
          }
        }
      `);
    if(!material.isMeshDepthMaterial)treadCap(shader);
  };
}

function casingPlane(mesh,load){
  const road={value:new T.Vector4(0,1,0,0)};
  loadTyres(mesh.material,road,load);
  loadTyres(mesh.customDepthMaterial,road,load);
  return road.value;
}

// Residents' rigs face the opposite way, pivoting about the rear
// axle. Read their road plane before the rider's saddle offset is added.
export function trafficTyres(vehicle){
  const mesh=vehicle.body.children[0].levels[0].object.children[0];
  const load=new T.Vector2();
  const road=casingPlane(mesh,{value:load});
  const frontSag=.00445,rearSag=.00493;
  const fork=vehicle.skeleton.bones[joints.fork].matrixWorld;
  const centre=new T.Vector3(),axis=new T.Vector3();
  function footprint(rider,matrix,z,result){
    const m=matrix.elements;
    centre.set(-m[4]*HUB-m[12],m[5]*HUB+m[13],z-m[6]*HUB-m[14]).applyMatrix4(rider.local);
    axis.set(m[0],-m[1],m[2]).transformDirection(rider.local);
    const xz=1/Math.hypot(axis.x,axis.z);
    centre.addScaledVector(axis,.33*axis.y*xz);
    result.set(centre.x,centre.z,axis.x*xz,axis.z*xz);
  }
  return rider=>{
    // Work in the bicycle's -Z frame, then reverse both the bank and
    // pitch for the +Z actor. With a foot down the planted shoe carries
    // part of the weight and fixes the original support height.
    const seat=1.-rider.rest;
    load.set(.003+(frontSag-.003)*seat,.003+(rearSag-.003)*seat);
    const front=rider.frontPatch??=new T.Vector4(),rear=rider.rearPatch??=new T.Vector4();
    const s=-Math.sin(rider.lean),c=Math.cos(rider.lean);
    const hf=wheel(fork,-rider.wheelbase,s,c,front)+frontSag;
    const hr=wheel(identity,0,s,c,rear)+rearSag;
    const pitch=rider.pitch+seat*(-Math.atan2(hr-hf,rear.y-front.y)-rider.pitch);
    rider.local.makeRotationZ(rider.lean).premultiply(rotation.makeRotationX(pitch));
    rider.local.elements[13]=-seat*Math.cos(pitch)*hr;
    const e=rider.local.elements;
    road.set(-e[1],e[5],-e[9],e[9]*rider.wheelbase+e[13]);
    // Project each footprint in the actor's final road frame.
    footprint(rider,fork,rider.wheelbase,front);
    footprint(rider,identity,0,rear);
  };
}

// A 3 mm deflection of the 353 mm casing gives a 92 mm chord.
// Separate the contact ellipse from the broader occlusion of the sky,
// using the same profile under the visitor and the passing fleet.
export const treadGLSL=/*glsl*/`
  float lobe(vec2 delta,vec2 size){
    delta/=size;
    return exp2(-dot(delta,delta));
  }
  float tread(vec2 point,vec4 patchData,float sag){
    vec2 d=point-patchData.xy;
    d=vec2(dot(d,patchData.zw),dot(d,vec2(-patchData.w,patchData.z)));
    float run=sqrt(sag*(.706-sag));
    float seat=1.-smoothstep(.89,1.6,length(d/vec2(.013+.96*sag,run)));
    return .62*seat+.38*lobe(d,vec2(.031,.086))+
           .213*lobe(d,vec2(.074,.171))+.071*lobe(d,vec2(.18,.317));
  }
`;

export function supportPatches(root,frame,ground,mesh){
  const load={value:new T.Vector2(.003,.003)};
  const road=casingPlane(mesh,load);
  const rider={value:new T.Vector2()};
  let impact=0;
  const front=new T.Vector4(),rear=new T.Vector4();
  const parked={value:1};
  const shade=new T.ShaderMaterial({
    name:'Quay • tyre contact',transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-1,
    uniforms:{front:{value:front},rear:{value:rear},parked,rider,uTyreLoad:load},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 point;
      varying float fade;
      void main(){
        point=position.xz;
        vec4 p=modelMatrix*vec4(position,1.);
        vec3 eye=cameraPosition-p.xyz;
        float d=length(eye);
        fade=(1.-smoothstep(18.,40.,d))*smoothstep(.01,.063,dot(modelMatrix[1].xyz,eye)/max(.01,d));
        gl_Position=projectionMatrix*viewMatrix*p;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 point;
      varying float fade;
      uniform vec4 front,rear;
      uniform float parked;
      uniform vec2 rider;
      uniform vec2 uTyreLoad;
      ${treadGLSL}
      void main(){
        #include <logdepthbuf_fragment>
        float shade=tread(point,front,uTyreLoad.x)+tread(point,rear,uTyreLoad.y);
        vec2 feet=vec2(abs(point.x),point.y)-vec2(.111,.343);
        shade+=parked*(.82*lobe(feet,vec2(.022,.021))+.23*lobe(feet,vec2(.057,.061)));
        shade+=.106*lobe(point-vec2(0.,.129),vec2(.258,.455));
        shade+=(1.-parked)*.195*lobe(point-vec2(rider.x,.117),vec2(.38,.49));
        shade+=rider.y*(.45*lobe(point-vec2(-.30,.126),vec2(.045,.033))
          +.255*lobe(point-vec2(-.31,.157),vec2(.058,.072)));
        shade=min(.957,shade);
        gl_FragColor=vec4(0.,0.,0.,fade*shade);
      }`
  });
  const patch=new T.Mesh(plane,shade);
  patch.name='Aster • ground contact';
  patch.renderOrder=-16;
  patch.matrixAutoUpdate=false;
  root.add(patch);
  function align(state,fork,dt){
    // Hold the frame upright until both stand shoes have lifted clear.
    const bank=state.lean||0;
    const lean=bank*smooth(.14,.6,state.mountBlend??1),c=Math.cos(lean),s=Math.sin(lean);
    const down=state.grounded!==false;
    impact=down&&state.riding?Math.min(.0032,impact+.0012*(state.impact||0))*Math.exp(-12*dt):0;
    const force=state.riding&&down?smooth(0,.67,state.mountBlend??1):0;
    const transfer=state.braking?force*.00091:0;
    const sag=down?.003+force*.00145+impact:0;
    load.value.set(sag+transfer,sag+force*.00048-transfer);
    const hf=wheel(fork,-half,s,c,front)+load.value.x;
    const hr=wheel(identity,half,s,c,rear)+load.value.y;
    rider.value.set(-.54*s,force*smooth(.83,1,state.rest||0));
    const pitch=Math.atan2(hr-hf,rear.y-front.y);
    const lift=Math.sin(pitch)*rear.y-Math.cos(pitch)*hr;
    const sp=Math.sin(pitch),cp=Math.cos(pitch);
    road.set(cp*s,cp*c,-sp,(down?lift+sp*half:1));
    root.updateWorldMatrix(true,false);
    patch.matrix.makeRotationZ(-bank);
    ground.multiplyMatrices(root.matrixWorld,patch.matrix);
    frame.matrix.copy(patch.matrix).multiply(rotation.makeRotationX(pitch)).multiply(rotation.makeRotationZ(lean));
    frame.matrix.setPosition(Math.sin(bank)*lift,Math.cos(bank)*lift,0);
    frame.matrixWorldNeedsUpdate=true;
    frame.updateWorldMatrix(false,false);
    patch.visible=state.grounded!==false;
    patch.matrix.setPosition(Math.sin(bank)*.007,Math.cos(bank)*.007,0);
    patch.matrixWorldNeedsUpdate=true;
  }
  return {align,parked,dispose(){shade.dispose()}};
}
