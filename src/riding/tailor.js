// The street population is viewed at a distance. Prepare a single seated
// derivative when the visitor first mounts. Preserve the public mesh,
// palette, skin weights and hand textures used by everyone else.
import {BufferAttribute,Quaternion,Vector3} from 'three';
import {clamp,smooth} from '../base/space.js';
import {fitThumb} from './thumb.js';

const pi=Math.PI;
const cache=new WeakMap(),inProgress=new WeakMap();

// Cubic midpoint from the two tangent planes. A rounded jacket cuff and
// an 8 mm fingertip should still have a curved silhouette at arm's length.
function* refine(model,attrs,selected){
  const src=model.indices[0].array;
  const {position,normal,ids,blend,finish,uv,lids}=attrs;
  const p=new Vector3(),q=new Vector3(),d=new Vector3(),m=new Vector3(),n=new Vector3();
  let count=model.count;
  const weights=new Float32Array(22),edges=new Map();
  function halfway(a,b){
    const key=Math.min(a,b)*65536+Math.max(a,b);
    if(edges.has(key))return edges.get(key);
    const i=count++;
    edges.set(key,i);
    p.fromBufferAttribute(position,a);q.fromBufferAttribute(position,b);
    d.subVectors(q,p);
    m.fromBufferAttribute(normal,a);n.fromBufferAttribute(normal,b);
    p.lerp(q,.5);
    if(m.dot(n)>.29)p.addScaledVector(m,-.125*m.dot(d)).addScaledVector(n,.125*n.dot(d));
    p.toArray(position.array,3*i);
    n.add(m).normalize();normal.setXYZ(i,n.x,n.y,n.z);
    for(const attr of [uv,lids])for(let k=0;k<attr.itemSize;k++)
      attr.setComponent(i,k,.5*(attr.getComponent(a,k)+attr.getComponent(b,k)));
    finish.setXY(i,finish.getX(a),Math.round((finish.getY(a)+finish.getY(b))*.5));
    weights.fill(0);
    for(const j of [a,b])for(let k=0;k<4;k++){
      const w=blend.getComponent(j,k);
      if(w>0)weights[ids.getComponent(j,k)]+=w;
    }
    let rest=255;
    for(let k=0;k<4&&rest>0;k++){
      let best=0;
      for(let j=1;j<22;j++)if(weights[j]>weights[best])best=j;
      ids.setComponent(i,k,best);
      const w=k===3||!weights[best]?rest:Math.min(rest,Math.round(127.5*weights[best]));
      blend.array[i*4+k]=w;
      rest-=w;weights[best]=0;
    }
    return i;
  }
  // Cloth is initially cut to the length in the flat sleeve chart.
  // It is independent of the precision of the resident normal array.
  const cuff=new Vector3(...model.joints[9]);
  const length=cuff.clone().sub(new Vector3(...model.joints[8])).normalize();
  function span(a,b){
    p.fromBufferAttribute(lids,a);
    q.fromBufferAttribute(lids,b);
    const x=Math.abs(p.x+q.x)*.5,y=(p.y+q.y)*.5;
    // Bias sampling to the outer elbow and rolled cuff, where the
    // short radius of a gather makes a long chord break the outline.
    const elbow=smooth(1.25,1.315,y)*(1-smooth(1.341,1.373,y))*smooth(.235,.25,x)*(1-smooth(.324,.36,x))*(1-smooth(.23,.30,p.z+q.z));
    // A gather bends more sharply along the sleeve than around it.
    // Bisect chords crossing a gather before cutting along its rim.
    const side=p.x>0?1:-1;
    const t=(x-cuff.x)*length.x+(y-cuff.y)*length.y+(.5*(p.z+q.z)-cuff.z)*length.z;
    const wrist=smooth(-.14,-.087,t)*(1-smooth(-.037,-.008,t));
    const axial=(p.x-q.x)*length.x*side+(p.y-q.y)*length.y+(p.z-q.z)*length.z;
    return p.distanceToSquared(q)*(.667+1.775*elbow+.47*wrist)+1.95*wrist*axial*axial;
  }
  const edgeKey=(a,b)=>Math.min(a,b)*65536+Math.max(a,b);
  function* split(faces,mask,spacing=0){
    const cuts=new Set();
    if(spacing){
      for(let j=0;j<faces.length;j+=3){
        if(j%24576===0)yield;
        for(let k=0;k<3;k++){
          const a=faces[j+k],b=faces[j+(k+1)%3];
          if(!mask[a]||!mask[b])continue;
          if(finish.getX(a)===3&&span(a,b)<=spacing*spacing)continue;
          if(finish.getX(a)===13&&position.getX(a)<-.485&&position.getX(b)<-.485){
            p.fromBufferAttribute(position,a);q.fromBufferAttribute(position,b);
            if(p.distanceToSquared(q)<.0035**2)continue;
          }
          cuts.add(edgeKey(a,b));
        }
      }
      // Never subdivide only one side of a shared seam to make it fit.
      if(!cuts.size||count+cuts.size>=65536)return faces;
    }
    const dst=[];
    edges.clear();
    function two(a,b,c,ab,bc){
      if(finish.getX(a)===3&&span(a,bc)<span(ab,c))dst.push(a,ab,bc,a,bc,c);
      else dst.push(a,ab,c,ab,bc,c);
      dst.push(ab,b,bc);
    }
    function pick(a,b){
      if(!mask[a]||!mask[b])return 0;
      if(!spacing||cuts.has(edgeKey(a,b)))return halfway(a,b);
      return 0;
    }
    for(let i=0;i<faces.length;i+=3){
      if(i%24576===0)yield;
      const a=faces[i],b=faces[i+1],c=faces[i+2];
      if(mask[a]+mask[b]+mask[c]<2){dst.push(a,b,c);continue}
      const ab=pick(a,b),bc=pick(b,c),ca=pick(c,a);
      if(ab&&bc&&ca)dst.push(a,ab,ca,b,bc,ab,c,ca,bc,ab,bc,ca);
      else if(ab&&bc)two(a,b,c,ab,bc);
      else if(bc&&ca)two(b,c,a,bc,ca);
      else if(ca&&ab)two(c,a,b,ca,ab);
      else if(ab)dst.push(a,ab,c,ab,b,c);
      else if(bc)dst.push(b,bc,a,bc,c,a);
      else if(ca)dst.push(c,ca,b,ca,a,b);
      else dst.push(a,b,c);
    }
    return dst;
  }
  // The inner hand and the cuff can occupy hundreds of pixels in the
  // first-person view. Split their boundary edges on both sides, so the
  // smoothing pass cannot open a crack where the sampling rate changes.
  const first=yield* split(src,selected);
  const detail=new Uint8Array(65536);
  for(let i=0;i<count;i++){
    const b=ids.getX(i),part=finish.getX(i);
    const x=position.getX(i);
    const elbow=(b===7||b===15)&&lids.getY(i)<1.372;
    // The extended index finger spans the brake lever. Subdivide
    // before straightening its short chords around the knuckle.
    const brake=x<-.495&&position.getZ(i)>.302&&position.getY(i)<1.062;
    if((part===3&&(b===8||b===9||b===16||b===17||elbow))||
       (part===4&&Math.abs(position.getY(i)-model.joints[11][1])<.046&&position.getZ(i)>.025)||
       (part===13&&(x<0?-x<.485||brake:x<.495)))detail[i]=1;
  }
  let dst=yield* split(first,detail,.0083);
  yield;
  // Projected silhouette errors are largest near the elbow. Bisect
  // just the long cloth edges, including the corresponding UV splits.
  // The straight midpoint chart survives both curved subdivision passes
  // so the compact-normal mesh uses the exact same topology.
  for(let i=0;i<count;i++){
    const b=ids.getX(i);
    detail[i]=finish.getX(i)===3&&(b>=7&&b<=9||b>=15&&b<=17)&&
      Math.abs(lids.getX(i))>.232&&lids.getY(i)<1.372;
  }
  dst=yield* split(dst,detail,.0091);
  for(const [key,a] of Object.entries(attrs))
    attrs[key]=new BufferAttribute(a.array.subarray(0,count*a.itemSize),a.itemSize,a.normalized);
  return new BufferAttribute(new Uint16Array(dst),1);
}

// Uncurl the index finger over the end of the lever. The two positions
// follow the released and braking arcs, in the angled grip's cross-section.
function indexFinger(x,y,z,press,side){
  if(z<-.011||x>.043)return [0,0];
  let a=Math.atan2(z,y);
  if(a<0&&y<0)a+=2*pi;
  const w=(1-smooth(.037,.044,x))*smooth(.24,.94,a)*(1-smooth(3.38,3.85,a));
  if(!w)return [0,0];
  const t=a/pi,u=1-t,radial=Math.hypot(y,z)-(.024+.006*smooth(1.5,3.1,a));
  const cy=.024*u*u*u+.078*u*u*t+(.066+.008*side-.027*press)*u*t*t-(.013+.001*press)*t*t*t;
  // The left hand rests nearer the pivot on the swept brake lever.
  const travel=side>0?.01334:.014;
  const cz=.086*u*u*t+(.204-.031*press)*u*t*t+(.082+.001*side-travel*press)*t*t*t;
  const theta=1.337*t*t;
  return [(cy+radial*Math.cos(theta)-y)*w,(cz+radial*Math.sin(theta)-z)*w];
}

function* gloves({joints,ride,motion},m,index){
  const {position,normal,ids,blend,lids,finish}=m;
  let thumbMotion;
  const p=new Vector3(),n=new Vector3(),h=new Vector3(),delta=new Vector3();
  const [at]=ride.motion.cycle;
  for(const side of [-1,1]){
    const joint=side===1?9:17,start=at*(joints.length+1)*8+8*joint;
    const r=new Quaternion().fromArray(motion,start).normalize(),inv=r.clone().invert();
    const t=new Quaternion().fromArray(motion,start+4).multiply(inv);
    const origin=new Vector3(side*.218,1.083,.86-.223).sub(new Vector3(t.x,t.y,t.z).multiplyScalar(2));
    const lateral=new Vector3(side*.089,.020,-.099).normalize();
    const along=new Vector3(side*.099,0,.089).normalize();
    const vertical=along.clone().cross(lateral).multiplyScalar(side);
    const across=lateral.clone().applyQuaternion(inv);
    const forward=along.clone().applyQuaternion(inv);
    const up=vertical.clone().applyQuaternion(inv);
    // The left thumb rests on the inside edge of the grip, ready to
    // reach the bell. The right opposes the middle and ring fingers.
    const root=new Vector3(.047,-.008,-.055);
    const thumbAxis=new Vector3(.045,-.036,-.021).sub(root).normalize();
    const pad=side>0?new Vector3(-.032,.008,.032):new Vector3(.004,-.015,.043);
    const shift=side>0?new Vector3(-.008,.006,.004):new Vector3(.002,.0034,.009);
    const curl=new Quaternion().setFromUnitVectors(thumbAxis,pad.normalize());
    const rest=new Quaternion(),tip=new Vector3();
    for(let i=0;i<position.count;i++){
      if(i%4096===0)yield;
      if(finish.getX(i)!==13||Math.sign(position.getX(i))!==side)continue;
      p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
      h.copy(p).applyQuaternion(r).sub(origin);
      const x=h.dot(lateral),y=h.dot(vertical),z=h.dot(along);
      // Leather and string over the back, open at the distal phalanges.
      lids.setXYZ(i,1000*(x+.44*z)-74,1000*z+side*4,1000*y+side*256);
      const [dy,dz]=indexFinger(x,y,z,0,side),[by,bz]=indexFinger(x,y,z,1,side);
      delta.copy(vertical).multiplyScalar(dy).addScaledVector(along,dz).applyQuaternion(inv);
      p.add(delta);
      if(dz>0){
        const angle=.96*smooth(.008,.068,dz);
        n.applyAxisAngle(across,-side*angle);
      }
      if(blend.getX(i)>.9999){
        delta.copy(vertical).multiplyScalar(by-dy).addScaledVector(along,bz-dz).applyQuaternion(inv);
        // Three unused index bytes on a rigidly weighted fingertip.
        for(let k=0;k<3;k++)ids.setComponent(i,k+1,clamp(Math.round(128+6000*delta.getComponent(k)),0,255));
      }
      // Curved midpoints and the skin between two curled phalanges must
      // seat on the leather just like the original survey samples.
      const radius=Math.hypot(y,z),contact=.01562+.002*x/.1348;
      if(radius<contact&&x>=0&&x<.1348){
        delta.copy(vertical).multiplyScalar(y).addScaledVector(along,z).applyQuaternion(inv);
        p.addScaledVector(delta,contact/radius-1);
      }
      const thumb=(1-smooth(.473,.483,Math.abs(position.getX(i))))*(1-smooth(-.024,.013,y))
        *(1-smooth(-.018,-.006,z))*(1-smooth(.057,.071,x))*smooth(-.075,-.047,z);
      if(thumb){
        rest.identity().slerp(curl,thumb);
        tip.set(x,y,z).sub(root).applyQuaternion(rest).add(root).addScaledVector(shift,thumb);
        const r=Math.hypot(tip.y,tip.z);
        const collar=.00223*(1-smooth(.012,.016,tip.x));
        const seat=Math.max(1,(.01565+.002*tip.x/.1348+collar)/r);
        p.addScaledVector(across,tip.x-x).addScaledVector(up,seat*tip.y-y)
          .addScaledVector(forward,seat*tip.z-z);
        tip.set(n.dot(across),n.dot(up),n.dot(forward)).applyQuaternion(rest);
        n.copy(across).multiplyScalar(tip.x).addScaledVector(up,tip.y).addScaledVector(forward,tip.z);
        finish.setY(i,Math.round(finish.getY(i)*(1-.28*thumb*(1-smooth(.016,.033,r)))));
      }
      // Give the loaded hand a flatter palm. The index pads stay seated
      // on their levers while the wrists extend at different angles.
      const palm=smooth(.029,.071,x)*(1-smooth(.116,.145,x))*smooth(-.012,.017,y);
      const turn=(side>0?.124:-.081)*palm*smooth(-.088,-.046,z);
      if(turn){
        const c=Math.cos(turn),s=Math.sin(turn);
        p.addScaledVector(up,(c-1)*y-s*z).addScaledVector(forward,(c-1)*z+s*y);
        n.applyAxisAngle(across,side*turn);
      }
      // Rounded knuckles stretch the crochet while it gathers between
      // the fingers. The dominant hand holds slightly farther forward.
      const knuckles=smooth(.012,.031,y)*smooth(-.089,-.063,z)*(1-smooth(.019,.036,z));
      if(knuckles){
        let lift=0,sx=0,sz=0;
        for(let k=0;k<4;k++){
          // The middle metacarpal sits farther forward than the
          // little one. The leather spans the hollows between them.
          const a=(x-.035-k*.0225-.003*side+.31*z)/.0086;
          const b=(z+.037+.002*k*k-.002*side)/.018;
          const bulge=(.0051-.00021*k*k)*Math.exp(-a*a-b*b);
          lift+=bulge;sx+=2*bulge*a/.0086;sz+=2*bulge*(b/.018+.31*a/.0086);
          // Low ridges continue over each flexed finger toward the
          // brake lever. Leave the palm side of the grip untouched.
          const c=(x-.035-k*.0225-.002*side+.16*z)/.0078;
          const d=(z-.001+.002*k)/.015;
          const tendon=(.0029-.00015*k)*Math.exp(-c*c-d*d);
          lift+=tendon;sx+=2*tendon*c/.0078;sz+=2*tendon*(d/.015+.16*c/.0078);
        }
        p.addScaledVector(up,(lift-.0012)*knuckles);
        n.addScaledVector(across,sx*knuckles).addScaledVector(forward,sz*knuckles).normalize();
        finish.setY(i,clamp(Math.round(finish.getY(i)*(1+63*(lift-.0014)*knuckles)),0,255));
      }
      // The cut thumb sits tighter than the padded heel. Pare the
      // leather to a thin turned edge at the joint, leaving the exposed
      // pad (and its contact with the striker) in its measured position.
      const bound=smooth(-.073,-.058,z)*(1-smooth(-.049,-.041,z))*
        (1-smooth(-.011,.006,y))*(1-smooth(.051,.066,x));
      if(bound){
        const t=(z+.054+.24*(y+.028))/.0066;
        const neck=.00145*Math.exp(-t*t)*bound;
        const dip=.0011*bound+neck;
        p.addScaledVector(n,-dip);
        const slope=-2*t*neck/.0066;
        delta.set(0,.24*slope,slope);
        if(thumb)delta.applyQuaternion(rest);
        n.addScaledVector(across,delta.x).addScaledVector(up,delta.y)
          .addScaledVector(forward,delta.z).normalize();
      }
      // The web is hollow between the index metacarpal and the thumb.
      // Take in the pattern along that hollow and over the short flexor
      // crease. Keep the gripping surfaces and distal joint unchanged.
      const web=smooth(-.021,.004,y)*(1-smooth(.034,.061,y))*
        smooth(-.102,-.079,z)*(1-smooth(-.06,-.033,z));
      if(web){
        const a=(x-.059-.29*y)/.016,b=(z+.071+.17*y)/.021;
        const c=(y-.007+.35*(x-.052))/.0045;
        const hollow=.0056*web*Math.exp(-a*a-b*b),fold=.00084*web*Math.exp(-a*a-c*c);
        p.addScaledVector(n,-hollow-fold);
        n.addScaledVector(across,-2*(a*(hollow+fold)/.016+.35*c*fold/.0045))
          .addScaledVector(up,-2*(c*fold/.0045-.29*a*(hollow+fold)/.016+.17*b*hollow/.021))
          .addScaledVector(forward,-2*b*hollow/.021).normalize();
        finish.setY(i,Math.round(finish.getY(i)*(1-14*hollow-61*fold)));
      }
      // Roll the binding over the heel of the hand, then cinch the
      // leather beneath the sleeve. The exposed edge is padded but the
      // material returning under the cuff lies flat on the wrist.
      const heel=smooth(-.014,.04,y)*smooth(-.061,-.088,z);
      if(heel){
        const tuck=smooth(.083,.111,-z-.17*(x-.09));
        const seam=(z+.16*y+.12*(x-.074)+.068-1.6*(x-.074)**2)/.0044;
        const lip=.00088*Math.exp(-seam*seam);
        const ridge=(lip-(side<0?.0064:.0048)*tuck)*heel;
        p.addScaledVector(n,ridge);
        n.addScaledVector(forward,heel*2*seam*lip/.0044).normalize();
        finish.setY(i,Math.round(finish.getY(i)*(1-.22*heel*tuck)));
      }
      // The rolled edge of the opening stands proud of the thin
      // crochet. The leather turns in against the back of the hand.
      if(y>.034&&x>.065&&x<.123&&z>-.097&&z<-.039){
        const a=x-.094,b=z+.070+.135*a+11*a*a;
        const d=Math.hypot(.58*a,b),s=(d-.0091)/.0029;
        const roll=.00074*Math.exp(-s*s);
        const t=clamp((d-.0039)/.0053,0,1);
        const open=1-t*t*(3-2*t);
        const gradient=(2*s*roll/.0029-2.46*t*(1-t))/Math.max(.0001,d);
        p.addScaledVector(n,roll-.00217*open);
        n.addScaledVector(across,gradient*(.3364*a+b*(.135+22*a)))
          .addScaledVector(forward,gradient*b).normalize();
      }
      // Thinner loosely knitted cotton sits flush over the knuckles.
      // The hide is doubled at the heel but thinned around the thumb.
      const thickness=smooth(.018,.033,radius)*smooth(-.017,.005,y);
      const knit=smooth(.02,.046,y)*smooth(-.087,-.059,z);
      p.addScaledVector(n,(.00114+.00036*heel-.00053*knit)*thickness);
      p.toArray(position.array,i*3);normal.setXYZ(i,n.x,n.y,n.z);
    }
    if(side===1)thumbMotion=yield* fitThumb(m,index,origin,inv,across,up,forward);
  }
  return thumbMotion;
}

// A small amount of ease above the fastened cuff collects in a few
// tapering diagonal folds. Project onto the perimeter of the sleeve
// before cutting the seam, so every dart is continuous underneath.
function shirring(t,angle,side){
  const a=Math.sin(angle),b=Math.cos(angle),x=t*1000;
  function dart(centre,size,peak){
    const z=(x-centre)/size;
    // The cloth turns sharply into the valley and rolls out more
    // slowly across the high side. Bias cuts are not corrugations.
    return peak*(Math.exp(-z*z)-.9*Math.exp(-1.56*(z+1.21)**2));
  }
  const inner=.53+.47*Math.sin(angle-.54*side);
  const outer=.5+.5*Math.cos(angle+.66*side);
  // Echoes of the elbow bend die away along the outer, stretched edge
  // of the arm. The inside stacks on itself at the bent joint.
  const elbow=.5+.5*Math.cos(angle-.38*side);
  // The brake-hand cuff sits higher. A short fold piles against its
  // inside edge, disappearing where the button holds the fabric taut.
  const brake=side===-1?Math.pow(.5+.5*Math.cos(angle+1.64),4):0;
  return .001*smooth(-.333,-.258,t)*(1-smooth(-.054,-.032,t))*(
    brake*(dart(-63+14*b-5*a,10,4.52)+dart(-89-18*b,11,2.81))+
    dart(-56-12*a+4*b,10.3,3.68*outer)+
    dart(-82+25*a-6*b+5*side,11.7,1.21+3.65*inner)+
    dart(-99-13*a+16*b,10.2,3.93*outer)+
    dart(-138-34*a+4*b*side,12,5.25*(1-inner))+
    dart(-174+23*a+16*b,13,1.53+3.57*inner)+
    dart(-207-38*a*side+12*b,12,4.82*elbow)+
    dart(-220+27*a*side-11*b,9,4.64*(1.-inner)*elbow)+
    dart(-251-31*a*side+19*b,13,1.6+3.97*elbow)+
    dart(-275+9*b+21*a,10,4.99*outer));
}

// Tension at the shoulder blades, folds radiating out from each armpit
// and gathered cloth just above the wrist. Give the two cuffs unequal
// setbacks. A pale transverse pick marks where each cuff was turned up.
function* jacket(model,attrs){
  const {position,normal,finish,ids,lids}=attrs;
  const p=new Vector3(),n=new Vector3(),u=new Vector3(),d=new Vector3();
  for(const side of [1,-1]){
    const wrist=new Vector3(...model.joints[side===1?9:17]);
    const elbow=new Vector3(...model.joints[side===1?8:16]);
    const axis=wrist.clone().sub(elbow).normalize();
    const humerus=elbow.clone().sub(new Vector3(...model.joints[side===1?7:15])).normalize();
    const centre=axis.clone().add(humerus).normalize(),radial=new Vector3();
    const lateral=axis.clone().cross(new Vector3(0,1,0)).normalize();
    const inner=axis.clone().cross(lateral),displace=new Vector3();
    for(let i=0;i<position.count;i++){
      if(i%4096===0)yield;
      if(finish.getX(i)!==3||Math.sign(position.getX(i))!==side)continue;
      p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
      const x=Math.abs(p.x),y=p.y,z=p.z,bone=ids.getX(i);
      let ripple=0,fold=0,along=0,width=0,cuffShade=0,free=0;
      displace.copy(n);
      if((bone>=7&&bone<=9)||(bone>=15&&bone<=17)){
        // The stock overshirt billows against a straight elbow. Ease the
        // surplus around the flexed joint before gathering the inside.
        const span=radial.subVectors(p,elbow).dot(centre);
        const tension=1-smooth(.04,.153,Math.abs(span));
        if(tension){
          radial.addScaledVector(span>0?axis:humerus,-span/centre.dot(axis));
          const r=radial.length();
          const taper=.058-.058*span;
          const excess=r-taper;
          p.addScaledVector(radial,-.62*excess*tension/Math.max(.001,r));
          n.lerp(radial.normalize(),.39*tension);
        }
        const t=u.subVectors(p,wrist).dot(axis);
        u.addScaledVector(axis,-t);
        const cuff=smooth(-.177,.006,t),r=u.length();
        const fitted=smooth(-.091,.004,t)*smooth(.018,.034,r);
        const taper=1-.156*cuff;
        const angle=Math.atan2(u.dot(lateral),-u.dot(inner));
        const flat=Math.cos(2*(angle-.33*side));
        // The cuff closes on an elliptical wrist. The button and
        // overlapping placket stiffen one side of the turned edge.
        const fasten=Math.exp(-(((37*angle+17)/11)**2));
        // A narrow, turned cuff is held close on the thumb side of the
        // joint. Ease the remaining width under the button, tapering the
        // overlapping leaf before it reaches the bound edge of the mitt.
        const under=Math.sin(angle*side-.61);
        const tip=.021-.009*under;
        const binding=Math.exp(-(((tip-t-.0026)/.0034)**2));
        const tuck=Math.exp(-(((37*angle+18+47*t)/8.3)**2));
        const stud=Math.hypot(37*angle+13.5,1000*t+18.8);
        const fit=smooth(-.046,.016,t)*smooth(6.1,22.,stud);
        const bias=.0034*Math.sin(angle+.18*side)-.0021*fasten+
          fit*(.0038*Math.sin(2*angle+.56*side)-.0024*tuck);
        p.addScaledVector(axis,(bias-.03-.008*side)*cuff-.01*smooth(.008,.031,t));
        const seam=Math.exp(-(((t+.034)/.005)**2));
        const pinch=.00385+.0011*Math.sin(angle*side+.47)+.00148*tuck;
        const radius=.035-.00255*flat+.0017*fasten+.0025*seam+.0011*smooth(-.036,-.032,t)+
          .16*(r-.042)+fit*(.00112*binding-pinch);
        p.addScaledVector(u,taper-1+fitted*(radius/Math.max(r,.001)-taper));
        if(fitted)n.lerp(d.copy(u).normalize(),.83*fitted*smooth(-.12,.58,d.dot(n)));
        along=1000*t+320;
        // Unroll round the cuff. The chart seam sits under the wrist,
        // keeping the outside placket and fastener on one side only.
        width=angle*37;
        cuffShade=fitted;
        const a=Math.atan2(u.y,u.x*side);
        displace.copy(n).normalize();
        if(t>-.334&&t<-.03){
          ripple=shirring(t,angle,side);
          const dt=(shirring(t+.001,angle,side)-shirring(t-.001,angle,side))/.002;
          const dw=(shirring(t,angle+.025,side)-shirring(t,angle-.025,side))/(.05*Math.max(.035,r));
          n.addScaledVector(axis,-dt).addScaledVector(lateral,-dw*Math.cos(angle))
            .addScaledVector(inner,-dw*Math.sin(angle));
        }
        // Cloth stacks at the elbow rather than running smoothly from
        // the shoulder seam to the cuff. The outer arm stays taut.
        const crook=(1-smooth(.059,.146,Math.abs(span)))*smooth(-.075,.029,z);
        // The survey occlusion includes the body beside a hanging arm.
        // Restore the exposed solid angle when reaching for the bars,
        // retaining self-occlusion at the elbow and inside the cuff.
        free=smooth(-.435,-.276,t)*(1-smooth(-.038,.023,t))*(.89-.23*crook);
        const bend=89*span+2.48*Math.sin(a+side)+.73*Math.sin(38*span);
        ripple+=crook*(.0034*Math.sin(bend)+.0019*Math.sin(1.51*bend+1.2));
        n.addScaledVector(axis,-crook*(.275*Math.cos(bend)+.175*Math.cos(1.51*bend+1.2)));
        fold=.47*ripple;
      }else if(z<-.028&&x<.194){
        const back=smooth(.042,.12,-z)*smooth(.911,1.075,y)*(1-smooth(1.39,1.492,y))*(1-smooth(.144,.192,x));
        const phase=63*y-16*x+.75*Math.sin(27*y+21*p.x)+1.23*Math.sin(14*x+2.3*p.x);
        const bias=1-.43*smooth(1.19,1.4,y);
        ripple=back*bias*(.0031*Math.sin(phase)+.0016*Math.sin(1.7*phase+12*p.x));
        const slope=back*bias*(.152*Math.cos(phase)+.118*Math.cos(1.7*phase+12*p.x));
        n.y-=slope;n.x+=side*.33*slope;
        const tension=back*smooth(1.16,1.32,y)*smooth(.017,.099,x);
        const diagonal=72*(y-.72*x)+1.37*Math.sin(31*p.x+8*y);
        const tuck=tension*Math.sin(diagonal);
        ripple+=.0032*tuck;
        n.y-=.173*tension*Math.cos(diagonal);
        n.x+=.117*side*tension*Math.cos(diagonal);
        // The left side of the hem catches on the saddle. Its diagonal
        // tension crease ends below the opposite shoulder blade.
        const line=(y-1.187+.47*p.x-.023*Math.sin(14*p.x))/.026;
        const pinch=.0064*back*Math.exp(-line*line)*(1+.62*Math.sin(17*p.x));
        const bend=-2*line*pinch/.026;
        n.y-=bend;n.x-=bend*(.47-.322*Math.cos(14*p.x));
        ripple+=pinch;
        fold=ripple*.55+.00135*tuck;
      }
      // Compression at the raised hip gathers the coat into diagonal
      // pleats. Keep the crests in geometry so they break the silhouette.
      const haunch=smooth(.906,.988,y)*(1-smooth(1.088,1.206,y))*smooth(.017,.151,x)*(1-smooth(-.02,.111,z));
      const blade=smooth(1.23,1.352,y)*(1-smooth(1.412,1.524,y))*smooth(.071,.199,x)
        *(1-smooth(.249,.339,x))*(1-smooth(.018,.106,z));
      if(haunch||blade){
        const dir=haunch?-.45:.72;
        const pressure=haunch+.68*blade;
        const phase=91*(y+dir*x)+1.36*Math.sin(19*p.x+14*y+side)+19*z;
        const crease=pressure*(.0091*Math.sin(phase)+.0039*Math.sin(1.58*phase+side));
        const slope=pressure*(.56*Math.cos(phase)+.38*Math.cos(1.58*phase+side));
        n.y-=slope;n.x-=side*dir*slope;n.z-=.19*slope;
        ripple+=crease;
        fold+=crease*.91;
      }
      n.normalize();
      p.addScaledVector(displace,ripple);
      p.toArray(position.array,i*3);normal.setXYZ(i,n.x,n.y,n.z);
      // Store fold excursion and the two directions of the sleeve cloth.
      // The original street cuffs were longer and had a different overlap.
      lids.setXYZ(i,1000*fold,along,width);
      const shade=finish.getY(i)*(1-free)+233*free;
      finish.setXY(i,211,clamp(Math.round((shade+(218-shade)*.68*cuffShade)*(1+31*ripple)),0,255));
    }
  }
}

// Roll sharp darts over adjacent threads once in the fitted garment.
// Keep coincident UV cuts together. Moving along the local normal
// leaves the panel coordinates and both sleeve ends in place.
function* rollSleeves({position,normal,finish,lids},index){
  const p=position.array,n=normal.array;
  const slot=new Uint16Array(position.count);
  // Hash to a candidate only. Join on exact equality so two sheets
  // touching in a tight fold cannot be mistaken for a single seam.
  const joined=new Uint16Array(32768),next=new Uint16Array(position.count);
  const use=[],scale=[];
  for(let i=0;i<position.count;i++){
    if(finish.getX(i)!==211)continue;
    const t=lids.getY(i)-320;
    if(t< -405||t> -23||(t===-320&&lids.getZ(i)===0))continue;
    const x=p[i*3],y=p[i*3+1],z=p[i*3+2],key=(72797*x+36919*y+13907*z)&32767;
    let j=joined[key];
    while(j){
      const k=3*use[j-1];
      if(x===p[k]&&y===p[k+1]&&z===p[k+2])break;
      j=next[j];
    }
    if(!j){
      j=use.push(i);
      next[j]=joined[key];joined[key]=j;
      scale.push(smooth(-390,-285,t)*(1-smooth(-51,-18,t)));
    }
    slot[i]=j;
  }
  yield;
  const total=use.length;
  const sum=new Float32Array(total),weight=new Float32Array(total);
  const d=new Float32Array(total),turn=new Float32Array(3*total);
  let finishNormals=false;
  const tri=index.array;
  // Inverse edge length avoids pulling a point across a skinny triangle.
  function bend(a,b){
    const ia=slot[a]-1,ib=slot[b]-1;
    if(ia<0||ib<0||ia===ib)return;
    a*=3;b*=3;
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    const w=1/Math.sqrt(.000001+x*x+y*y+z*z);
    sum[ia]+=w*(x*n[a]+y*n[a+1]+z*n[a+2]);weight[ia]+=w;
    sum[ib]-=w*(x*n[b]+y*n[b+1]+z*n[b+2]);weight[ib]+=w;
    if(finishNormals){
      for(let k=0;k<3;k++){
        const slope=w*(n[b+k]-n[a+k]);
        turn[3*ia+k]+=slope;
        turn[3*ib+k]-=slope;
      }
    }
  }
  for(const gain of [.69,.62,-.18]){
    finishNormals=gain<0;
    sum.fill(0);weight.fill(0);
    for(let j=0;j<tri.length;j+=3){
      const a=tri[j],b=tri[j+1],c=tri[j+2];
      if(!slot[a]&&!slot[b]&&!slot[c])continue;
      bend(a,b);bend(b,c);bend(c,a);
    }
    for(let j=0;j<total;j++){
      if(!weight[j])continue;
      const i=3*use[j];
      const t=clamp(d[j]+gain*sum[j]*scale[j]/weight[j],-.0023,.0023);
      const shift=t-d[j];d[j]=t;
      for(let k=i;k<i+3;k++)p[k]+=n[k]*shift;
    }
    for(let i=0;i<slot.length;i++){
      const j=slot[i]-1;
      if(j<0)continue;
      if(use[j]!==i)for(let k=0;k<3;k++)p[3*i+k]=p[3*use[j]+k];
      if(finishNormals&&weight[j]){
        const t=.74*scale[j]/weight[j];
        const x=n[i*3]+t*turn[j*3],y=n[i*3+1]+t*turn[j*3+1],z=n[i*3+2]+t*turn[j*3+2];
        const l=Math.sqrt(x*x+y*y+z*z);
        if(l>.01)normal.setXYZ(i,x/l,y/l,z/l);
      }
    }
    yield;
  }
}

function* fitCostume(model){
  const attrs={};
  for(const [key,a] of Object.entries(model.attributes)){
    // Low-memory residents have signed, normalized bytes. Accumulate
    // all folds and grip changes in float, then quantize just once.
    const Type=key==='lids'||key==='normal'?Float32Array:a.array.constructor;
    const arr=new Type(65536*a.itemSize);
    if(key==='normal'&&a.normalized){
      for(let i=0;i<a.count;i++)for(let j=0;j<3;j++)arr[3*i+j]=a.getComponent(i,j);
    }else arr.set(a.array);
    attrs[key]=new BufferAttribute(arr,a.itemSize,a.normalized&&key!=='normal');
  }
  const {position,normal,ids,finish,lids}=attrs,selected=new Uint8Array(model.count);
  const bytes=new DataView(model.grip.buffer,model.grip.byteOffset);
  const n=new Vector3();
  for(let i=0;i<model.count;i++){
    const b=ids.getX(i),kind=finish.getX(i)%16;
    // The jacket replaces these temporary metric coordinates after fitting.
    if(finish.getX(i)===3)lids.setXYZ(i,position.getX(i),position.getY(i),position.getZ(i));
    if((kind===3&&(b>=6||position.getZ(i)<.03))||(kind===4&&Math.abs(position.getY(i)-model.joints[11][1])<.159))selected[i]=1;
    // A large triangle between the thigh and pelvis can cut through
    // the saddle skirt even if all three corners clear the crown.
    if(kind===4&&position.getY(i)>.755&&position.getY(i)<.895&&
      Math.abs(position.getX(i))<.101&&position.getZ(i)<.01)selected[i]=1;
    if(kind!==0||![8,9,16,17].includes(b))continue;
    selected[i]=1;
    const a=8*(i%4096),fit=(b===9||b===17)&&model.grip[a+6];
    finish.setXY(i,13,fit||finish.getY(i));
    if(!fit)continue;
    const code=bytes.getUint32(a,true);
    for(let j=0;j<3;j++)position.setComponent(i,j,position.getComponent(i,j)+(((code>>>(j*10))&1023)-512)/4096);
    const x=model.grip[a+4]/127-1,y=model.grip[a+5]/127-1,z=1-Math.abs(x)-Math.abs(y);
    const t=Math.max(0,-z);
    n.set(x-Math.sign(x)*t,y-Math.sign(y)*t,z).normalize();normal.setXYZ(i,n.x,n.y,n.z);
  }
  const index=yield* refine(model,attrs,selected);
  yield;
  // The camera sees the leading knee at less than half a metre. Leave
  // the saddle-fit and ankle weights intact. Ease the surplus material
  // to either side of the kneecap, which remains taut over the pedal.
  for(let i=0;i<attrs.position.count;i++){
    if(finish.getX(i)!==4)continue;
    const sign=Math.sign(position.getX(i)),knee=model.joints[sign>0?11:19];
    const y=position.getY(i)-knee[1],x=sign*(position.getX(i)-knee[0])+.094*y;
    const bias=smooth(.018,.057,Math.abs(x))*(1-smooth(.065,.158,Math.abs(y)))*
      smooth(-.056,.031,position.getZ(i));
    if(bias){
      const side=x<0?-1:1;
      const phase=113*y+57*Math.abs(x)+.66*sign+.77*Math.cos(39*y);
      const fold=bias*(.0031*Math.sin(phase)+.0014*Math.sin(1.72*phase));
      const slope=bias*(.0031*Math.cos(phase)+.0024*Math.cos(1.72*phase));
      n.fromBufferAttribute(normal,i);
      position.setXYZ(i,position.getX(i)+n.x*fold,position.getY(i)+n.y*fold,position.getZ(i)+n.z*fold);
      n.x-=side*sign*57*slope;
      n.y-=(113-30*Math.sin(39*y))*slope;
      n.normalize();
      normal.setXYZ(i,n.x,n.y,n.z);
    }
    finish.setX(i,212);
  }
  const thumb=yield* gloves(model,attrs,index);
  yield* jacket(model,attrs);
  yield;
  yield* rollSleeves(attrs,index);
  if(model.attributes.normal.normalized){
    attrs.normal=new BufferAttribute(Int8Array.from(attrs.normal.array,v=>Math.round(127*v)),3,true);
  }
  return {style:model.style,attributes:attrs,indices:[index],thumb};
}

// A compact pickup can fit the seated mesh a few milliseconds at a
// time while the GPU links. A synchronous caller finishes the very same
// job, so nobody can observe a partial fit or allocate a second copy.
export function cancelFitting(model){inProgress.delete(model)}

export function tailor(model,deadline=Infinity){
  if(cache.has(model))return cache.get(model);
  let job=inProgress.get(model);
  if(!job)inProgress.set(model,job=fitCostume(model));
  try{
    do{
      const {done,value}=job.next();
      if(done){
        inProgress.delete(model);
        cache.set(model,value);
        return value;
      }
    }while(deadline===Infinity||performance.now()<deadline);
  }catch(error){
    inProgress.delete(model);
    throw error;
  }
}
