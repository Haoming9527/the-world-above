import * as T from 'three';
import {outsideGLSL} from '../river/reflection.js';
import {airGLSL} from '../land/haze.js';
import {HOME} from '../base/space.js';

// Guard plates are clear to the depth, contact and river passes. Keep their
// ordinary forward draws for secondary views such as the indoor light probe.
const guards=new WeakMap();
const axis=-6.466,half=.0085;
const bottom=HOME+.111,top=HOME+1.009;
const limits=new T.Box3(new T.Vector3(-4.181,bottom,axis-half),new T.Vector3(4.181,top,axis+half));

export function registerGuard(room,panes){
  if(room.parent)guards.set(room.parent,new Guard(room,panes));
}

export function prepareGuard(scene,camera){
  const guard=guards.get(scene);
  if(guard?.prepare(camera))return guard;
}

// At an air / glass / air slab both surfaces return light. Sum successive
// round trips separately in s and p before averaging unpolarized light.
// The near index-matched interlayer is included in the 17 mm optical path.
export const laminateGLSL=/*glsl*/`
  const float plateIOR=1.52,plateThickness=.017;
  // Optical depths at 630, 550 and 460 nm for 16 mm of low-iron glass
  // and a nearly index-matched 1 mm bond. Keep s and p separate through
  // successive internal returns, then average unpolarized light.
  void laminate(float mu,out float ct,out float front,out vec3 back,out vec3 direct){
    mu=clamp(mu,0.,1.);
    ct=sqrt(1.-(1.-mu*mu)/(plateIOR*plateIOR));
    vec2 incoming=vec2(mu,plateIOR*mu),through=vec2(plateIOR*ct,ct);
    vec2 r=(incoming-through)/(incoming+through);
    r*=r;
    vec3 a=exp(-vec3(.050957,.018933,.016647)/ct);
    vec3 ts=(1.-r.x)*(1.-r.x)*a/(1.-r.x*r.x*a*a);
    vec3 tp=(1.-r.y)*(1.-r.y)*a/(1.-r.y*r.y*a*a);
    front=.5*(r.x+r.y);
    back=.5*a*(r.x*ts+r.y*tp);
    direct=.5*(ts+tp);
  }
`;

const vertex=/*glsl*/`
  uniform float guardZ;
  centroid varying vec3 guardPoint;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main(){
    guardPoint=vec3(position.xy,guardZ);
    vec4 mvPosition=viewMatrix*vec4(guardPoint,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <logdepthbuf_vertex>
  }
`;

const fragment=/*glsl*/`
  uniform sampler2D guardView,guardDepth;
  uniform sampler2D canalLand,canalGrain;
  uniform float skyAccess;
  uniform bool canalHasLand;
  uniform vec4 guardUV;
  uniform mat4 guardSunMatrix;
  uniform highp sampler2DShadow guardSunMap;
  uniform bool resolved,transmit;
  centroid varying vec3 guardPoint;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  ${airGLSL.replaceAll('cameraPosition','guardPoint')}
  ${outsideGLSL}
  ${laminateGLSL}
  // A compression collar behind each clamp and a short weather lip on
  // the gasket. Evaluate their profile on the far face, in metres.
  float seat(vec2 p){
    float local=abs(p.x-1.675*floor(.5+p.x/1.675));
    vec2 delta=abs(vec2(local-.623,p.y-.142))-vec2(.044,.0295);
    float jaw=length(max(vec2(0.),delta))-.006;
    return min(min(.8295-local,p.y-.1225),jaw);
  }
  // Fine remnants of dried runoff collect above the weather seal. This
  // reuses a mipmapped table of independent random values, in pane space.
  float deposit(vec2 p){
    float height=max(.0,p.y-.116);
    float broad=texture(canalGrain,p*vec2(.041,.019)).r;
    float track=texture(canalGrain,p*vec2(.385,.045)).g;
    float fine=texture(canalGrain,p*vec2(.931,.771)).b;
    float w=.35*broad+.35*track+.30*fine;
    float rim=exp(-height/(.019+.083*broad));
    float spots=smoothstep(.62,.84,.74*fine+.26*track);
    return (.0013+.021*rim)*(.08+4.*w*w*w)+(.002+.090*rim)*spots;
  }
  float sunlightAt(vec3 p){
    vec4 q=guardSunMatrix*vec4(p,1.);
    vec3 sampleAt=q.xyz/q.w;
    if(any(greaterThan(abs(sampleAt-.5),vec3(.5))))return 1.;
    return texture(guardSunMap,sampleAt);
  }
  void main(){
    #include <logdepthbuf_fragment>
    vec3 d=normalize(guardPoint-cameraPosition);
    vec3 rearGain,transmission;
    float ct,frontGain;
    laminate(abs(d.z),ct,frontGain,rearGain,transmission);
    vec2 travel=plateThickness*d.xy/(plateIOR*ct);
    vec2 local=guardPoint.xy-vec2(0.,${HOME.toFixed(1)});
    vec2 outside=local+(d.z<0.?travel:vec2(0.));
    float dust=deposit(outside);
    float pristine=exp(-dust/max(.22,abs(d.z)));
    float clear=seat(local+travel);
    float pixel=max(fwidth(clear),.0001);
    if(resolved){
      float obstacle=texelFetch(guardDepth,ivec2(gl_FragCoord.xy),0).r;
      #ifdef USE_REVERSED_DEPTH_BUFFER
        if(gl_FragCoord.z<obstacle)discard;
      #elif defined(USE_LOGARITHMIC_DEPTH_BUFFER)
        if(gl_FragDepth>obstacle)discard;
      #else
        if(gl_FragCoord.z>obstacle)discard;
      #endif
    }
    float cushion=clamp(.5-clear/pixel,0.,1.);
    float lip=clamp(.5+(.0014-clear)/pixel,0.,1.)-cushion;
    if(transmit){
      gl_FragColor=vec4(transmission*pristine*(1.-cushion-.79*lip),1.);
      return;
    }
    vec2 uv=(guardPoint.xy-guardUV.xy)*guardUV.zw;
    // The second image is displaced by two crossings of the glass. Project
    // the shift onto the pane at the distance of the clay deck.
    float scale=clamp(abs(cameraPosition.y-guardPoint.y)/
                 max(.001,abs(cameraPosition.y-${(HOME-.0095).toFixed(4)})),0.,1.);
    vec4 front=textureLod(guardView,uv,0.);
    vec4 rear=textureLod(guardView,uv+2.*travel*scale*guardUV.zw,0.);
    vec3 fallback=vec3(0.);
    vec3 p=vec3(outside.x,outside.y+${HOME.toFixed(1)},${(axis-half).toFixed(4)});
    float direct=skyAccess*sunlightAt(p)*max(.0,-uSun.z);
    if(min(front.a,rear.a)<1.){
      vec3 ray=d*vec3(1.,1.,-1.);
      float sunlight=max(0.,dot(ray,uSun));
      fallback=outsideView(guardPoint,ray)+direct*uFlux*.27*smoothstep(.99988,1.,sunlight);
    }
    vec3 light=(front.rgb+fallback*(1.-front.a))*frontGain+
               (rear.rgb+fallback*(1.-rear.a))*rearGain;
    // At the bottom and sides the second ray ends at the backing seal.
    vec3 edgeLight=.63*uSkylight+.035*direct*uFlux;
    vec3 gasket=edgeLight*vec3(.053,.091,.056);
    light+=transmission*(gasket*cushion+edgeLight*vec3(.22,.37,.23)*lip);
    float cosine=clamp(dot(d,uSun),-1.,1.);
    float phase=.0479935*pow(1.3969-1.26*cosine,-1.5);
    vec3 veil=.42*uSkylight+.72*phase*direct*uFlux;
    gl_FragColor=vec4(mix(veil,light,pristine),1.);
  }
`;

// A single off-axis projection serves all five co-planar panels. Its near
// plane clips the rest of the world on the opposite side of the glass.
// Intersect the actual view frustum with the face before allocating texels.
function windowOnGuard(frustum,z,p){
  let lo=limits.min.x,hi=limits.max.x,low=bottom,high=top;
  for(const {normal:n,constant} of frustum.planes){
    const c=constant+n.z*z;
    const x=-(c+n.y*(n.y<0.?low:high));
    if(n.x>1.e-6)lo=Math.max(lo,x/n.x);
    if(n.x< -1.e-6)hi=Math.min(hi,x/n.x);
    const y=-(c+n.x*(n.x<0.?lo:hi));
    if(n.y>1.e-6)low=Math.max(low,y/n.y);
    if(n.y< -1.e-6)high=Math.min(high,y/n.y);
  }
  if(lo>=hi||low>=high)return false;
  p.set(lo-.036,hi+.036,low-.036,high+.036);
  return true;
}

// Batching the same metal or timber throughout 17D gives one broad bounding
// sphere. Partition its existing element range, preserving triangle order
// and sharing the original positions, light charts and GPU index buffer.
function bounds(mesh){
  const g=mesh.geometry;
  if(mesh.matrixAutoUpdate||!g.hasAttribute('chartUV')||!g.index)return;
  const {start,count}=g.drawRange;
  const end=Math.min(start+count,g.index.count);
  const pos=g.attributes.position.array,indices=g.index.array;
  const chunks=[],all=new T.Box3();
  // 324 triangles correspond to three typical round-edged extrusions.
  for(let i=start;i<end;i+=972){
    const stop=Math.min(end,i+972);
    let a=Infinity,b=a,c=a,d=-a,e=d,f=d;
    for(let j=i;j<stop;j++){
      const k=3*indices[j],x=pos[k],y=pos[k+1],z=pos[k+2];
      a=Math.min(a,x);b=Math.min(b,y);c=Math.min(c,z);
      d=Math.max(d,x);e=Math.max(e,y);f=Math.max(f,z);
    }
    const box=new T.Box3(new T.Vector3(a,b,c),new T.Vector3(d,e,f));
    box.applyMatrix4(mesh.matrixWorld).expandByScalar(.014);
    all.union(box);chunks.push({box,i,stop});
  }
  return {g,start,count,chunks,all};
}

function restrict(b,frustum){
  if(!b)return true;
  if(!frustum.intersectsBox(b.all))return false;
  const {chunks,g}=b;
  let lo=0,hi=chunks.length-1;
  while(lo<=hi&&!frustum.intersectsBox(chunks[lo].box))lo++;
  if(lo>hi)return false;
  while(hi>lo&&!frustum.intersectsBox(chunks[hi].box))hi--;
  g.setDrawRange(chunks[lo].i,chunks[hi].stop-chunks[lo].i);
  return true;
}

class Guard{
  constructor(room,panes){
    this.room=room;
    this.panes=panes;
    this.frustum=new T.Frustum();
    this.matrix=new T.Matrix4();
    this.bounds=new T.Vector4();
    this.color=new T.Color();
  }
  prepare(camera){
    const p=camera.position;
    if(!this.room.visible||!camera.layers.test(this.panes[0].layers)||limits.distanceToPoint(p)>19)return false;
    if(!this.panes[0].parent.visible||this.panes.some(o=>!o.visible))return false;
    const z=axis+(p.z>=axis?half:-half);
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth);
    if(!this.frustum.intersectsBox(limits)||!windowOnGuard(this.frustum,z,this.bounds))return false;
    this.z=z;
    for(const o of this.panes)o.visible=false;
    return true;
  }
  restore(){for(const o of this.panes)o.visible=true}
  create(renderer,rig,landscape){
    const floating=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
    this.view=new T.WebGLRenderTarget(1,1,{type:floating?T.HalfFloatType:T.UnsignedByteType});
    this.view.texture.name='Balustrade • reflected loggia';
    this.sun=this.room.parent.children.find(o=>o.isDirectionalLight&&o.castShadow).shadow;
    const u=this.uniforms={
      guardSunMatrix:{value:this.sun.matrix},guardSunMap:{value:null},
      canalLand:{value:null},canalGrain:{value:null},canalHasLand:{value:false},
      ...rig.uniforms,...landscape,skyAccess:{value:1},
      guardView:{value:this.view.texture},guardDepth:{value:null},resolved:{value:false},
      guardZ:{value:axis},guardUV:{value:new T.Vector4()}
    };
    // WebGL blend factors are scalar for alpha. The first draw multiplies
    // RGB by the plate transmittance and the second adds the reflected
    // radiance. Both preserve the lens distance stored in alpha.
    const finish=transmit=>new T.ShaderMaterial({
      name:'Low-iron laminate',uniforms:{...u,transmit:{value:transmit}},vertexShader:vertex,fragmentShader:fragment,
      side:T.DoubleSide,depthWrite:false,transparent:true,forceSinglePass:true,
      blending:T.CustomBlending,blendSrc:transmit?T.ZeroFactor:T.OneFactor,blendDst:transmit?T.SrcColorFactor:T.OneFactor,
      blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
    });
    const pos=[],index=[];
    for(const pane of this.panes){
      const x=pane.position.x,[w]=pane.geometry.userData.lmPlane;
      const i=pos.length/3;
      pos.push(x-w*.5,bottom,axis,x+w*.5,bottom,axis,x+w*.5,top,axis,x-w*.5,top,axis);
      index.push(i,i+1,i+2,i+2,i+3,i);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);
    this.faces=new T.Group();
    for(const transmit of [true,false]){
      const face=new T.Mesh(g,finish(transmit));
      face.frustumCulled=false;face.renderOrder=transmit?0:1;
      this.faces.add(face);
    }
    // A non-owning draw list, using the actual lightmaps, day, shadow
    // texture, moving door leaves and garden without updating them again.
    this.list=new T.Group();
    this.list.matrixWorldAutoUpdate=false;
    this.list.children=this.room.parent.children.filter(o=>o.isLight);
    this.lights=this.list.children.length;
    this.candidates=[];
    this.room.traverse(o=>{
      if(o.isMesh&&(o.layers.mask&1)&&!this.panes.includes(o)&&o.material.colorWrite)
        this.candidates.push({o,b:bounds(o)});
    });
    const virtual=this.virtual=new T.PerspectiveCamera();
    virtual.updateProjectionMatrix=()=>{
      const {x:a,y:b,z:c,w:d}=this.bounds;
      const {x,y}=virtual.position;
      const inside=this.z>axis;
      virtual.projectionMatrix.makePerspective(inside?x-b:a-x,inside?x-a:b-x,
        d-y,c-y,virtual.near,virtual.far,virtual.coordinateSystem,virtual.reversedDepth);
      virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    };
  }
  reflect(renderer,camera,quality){
    const v=this.virtual,p=camera.position,inside=p.z>axis;
    const {x:a,y:b,z:c,w:d}=this.bounds;
    const w=[592,768,1024,1344][quality],h=[164,200,288,376][quality];
    this.view.setSize(w,h);
    v.near=Math.max(.001,Math.abs(p.z-this.z));
    const reach=p.y>d?v.near*(d-HOME+.012)/(p.y-d)+.08:11;
    v.far=v.near+(inside?Math.min(11,Math.max(.1,reach)):.38);
    v.position.set(p.x,p.y,this.z+(inside?-v.near:v.near));
    v.rotation.y=inside?Math.PI:0;
    v.updateProjectionMatrix();
    v.updateMatrixWorld(true);
    this.uniforms.guardUV.value.set(inside?b:a,c,(inside?-1:1)/(b-a),1/(d-c));
    renderer.autoClear=true;
    renderer.setClearColor(0,0);
    renderer.setRenderTarget(this.view);
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(v.projectionMatrix,v.matrixWorldInverse),
      v.coordinateSystem,v.reversedDepth);
    const list=this.list.children;
    list.length=this.lights;
    try{
      for(const {o,b} of this.candidates)if(restrict(b,this.frustum))list.push(o);
      renderer.render(this.list,v);
    }finally{
      for(const {b} of this.candidates)if(b)b.g.setDrawRange(b.start,b.count);
    }
  }
  draw(renderer,camera,source,plate,quality,rig,landscape){
    if(!this.faces)this.create(renderer,rig,landscape);
    const old=renderer.getRenderTarget(),auto=renderer.autoClear,shadow=renderer.shadowMap;
    const {autoUpdate,needsUpdate}=shadow;
    const alpha=renderer.getClearAlpha(),depth=plate.resolveDepthBuffer;
    renderer.getClearColor(this.color);
    try{
      shadow.autoUpdate=shadow.needsUpdate=false;
      this.reflect(renderer,camera,quality);
      const resolved=plate!==source;
      this.uniforms.skyAccess.value=rig.solar??1;
      this.uniforms.resolved.value=resolved;
      this.uniforms.guardDepth.value=resolved?source.depthTexture:null;
      this.uniforms.guardZ.value=this.z;
      this.uniforms.guardSunMap.value=this.sun.map.depthTexture;
      for(const face of this.faces.children){
        face.material.depthTest=!resolved;face.layers.mask=camera.layers.mask;
      }
      renderer.autoClear=false;
      plate.resolveDepthBuffer=false;
      renderer.setRenderTarget(plate);
      renderer.render(this.faces,camera);
    }finally{
      renderer.setClearColor(this.color,alpha);
      renderer.autoClear=auto;
      plate.resolveDepthBuffer=depth;
      shadow.autoUpdate=autoUpdate;shadow.needsUpdate=needsUpdate;
      renderer.setRenderTarget(old);
    }
  }
}
