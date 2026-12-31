import {F,TAU,X,sides,shift} from '../cycles/workshop.js';
import {HUB,POLAR,WHEELBASE,valveAngle} from '../cycles/wheels.js';
import {BB,DRIVE_LINE} from '../cycles/drive.js';
import {joints} from '../civic/articulation.js';

const axle=(side,courier)=>{
  const angle=courier?.68:2.32;
  return shift(BB,.145*side,.17*side*Math.cos(angle),.17*side*Math.sin(angle));
};

export function replaceTread(remove,g,parts,courier){
  const {position:p,uv}=g.attributes;
  for(const s of sides){
    const i=parts.findIndex(x=>x[1]===(s<0?'left':'right')),y=axle(s,courier)[1];
    for(let k=parts[i][0];k<parts[i+1][0];k++){
      if(p.getY(k)>y&&uv.getX(k)>.75&&Math.floor(4*uv.getY(k))===2)remove[k]=1;
    }
  }
}

export function pedals(g,courier){
  for(const s of sides){
    g.section(s<0?joints.left:joints.right);
    const p=axle(s,courier),face=shift(p,s*.0475),out=[s,0,0];
    // The spindle cover laps the stamped side plate where it meets
    // the sleeve. Two small swaged pins secure the reflector blocks.
    g.turn(F.black,face,out,[[-.0005,.0115],[.0009,.0115],[.0018,.0105],[.002,.0073],[.00125,.00017,.5]],14);
    for(const sign of sides){
      g.turn(F.steel,shift(face,0,0,sign*.032),out,[[-.0002,.0034],[.00086,.00295],[.0013,.00012]],6);
      // Crown the traction ribs. A shallow chevron channels water off
      // either shoulder while retaining the original shoe contact plane.
      g.patch(F.rubber,18,4,(u,v,i,j)=>{
        const crown=1-Math.abs(2*v-1),ridge=i%3!==0;
        const h=(j===0||j===4||!ridge)?.0104:.0126+.00029*crown;
        const x=(u-.5)*.078+.0026*sign*crown+[0,-.002,.002][i%3];
        return [p[0]+x,p[1]+h,p[2]+.032*sign+(v-.5)*.016,ridge?1.33:.16];
      },{flip:true});
    }
  }
}

// The fleet batches the full axle and its nuts into each hub shell.
// Take all axial rings, including the one at the wheel centre. Hold the
// shaft in its dropout while the shell, flanges and rotor turn around it.
export function fixAxles(ids,p){
  for(let i=0;i<p.count;i++){
    const id=ids.getX(i),front=id===joints.front;
    if(!front&&id!==joints.rear)continue;
    const y=p.getY(i)-HUB,z=p.getZ(i)-(front?0:WHEELBASE);
    if(y*y+z*z<.0145**2)ids.setX(i,front?joints.fork:joints.frame);
  }
}

function wheel(g,rear){
  const z=rear?WHEELBASE:0;
  g.section(rear?joints.rear:joints.front);
  // Follow the actual drillings and crossed lacing in cycles/wheels.
  // The shallow, compressed shoulders darken under the swaged heads.
  for(let i=0;i<32;i++){
    const side=i%2?1:-1,axis=[side,0,0];
    const theta=TAU*(i+.5)/32+(rear?.012:0)+(i%4<2?1:-1)*TAU/8;
    const p=POLAR(z,rear?.045:.057,theta,side*(rear?.0365:.032));
    g.turn(F.steel,p,axis,[[-.0002,.00184,.16],[.00018,.0018,.36],[.00087,.00124,.92]],6);
    g.disc(F.steel,shift(p,side*.00087),axis,.00124,6);
  }
  // The steel stem already carries a black dust cap. A compressed
  // rubber foot and scalloped retaining nut seat it against the rim.
  const angle=valveAngle(rear),axis=[0,Math.cos(angle),Math.sin(angle)];
  const p=POLAR(z,.29,angle);
  g.turn(F.rubber,p,axis,[[0,.003],[0,.0053],[.001,.0061],[.005,.0065]],14);
  const profile=[[-.0039,.0029],[-.0038,.0042],[-.0033,.00475],[0,.00475],[.0004,.0042]];
  g.patch(F.nickel,24,4,(_u,_v,i,j)=>{
    const [h,r]=profile[j],t=i*TAU/24;
    const radius=r-(i%2&&r>.0045?.00037:0);
    return shift(POLAR(z,.29+h,angle),radius*Math.cos(t),-axis[2]*radius*Math.sin(t),axis[1]*radius*Math.sin(t));
  },{wrapU:true,flip:true});
}

function brakeLines(g){
  // The first line in the fleet model exits the front caliper through
  // its bridge. This crimp and tapered boot follow its exit tangent.
  g.section(joints.fork);
  const mouth=[-.0552,.427,.0678],tangent=[-.072,.951,.302];
  g.turn(F.steel,mouth,tangent,[[-.008,.0045],[.001,.0045],[.002,.00325]],8);
  g.turn(F.matte,mouth,tangent,[[.001,.0038],[.002,.0042],[.006,.0042],[.010,.0026]],9);

  // The rear hose clears the disc on the outside of the left stay.
  // A banjo permits a short service bend before the first retaining
  // clip. Route back into the hollow stay below the carrier brace.
  g.section(joints.frame);
  const port=POLAR(WHEELBASE,.076,-.94,-.074),out=[-1,0,0];
  g.barrel(F.black,port,X,.0066,.008,14);
  g.bolt(shift(port,-.004),out,.0047,F.steel);
  const clips=[[[-.0672,.4604,1.0509],[.119,.766,-.631]],
               [[-.0551,.5280,.9950],[.145,.761,-.632]]];
  const [a,b]=clips.map(([stay,axis])=>{
    const guide=shift(stay,-.0117);
    g.barrel(F.matte,stay,axis,.00955,.0053,12);
    g.barrel(F.black,guide,axis,.0038,.0052,9);
    return guide;
  });
  g.wire(F.matte,[port,[-.083,.407,1.069],[-.084,.431,1.065],a,b,
    [-.062,.548,.978],[-.052,.561,.968]],.0025,24,7);
  g.turn(F.steel,port,[-.522,.648,-.554],[[.004,.0037],[.013,.0037],[.014,.0022]],8);
  g.barrel(F.rubber,[-.0585,.554,.973],[.5,.678,-.538],.0047,.010,10,.0034);
}

function bearings(g){
  const axle=[0,HUB,WHEELBASE];
  g.section(joints.frame);
  // Dished load washers nest under the two existing rear hex nuts.
  for(const s of sides)g.turn(F.black,axle,[s,0,0],
    [[.0782,.014],[.0798,.014],[.0807,.0129],[.0807,.0082]],18);
  // Socket on the left fork only. The opposite end carries the dock.
  g.section(joints.fork);
  const end=[-.0725,HUB,0],out=[-1,0,0];
  g.turn(F.black,end,out,[[-.001,.0144],[.001,.0144],[.0021,.013],[.0021,.009]],20);
  g.turn(F.nickel,end,out,[[.0017,.0094],[.0024,.0094],[.0036,.0081],[.0036,.0041]],16);
  g.turn(F.black,end,out,[[.0038,.00475],[.0038,.0039],[.0002,.0039]],6);
  g.disc(F.matte,shift(end,-.00025),out,.004,6);

  // The lockring follows the freewheel rather than the coasting rim.
  // Four spanner slots break the face at quarter turns.
  g.section(joints.driven);
  const boss=shift(axle,DRIVE_LINE+.009);
  g.turn(F.black,boss,X,[[-.0002,.0183],[.00075,.0183],[.00078,.01435]],24);
  for(let k=0;k<4;k++){
    const start=k*TAU/4+.095,end=(k+1)*TAU/4-.095;
    g.turn(F.steel,boss,X,[[.0006,.018],[.0015,.0176],[.0015,.015],[.0006,.0148]],7,start,end);
    for(const a of [start,end])g.patch(F.black,1,1,(u,v)=>{
      const r=v?.018-u*.0004:.0148+u*.0002;
      return POLAR(WHEELBASE,r,a,boss[0]+.0006+u*.0009);
    },{flip:a===start});
  }
  // The arm is 32 mm thick at the spindle. Raise the forged boss above
  // its outer tangent so the recessed fastener remains accessible.
  g.section(joints.crank);
  for(const side of sides){
    const p=shift(BB,side*(side<0?.0465:DRIVE_LINE+.009)),axis=[side,0,0];
    g.turn(F.black,p,axis,[[-.0004,.018],[.002,.018],[.004,.016],[.004,.0114]],20);
    g.turn(F.steel,p,axis,[[.0037,.013],[.0045,.0135],[.006,.0135],[.0065,.0115]],20);
    g.turn(F.black,BB,axis,[[.0919,.0188],[.0985,.019],[.101,.0175],[.102,.0163],[.102,.01065]],22);
    g.turn(F.nickel,BB,axis,[[.10165,.011],[.1025,.011],[.1034,.0097],[.1034,.0043]],16);
    g.turn(F.black,BB,axis,[[.1037,.0055],[.1037,.00405],[.1014,.00405]],6);
    g.disc(F.matte,shift(BB,side*.10155),axis,.0042,6);
  }
}

// One-time additions to the shared inspection-range roller drive.
// Use its material, atlas, buffers and existing skeleton on both frames.
export function hardware(g){
  wheel(g,false);
  wheel(g,true);
  brakeLines(g);
  bearings(g);
}
