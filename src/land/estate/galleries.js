import {cladding as F,bays,moduleHeight} from './plans.js';
import {estateKey,sunScreen} from './openings.js';
import {winterRooms,setback,airing,landings} from './housing.js';

// Section 10 has a long metal fascia and shallow sliding screens.
// Section 11 has deeper concrete cheeks. Both recess away from the
// surveyed boundary. The original door, apron and plinth stay in place.
const sections={
  sun:    {style:10,wall:0x725441,floor:0xd5c7aa,rail:0xa7b4ad,lip:0x473c30,cloth:0xd39966},
  sable:  {style:10,wall:0x755540,floor:0xbcb29d,rail:0x706453,lip:0x49372c,cloth:0xce9d6d},
  bronze: {style:10,wall:0x6a584d,floor:0x675e54,rail:0x90604b,lip:0x493e32,cloth:0xe1d0aa},
  zinc:   {style:10,wall:0x525a55,floor:0xcebd9d,rail:0x79928b,lip:0x535853,cloth:0xb5c5ae},
  fluted: {style:11,wall:0x414848,floor:0xd1cfc1,rail:0xb8b9ae,lip:0x817866,cloth:0x8fa09c}
};

// An insulated kerb and a strip of roof lights over the shared stair.
// On the longer leases there is room for a bank of collector panels too.
function studio(b,a,drop,kit){
  const {sw:w,sd:d,h}=a;
  const frame={x:-.219*w,z:.067*d,w:Math.min(w*.31,7.31),d:Math.min(2.568,.339*d)};
  const H=a.id===31642?.871:1.624;
  b.part(F.cap,0x83867e,w+.482,drop+.036,d+.493,0,h-drop,0,0,0,0,0,
    {element:'roof',tile:14,receiver:frame});
  b.part(F.strake,kit.wall,frame.w+.173,.326,frame.d+.173,frame.x,h+.022,frame.z);
  b.part(F.clerestory,kit.wall,frame.w,H,frame.d,frame.x,h+.306,frame.z);
  b.part(F.cap,kit.lip,frame.w+.462,.171,frame.d+.474,frame.x,h+H+.263,frame.z,0,0,0,0,{tile:11});
  if(w<17)return;
  const runs=d<9?1:2;
  for(let j=0;j<runs;j++){
    const x=.214*w,z=(j-.5*(runs-1))*2.951;
    const W=Math.min(w*.371,12.18);
    b.part(F.louvre,0x555452,W,.391,1.823,x,h+.019,z,0,0,0,1);
    b.part(F.array,0x44535c,W+.061,.123,1.896,x,h+.387,z,0,0,0,1);
  }
}

// The two shoes clear the rolled edge of the coping and bear on its
// top. Five enamel rods link the brackets. Each folded towel has two
// separate falls reaching different heights on the two sides of a rod.
function dry(at,x,y,cloth,small){
  const shoe=0x3b4b53,wire=0xd0caba;
  const part=(kind,c,u,v,z,w,h,d,item,style=0)=>at(kind,c,x+u,y+v-.5*h,z,w,h,d,item,1,{style});
  for(const u of [-.265,.265]){
    part(F.bronze,shoe,u,1.205,.087,.027,.026,.193,'hook');
    part(F.bronze,shoe,u,1.157,-.001,.026,.091,.022,'hook');
    part(F.bronze,shoe,u,1.114,.174,.022,.189,.026,'hook');
    part(F.bronze,shoe,u,1.039,.289,.022,.035,.251,'hook');
  }
  for(let i=0;i<5;i++){
    const z=.205+i*.047;
    part(F.seam,wire,0,1.041,z,.559,.011,.012,'rod');
    if(i!==1&&i!==4)continue;
    const left=i===1?.036:-.027,w=i===1?.402:.358;
    for(const s of [-1,1]){
      const drop=(i===1?.486:.324)+s*(i===1?.051:-.035);
      part(F.screen,i===1?cloth:small,left,1.051-.5*drop+s*.001,z+s*.006,
        w,drop,.014,'towel',i===1?1:2);
    }
  }
}

// Two fields of pressed glass brick straddle a continuous steel
// mullion. The end jambs and each landing channel overlap the masonry.
export function stairLight(b,a){
  const layout=landings.get(a.id);
  if(!layout)return;
  const {side,offset,blocks,frame}=layout;
  const turn=side&1,sign=side<2?1:-1;
  const bank=.5*(turn?a.sw:a.sd),width=.4*blocks+.34;
  const h=moduleHeight(a.use),n=a.baseFloors??a.floors;
  const part=(kind,tone,x,y,width,height,face,element)=>{
    const cx=sign*(x+offset),out=sign*(bank+(face-.066)*.5),d=face+.066;
    b.part(kind,tone,turn?d:width,height,turn?width:d,turn?out:cx,y,turn?-cx:out,0,0,0,0,
      {element,style:kind===F.clerestory?8+side:3});
  };
  part(F.clerestory,0x455451,0,h,width-.037,(n-1)*h-.09,.393,'glass blocks');
  for(const x of [-1,0,1]){
    const wide=x?.12:.1;
    part(F.bronze,frame,x*.5*(width-wide),h-.059,wide,(n-1)*h-.011,.432,'jamb');
  }
  for(let row=1;row<=n;row++){
    part(F.bronze,frame,0,row*h-.203,width+.038,row===n?.211:.406,.469,'landing');
    part(F.seam,0x827665,0,row*h-.21,width+.051,.036,.487,'weep');
  }
}

export function gallery(b,a){
  const [side,section,group]=a.order.gallery;
  const {sw:w,sd:d,mass,stone,use}=a;
  const n=a.baseFloors??a.floors;
  b.part(use,mass,w,moduleHeight(use),d,0,0,0,0,0,stone,0,{site:a.id,door:a.door,style:a.style,floors:1});
  const {drop,kit}=veranda(b,a,{side,section,group,w,d,n,room:winterRooms.get(a.id)});
  if(!a.deck)studio(b,a,drop,kit);
}

// A converted warehouse can carry the same kit over a two-storey
// plinth. Work in the upper wing's own frame, including its returns.
export function veranda(b,a,{side,section,group,w,d,n,startLevel=1,room,mass=a.mass,passage,
  style:finish=a.style,racks=airing.get(a.id)}){
  const kit=sections[section],style=kit.style,deep=style===11;
  const h=moduleHeight(a.use),top=h*n,base=h*startLevel;
  const turn=side&1,sign=side<2?1:-1;
  const width=turn?d:w,span=turn?w:d;
  const depth=setback[style];
  const count=bays(width,F.ceramic),unit=width/count;
  const tenant=(a.seed+.3867)%1;
  const along=turn?0:sign,across=turn?sign:0;
  const levels=a.wharf?.floors;
  const lining={site:a.id,style:finish,floors:n-startLevel,tenant,inlay:4*style+side,gallery:side,passage,levels};
  b.part(F.ceramic,mass,turn?w-depth:w,top-base,turn?d:d-depth,
    -.5*depth*across,base,-.5*depth*along,0,0,0,0,lining);
  // Work from the outer face. Positive z points out toward the street.
  const at=(kind,finish,x,y,z,W,H,D,part,level=0,meta=null)=>{
    const out=.5*span+z;
    b.part(kind,finish,turn?D:W,H,turn?W:D,along*x+across*out,y,
      along*out-across*x,0,0,0,level,{element:part,...meta});
  };
  // Non-wall parts can carry the local front direction and section on
  // the same unused rise word as the upstairs wall. Codes 10 and 11
  // mark soffits, 12 the internal partitions, 13 and 14 the two ends.
  const inlay=section=>({inlay:4*section+side});
  const drop=deep?.276:.188;
  const blade=deep?.259:.136;
  const border=deep?.293:.226;
  const railTop=1.169;
  const end=i=>(i-.5*count)*unit;
  const [lo,hi,colour]=room??[count,count];
  const runs=room?[[0,lo],[hi,count]]:[[0,count]];
  if(room){
    const left=end(lo)-(lo===0?.154:.027),right=end(hi)+(hi===count?.154:.027);
    const back=-depth-.067,front=.226;
    at(F.loft,colour,(left+right)*.5,base,.5*(front+back),right-left,top-base,front-back,'winter',0,
      {site:a.id,style:side,inlay:1,tenant:(a.seed+.617)%1,floors:n-startLevel,levels});
    // The winter bays sit on their own returned beam. A narrow folded
    // cover shields the floor joint and laps over the cladding below.
    at(F.white,kit.floor,.5*(left+right),base-drop,.5*front,right-left+.03,drop+.024,
      front+.394,'beam');
    for(let j=startLevel+1;j<n;j++)at(F.bronze,kit.lip,.5*(left+right),j*h-.059,front+.077,
      right-left+.051,.112,.201,'cover',1);
  }
  for(const [first,last] of runs){
    if(first===last)continue;
    // Full-height masonry closes the two ends. Intermediate partitions
    // stop short of the rail in the lighter metal-framed galleries.
    for(const i of [first,last]){
      if(i>0&&i<count)continue;
      at(F.white,kit.floor,Math.sign(end(i))*(.5*width-.5*blade+.124),
        base-.061,.5*(border-depth)-.053,blade,top-base-.045,depth+border+.106,'cheek',0,inlay(i===0?13:14));
    }
    for(let i=first+group;i<last;i+=group){
      const back=-depth-.0485,front=deep?.318:-.1095;
      at(deep?F.white:F.strake,deep?kit.floor:kit.wall,end(i),base-.067,(front+back)*.5,
        blade,top-base-.041,front-back,'divider',0,inlay(12));
    }
    const left=end(first)-(first===0?.154:.018),right=end(last)+(last===count?.154:.018);
    const centre=.5*(end(first)+end(last)),length=end(last)-end(first);
    const soffitTop=(a.deck?.161:drop)+.023;
    const deck=(y,gap,thickness,part)=>at(F.white,kit.floor,.5*(left+right),y-gap,
      .5*(border-depth)-.113,right-left,thickness,depth+border+.226,part,0,inlay(style));
    deck(top,soffitTop,.038,'ceiling');
    for(let row=startLevel;row<n;row++){
      const y=row*h;
      deck(y,drop-.031,drop,'slab');
      const glazed=!deep&&section!=='bronze';
      const guard=length-.012;
      at(glazed?F.railing:F.strake,kit.rail,centre,y+.018,.081,
        guard,railTop-(glazed?.151:.047),.106,'guard',0,{style:glazed?1:0});
      if(glazed){
        // Each upright coincides with a joint in the glass below. Leave
        // an 86 mm open band between the interlayer and the coping.
        const count=Math.ceil(guard/1.38);
        for(let j=0;j<=count;j++){
          const x=centre+guard*(j/count-.5);
          at(F.bronze,kit.lip,x,y+1.003,.081,.047,.146,.071,'stanchion');
        }
      }
      at(F.bronze,kit.lip,centre,y+railTop-.047,.083,length+.011,.073,.146,'cap');

      // The outer roller belongs to the household behind this bay. Slab
      // depth and the edge of the roof terrace differ at the top storey.
      for(let i=first;i<last;i++){
        const key=estateKey(a,side,i,row-startLevel,tenant);
        const fraction=sunScreen(key);
        if(!fraction)continue;
        const soffit=row+1===n?soffitTop:drop-.031;
        const high=y+h-soffit-.029;
        const length=fraction*(h-soffit-.089);
        const x=end(i+.5),wide=unit-blade-.107;
        at(F.screen,kit.cloth,x,high-length,-.302,wide,length+.051,.024,'shade',0,{tenant:key});
        at(F.bronze,kit.lip,x,high-length-.019,-.302,wide+.024,.052,.049,'bar',1);
        for(const edge of [-1,1]){
          at(F.seam,kit.lip,x+edge*(.5*wide+.006),y+.011,-.302,.026,high-y+.037,.048,'track',1);
        }
      }
    }
  }
  for(const [floor,col,offset,cloth,small] of racks??[]){
    dry(at,end(col+.5)+offset,floor*h,cloth,small);
  }
  return {drop,kit};
}
