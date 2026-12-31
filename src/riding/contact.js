import * as T from 'three';
import {smooth} from '../base/space.js';
import {HUB,WHEELBASE} from '../cycles/wheels.js';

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
function loadTyres(material,road){
  const key=material.customProgramCacheKey(),before=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+'-load-1';
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.uTyrePlane=road;
    shader.vertexShader='uniform vec4 uTyrePlane;\n'+shader.vertexShader
      .replace('transformed.y=max(transformed.y,0.);',`
        if(skinIndex.x==2.||skinIndex.x==3.){
          float gap=dot(uTyrePlane,vec4(transformed,1.));
          vec3 axis=boneMatX[0].xyz;
          vec3 lateral=axis-uTyrePlane.xyz*dot(axis,uTyrePlane.xyz);
          transformed+=lateral*position.x*.109*(1.-smoothstep(.0,.022,gap));
          transformed-=min(.0,gap)*uTyrePlane.xyz;
        }
      `);
  };
}

export function supportPatches(root,frame,ground,mesh){
  const road={value:new T.Vector4(0,1,0,0)};
  loadTyres(mesh.material,road);
  loadTyres(mesh.customDepthMaterial,road);
  const rider={value:new T.Vector2()};
  let impact=0;
  const front=new T.Vector4(),rear=new T.Vector4();
  const parked={value:1};
  const shade=new T.ShaderMaterial({
    name:'Quay • tyre contact',transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-1,
    uniforms:{front:{value:front},rear:{value:rear},parked,rider},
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
      float lobe(vec2 delta,vec2 size){
        delta/=size;
        return exp2(-dot(delta,delta));
      }
      float tread(vec4 patchData){
        vec2 d=point-patchData.xy;
        d=vec2(dot(d,patchData.zw),dot(d,vec2(-patchData.w,patchData.z)));
        return .61*lobe(d,vec2(.024,.082))+.25*lobe(d,vec2(.081,.208))+.135*lobe(d,vec2(.182,.334));
      }
      void main(){
        #include <logdepthbuf_fragment>
        float shade=tread(front)+tread(rear);
        vec2 feet=vec2(abs(point.x),point.y)-vec2(.111,.343);
        shade+=parked*(.64*lobe(feet,vec2(.026,.038))+.18*lobe(feet,vec2(.074,.091)));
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
    const hf=wheel(fork,-half,s,c,front)+sag+transfer;
    const hr=wheel(identity,half,s,c,rear)+sag+force*.00048-transfer;
    rider.value.set(-.54*s,force*smooth(.83,1,state.rest||0));
    const pitch=Math.atan2(hr-hf,rear.y-front.y);
    const lift=Math.sin(pitch)*rear.y-Math.cos(pitch)*hr;
    const sp=Math.sin(pitch),cp=Math.cos(pitch);
    road.value.set(cp*s,cp*c,-sp,(down?lift+sp*half:1));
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
