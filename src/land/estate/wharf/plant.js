import {cladding as F} from '../plans.js';

const zinc=0x9ea79e,slate=0x4a5153,dark=0x323f3b,patina=0x53726a,steel=0x435251;
const chalk=0xbdbfb2,brick=0x874734;

// Heights are measured from the same slab. The weathering mask in the
// roof material uses the footprint of the largest penetration.
function roof(b,h){
  return (kind,tone,x,y,z,w,height,d,element='plant',options={})=>{
    const {tier=0,profile=0,rise=0,...finish}=options;
    b.part(kind,tone,w,height,d,x,h+y,z,profile,rise,0,tier,{element,...finish});
  };
}

// The return grille is below the rolled flange. The terminal cap sheds
// water clear of the ribs and the dark slots remain recessed below it.
function flue(at,x,z,height,diameter,coat=zinc){
  const ring={profile:3};
  at(F.seam,slate,x,.014,z,diameter+.344,.537,diameter+.344,'boot',ring);
  at(F.flute,coat,x,.48,z,diameter,height-.48,diameter,'riser',ring);
  const n=Math.ceil((height-.45)/1.61);
  for(let i=1;i<n;i++){
    at(F.bronze,slate,x,.493+i*(height-.45)/n,z,diameter+.045,.082,
      diameter+.045,'band',{profile:3,tier:1});
  }
  at(F.seam,dark,x,height-.073,z,diameter+.151,.131,diameter+.151,'throat',ring);
  at(F.louvre,slate,x,height+.025,z,diameter+.075,.428,diameter+.075,'vent',ring);
  at(F.cap,coat,x,height+.424,z,diameter+.282,.14,diameter+.282,'bonnet',ring);
}

function chiller(at,{x,z,w,d},n){
  at(F.seam,dark,x,.013,z,w-.14,.32,d-.14,'skid');
  at(F.louvre,slate,x,.301,z,w,1.284,d,'cabinet');
  at(F.seam,zinc,x,1.546,z,w+.096,.158,d+.088,'kerb');
  const span=w/n,size=Math.min(span-.247,d-.322);
  for(let i=0;i<n;i++){
    const u=x+span*(i+.5-.5*n);
    at(F.vent,zinc,u,1.682,z,size,.424,size,'plenum',{profile:3});
    at(F.fan,slate,u,2.076,z,size+.037,.112,size+.037,'impeller',{profile:3});
    for(const side of [-1,1]){
      at(F.seam,zinc,u-.5*span+.048,.275,z+side*.5*d,.096,1.318,.054,'fold',{tier:1});
    }
  }
}

function light(at,{x,z,w,d},height,tone){
  at(F.strake,slate,x,.022,z,w+.153,.472,d+.151,'curb');
  at(F.clerestory,tone,x,.456,z,w,height-.456,d,'lantern');
  at(F.strake,dark,x,height-.08,z,w+.297,.181,d+.312,'lintel');
  at(F.cap,zinc,x,height+.067,z,w+.545,.156,d+.541,'hood',{tile:11});
}

// The roof stair has a blind service wall up to the tops of the door
// jambs. Refrigerant runs can enter the riser below the high lights.
function stair(at,x,z){
  const w=4.763,d=3.47,face=z-.5*d;
  at(F.strake,slate,x,.022,z,w+.153,.211,d+.151,'curb');
  at(F.seam,0x867367,x,.19,z,w,2.204,d,'bulkhead');
  at(F.clerestory,patina,x,2.375,z,w,.579,d,'lantern');
  at(F.strake,dark,x,2.881,z,w+.297,.183,d+.312,'lintel');
  at(F.cap,zinc,x,3.034,z,w+.545,.156,d+.541,'hood',{tile:11});
  at(F.louvre,slate,x-.859,.947,face-.029,1.213,.882,.177,'return');
  at(F.seam,dark,x+.931,.075,face-.047,1.162,2.237,.167,'jamb');
  at(F.white,0x627776,x+.931,.123,face-.101,1.011,2.112,.114,'leaf');
  at(F.cap,zinc,x+.931,.029,face-.21,1.216,.119,.451,'step',{tier:1});
  at(F.seam,slate,x+.931,2.329,face-.201,1.387,.085,.56,'drip',{tier:1});
}

function monitor(at,{x,z,w,d},height,rise,tile=4){
  const glass=tile===6;
  at(F.monitor,glass?patina:tile===5?chalk:brick,x,.018,z,w,height,d,'monitor',
    {profile:-1,rise,tile,style:tile});
  // A continuous outlet along the ridge. Thin barge boards, downstands
  // and the vertical glazing bars are fitted by the close industrial kit.
  at(F.seam,glass?zinc:slate,x,height+rise+.094,z,w+.552,.171,.361,'ridge');
  const lip=height-.592*rise/d;
  for(const side of [-1,1]){
    at(F.strake,slate,x,lip-.116,z+side*(.5*d+.103),w+.443,.118,.252,'fascia',{tier:1});
    at(F.seam,zinc,x,lip-.123,z+side*(.5*d+.298),w+.618,.167,.167,'gutter',{tier:1});
  }
}

// A pair of day bins over the dry store. The cones are inside insulated
// skirts and drain through the original floor. The dark pipe chase down
// the back is independent of the two risers at the filling point.
function malt(at){
  const z=.852,w=4.9,step=2.843,ring={profile:3};
  const high=13.227;
  for(const s of [-1,1]){
    const x=s*step;
    at(F.seam,slate,x,.016,z,w+.211,.334,w+.211,'curb',ring);
    at(F.seam,patina,x,.322,z,w-.291,2.224,w-.291,'skirt',ring);
    at(F.seam,steel,x,2.445,z,w+.157,.242,w+.157,'frame',ring);
    at(F.seam,s>0?0xc2b9a5:0xa8afad,x,2.629,z,w,high-2.629,w,
      'bin',{...ring,style:7});
    at(F.seam,zinc,x,high-.011,z,w+.095,.162,w+.095,'head',{...ring,tile:17});
    at(F.seam,slate,x,high+.112,z,1.783,.238,1.783,'flange',ring);
    at(F.seam,steel,x,high+.258,z,.733,.573,.733,'inlet',ring);
    at(F.seam,steel,x,high+.771,z,.648,.198,.648,'flange');
    // A fixed drop on the outside keeps each warm feed line clear of
    // the jacket and still lets the bolted seams move.
    at(F.seam,slate,x,.016,z+2.662,.47,.546,.47,'foot');
    at(F.seam,zinc,x,.534,z+2.662,.233,high-.529,.233,'feeder',{tier:1});
    for(let j=0;j<6;j++){
      at(F.seam,steel,x,2.689+j*1.969,z+2.475,.316,.088,.576,'clamp',{tier:1});
    }
  }
  // The maintenance landing bears on the two heads. Five ties brace
  // the fixed ladder in the widening gap towards the front of the bins.
  at(F.seam,slate,0,high+.133,z+.83,2.739,.133,1.401,'bridge',{tile:11});
  for(const h of [.478,3.287,6.173,9.082,12.026]){
    at(F.seam,steel,0,h,z+1.658,h<1?2.677:2.244,.12,.117,'tie',{tier:1});
  }
  at(F.seam,steel,0,high+.797,z,2*step,.138,.181,'link');
  at(F.seam,patina,0,.017,-2.871,2.483,high+.765,1.873,'chase');
  at(F.louvre,slate,0,high+.73,-2.871,2.403,.585,1.783,'louvre');
  at(F.cap,zinc,0,high+1.281,-2.871,2.721,.17,2.17,'hood',{tile:11});
  at(F.seam,steel,0,high+.769,-.787,.297,.232,3.328,'link');
}

export function roofPlant(b,a,wing,drop){
  const {w,d}=wing;
  const at=roof(b,a.h);
  const slab=(frame,tone=slate)=>{
    at(F.cap,tone,0,-drop,0,w+.486,drop+.036,d+.493,'roof',{tile:14,receiver:frame});
    if(a.wharf.plant==='hall')return;
    const height=a.h>7?.271:.169;
    // Raised verge on three sides. The remaining fall discharges
    // over the low strip into the planted court or an internal hopper.
    for(const dir of [-1,1]){
      at(F.strake,tone,dir*(.5*w+.099),.019,0,.241,height,d+.467,'verge');
      at(F.seam,zinc,dir*(.5*w+.099),height-.021,0,.291,.074,d+.48,'welt',{tier:1});
    }
    at(F.strake,tone,0,.017,.5*d+.102,w+.07,height,.23,'verge');
    at(F.seam,zinc,0,height-.018,.5*d+.102,w+.1,.074,.285,'welt',{tier:1});
  };
  switch(a.wharf.plant){
    case 'malt':{
      slab({x:0,z:.852,w:10.58,d:4.931});
      malt(at);
      break;
    }
    case 'lift':{
      const stairwell={x:-.197*w,z:.216*d,w:5.739,d:3.291};
      slab(stairwell);
      light(at,stairwell,3.538,slate);
      chiller(at,{x:.267*w,z:-.186*d,w:4.039,d:2.427},2);
      break;
    }
    case 'weaving':{
      const skylight={x:.097*w,z:1.928,w:w*.717,d:2.927};
      slab(skylight);
      monitor(at,skylight,1.37,1.78);
      monitor(at,{...skylight,z:-skylight.z},1.37,1.78);
      flue(at,-.376*w,2.038,4.366,.862,slate);
      break;
    }
    case 'drum':{
      chiller(roof(b,a.h+.086),{x:1.452,z:-.647,w:4.431,d:2.432},2);
      break;
    }
    case 'condenser':{
      const bank={x:.184*w,z:.121*d,w:7.18,d:2.627};
      slab(bank,zinc);
      chiller(at,bank,3);
      stair(at,-.283*w,-.159*d);
      flue(at,-.121*w,.308*d,2.215,.627);
      break;
    }
    case 'exchange':{
      const bank={x:-.18*w,z:.054*d,w:8.56,d:2.923};
      slab(bank);
      chiller(at,bank,3);
      for(const [v,H] of [[-1.97,6.143],[.38,5.796],[2.73,4.91]]){
        flue(at,.32*w,v,H,1.394,v<0?brick:chalk);
      }
      break;
    }
    case 'extract':{
      const vent={x:-.219*w,z:-.13*d,w:.313*w,d:.454*d};
      slab(vent,patina);
      light(at,vent,2.524,slate);
      for(const v of [-1.392,1.392])flue(at,w*.278,v,3.337,.899,zinc);
      break;
    }
    case 'kiln':{
      const strip={x:.085*w,z:-2.791,w:.682*w,d:3.486};
      slab(strip,zinc);
      monitor(at,strip,1.934,.871);
      monitor(at,{...strip,z:2.791},1.934,.871);
      flue(at,-.38*w,-1.597,5.044,1.143,brick);
      flue(at,-.38*w,1.682,5.044,1.143,brick);
      break;
    }
    case 'nursery':{
      const strip={x:0,z:-2.193,w:w-1.604,d:3.58};
      slab(strip,patina);
      monitor(at,strip,2.808,1.426,6);
      monitor(at,{...strip,z:-strip.z},2.808,1.426,6);
      break;
    }
    case 'laundry':{
      const strip={x:-.103*w,z:.341,w:.684*w,d:.498*d};
      slab(strip);
      monitor(at,strip,1.92,.805,6);
      flue(at,.373*w,-.724,4.719,1.041,brick);
      break;
    }
    case 'hall':{
      const top={x:0,z:0,w:w+.025,d:d+.029};
      slab(top,slate);
      monitor(at,top,1.364,5.442,5);
      const lintel=6.771;
      at(F.strake,dark,.189*w,lintel-.915,0,7.31,1.173,2.173,'flashing');
      at(F.louvre,slate,.189*w,lintel+.218,0,7.18,.702,2.026,'louvre');
      at(F.cap,zinc,.189*w,lintel+.879,0,7.73,.195,2.448,'vent',{tile:11});
      break;
    }
    case 'lantern':{
      const head={x:-.094*w,z:.076*d,w:.594*w,d:.336*d};
      slab(head,patina);
      monitor(at,head,1.02,.97,6);
      break;
    }
    case 'duct':{
      const rack={x:-.112*w,z:.063*d,w:.398*w,d:1.968};
      slab(rack);
      chiller(at,rack,2);
      break;
    }
    case 'hatch':{
      const opening={x:.196*w,z:-.158*d,w:2.265,d:1.823};
      slab(opening);
      light(at,opening,1.359,patina);
      break;
    }
  }
}
