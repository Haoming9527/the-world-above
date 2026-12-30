// A folded wing exposes the narrow outside vanes along the flank. When the
// wrist swings out the flight feathers rotate apart into a load-bearing fan.
// Each quill retains its length and section through the entire movement.
import * as T from 'three';
import {smooth,random,V,Q,vane,vaneUV} from './skin.js';

const {sin,cos,PI,abs}=Math;

const axial=new T.Matrix4();

function basis(z,y) {
  z.normalize();
  const x=V().crossVectors(y,z).normalize();
  y.crossVectors(z,x);
  return Q().setFromRotationMatrix(axial.makeBasis(x,y,z));
}

function blade(skin,label,bone,tile,side,L,width,bow,tint,rng,flexible=false){
  const guide=vaneUV[tile];
  const big=tile<6;
  const rows=big?[0,.077,.17,.31,.49,.69,.81,.886,.94,.98,1]:[0,.14,.33,.58,.79,.933,1];
  const shape=big?[.191,.667,.908,.996,1,.97,.916,.843,.698,.489,0]:[.031,.584,.934,1,.94,.626,0];
  const section=big?[-1,-.52,-.107,0,.13,.67,1]:[-1,-.23,0,.46,1];
  if(label==='Tail vane'){
    rows.splice(-1,0,.994);shape.splice(-1,0,.223);
  }
  const tip=flexible?skin.bone(bone,label+' tip'):null;
  const off=(rng()-.5)*1.06;
  const asym=big?.164:.068;
  skin.patch(label,bone,vane,section.length-1,rows.length-1,(u,v,i,j)=>{
    const f=rows[j],k=section[i];
    const rachis=.15*(1-f)*Math.exp(-62*k*k);
    const arch=sin(PI*f);
    const x=width*.5*(k-side*asym*abs(k))*shape[j]+off*arch;
    const y=bow*arch+rachis-(.58*k*k+side*.29*k)*shape[j];
    const uv=guide(.5+side*.499*k,f*.982);
    const shade=tint*(.76+.24*smooth(.025,.39,f))*(1+.046*(1-abs(k)));
    return [x,y,f*L,uv,shade,smooth(.39,.86,f)];
  },{flip:true,to:tip,plume:(u,v,i,j)=>[rows[j],abs(section[i])]});
  return tip;
}

// Evaluate the closed wing surface along the radius of the rib cage.
function folded(angle,z,depth){
  const front=smooth(-23,-6,z),aft=smooth(1,37,z);
  const rx=16.77+1.77*front-8.4*aft;
  const ry=16.75+1.93*front-9.25*aft;
  const cy=3.74-1.61*front+3.95*aft;
  return [(rx+depth)*cos(angle),cy+(ry+depth)*sin(angle),z];
}

function fan(skin,trunk,side,rng){
  const s=side;
  const joint=skin.bone(trunk,s>0?'Right shoulder':'Left shoulder');
  joint.position.set(s*11.8,10,-15);
  const pens=[];
  const rel=([x,y,z])=>V(x*s,y,z).sub(joint.position);
  const openNormal=V();
  function add(label,tile,width,bow,closed,tip,axis,root,sweep,rake,span,tint=1,primary=null){
    const bone=skin.bone(joint,label);
    const a=rel(closed),b=rel(root);
    const d=rel(tip).sub(a);
    const L=d.length();
    // The tapered, overlapping outer primaries lie a little below
    // the inner shafts after the wrist closes. Keep each measured
    // quill length and its fully extended direction unchanged.
    if(primary!==null){
      const row=primary;
      d.x+=s*(3.16-3.62*row+.41*sin(23*row));
      d.y+=2.31+2.24*row+1.03*sin(12.3*row-.92);
    }
    const q0=basis(d,V(s*cos(axis),sin(axis),0));
    const q1=basis(V(s*cos(sweep),rake,sin(sweep)),openNormal.set(s*.035,1,.08));
    const bend=blade(skin,label,bone,tile,s,L,width,bow,tint*(.87+rng()*.21),rng,primary!==null);
    pens.push({bone,a,b,q0,q1,L,bend,span});
  }

  // Nine full primaries per hand. The longest pair lie just inside the
  // leading edge and the outer tips part on a slow downstroke.
  const lengths=[42.13,45.07,46.72,46.23,44.61,42.47,40.4,38.14,35.7];
  for(let i=0;i<9;i++){
    const p=i/8;
    add('Primary '+(9-i),i%3,7.85+2.86*p,3.94-.28*p,
      [18.4+.66*p,1.4+4.98*p*p,-10.9+4.36*p],
      [5.17+1.33*p,9.02+4.68*p*p,lengths[i]],-.111+.37*p,
      [52.25-13.34*p,10.54-.65*p,-19.3+4.63*p],
      -.104+1.158*p,.08-.149*p,1-.24*p,1,p);
    add('Secondary '+(i+1),i<6?i%2+2:5,9.01,3.1-.96*p,
      [19.03-7.38*p,6.28+10.44*p,-6.9+3.93*p],
      [7.26-2.67*p,13.51+4.39*p,35-11.3*p],.252+.759*p,
      [37.14-23.42*p,9.89+1.27*p,-14.1+2.63*p],
      1.115+.637*p,-.047-.03*p,.71-.55*p,1.08);
  }

  // Layered greater and median coverts make the two pale bars when closed.
  // Leading-edge and scapular coverts close the gap over the humerus.
  for(let i=0;i<12;i++){
    const p=i/11;
    const stagger=.8*sin(i*2.68)+.41*cos(i*.793);
    add('Greater covert',6+i%3,6.84,1.56,
      folded(.25+.9*p,-17+11*p,-2.5-.49*p),folded(-.258+.49*p,-.64+21.63*p+stagger,1.06),-.02+.793*p,
      [50.2-35*p,11,-20.67+7*p],.067+1.71*p,.052,.97-.68*p,1.04);
    add('Median covert',9+i%3,6.58,1.78,
      folded(.47+.77*p,-18+9.4*p,-2.4),folded(.019+.42*p,-10.55+26.09*p-stagger,1.6),.224+.65*p,
      [46.5-33.61*p,12.3,-21.99+6.47*p],.117+1.69*p,.066,.91-.77*p);
    add('Lesser covert',12+i%3,7.07,1.74,
      folded(.48+.88*p,-20+9*p,-2.84),folded(.08+.52*p,-13.27+23*p+stagger,1.65),.281+.717*p,
      [41-29.01*p,12.7,-22.13+5.2*p],.126+1.72*p,.063,.77-.64*p);
  }
  for(let i=0;i<9;i++){
    const p=i/8;
    add('Scapulars',15+i%3,8.6,1.48,
      folded(.75+.68*p,-17+8*p,-3.24),folded(.51+.91*p,7.72+11.43*p,1.17),.65+.737*p,
      [25.21-p*14,12.69+3.82*p,-15.18+2.2*p],.32+1.36*p,.019,.42-.32*p);
  }
  for(let i=0;i<3;i++){
    const p=i*.5;
    add('Alula',5,6.41,1.1,
      folded(.24,-16.87+2.6*p,-1.51),folded(-.261+.242*p,1.24+1.37*p,.61),-.112+.23*p,
      [38.67,10.55,-19.2],-.26+.35*p,.123,.93,.94);
  }

  for(let i=0;i<10;i++){
    const p=i/9;
    add('Marginal covert',12+i%3,6.67,1.09,
      folded(.41+.78*p,-22+6*p,-3.64),folded(.015+.792*p,-12.16+11.3*p+.83*sin(2.8*i),1.59),.321+.71*p,
      [51-36.76*p,10.62,-21.04+3.45*p],.67+1.11*p,.16,.82-.68*p,.96);
  }
  const hinged=Q(),along=Q(),bendVector=V();
  function set(spread,phase,beat){
    // Lift the wrist, then allow the distal wing to lag on the upstroke.
    // Rotation is around the shoulder. Recovery folds the hand back.
    const stroke=cos(phase);
    const rising=Math.max(0,-sin(phase));
    const extended=smooth(.17,1,spread);
    const raised=.159+beat*(1.088*stroke-.148*sin(2*phase));
    joint.rotation.set((-.179+.245*sin(phase))*extended,
      s*(.136*sin(phase)-.063)*extended,s*raised*extended,'ZXY');
    const drag=beat*.171*sin(phase-.25)*spread;
    for(const pen of pens){
      const {bone,a,b,q0,q1,L,bend,span}=pen;
      const out=spread*(1-.223*rising*rising*beat*span);
      bone.position.lerpVectors(a,b,out);
      bone.quaternion.slerpQuaternions(q0,q1,out);
      const lag=drag*span;
      if(abs(lag)>.00001){
        hinged.set(0,0,s*sin(.5*lag),cos(.5*lag));
        bone.quaternion.premultiply(hinged);
      }
      if(bend){
        // Keep the hinge at 62% of the rachis fixed during flexion.
        const delta=.87*lag;
        along.set(-sin(.5*delta),0,0,cos(.5*delta));
        bend.quaternion.copy(along);
        bendVector.set(0,0,.62*L).applyQuaternion(along);
        bend.position.set(0,0,.62*L).sub(bendVector);
      }
    }
  }
  return {joint,pens,set};
}

function tailFan(skin,trunk,rng){
  const base=skin.bone(trunk,'Pygostyle');
  base.position.set(0,4.9,32.8);
  const tail=[];
  for(let i=0;i<12;i++){
    const p=i/5.5-1;
    const pen=skin.bone(base,'Rectrix '+(i+1));
    // A shallow central notch, curved overlap and small differences in
    // wear break the straight stair that twelve identical shafts make.
    const wear=.57*sin(i*19.53)+.44*cos(i*3.91);
    pen.position.set(3.9*p,1.96-1.32*p*p+.33*wear,0);
    blade(skin,'Tail vane',pen,i===0||i===11?2:4,Math.sign(p),50.32+3.13*p*p+wear,8.14,.955,.936+rng()*.16,rng);
    tail.push({pen,p,wear});
  }
  function set(open,lift,yaw){
    base.rotation.set(-.148-lift,yaw,0);
    const folded=1-smooth(.15,.78,open);
    for(const {pen,p,wear} of tail){
      pen.rotation.set(.009*p*p+folded*(.017*wear+.006*p*p),
        (.081+.374*open+.03*folded)*p,-.137*p);
    }
  }
  return {base,tail,set};
}
export function buildFlight(skin,trunk){
  const rng=random(951);
  return {wings:[fan(skin,trunk,-1,rng),fan(skin,trunk,1,rng)],tail:tailFan(skin,trunk,rng)};
}
