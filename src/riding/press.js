import {Matrix4,Quaternion,Vector3} from 'three';
import {smooth} from '../base/space.js';
import {paddle,radii,spindle} from './bell.js';

// Local grip frame in millimetres, before the bars steer. Keep contact
// and the reflection in the same frame as the hand on the swept tube.
const x=new Vector3(-89,20,99).normalize(),z=new Vector3(-99,0,-89).normalize();
const y=new Vector3().crossVectors(z,x);
const basis=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
const grip=new Vector3(-218,1083,223);
const pivot=spindle.clone().multiplyScalar(1000);
const pad=new Vector3(...paddle).multiplyScalar(1000);
const size=new Vector3(...radii).multiplyScalar(1000);
const vertical=new Vector3(0,1,0);
export function onBars(p){
  return p.applyQuaternion(basis).add(grip).multiplyScalar(.001);
}

// The original oval is built from ten meridians and six latitude bands.
// Its supporting planes sit inside the mathematical ellipsoid. Blend
// adjacent planes over one skin sample to avoid a crease on a facet edge.
const a=Math.PI/10,b=Math.PI/12;
const ca=Math.cos(a),sa=Math.sin(a),ca3=Math.cos(3*a),sa3=Math.sin(3*a);
const cb=Math.cos(b),sb=Math.sin(b);
function envelope(a,b){
  const k=.102,h=Math.max(0,k-Math.abs(a-b));
  return Math.max(a,b)+h*h/(4*k);
}

export function padContact(){
  const center=new Vector3(),turn=new Quaternion(),toButton=new Quaternion(),v=new Vector3();
  return {
    align(angle){
      turn.setFromAxisAngle(vertical,angle);
      center.subVectors(pad,pivot).applyQuaternion(turn).add(pivot).sub(grip);
      center.applyQuaternion(toButton.copy(basis).invert());
      toButton.copy(turn).invert().multiply(basis);
    },
    compress(point){
      v.subVectors(point,center);
      if(v.lengthSq()>200)return;
      v.applyQuaternion(toButton).divide(size);
      const x=Math.abs(v.x),y=Math.abs(v.y),z=Math.abs(v.z);
      const left=x*ca+z*sa,mid=x*ca3+z*sa3;
      const ridge=1-smooth(0,.17,Math.abs(Math.max(z,left)-mid));
      const r=(Math.max(left,mid,z)-.016*ridge)/ca;
      // The skin bridges across the equatorial ridge between two
      // vertex rows. Reserve half a sampling interval for that chord.
      const h=y*smooth(0,.34,y);
      const top=r*cb+h*sb,side=(r+y)*Math.SQRT1_2;
      const edge=1-smooth(.0,.10,Math.abs(top-side));
      const d=(Math.max(top,side,r*sb+y*cb)-.013*edge)/cb;
      if(d<1.12&&d>0)point.lerp(center,1-envelope(1.011,d)/d);
    }
  };
}
