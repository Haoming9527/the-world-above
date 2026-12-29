// The projection matrix sets the image distance, including any change of
// framing in a close inspection. Preserve that perspective at finite focus.
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const radians=Math.PI/180;
function smooth(x) {const t=clamp(x,0,1);return t*t*(3-2*t)}

export function prescription(camera,focus,height,tier){
  const options=focus?.optics;
  if(!focus||focus.ocular||!tier||options===false||options?.enabled===false)return null;
  const point=options?.point??focus.target;
  const amount=clamp(focus.amount??1,0,1);
  if(amount<=.03)return null;
  const {x:cx,y:cy,z:cz}=camera.position;
  const p=typeof point==='function'?point():point;
  const d0=options?.distance;
  const path=p&&focus.eye?focus.eye.distanceTo(p):0;
  const nominal=d0??path;
  if(!options?.enabled&&!d0&&!options?.fStop&&!options?.point&&(nominal>2.05||focus.turn>.7))return null;
  const m=camera.matrixWorld.elements;
  // A measured distance specifies the final target along the inspection
  // axis. Reproject that same point while approaching, panning and leaving.
  const correction=d0&&path?1.-d0/path:0;
  const origin=focus.eye??p;
  const x=p?p.x+(origin.x-p.x)*correction:0;
  const y=p?p.y+(origin.y-p.y)*correction:0;
  const z=p?p.z+(origin.z-p.z)*correction:0;
  const distance=p?((cx-x)*m[8]+(cy-y)*m[9]+(cz-z)*m[10]):d0;
  if(!Number.isFinite(distance)||distance<camera.near)return null;
  const gate=camera.getFilmHeight(),plane=gate*.5*camera.projectionMatrix.elements[5];
  // Inspection zoom is a crop. A cropped image enlarges the existing
  // pupil image exactly once. The physical aperture stays put.
  const base=Math.max(focus.vertical??camera.fov,
    2*Math.atan(Math.tan((focus.horizontal??0)*.5*radians)/camera.aspect)/radians);
  const zoomed=clamp(base/(focus.zoom||1),1.82,106);
  const angle=camera.fov+smooth(amount)*(clamp(base,1.82,106)-zoomed);
  const image=gate*.5/Math.tan(angle*.5*radians);
  const f=image/(1.+image/(distance*1000));
  const plan=nominal||distance;
  const extension=gate*.5/Math.tan(clamp(base,1.82,106)*.5*radians);
  const focal=extension/(1.+extension/(plan*1000));
  // A macro subject needs a smaller entrance pupil to hold detail across
  // several millimetres of petal depth. Lock this choice to the intended pose.
  const number=clamp(options?.fStop??Math.max(6.3,extension*focal/(gate*plan*42)),1.4,22);
  const pupil=f/number;
  const factor=.0005*height*plane*pupil/gate*smooth((amount-.03)/.89);
  const maxRadius=clamp([0,.044,.112,.126][tier]*height,8,[0,36,96,144][tier]);
  return {distance,gate,focalLength:f,pupil,fStop:number,factor,maxRadius};
}

export function circleRadius(lens,metres){
  return lens.factor*(1/lens.distance-1/metres);
}
