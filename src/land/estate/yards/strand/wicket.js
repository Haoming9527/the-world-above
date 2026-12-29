import {Frame} from '../../../../quay/works.js';

// The gate faces a short gravel cut between the old plane and the pear.
// The outward end adjoins the original public way on its surveyed axis.
const sx=-150.151,sz=-348.41,a=.086;
const sides=[-1,1],pier=1.622,width=2.318;
export function gardenWay(survey,ribbon,panel){
  const entry=new Frame(sx,survey.height(sx,sz),sz,a);
  const at=(x,z)=>{
    const p=entry.intrinsic(x,0,z);
    return [p.x,p.z];
  };
  ribbon(2.5,2.103,[[-149.581,-343.333],at(0,2.711),at(0,-2.104),
    [-151.012,-353.32],[-151.16,-355.61],[-150.992,-358.743],[-149.492508,-361.485682]],'market cut');
  panel(3,...at(-1.583,2.424),5.236,3.329,a,.553);
  panel(3,...at(0,.824),3.195,3.941,a,.412);
  panel(103.371,sx,sz,4.324,1.874,a);
  for(const t of sides){
    panel(11.009,...at(t*pier,0),.481,.58,a);
    panel(8.928,...at(t*2.962,0),width,.358,a);
    panel(6,...at(t*2.962,0),width,.356,a);
    panel(5,...at(t*2.928,.572),2.12,.859,a,.218);
  }
  return entry;
}

export function displayGate(app,b,entry,signs){
  const m=app.quay.m;
  const frame=0x675044,green=0x45635a;
  b.set(entry).detail(1);
  for(const t of sides){
    const x=t*pier;
    // Cut limestone stops on a darker water table. The fence return
    // ends against the old planting instead of entering its root zone.
    b.box(m.limestone,x,.117,0,.57,.659,.647,{tone:.671});
    b.box(m.limestone,x,1.608,0,.471,2.386,.545,{tone:.878});
    b.box(m.limestone,x,2.81,0,.559,.131,.641,{tone:.738});
    b.box(m.rail,x,2.742,0,.505,.058,.581,{color:0x836443,level:2});
    b.block(x,1.352,0,.545,2.88,.64);
    for(const j of [1,2,3,4])
      b.box(m.cinder,x,.432+j*.477,0,.472,.005,.547,{level:3,tone:1.23});
    const q=t*2.962;
    b.box(m.soffit,q,.375,0,width,1.042,.31,{tone:.921});
    b.box(m.limestone,q,.874,0,width+.063,.139,.422,{tone:.666});
    b.box(m.limestone,q,.117,0,width,.34,.385,{tone:.762});
    b.box(m.limestone,t*4,.496,0,.332,1.323,.407,{tone:.735});
    b.box(m.rail,t*4,1.157,0,.371,.048,.446,{color:0x776b62});
    b.block(q,.497,0,width,.98,.412);
    // Hinges lie just clear of the inside face. Both leaves fold into
    // the gardens, well behind the outward projection of the apron.
    const axis=t*1.291,base=-.127;
    for(const h of [.355,1.673]){
      b.box(m.rail,t*1.369,h,base,.193,.163,.101,{color:frame,level:2});
      b.post(m.brass,axis,h,base,.042,.2,{tone:.716,level:2,seg:10});
    }
    b.set(entry.offset(axis,0,base,-t*.176));
    // Local gate length runs along -Z after rotation by the hinge angle.
    const z=-.622;
    for(const h of [.256,.48,1.629,1.842]){
      b.box(m.steel,0,h,z,.062,.079,1.292,{color:green,level:2});
    }
    for(let j=0;j<=10;j++){
      const h=(j===0||j===10)?1.884:1.678;
      b.box(m.steel,0,h*.5+.132,-j*.124,.069,h,.033,
        {color:green,tone:.791+.226*Math.cos(j*.533),level:2});
      if(j%2===0)b.post(m.brass,0,h+.142,-j*.124,.024,.066,{seg:8,level:3});
    }
    b.set(entry);
  }
  // The latch and ground bolt share the stiles of the two open leaves.
  for(const t of sides){
    const f=entry.offset(t*1.291,0,-.127,-t*.176);
    b.set(f);
    b.block(0,1.036,-.637,.092,1.931,1.289);
    b.box(m.rail,0,.827,-1.198,.092,.17,.131,{color:frame,level:2});
    b.box(m.brass,.019,.87,-1.171,.167,.039,.037,{level:3});
    b.box(m.brass,.08,.87,-1.104,.033,.037,.169,{level:3});
    b.peg(m.oil,[0,.226,-1.168],[0,-.106,-1.168],.012,{seg:8,level:3});
  }
  b.set(entry);
  // The travertine-bearing plate carries paired rafters. The board
  // below them faces the towpath, clear of the wicket swing.
  for(const t of sides){
    const x=t*pier;
    b.box(m.oak,x,2.946,0,.271,.155,1.982,{color:frame});
    for(const side of sides){
      b.box(m.oak,x,2.674,.218*side,.168,.452,.118,{color:frame});
      b.peg(m.oak,[x,2.526,.227*side],[x,2.944,.842*side],.052,{color:frame,seg:12});
    }
    b.box(m.oak,0,3.11,t*.687,4.716,.193,.148,{color:frame});
    b.box(m.rail,0,3.194,t*.91,4.783,.098,.087,{color:green});
    const post=t*1.136;
    b.box(m.steel,post,2.828,.699,.074,.452,.071,{color:green});
  }
  for(let k=0;k<13;k++)b.box(m.oak,(k-6)*.377,3.242,0,.114,.104,2.012,{tone:.751,level:2});
  b.box(m.steel,0,3.313,0,4.712,.062,1.884,{color:green});
  b.box(m.steel,0,3.359,0,4.641,.042,1.832,{color:0x63736b});
  b.box(m.steel,0,2.601,.765,2.608,.412,.107,{color:0x80543d});
  signs.inscription(b.at(0,2.601,.82),2.528,.357,1);
}

