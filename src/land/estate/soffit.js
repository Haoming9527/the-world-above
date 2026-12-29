import {cladding as F} from './plans.js';

// Diffuse form factor from a downward-facing patch to one vertical
// rectangle. Integrate d*y/(pi*(x*x+y*y+d*d)^2) first over y (between
// zero and drop), then over the two horizontal bounds measured from P.
export function courtWall(d,x,width,drop){
  const reach=Math.hypot(d,drop);
  const lo=x-width*.5,hi=x+width*.5;
  const near=Math.atan2(hi,d)-Math.atan2(lo,d);
  const far=Math.atan2(hi,reach)-Math.atan2(lo,reach);
  return Math.max(0,(near-far*d/reach)/(2*Math.PI));
}

export function factors(section,x,z){
  const {south:A,north:B,drop}=section;
  const term=(face,d)=>courtWall(Math.max(.002,d),face[1]-x,face[2],drop);
  return [term(A,A[0]+z),term(B,B[0]-z)];
}

function encode(section,x,z){
  const [a,b]=factors(section,x,z);
  // Each wall subtends less than half the incident hemisphere.
  // Keep both weights in one exactly representable Float32 integer.
  return Math.round(a*8190)+4096*Math.round(b*8190);
}

// Cross ribs land inside the longitudinal box girders. The access
// plates return to the deck between ribs. Light channels are recessed
// just inboard of each girder and stop before the rib junctions.
export function linkFloor({piece},a,section){
  const {width,span,south,north}=section;
  const estimate=(u,z)=>encode(section,u,z);
  const beamWidth=width>10?.355:.294;
  const opening=width-2*beamWidth-.322;
  const A=south[0]-.139,B=north[0]-.139;
  const count=Math.max(2,Math.ceil((A+B)/3.044)),pitch=(A+B)/count;
  const columns=Math.max(3,Math.ceil((opening-.372)/1.661));
  const module=(opening-.372)/columns;
  if(!a.links)a.links=[];
  a.links.push({...section,opening,count,pitch,module,columns});
  const silver=0xaaa99f,dark=0x585855,bronze=0x896c4b;
  function add(col,x,z,w,d,h,bottom,kind){
    // Heights measured down from the structural deck's underside.
    const l=x-.5*w,r=x+.5*w,b=z-.5*d,t=z+.5*d;
    const transfer=[estimate(l,b),estimate(r,b),estimate(l,t),estimate(r,t)];
    piece(F.soffit,col,x,-bottom,z,w,h,d,1,0,{inlay:kind,transfer});
  }
  for(const side of [-1,1]){
    const x=.5*side*(opening+beamWidth);
    add(dark,x,0,beamWidth,span-.056,.362,.331,1);
    add(bronze,x,0,beamWidth+.086,span-.039,.065,.385,1);
    add(silver,x,0,beamWidth-.082,span-.034,.021,.397,1);
    add(0xa09c91,side*(width*.5-.052),0,.072,span-.023,.111,.078,1);
  }
  // The two support lines need not have equal width. Seat each end
  // inside its own occupied wing, carrying any offset on the cross beam.
  for(const side of [-1,1]){
    const f=side<0?south:north;
    const left=Math.max(-width*.5+.075,f[1]-.5*f[2]+.271);
    const right=Math.min(width*.5-.075,f[1]+.5*f[2]-.271);
    const x=(left+right)*.5,z=side*(f[0]-.146),length=right-left;
    add(0x555756,x,z,length,.584,.485,.445,1);
    add(0x8b8478,x,z,length+.077,.621,.071,.494,1);
    add(0x494b49,x,z-side*.052,length-.163,.422,.028,.513,1);
    for(const end of [-1,1]){
      const u=x+end*(length*.5-.687);
      add(0x59615f,u,z,.869,.627,.269,.675,1);
      add(0x8a857b,u,z,.911,.66,.046,.701,1);
      add(0x816346,u,z-side*.306,.635,.073,.139,.652,1);
    }
  }
  for(let i=0;i<=count;i++){
    const z=i*pitch-A;
    add(dark,0,z,opening+.037,.116,.241,.233,1);
    add(0x78817a,0,z,opening+.049,.192,.035,.256,1);
    if(i===count)continue;
    const centre=z+.5*pitch;
    for(let j=0;j<columns;j++){
      const x=module*(j+.5-.5*columns);
      const shade=[0xb2ada1,0xb1ada2,0xb7b3a9,0xb3afa4][(a.id+j*41+i*3)%4];
      const lights=j===0?2.1:j===columns-1?2.2:2.;
      add(shade,x,centre,module-.011,pitch-.136,.072,.064,lights);
    }
    for(const dir of [-1,1]){
      const x=dir*(opening*.5-.097);
      add(dark,x,centre,.157,pitch-.117,.156,.145,1);
      add(0xe1d6b5,x,centre,.067,pitch-.311,.032,.155,3);
      add(0xe3d4af,x-dir*.076,centre,.018,pitch-.378,.051,.143,4);
    }
  }
}
