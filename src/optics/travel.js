import {Matrix3,Vector3,Vector4} from 'three';
import {tangentAt,toXYZ,upAt} from '../base/space.js';

// Stabilize the lens against free look. The sweep comes from the
// bicycle's velocity throughout one exposure.
export function travelExposure(){
  const road=new Vector4(),sweep=new Vector4(0,0,0,0);
  const view=new Matrix3(),up=new Vector3(),forward=new Vector3();
  const contact=new Vector3(),normal=new Vector3(),travel=new Vector3();
  function update(camera,cycling,day){
    const b=cycling?.bikes.active;
    sweep.w=0;
    if(!b?.riding||cycling.settings.reduce||cycling.ui.busy||!(b.speed>.15&&b.distance>0))return;
    const {p,yaw,speed,grounded,groundPitch:grade}=b;
    const slope=grounded?grade:b.launchPitch;
    view.setFromMatrix4(camera.matrixWorldInverse);
    upAt(p.x,up).applyMatrix3(view);
    tangentAt(p.x,forward).multiplyScalar(-Math.sin(yaw));
    forward.z=-Math.cos(yaw);
    forward.applyMatrix3(view);
    toXYZ(p.x,b.groundY,p.z,contact).applyMatrix4(camera.matrixWorldInverse);
    normal.copy(up).multiplyScalar(Math.cos(grade)).addScaledVector(forward,-Math.sin(grade));

    // With axial depth z, the height above the local road is
    // dot(road.xyz, vec3(uv-.5,1))*z + road.w. Derive that expression
    // from the restored (unjittered) lens, including a shifted sensor.
    const m=camera.projectionMatrix.elements;
    const x=normal.x/m[0],y=normal.y/m[5];
    road.set(2*x,2*y,m[8]*x+m[9]*y-normal.z,-normal.dot(contact));
    // Match the spinning spoke exposure in riding/shutter.js. Carry the
    // local vector across a hop, independently of the frame's pitch.
    const shutterHz=55+175*day;
    travel.copy(forward).multiplyScalar(speed*Math.cos(slope))
      .addScaledVector(up,grounded?speed*Math.sin(slope):b.vy).divideScalar(shutterHz);
    sweep.set(.5*(m[0]*travel.x+m[8]*travel.z),
              .5*(m[5]*travel.y+m[9]*travel.z),travel.z,b.mountBlend);
  }
  return {update,u:{uRoadPlane:{value:road},uTravel:{value:sweep}}};
}

// The resolved film already stores linear axial depth alongside radiance.
// Integrate after temporal reprojection so stopping leaves no blurred history.
export const travelGLSL=/*glsl*/`
  uniform vec4 uRoadPlane,uTravel;
  vec3 roadLight(vec2 uv){
    vec4 centre=textureLod(uResolved,uv,0.);
    float z=centre.a;
    if(uTravel.w<=0.||z<.95||z>12.)return centre.rgb;
    vec2 p=uv-.5;
    float slope=dot(uRoadPlane.xy,p)+uRoadPlane.z;
    float height=abs(z*slope+uRoadPlane.w);
    if(height>.14)return centre.rgb;
    vec2 motion=(uTravel.xy+p*uTravel.z)/z;
    vec2 size=vec2(textureSize(uResolved,0));
    vec2 px=motion*size;
    float span=dot(px,px);
    if(span<=1.)return centre.rgb;

    // Five symmetric intervals. Cap the angular spread near 0.37 degrees
    // on small screens and keep taps within 1.4 pixels on dense displays.
    float limit=clamp(.00325*size.y/uLens.y,3.,7.);
    vec2 stepUV=.2*motion*inversesqrt(1.+span/(limit*limit));
    float rise=dot(uRoadPlane.xy,stepUV);
    vec3 sum=vec3(0.);
    for(int i=1;i<=2;i++){
      vec2 offset=stepUV*float(i);
      vec4 a=textureLod(uResolved,uv-offset,0.);
      vec4 b=textureLod(uResolved,uv+offset,0.);
      // Stop at a wheel, foot or kerb. Reject both taps together so a
      // partially open shutter cannot move the apparent edge.
      vec2 delta=vec2(a.a,b.a)*(slope+vec2(-1.,1.)*rise*float(i))-z*slope;
      float edge=max(abs(delta.x),abs(delta.y));
      float weight=1.-smoothstep(.004+.0007*z,.018+.001*z,edge);
      sum+=weight*(a.rgb+b.rgb-2.*centre.rgb);
    }
    float open=uTravel.w*smoothstep(1.,6.,span)*(1.-smoothstep(.046,.14,height))
      *(1.-smoothstep(6.,12.,z));
    return centre.rgb+.2*open*sum;
  }
`;
