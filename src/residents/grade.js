import * as T from 'three';
import {R,Y,clamp} from '../base/space.js';
import {S,HALF,LENGTH,SOUTH,grade} from '../fold/route.js';
import {INBOARD,FRONT,A,B,ramp} from '../harbour/plan.js';
import {relief} from '../land/survey.js';

const rise=new T.Vector3();
const probe=.319;
function tangent(a,left,right){
  // At a kerb or an unsupported edge, use the one-sided derivative
  // on the supported side rather than tipping a foot into the water.
  const high=right-a.h,low=a.h-left;
  const valid=Math.abs(high)<.063,back=Math.abs(low)<.063;
  if(valid&&back)return (high+low)/(probe*2);
  return valid?high/probe:back?low/probe:0;
}

// Rotate the walking frame onto the surface measured under the two feet.
// The body above the hip then compensates for the tilt in the pose palette.
export function gradeRotation(a,q){
  const {s,z,yaw,footing:h}=a;
  if(!h)return q.identity();
  const span=probe/(1-a.h/R);
  const x=tangent(a,h(s-span,z),h(s+span,z));
  const y=tangent(a,h(s,z-probe),h(s,z+probe));
  if(x*x+y*y<1e-8)return q.identity();
  const c=Math.cos(yaw),w=Math.sin(yaw);
  rise.set(w*y-c*x,1,-c*y-w*x).normalize();
  return q.setFromUnitVectors(Y,rise);
}

export function receiverType(actor,survey){
  if(!actor.footing)return 0;
  if(actor.street==='Spindle'&&actor.z<SOUTH+18&&actor.z>=SOUTH-LENGTH-18)return 1;
  if(actor.street==='Reed Line'&&actor.z<SOUTH){
    if(actor.z<=INBOARD)return 2;
    if(actor.z<ramp.d&&actor.s<ramp.b)return 3;
    return 4;
  }
  return survey&&Math.abs(actor.h-survey.height(actor.s,actor.z))<.001?5:0;
}

// The unoccluded direct component includes the grazing highlight of the
// pavement. Near the solar reflection, diffuse alone severely underestimates
// the energy removed from a board by a person walking into the light.
// Estimate the GGX term once per cast, in the actual surface tangent frame.
const direction=new T.Vector3(),normal=new T.Vector3(),half=new T.Vector3();
export function solarRatio(eye,light,e,nl,deck){
  normal.fromArray(e,4).normalize();
  direction.set(eye.x-e[12],eye.y-e[13],eye.z-e[14]).normalize();
  half.addVectors(direction,light).normalize();
  const nv=clamp(normal.dot(direction),.01,1);
  const nh=clamp(normal.dot(half),0,1),lh=clamp(light.dot(half),0,1);
  const a2=(deck?.694:.836)**4;
  const d=a2/(Math.PI*((a2-1)*nh*nh+1)**2);
  const ggx=t=>Math.sqrt(t*t*(1-a2)+a2);
  const v=.5/(nl*ggx(nv)+nv*ggx(nl));
  const f=.04+.96*(1-lh)**5;
  const albedo=deck?.29:.365;
  // The broad reflection of the overcast hemisphere remains in shadow.
  return nl*(albedo/Math.PI+f*v*d)/(albedo+.04+.18*(1-nv)**5);
}

const gl=x=>Number(x).toFixed(8);
const abutment=gl(grade(0)),incline=gl(grade(5)-grade(4));
const crest=gl((grade(100)-grade(61))/39*2);
export function groundVertex(terrain){
  return /*glsl*/`
    ${terrain?relief:''}
    varying vec3 ground;
    varying vec3 receiverNormal;
    // The same two slopes and crown as the surveyed bridge. The 9 mm
    // bearing plate at the southern end is covered by the depth allowance.
    float profile(float t,float x){
      float a=clamp(min(t,${gl(LENGTH)}-t),0.,100.);
      float h;
      if(a<3.)h=${abutment}+${incline}*a*a/6.;
      else if(a<=49.)h=${abutment}+${incline}*(a-1.5);
      else if(a<=61.){
        float b=a-49.;
        h=${gl(grade(49))}+b*(${incline}+(${crest}-${incline})*b/24.);
      }else{
        float d=a-61.;
        h=${gl(grade(61))}+d*${crest}*(1.-d/78.);
      }
      float q=x/${gl(HALF)};
      return h-.011*q*q*smoothstep(0.,3.,a);
    }
    void drape(inout vec3 wp,inout vec2 uv,vec2 sun){
      // The drape uses only the XYZ rows of the affine transform.
      // Store the survey address in the spare row to fit 16 attributes.
      vec3 road=vec3(instanceMatrix[0].w,instanceMatrix[1].w,instanceMatrix[2].w);
      vec3 base=instanceMatrix[3].xyz;
      vec2 up=normalize(vec2(-base.x,2560.-base.y));
      receiverNormal=normalize(instanceMatrix[1].xyz);
      vec2 off=wp.xy-base.xy;
      float along=dot(off,vec2(up.y,-up.x));
      float radius=2560.-road.y-dot(off,up);
      float s=road.x+along*(2560./radius);
      ground=vec3(s,wp.z,road.z);
      if(road.z==0.)return;
      float height=road.y+dot(off,up)-.5*along*along/radius;
      float target=height;
      float allowance=.0053;
      if(road.z==1.){
        float t=${gl(SOUTH)}-wp.z;
        target=.0053+profile(t,s-${gl(S)});
        ${terrain?`// Match the tapered transition from flags to surveyed soil.
        if(t>211.5){
          vec2 toe=vec2(${gl(S)}+clamp(s-${gl(S)},-2.,2.),-350.);
          target=.0053+(t>218.?highPoint(ground.xy):
            mix(${abutment},highPoint(toe)+.0035,smoothstep(211.5,218.,t)));
        }`:''}
        allowance=.013;
      }
      ${terrain?`if(road.z==5.){
        target=.0053+highPoint(ground.xy);
        allowance=.017;
      }`:''}
      vec3 lift=vec3(up,0.)*(target-height);
      // Project each draped point back into the ray coordinates used
      // by the joints, so bending the ground never bends a solar ray.
      mat3 basis=mat3(instanceMatrix);
      vec3 delta=lift*basis;
      delta.x/=dot(basis[0],basis[0]);
      delta.y/=dot(basis[1],basis[1]);
      delta.z/=dot(basis[2],basis[2]);
      uv+=delta.xz-sun*delta.y;
      wp+=lift+vec3(up,0.)*(allowance-.0053);
    }
  `;
}
export const clipReceiver=/*glsl*/`
  varying vec3 ground;
  varying vec3 receiverNormal;
  bool supported(){
    float s=ground.x,z=ground.y,kind=floor(ground.z+.5);
    if(kind==1.&&z<${gl(SOUTH)}&&z>${gl(SOUTH-LENGTH)})return abs(s-${gl(S)})<=${gl(HALF)};
    if(kind==2.)return s>=${gl(A)}&&s<=${gl(B)}&&z>=${gl(FRONT)}&&z<=${gl(INBOARD)};
    if(kind==3.)return s>=${gl(ramp.f)}&&s<=${gl(ramp.b)}&&z>=${gl(ramp.c)}&&z<=${gl(ramp.d)};
    if(kind==4.)return z>=${gl(SOUTH)}||(s>=${gl(ramp.b)}&&s<=${gl(ramp.e)}&&z>=${gl(ramp.c)});
    return true;
  }
`;
