// The street population is viewed at a distance. Prepare a single seated
// derivative when the visitor first mounts. Preserve the public mesh,
// palette, skin weights and hand textures used by everyone else.
import {BufferAttribute,Quaternion,Vector3} from 'three';
import {clamp,smooth} from '../base/space.js';

const pi=Math.PI;
const cache=new WeakMap();

// Cubic midpoint from the two tangent planes. A rounded jacket cuff and
// an 8 mm fingertip should still have a curved silhouette at arm's length.
function refine(model,attrs,selected){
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
  const dst=[];
  for(let i=0;i<src.length;i+=3){
    const a=src[i],b=src[i+1],c=src[i+2];
    if(!selected[a]||!selected[b]||!selected[c]){dst.push(a,b,c);continue}
    const ab=halfway(a,b),bc=halfway(b,c),ca=halfway(c,a);
    dst.push(a,ab,ca,b,bc,ab,c,ca,bc,ab,bc,ca);
  }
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
  const cz=.086*u*u*t+(.204-.031*press)*u*t*t+(.082+.001*side-.014*press)*t*t*t;
  const theta=1.337*t*t;
  return [(cy+radial*Math.cos(theta)-y)*w,(cz+radial*Math.sin(theta)-z)*w];
}

function gloves({joints,ride,motion},m){
  const {position,normal,ids,blend,lids,finish}=m;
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
      const knuckles=smooth(.012,.027,y)*smooth(-.064,-.033,z)*(1-smooth(.019,.036,z));
      if(knuckles){
        let lift=0,sx=0,sz=0;
        for(let k=0;k<4;k++){
          const a=(x-.032-k*.0235-.003*side)/.0093;
          const b=(z+.009+.003*k-.005*side)/.023;
          const bulge=(.0047-.00049*k)*Math.exp(-a*a-b*b);
          lift+=bulge;sx+=2*bulge*a/.0093;sz+=2*bulge*b/.023;
        }
        p.addScaledVector(up,(lift-.0012)*knuckles);
        n.addScaledVector(across,sx*knuckles).addScaledVector(forward,sz*knuckles).normalize();
        finish.setY(i,clamp(Math.round(finish.getY(i)*(1+63*(lift-.0014)*knuckles)),0,255));
      }
      const thickness=smooth(.018,.033,radius)*smooth(-.017,.005,y);
      p.addScaledVector(n,.0018*thickness);
      p.toArray(position.array,i*3);normal.setXYZ(i,n.x,n.y,n.z);
    }
  }
}

// Tension at the shoulder blades, folds radiating out from each armpit
// and gathered cloth just above the wrist. Give the two cuffs unequal
// setbacks. A pale transverse pick marks where each cuff was turned up.
function jacket(model,attrs){
  const {position,normal,finish,ids,lids}=attrs;
  const p=new Vector3(),n=new Vector3(),u=new Vector3(),d=new Vector3();
  for(const side of [1,-1]){
    const wrist=new Vector3(...model.joints[side===1?9:17]);
    const elbow=new Vector3(...model.joints[side===1?8:16]);
    const axis=wrist.clone().sub(elbow).normalize();
    for(let i=0;i<position.count;i++){
      if(finish.getX(i)!==3||Math.sign(position.getX(i))!==side)continue;
      p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
      const x=Math.abs(p.x),y=p.y,z=p.z,bone=ids.getX(i);
      let ripple=0,fold=0;
      if((bone>=7&&bone<=9)||(bone>=15&&bone<=17)){
        const t=u.subVectors(p,wrist).dot(axis);
        u.addScaledVector(axis,-t);
        const cuff=smooth(-.177,.006,t),r=u.length();
        const fitted=smooth(-.091,.004,t)*smooth(.018,.034,r);
        const taper=1-.156*cuff;
        p.addScaledVector(axis,-(.03+.008*side)*cuff-.01*smooth(.008,.031,t));
        p.addScaledVector(u,taper-1+fitted*(.035/Math.max(r,.001)-taper));
        if(fitted)n.lerp(d.copy(u).normalize(),.53*fitted*smooth(-.12,.58,d.dot(n)));
        const a=Math.atan2(u.y,u.x*side);
        const phase=128*t+1.18*Math.cos(2*a+side*1.3)+.87*Math.sin(29*t+side);
        const gathered=smooth(-.266,-.16,t)*(1-smooth(-.06,.006,t));
        ripple=gathered*(.0028*Math.sin(phase)+.0011*Math.sin(phase*1.73+.82));
        n.addScaledVector(axis,-gathered*(.31*Math.cos(phase)+.17*Math.cos(phase*1.73+.82)));
        // Cloth stacks at the elbow rather than running smoothly from
        // the shoulder seam to the cuff. The outer arm stays taut.
        const crook=(1-smooth(.075,.148,p.distanceTo(elbow)))*smooth(-.075,.029,z);
        const bend=116*t+1.7*Math.sin(a+side)+.63*Math.sin(47*t);
        ripple+=crook*(.0064*Math.sin(bend)+.0032*Math.sin(1.51*bend+1.2));
        n.addScaledVector(axis,-crook*(.53*Math.cos(bend)+.33*Math.cos(1.51*bend+1.2)));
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
      p.addScaledVector(n,ripple);
      p.toArray(position.array,i*3);normal.setXYZ(i,n.x,n.y,n.z);
      d.copy(n).multiplyScalar(1000*fold).toArray(lids.array,i*3);
      finish.setXY(i,211,clamp(Math.round(finish.getY(i)*(1+31*ripple)),0,255));
    }
  }
}

export function tailor(model){
  if(cache.has(model))return cache.get(model);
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
  const {position,normal,ids,finish}=attrs,selected=new Uint8Array(model.count);
  const bytes=new DataView(model.grip.buffer,model.grip.byteOffset);
  const n=new Vector3();
  for(let i=0;i<model.count;i++){
    const b=ids.getX(i),kind=finish.getX(i)%16;
    if(kind===3)selected[i]=1;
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
  const index=refine(model,attrs,selected);
  gloves(model,attrs);jacket(model,attrs);
  if(model.attributes.normal.normalized){
    attrs.normal=new BufferAttribute(Int8Array.from(attrs.normal.array,v=>Math.round(127*v)),3,true);
  }
  const result={style:model.style,attributes:attrs,indices:[index]};
  cache.set(model,result);
  return result;
}
