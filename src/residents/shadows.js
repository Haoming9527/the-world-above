import * as T from 'three';
import {R,smooth} from '../base/space.js';
import {shadowGLSL} from '../light/blocks.js';
import {lightOnQuay} from '../light/quay.js';
import {groundVertex,clipReceiver,receiverType,solarRatio} from './grade.js';
import {treadGLSL} from '../riding/contact.js';

// The street depth map handles the sun. Moving feet and bodies also
// obscure diffuse light from the hemisphere above the paving. A negative
// strength.z identifies walkers. Zero retains the fitted room and bench
// contacts. Positive values give the wheelbase of a bicycle or trike.
const closeVertex=/*glsl*/`
  attribute vec4 footL,footR,strength;
  attribute vec4 frontL,frontR,kneeL,kneeR,pelvis;
  varying vec4 soleL,soleR;
  varying vec4 toeL,toeR,bendL,bendR,hips;
  varying vec3 receiver;
  varying vec2 local;
  varying vec4 attenuation;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  // The standing turn uses the fourth component for bearing instead of
  // heel roll. Rotate the two contact ellipses independently at the quad.
  vec4 angled(vec4 sole){
    float a=sole.w-4.,c=cos(a),s=sin(a);
    vec2 d=local-sole.xz;
    sole.xz=local-mat2(c,s,-s,c)*d;
    sole.w=.987;
    return sole;
  }
  void main(){
    local=position.xy*vec2(.58,.92)+vec2(.0,.07);
    soleL=footL;soleR=footR;
    toeL=frontL;toeR=frontR;bendL=kneeL;bendR=kneeR;hips=pelvis;
    if(strength.z<0.)local=position.xy*vec2(1.04,1.19);
    if(footL.w>1.5){soleL=angled(footL);soleR=angled(footR);}
    attenuation=strength;
    if(strength.z>0.)local=position.xy*vec2(.703,.65*strength.z+.19)+vec2(0.,.5*strength.z-.068);
    vec4 world=modelMatrix*instanceMatrix*vec4(local.x,.0038,local.y,1.);
    receiver=world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
    #include <logdepthbuf_vertex>
  }
`;
const closeFragment=/*glsl*/`
  varying vec4 soleL,soleR;
  varying vec4 toeL,toeR,bendL,bendR,hips;
  varying vec3 receiver;
  varying vec2 local;
  varying vec4 attenuation;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  ${shadowGLSL}
  // A sphere removes a cosine-weighted fraction r² h / distance³
  // of an even sky. Keep each proxy above the measured tread clearance.
  // Products approximate the union of several projected silhouettes.
  float clearSky(vec2 p,vec3 centre,float r,float clearance){
    vec2 d=p-centre.xz;
    float h=max(centre.y,r+clearance);
    float inv=inversesqrt(dot(d,d)+h*h);
    return 1.-(r*inv)*(r*inv)*(h*inv);
  }
  float shoeSky(vec2 p,vec4 heel,vec4 toe,float lift){
    vec3 mid=.5*(heel.xyz+toe.xyz);
    return clearSky(p,heel.xyz,heel.w,lift)*clearSky(p,mid,.54*(heel.w+toe.w),lift)
      *clearSky(p,toe.xyz,toe.w,lift);
  }
  float bothShoes(vec2 p){
    return shoeSky(p,soleL,toeL,bendL.w)*shoeSky(p,soleR,toeR,bendR.w);
  }
  float legSky(vec4 heel,vec4 toe,vec4 knee){
    vec3 shin=mix(heel.xyz,toe.xyz,.14)+vec3(0.,.033,0.);
    return clearSky(local,mix(shin,knee.xyz,.26),.035,0.)
      *clearSky(local,mix(knee.xyz,hips.xyz,.12),.133,0.);
  }
  float sole(vec4 centre,float side){
    vec2 d=local-centre.xz;
    d.x-=d.y*side*.093;
    float h=max(.0,centre.y);
    vec2 radius=vec2(.065,.084+.069*centre.w)+min(.061,h);
    vec2 q=d/radius;
    float s=dot(q,q);
    float direct=.342*exp2(-1.81*s)*exp2(-h*44.);
    float wide=.129*exp2(-.513*s)*exp2(-h*14.);
    return direct+wide;
  }
  float patchShade(vec2 p){
    vec2 core=p*vec2(30.,9.);
    vec2 skirt=p*vec2(8.,4.1);
    return .55*exp2(-1.8*dot(core,core))+.135*exp2(-1.4*dot(skirt,skirt));
  }
  ${treadGLSL}
  void main(){
    #include <logdepthbuf_fragment>
    float shade;
    if(attenuation.z<0.){
      // The compressed dimension of a grazing view can span a whole
      // tread per pixel. Average the narrow contacts along this direction.
      vec2 stepY=dFdy(local);
      vec2 delta=stepY*min(.333333,.139/max(.001,length(stepY)));
      float feet=(bothShoes(local-delta)+bothShoes(local)+bothShoes(local+delta))/3.;
      float sky=feet*legSky(soleL,toeL,bendL)*legSky(soleR,toeR,bendR)
        *clearSky(local,hips.xyz,hips.w,0.);
      float fall=1.-smoothstep(.68,1.,length(local/vec2(1.04,1.19)));
      shade=(1.-sky)*fall;
      // The moving solar map and the long cast already handle sunlight.
      // Reduce the correction only where the street receives direct sun.
      if(attenuation.y>.001){
        vec3 up=normalize(vec3(-receiver.x,2560.-receiver.y,0.));
        shade*=1.-attenuation.y*shadowVisibility(receiver,up);
      }
    }else if(attenuation.z>.0){
      float span=attenuation.z;
      if(span>1.3){
        shade=patchShade(local-vec2(0.,span));
        shade+=patchShade(vec2(abs(local.x)-.363,local.y));
        vec2 p=local*vec2(2.1,1.58);
        shade+=.132*exp2(-1.45*dot(p,p));
      }else{
        // The front wheel travels and rotates relative to the frame
        // when the bar turns. Reuse the two idle toe attributes.
        shade=tread(local,toeL,.00445)+tread(local,toeR,.00493);
        if(attenuation.w>.77)shade+=sole(soleL,1.);
      }
      vec2 q=(local-vec2(.0,span-.633))*vec2(2.1,1.42);
      shade+=.088*exp2(-2.11*dot(q,q));
      if(span<=1.3)shade=min(shade,.957);
    }else{
      shade=sole(soleL,1.)+sole(soleR,-1.);
      vec2 q=local*vec2(2.6,2.07);
      shade+=.076*attenuation.y*exp2(-2.55*dot(q,q));
    }
    gl_FragColor=vec4(vec3(1.-shade*attenuation.x),1.);
  }
`;

const farVertex=/*glsl*/`
  attribute vec4 rangeXZ,heads,spine,hands,elbows,knees,feet,tint,axles;
  varying vec4 h,n,a,b,k,f,s,tyres;
  varying vec2 p;
  varying vec3 world;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main(){
    p=mix(rangeXZ.xy,rangeXZ.zw,position.xy*.5+.5);
    h=heads;n=spine;a=hands;b=elbows;k=knees;f=feet;s=tint;tyres=axles;
    world=(modelMatrix*instanceMatrix*vec4(p.x,.0053,p.y,1.)).xyz;
    drape(world,p,tyres.yz);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    #include <logdepthbuf_vertex>
  }
`;
const farFragment=/*glsl*/`
  varying vec4 h,n,a,b,k,f,s,tyres;
  varying vec2 p;
  varying vec3 world;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  ${shadowGLSL}
  ${clipReceiver}
  ${lightOnQuay}
  float capsuleEdge(vec2 start,vec2 finish,float r){
    vec2 axis=finish-start;
    float t=clamp(dot(p-start,axis)/max(.00001,dot(axis,axis)),.0,1.);
    return length(p-start-axis*t)-r;
  }
  // Project a circular tyre onto the local road along the current solar
  // direction. Convert distance in the wheel plane to ground-plane metres.
  float wheel(vec2 at,vec2 tangent,float r){
    vec2 d=tyres.yz;
    vec2 q=p-at+r*d;
    float den=tangent.x*d.y-tangent.y*d.x;
    if(abs(den)<.084){
      vec2 extent=r*tangent*sqrt(1.+dot(d,d));
      return capsuleEdge(at-r*d-extent,at-r*d+extent,.029);
    }
    vec2 unit=vec2(q.x*d.y-q.y*d.x,tangent.x*q.y-tangent.y*q.x)/den;
    vec2 grad=(vec2(d.y,-d.x)*unit.x+vec2(-tangent.y,tangent.x)*unit.y)/den;
    float radius=length(unit);
    return abs(radius-r)*radius/max(.001,length(grad))-.024;
  }
  float chassis(){
    float span=tyres.x;
    vec2 sun=tyres.yz;
    vec2 front=vec2(0.,span);
    vec2 line=vec2(sin(tyres.w),cos(tyres.w));
    vec2 stem=front-vec2(0.,.21)-1.046*sun;
    vec2 drive=front-vec2(0.,.685)-.29*sun;
    vec2 seat=front-vec2(0.,.886)-.951*sun;
    float e=wheel(front,line,.35);
    e=min(e,capsuleEdge(front-.35*sun,stem,.032));
    e=min(e,capsuleEdge(drive,stem,.045));
    e=min(e,capsuleEdge(drive,seat,.033));
    e=min(e,capsuleEdge(stem,a.xy,.026));
    e=min(e,capsuleEdge(stem,a.zw,.026));
    if(span>1.3){
      e=min(e,wheel(vec2(-.363,0.),vec2(0.,1.),.259));
      e=min(e,wheel(vec2(.363,0.),vec2(0.,1.),.259));
      e=min(e,capsuleEdge(-.47*sun,-.985*sun,.39));
    }else{
      e=min(e,wheel(vec2(.0),vec2(0.,1.),.35));
      e=min(e,capsuleEdge(-.35*sun,seat,.03));
      e=min(e,capsuleEdge(-.35*sun,drive,.026));
    }
    return e;
  }
  void main(){
    #include <logdepthbuf_fragment>
    float edge=capsuleEdge(h.xy,h.zw,.102);
    edge=min(edge,capsuleEdge(h.zw,n.xy,.155));
    edge=min(edge,capsuleEdge(n.xy,n.zw,.154));
    edge=min(edge,capsuleEdge(n.xy,b.xy,.081));
    edge=min(edge,capsuleEdge(n.xy,b.zw,.081));
    edge=min(edge,capsuleEdge(b.xy,a.xy,.058));
    edge=min(edge,capsuleEdge(b.zw,a.zw,.058));
    edge=min(edge,capsuleEdge(n.zw,k.xy,.092));
    edge=min(edge,capsuleEdge(n.zw,k.zw,.092));
    edge=min(edge,capsuleEdge(k.xy,f.xy,.067));
    edge=min(edge,capsuleEdge(k.zw,f.zw,.067));
    if(tyres.x>0.)edge=min(edge,chassis());
    float penumbra=s.w+.55*fwidth(edge);
    float cover=1.-smoothstep(-penumbra,penumbra,edge);
    if(cover<.01||!supported())discard;
    float lit=crossingLight(world,normalize(receiverNormal));
    gl_FragColor=vec4(vec3(1.)-s.xyz*lit*cover,1.);
  }
`;

// Warm near-field headlamp contribution on paving. Project into the
// optical frame after the rolling, steering and pitching transforms.
// Destination-colour blending in the linear target retains paving grain.
const lampVertex=/*glsl*/`
  attribute vec4 emitter,aim,lateral;
  varying vec3 axial;
  varying vec4 footprint;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main(){
    vec2 f=normalize(aim.xz);
    vec2 traceXY=vec2(2.34*position.x,4.56+3.84*position.y);
    vec2 d=vec2(f.y,-f.x)*traceXY.x+f*traceXY.y;
    vec3 ray=vec3(d.x,-emitter.y,d.y);
    axial=vec3(dot(ray,lateral.xyz),dot(ray,cross(aim.xyz,lateral.xyz)),dot(ray,aim.xyz));
    footprint=vec4(traceXY,emitter.y,emitter.w);
    vec2 p=emitter.xz+d;
    vec3 world=(modelMatrix*instanceMatrix*vec4(p.x,.0068,p.y,1.)).xyz;
    vec3 base=instanceMatrix[3].xyz;
    vec2 up=normalize(vec2(-base.x,2560.-base.y));
    float s=dot(world.xy-base.xy,vec2(up.y,-up.x));
    world.xy+=up*(s*s/5120.);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    #include <logdepthbuf_vertex>
  }
`;
const lampFragment=/*glsl*/`
  varying vec3 axial;
  varying vec4 footprint;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main(){
    #include <logdepthbuf_fragment>
    vec2 tangent=axial.xy/max(.01,axial.z);
    vec2 spread=tangent/vec2(.158,.069);
    float mask=exp2(-dot(spread,spread));
    mask*=1.-smoothstep(.08,.143,tangent.y);
    mask*=1.-smoothstep(1.72,2.34,abs(footprint.x));
    mask*=1.-smoothstep(5.55,8.4,footprint.y);
    float r2=dot(axial,axial);
    // Relative to the local ambient on sheltered paving. As the road
    // steepens relative to the lens, incidence contributes the h/r term.
    float gain=211.*mask*footprint.w*footprint.z/(r2*sqrt(r2));
    gl_FragColor=vec4(vec3(1.)+vec3(1.,.755,.488)*gain,1.);
  }
`;

function layer(group,name,limit,uniforms,vertexShader,fragmentShader,attrs,rows=1){
  const geometry=new T.PlaneGeometry(2,2,rows===1?1:2,rows);
  const keys=attrs.map(label=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(label,a);
    return a;
  });
  const mat=new T.ShaderMaterial({
    name,uniforms,vertexShader,fragmentShader,
    side:T.DoubleSide,depthWrite:false,transparent:true,
    blending:T.CustomBlending,blendEquation:T.AddEquation,
    blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
  });
  mat.forceSinglePass=true;
  const mesh=new T.InstancedMesh(geometry,mat,limit);
  mesh.visible=false;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.renderOrder=-7;mesh.name=name;mesh.count=0;
  group.add(mesh);
  const buffers=[mesh.instanceMatrix,...keys];
  function flush(){
    mesh.visible=mesh.count>0;
    if(!mesh.visible)return;
    for(const a of buffers){
      a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);
      a.needsUpdate=true;
    }
  }
  return {keys,mesh,flush,dispose(){mesh.dispose();geometry.dispose();mat.dispose()}};
}

// Apply one dual quaternion directly to its bind pivot. A point on the
// projected skeleton costs two floats in the far shadow instance stream.
export function project(out,o,pose,index,pivot,dx,dz,lift){
  const t=index*8;
  const a=pose[t],b=pose[t+1],c=pose[t+2],w=pose[t+3];
  const i=pose[t+4],j=pose[t+5],k=pose[t+6],r=pose[t+7];
  const u=2/(a*a+b*b+c*c+w*w);
  const x=pivot[0],y=pivot[1]+lift,z=pivot[2];
  const nx=b*z-c*y+w*x+i,ny=c*x-a*z+w*y+j,nz=a*y-b*x+w*z+k;
  const h=y+u*(c*nx-a*nz+w*j-r*b);
  out[o]=x+u*(b*nz-c*ny+w*i-r*a)-dx*h;
  out[o+1]=z+u*(a*ny-b*nx+w*k-r*c)-dz*h;
  return h;
}

const joints=[5,4,3,0,9,17,8,16,11,19,12,20];
const lift=[.041,-.041,.155,0.,-.047,-.047,0.,0.,0.,0.,-.072,-.072];
// Fit a heel and forefoot to the lower 69 mm of each decoded shoe.
// The two centres follow separate joints during heel strike and toe-off.
function shoeProfile(model,side){
  const {position:p,finish}=model.attributes;
  let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity;
  for(let i=0;i<p.count;i++){
    if(finish.getX(i)%16!==5||p.getY(i)>.069||(p.getX(i)>0)!==(side===0))continue;
    left=Math.min(left,p.getX(i));right=Math.max(right,p.getX(i));
    back=Math.min(back,p.getZ(i));front=Math.max(front,p.getZ(i));
  }
  const x=.5*(left+right),r=.5*(right-left);
  return {heel:[x,r*.84,back+r],toe:[x,r*.76,front-r],r};
}
export function contactShadows(group,rig,shadows,limit,survey){
  const close=layer(group,'Quay • soles',limit,shadows.uniforms,closeVertex,closeFragment,
    ['footL','footR','strength','frontL','frontR','kneeL','kneeR','pelvis']);
  const terrain=survey?.quay?.map;
  const uniforms=terrain?{...shadows.uniforms,uDEM:{value:terrain}}:shadows.uniforms;
  const far=layer(group,'Quay • distant shade',limit,uniforms,groundVertex(!!terrain)+farVertex,farFragment,
    ['rangeXZ','heads','spine','hands','elbows','knees','feet','tint','axles'],6);
  const beam=layer(group,'Quay • headlamps',17,{},lampVertex,lampFragment,['emitter','aim','lateral'],8);
  const q=new Float32Array(24);
  const point=new T.Vector3();
  const light=new T.Vector3(),eye=new T.Vector3(),up=new T.Vector3(),right=new T.Vector3();
  const u=rig.uniforms,profiles=new WeakMap();
  let direct=0;
  function storeJoint(index,i,pose,bone,centre,w){
    const h=project(q,0,pose,bone,centre,0,0,0);
    close.keys[index].setXYZW(i,q[0],h,q[1],w);
  }
  function pedestrian(i,model,pose,offset){
    let pair=profiles.get(model);
    if(!pair){
      pair=[shoeProfile(model,0),shoeProfile(model,1)];
      profiles.set(model,pair);
    }
    for(let j=0;j<2;j++){
      const {heel,toe,r}=pair[j],ankle=12+8*j;
      storeJoint(j,i,pose,ankle,heel,.87*r);
      storeJoint(j+3,i,pose,ankle+1,toe,.85*r);
      // Knees carry the per-foot minimum height from the fitted clip.
      storeJoint(j+5,i,pose,ankle-1,model.joints[ankle-1],Math.max(0,pose[offset+4*j+1]));
    }
    storeJoint(7,i,pose,0,model.joints[0],.188);
  }
  function reset(camera){
    close.mesh.count=far.mesh.count=beam.mesh.count=0;
    eye.copy(camera.position);
    light.subVectors(u.uAperture.value,eye).normalize();
    const sky=u.uSkylight.value,flux=u.uFlux.value;
    const cosine=Math.max(0,((R-eye.y)*light.y-eye.x*light.x)/Math.max(1,Math.hypot(eye.x,R-eye.y)));
    const sun=(rig.solar??1)*cosine*(flux.r+flux.g+flux.b)/Math.PI;
    direct=sun/Math.max(.001,sun+sky.r+sky.g+sky.b);
    up.set(0,light.z,-light.y);
    if(up.lengthSq()<.001)up.set(0,1,0);
    up.normalize();
    right.crossVectors(up,light).normalize();
  }
  // The same 14.15 m half-width as the street depth map, with room for
  // the head and moving hands. An offscreen figure can still cast a shadow.
  function keyEdge(mat,d2){
    if(d2>900||u.uDay.value<.01)return Infinity;
    const e=mat.elements;
    const x=e[12]+.9*e[4]-eye.x,y=e[13]+.9*e[5]-eye.y,z=e[14]+.9*e[6]-eye.z;
    return Math.max(Math.abs(up.x*x+up.y*y+up.z*z),Math.abs(right.x*x+right.y*y+right.z*z));
  }
  function headlamp(rider,d){
    if(!(rider.lamps>0.)||d>=34)return;
    const i=beam.mesh.count++;
    beam.mesh.setMatrixAt(i,rider.road);
    const {lampSource:p,lampAxis:f,lampRight:t}=rider;
    beam.keys[0].setXYZW(i,p.x,p.y,p.z,rider.lamps*(1-smooth(19,34,d)));
    beam.keys[1].setXYZW(i,f.x,f.y,f.z,0.);
    beam.keys[2].setXYZW(i,t.x,t.y,t.z,0.);
  }
  function put(mat,d,pose,offset,actor,model,edge,visible,rider=null,coverage=1){
    if(rider){
      mat=rider.road;
      headlamp(rider,d);
    }
    if(visible&&d<59){
      const i=close.mesh.count++;
      close.mesh.setMatrixAt(i,mat);
      const amount=1-smooth(35,59,d);
      if(!rider&&!actor.matrix&&!actor.seat&&!actor.bench&&!actor.service){
        pedestrian(i,model,pose,offset);
        close.keys[2].setXYZW(i,amount,direct,-1,0);
      }else{
        for(let j=0;j<2;j++){
          const k=offset+4*j;
          close.keys[j].setXYZW(i,pose[k],pose[k+1],pose[k+2],pose[k+3]);
        }
        if(rider){
          point.fromArray(pose,offset).applyMatrix4(rider.local);
          close.keys[0].setXYZW(i,point.x,point.y,point.z,0.);
          if(!rider.trike){
            const a=rider.frontPatch,b=rider.rearPatch;
            close.keys[3].setXYZW(i,a.x,a.y,a.z,a.w);
            close.keys[4].setXYZW(i,b.x,b.y,b.z,b.w);
          }
        }
        close.keys[2].setXYZW(i,amount,1-(actor.seat||0),rider?.wheelbase??0,rider?.rest??0);
      }
    }
    // A local floor under a passenger cannot receive a street-length cast.
    if(d<11.9||d>581||actor.matrix||u.uDay.value<.05)return;
    const e=mat.elements;
    const scale=coverage*(rig.solar??1)*smooth(13.35,14.95,edge);
    if(scale<=0)return;
    const sun=u.uAperture.value;
    light.set(sun.x-e[12],sun.y-e[13],sun.z-e[14]).normalize();
    const horiz=light.x*e[0]+light.y*e[1]+light.z*e[2];
    const vert=light.x*e[4]+light.y*e[5]+light.z*e[6];
    const along=light.x*e[8]+light.y*e[9]+light.z*e[10];
    // Transform the solar ray by the inverse of the scaled walking
    // basis. Only the incidence cosine uses a unit-length upward axis.
    const ys=e[4]*e[4]+e[5]*e[5]+e[6]*e[6];
    const cosine=vert/Math.sqrt(ys);
    if(cosine<.09)return;
    const dx=horiz*ys/vert/(e[0]*e[0]+e[1]*e[1]+e[2]*e[2]);
    const dz=along*ys/vert/(e[8]*e[8]+e[9]*e[9]+e[10]*e[10]);
    let x0=10,x1=-10,z0=10,z1=-10;
    for(let k=0;k<joints.length;k++){
      const j=joints[k];
      if(rider){
        if(k>=10)point.fromArray(pose,offset+4*(k-10));
        else{
          const height=project(q,2*k,pose,j,model.joints[j],0,0,lift[k]);
          point.set(q[2*k],height,q[2*k+1]);
        }
        point.applyMatrix4(rider.local);
        q[2*k]=point.x-dx*point.y;
        q[2*k+1]=point.z-dz*point.y;
      }else if(k>=10){
        const index=offset+4*(k-10);
        q[2*k]=pose[index]-dx*pose[index+1];
        q[2*k+1]=pose[index+2]-dz*pose[index+1];
      }else project(q,k*2,pose,j,model.joints[j],dx,dz,lift[k]);
      x0=Math.min(q[2*k],x0);x1=Math.max(q[2*k],x1);
      z0=Math.min(q[2*k+1],z0);z1=Math.max(q[2*k+1],z1);
    }
    const i=far.mesh.count++;
    far.mesh.setMatrixAt(i,mat);
    if(rider){
      far.keys[8].setXYZW(i,rider.wheelbase,dx,dz,rider.steer);
      x0=Math.min(x0,-.52,-.52-1.16*dx);
      x1=Math.max(x1,.52,.52-1.16*dx);
      z0=Math.min(z0,-.52,-.52-1.16*dz);
      z1=Math.max(z1,rider.wheelbase+.42,rider.wheelbase+.42-1.16*dz);
    }else far.keys[8].setXYZW(i,0,dx,dz,0);
    const kind=receiverType(actor,survey);
    // The XYZ transform is affine. Pack the survey address in row four.
    const road=far.mesh.instanceMatrix.array;
    road[16*i+3]=actor.s??0;road[16*i+7]=actor.h??0;road[16*i+11]=kind;
    far.keys[0].setXYZW(i,x0-.265,z0-.265,x1+.265,z1+.265);
    for(let j=0;j<6;j++){
      const k=j*4;
      far.keys[j+1].setXYZW(i,q[k],q[k+1],q[k+2],q[k+3]);
    }
    const sky=u.uSkylight.value,sunlight=u.uFlux.value;
    const ratio=solarRatio(eye,light,e,cosine,kind===1);
    const r=sunlight.r*ratio,g=sunlight.g*ratio,b=sunlight.b*ratio;
    far.keys[7].setXYZW(i,scale*r/(r+sky.r),scale*g/(g+sky.g),scale*b/(b+sky.b),
      Math.min(.098,.013+.00072*d+.0031/cosine));
  }
  return {reset,keyEdge,put,headlamp,flush(){close.flush();far.flush();beam.flush()},dispose(){close.dispose();far.dispose();beam.dispose()}};
}
