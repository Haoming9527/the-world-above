import {WATER,mix,upAt,TAU} from '../base/space.js';
import {S,H,half,pi,here,signs} from './works.js';
import {plaque,hood} from './inscriptions.js';

export const low=-1.5-H;
export const rampBreaks=[[-30.4,0],[-13.8,low/2],[-11.6,low/2],[5,low]];
export const stair={x0:22.806,x1:25.409,z:-37.52,n:11,run:.399};
const rim=-36.801,rampInner=-38.606,rampOuter=-41.094;
const east=stair.x1,west=-8.103,edge=-48.934,shore=-44.111;
const name='The intake landing';
const mid=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5];

// The crew gate is part of the guard, between two full-height posts.
// It is latched from the working side of the berth. The public walking
// map keeps the whole spring-line envelope on the far side.
function crewGate(k,a,b,height){
  const p=k.p,width=b[0]-a[0]-.124;
  k.frame((a[0]+b[0])*.5,a[1],a[2],0,()=>{
    k.box(p.green,0,height-.029,0,width,.058,.063);
    k.detail(1,()=>{
      const rim=width*.5-.027;
      for(const s of signs)k.box(p.green,s*rim,height*.532,0,.051,height-.103,.06);
      k.box(p.green2,0,.117,0,width-.099,.176,.051);
      k.box(p.ochre,0,.156,.027,width-.112,.021,.008);
      for(const f of [.338,.675])k.rod(p.green2,[-rim,height*f,0],[rim,height*f,0],.019,{seg:8,open:true});
      k.line(p.green2,[-rim,.173,-.034],[rim,height-.063,-.034],.036,.036);
      k.rod(p.bronze,[-rim-.017,height,.004],[rim+.017,height,.004],.031,{seg:9});
      for(const y of [.174,.962]){
        const x=-rim-.053;
        k.box(p.bronze,x,y,.042,.174,.093,.028);
        k.rod(p.bronze,[x,y-.074,.051],[x,y+.072,.051],.033,{seg:12});
        k.rod(p.brass,[x,y-.083,.051],[x,y+.084,.051],.019,{seg:9});
      }
      k.box(p.iron,rim+.053,.908,.044,.184,.124,.035);
      k.box(p.bronze,rim-.027,.913,.079,.261,.042,.036);
      k.box(p.ochre,rim-.119,.893,.095,.043,.091,.04);
      k.ring(p.zinc,rim-.136,.847,.124,.038,.009,{seg:18,cross:6});
      k.box(p.green2,rim-.136,.808,.124,.062,.078,.039);
      k.rod(p.brass,[rim-.136,.806,.142],[rim-.136,.806,.151],.018,{seg:10});
    });
  });
}

export function guard(k,a,b,{height=1.135,style='green',base=.098,skip=false,space=1.78,gate=-1}={}){
  const p=k.p;
  const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
  const material=style==='zinc'?p.zinc:style==='bronze'?p.bronze:p.green2;
  const rail=style==='zinc'?p.zinc:p.bronze;
  const n=Math.max(1,Math.ceil(length/space));
  const at=(f,y=0)=>[a[0]+dx*f,mix(a[1],b[1],f)+y,a[2]+dz*f];
  const low=Math.min(a[1],b[1])-.162;
  const high=Math.max(a[1],b[1])+height;
  const centre=mid(a,b);
  // A common corner gets a single foot and post, even where a sloped
  // flight changes its pitch or the older rail meets a later extension.
  const feet=k.railPosts??=[];
  k.block(centre[0],centre[2],Math.abs(dx)+.088,Math.abs(dz)+.088,low,high);
  for(let i=0;i<=n;i++){
    const j=i/n;
    const [x,y,z]=at(j);
    const present=feet.some(q=>Math.abs(q[0]-x)<.056&&Math.abs(q[2]-z)<.056&&Math.abs(q[1]-y)<.043);
    if((!skip||i<n)&&!present){
      feet.push([x,y,z]);
      k.box(material,x,y+height*.495,z,.064,height,.064,{faces:15});
      k.detail(1,()=>{
        k.box(material,x,y+.046,z,.143,.092,.143,{faces:31});
        k.box(rail,x,y+height-.077,z,.086,.063,.086);
        k.box(rail,x,y+.117,z,.086,.059,.086);
      });
    }
    if(i===n)continue;
    if(i===gate){crewGate(k,at(j),at((i+1)/n),height);continue}
    k.line(material,at(j,height-.021),at((i+1)/n,height-.021),.058,.066);
    k.detail(1,()=>{
      k.rod(rail,at(j,height),at((i+1)/n,height),.034,{seg:9,open:true});
      for(const offset of [.333,.675])k.rod(material,at(j,height*offset),at((i+1)/n,height*offset),.019,{seg:7,open:true});
      if(base>0)k.line(material,at(j,base*.5),at((i+1)/n,base*.5),base,.036);
    });
  }
}

function apron(k){
  const p=k.p;
  k.box(p.plinth,-7.5,-2.346,-37.26,75,4.335,.52,{step:1.19});
  // Splash, high water and dry courses are all tied to one constant
  // radius, including the marks on the infill between the sheet piles.
  const wet=WATER-H;
  k.box(p.jet,-7.5,wet+.035,-37.522,75,.516,.049,{step:1.133,faces:49});
  k.box(p.dark,-7.5,wet+.318,-37.537,75,.064,.022,{step:1.182,faces:49});
  k.box(p.pale,-7.5,-.099,-37.26,75,.198,.52,{step:.732});
  k.floor(-45,30,-37.52,-37,0,'Tamarind Quay');
  k.detail(1,()=>{
    for(let i=0;i<50;i++){
      const x=-44.25+i*1.5;
      k.box(p.cut,x+.742,-.104,-37.26,.012,.203,.526,{faces:17});
      const w=.272;
      k.box(p.blue,x,-1.961,-37.57,w,3.42,.116,{step:.762,faces:29});
      for(const h of [-.497,wet+.47]){
        k.box(p.iron,x,h,-37.654,w+.019,.157,.046);
        for(const sign of signs)k.rod(p.bronze,[x+.085*sign,h,-37.676],[x+.085*sign,h,-37.705],.028,{seg:6});
      }
    }
  });
  const rail=(x0,x1)=>guard(k,[x0,0,rim],[x1,0,rim],{height:1.16,base:0});
  rail(-44.921,-42.071);rail(-39.147,-33.536);rail(-30.394,stair.x0);rail(east,29.921);
}

function gritted(k,x0,x1,z0,z1,h0,h1){
  const p=k.p,z=(z0+z1)*.5;
  const zSpan=z1-z0,w=x1-x0;
  const fill=(m,l,r,low,high,offset=0)=>{
    const y=x=>mix(h0,h1,(x-x0)/w)+offset;
    k.quad(m,[l,y(l),high],[r,y(r),high],[r,y(r),low],[l,y(l),low],
      {step:.419,uv:(x,y,z)=>[x,z]});
  };
  // Bolt-up lengths follow the constant grades between rest platforms.
  const n=Math.ceil(w/1.426);
  for(let i=0;i<n;i++){
    const a=x0+w*i/n,b=x0+w*(i+1)/n;
    fill(p.cement,a+.004,b-.004,z0,z1);
    k.detail(1,()=>{
      for(const edge of [z0+.184,z1-.184]){
        fill(p.ochre,a+.005,b-.005,edge-.026,edge+.026,.0037);
      }
    });
  }
  const dz=Math.atan2(h1-h0,w),length=Math.hypot(h1-h0,w);
  k.box(p.steel,(x0+x1)*.5,(h0+h1)*.5-.129,z,length,.236,zSpan,{rot:[0,0,dz],step:1.16});
  k.detail(1,()=>{
    for(const z of [z0+.063,z1-.063]){
      k.box(p.iron,(x0+x1)*.5,(h0+h1)*.5-.204,z,length,.31,.182,{rot:[0,0,dz],step:1.54});
      k.box(p.zinc,(x0+x1)*.5,(h0+h1)*.5-.367,z,length,.041,.212,{rot:[0,0,dz],step:1.54});
    }
  });
  k.floor(x0,x1,z0,z1,x=>mix(h0,h1,(x-x0)/w),name);
}
function pilings(k,x,y,z,r=.172){
  const p=k.p;
  k.rod(p.green2,[x,-4.84,z],[x,y-.206,z],r,{seg:10});
  k.detail(1,()=>{
    k.rod(p.iron,[x,-2.836,z],[x,-2.391,z],r+.021,{seg:12});
    k.box(p.zinc,x,y-.334,z,.526,.159,.493);
    k.rod(p.bronze,[x,y-.53,z],[x,y-.437,z],r+.068,{seg:10});
  });
}

function gangway(k){
  const p=k.p;
  // A short level platform, two 16.6 metre grades, then a level walkway
  // carried out to the timber landing. Each run drops exactly 809.5 mm.
  gritted(k,-33.629,-30.4,rampOuter,-37.52,0,0);
  const rail=(a,b)=>guard(k,a,b,{style:'zinc',height:1.113});
  rail([-33.536,0,rim],[-33.536,0,rampOuter+.086]);
  rail([-30.394,0,rim],[-30.394,0,rampInner-.086]);
  rail([-33.536,0,rampOuter+.086],[-30.4,0,rampOuter+.086]);
  for(let j=1;j<rampBreaks.length;j++){
    const [a,y]=rampBreaks[j-1],[b,h]=rampBreaks[j];
    gritted(k,a,b,rampOuter,rampInner,y,h);
    for(const z of [rampOuter+.086,rampInner-.086])guard(k,[a,y,z],[b,h,z],{style:'zinc',height:1.113,skip:j<3});
  }
  gritted(k,5,8.571,shore,rampInner,low,low);
  rail([5,low,rampInner-.086],[8.491,low,rampInner-.086]);
  rail([8.491,low,rampInner-.086],[8.491,low,shore-.096]);
  rail([5.036,low,rampOuter+.086],[5.036,low,shore-.096]);
  for(const [x,h] of [[-32.023,0],[-30.08,-.019],[-22.1,low*.25],[-12.71,low*.5],
    [-3.30,low*.75],[4.69,low+.015],[7.579,low]]){
    for(const z of [rampOuter+.339,rampInner-.334])pilings(k,x,h,z,.144);
    k.box(p.iron,x,h-.394,(rampInner+rampOuter)*.5,.238,.264,2.432);
  }
  k.shot('ramp',-31.356,0,-39.91,-4.63,low*.861,-39.95);
}

function steps(k){
  const p=k.p;
  const {x0,x1,z,n,run}=stair,w=x1-x0,x=(x0+x1)/2;
  const dy=low/n;
  for(let j=0;j<n;j++){
    const h=dy*(j+1),z1=z-j*run,z0=z1-run;
    k.floor(x0,x1,z0,z1,h,name,'metal');
    k.box(p.cement,x,h-.113,(z0+z1)/2,w,.226,run,{step:.442});
    k.detail(1,()=>{
      k.box(p.steel,x,h-.025,z0+.026,w-.134,.061,.051);
      k.box(p.ochre,x,h+.004,z0+.048,w-.248,.006,.036);
      k.box(p.zinc,x,h-.127,z0+.007,w-.167,.065,.012);
    });
  }
  const foot=z-n*run;
  gritted(k,x0,x1,shore,foot,low,low);
  for(const sx of [x0+.093,x1-.093]){
    const a=[sx,0,rim],b=[sx,0,z],c=[sx,low,foot],d=[sx,low,shore-.091];
    const rail={style:'zinc',height:1.081,skip:true};
    guard(k,a,b,rail);guard(k,b,c,{...rail,base:0,space:1.209});guard(k,c,d,{...rail,skip:false});
    k.line(p.green2,[sx,-.291,z],[sx,low-.291,foot],.135,.362);
    pilings(k,sx,low,foot-.571,.127);
  }
  // Maintenance cabinet, where the old seal is returned to the keeper.
  k.frame(x1+.516,0,-36.512,pi,()=>{
    k.block(0,0,.791,.381);
    k.detail(1,()=>{
      k.box(p.green2,0,.619,0,.683,1.223,.364,{step:.337});
      k.box(p.patina,0,1.241,0,.739,.057,.42);
      k.box(p.bronze,0,.767,-.189,.591,.029,.051);
      k.box(p.shadow,0,.686,-.186,.531,.072,.024);
      plaque(k,'work',0,1.007,-.204,.401,.344,true);
      hood(k,0,1.203,-.174,.466,.152);
      k.box(p.green,0,.327,-.193,.566,.509,.043);
      k.rod(p.lustre,[.217,.326,-.206],[.217,.326,-.254],.023,{seg:8});
    });
  });
  k.shot('stairs',x,0,-36.203,x,low+.743,-43.278);
  k.shot('seal',x1+.551,0,-35.216,x1+.516,1.007,-36.287);
}

function timber(k){
  const p=k.p;
  k.floor(west,east,edge,shore,low,name,'deck');
  const count=218,w=(east-west)/count;
  k.box(p.jet,(west+east)/2,low-.216,(edge+shore)/2,east-west,.341,shore-edge,{step:1.47});
  // The bearer takes the edges of 148 mm boards. Gaps are open down
  // to the dark supporting deck. Each board runs across the landing.
  for(let i=0;i<count;i++){
    const left=west+w*i+.0031,right=left+w-.0062;
    const depth=shore-edge;
    const tone=k.rng(.803,1.098),u=k.rng(0,1.73),v=k.rng(0,1.533);
    k.quad(p.weathered,[left,low,shore],[right,low,shore],[right,low,edge],[left,low,edge],
      {step:.391,tone,u,v});
    k.detail(1,()=>{
      const x=(left+right)*.5;
      k.box(p.weathered,x,low-.029,(edge+shore)*.5,w-.0062,.058,depth,{step:5,faces:15,tone,v,u});
    });
    if(i%6===0)for(const z of [edge+.412,shore-.416]){
      k.detail(2,()=>k.rod(p.zinc,[left+w*.39,low-.006,z],[left+w*.39,low+.003,z],.0118,{seg:6}));
    }
  }
  for(let i=0;i<6;i++){
    const x=mix(west+.391,east-.391,i/5);
    for(const z of [edge+.384,shore-.429])pilings(k,x,low,z);
    k.box(p.green2,x,low-.417,(edge+shore)*.5,.334,.228,shore-edge-.013);
  }
  for(const z of [edge,shore])k.box(p.green2,(east+west)*.5,low-.194,z,east-west,.325,.062,{step:1.23});
  // The rubber rubbing strip is nearly flush with the maximum overhang.
  k.box(p.rubber,(east+west)*.5,low-.318,edge+.037,east-west,.124,.088,{step:1.376});
  k.detail(1,()=>{
    for(let i=0;i<14;i++){
      const x=mix(west+.283,east-.283,i/13);
      k.box(p.rubber,x,low-.531,edge+.026,.214,.883,.121);
      k.box(p.zinc,x,low-.218,edge-.035,.229,.092,.024);
    }
  });
}

function bollard(k,x){
  const p=k.p;
  // The Oriole's lines terminate at z=2.798 relative to her hull. Let
  // the heave work against a broad waist, below a mushroom-shaped head.
  k.frame(x,low,-48.652,0,()=>{
    k.box(p.green2,0,.025,0,.446,.052,.392);
    k.rod(p.iron,[0,.041,0],[0,.259,0],.109,{seg:16,taper:.91});
    k.rod(p.green2,[0,.247,0],[0,.313,0],.142,{seg:18,taper:1.192});
    k.rod(p.bronze,[0,.31,0],[0,.331,0],.169,{seg:18});
    k.detail(1,()=>{
      k.rod(p.green,[0,.321,0],[0,.364,0],.162,{seg:18,taper:.852});
      for(const sx of signs)for(const sz of signs){
        k.rod(p.zinc,[sx*.165,.036,sz*.138],[sx*.165,.074,sz*.138],.025,{seg:6});
      }
      for(const h of [.108,.152])k.ring(p.creamPaint,0,h,0,.129,.023,{rot:[half,0,.052],cross:7,seg:22});
    });
  });
}

function tender(k){
  const p=k.p;
  const a=west+.113,b=east-.111,z=edge+.135,l=shore-.096;
  const rail=(x0,z0,x1,z1,style='green')=>guard(k,[x0,low,z0],[x1,low,z1],{style});
  rail(a,z,a,l);rail(b,z,b,l);
  rail(a,l,5.036,l);rail(8.491,l,stair.x0+.093,l);
  // Mooring bights and the warehousing apron are beyond the visitor
  // guard. Keep the bow and stern spring lines fully clear of the fence.
  rail(a,z,-4.303,z);rail(14.324,z,b,z);
  for(const x of [-4.303,14.324])rail(x,z,x,-47.637);
  guard(k,[-4.303,low,-47.637],[14.324,low,-47.637],{gate:7});
  for(const side of signs)bollard(k,5+side*7.994);
  k.detail(1,()=>{
    k.frame(8.486,low,-47.628,pi,()=>{
      k.box(p.green2,0,.738,0,.092,.659,.113);
      plaque(k,'notice',0,.742,-.078,.719,.536);
      hood(k,0,1.072,-.022,.747,.184);
    });
    // Lifebuoys, complete with four wraps and a separate grab line.
    for(const x of [-5.34,16.046]){
      k.frame(x,low,-47.916,0,()=>{
        const y=.894;
        k.block(0,0,.157,.159,0,1.334);
        k.box(p.green2,0,.66,0,.081,1.338,.083);
        k.box(p.bronze,0,1.235,0,.265,.094,.097);
        k.ring(p.red,0,y,.127,.292,.074,{seg:28,cross:10});
        k.ring(p.creamPaint,0,y,.127,.39,.011,{seg:32,cross:6});
        for(let j=0;j<4;j++){
          const a=TAU*j*.25;
          k.ring(p.creamPaint,0,y,.127,.292,.076,{seg:5,cross:10,arc:.339,rot:[0,0,a-.169]});
          k.rod(p.creamPaint,[.341*Math.cos(a),y+.341*Math.sin(a),.127],[.39*Math.cos(a),y+.39*Math.sin(a),.127],.019,{seg:6});
        }
      });
    }
  });
  k.visitor(15.638,low,-46.561,pi+.379);
  k.shot('boat',5.764,low,-45.698,4.681,low+1.299,-51.68);
  k.shot('gate',9.371,low,-46.294,8.629,low+.881,-47.685);
  k.shot('lines',-4.874,low,-47.048,1.701,low+.887,-50.618);
  k.shot('berth',18.819,low,-46.175,8.033,low+1.565,-50.776);
  k.shot('harbor',14.754,low,-46.867,-11.148,3.116,-11.049);
}

export function landing(k){
  apron(k);gangway(k);steps(k);timber(k);tender(k);
}

export function landingActions(k){
  const x=stair.x1+.516;
  const view=(id,label,x,y,z,d,eye,wide)=>{
    const point=here(x,y,z);
    k.app.actions.add({id,label,point,radius:.289,reach:1.913,enabled:({p})=>p.z>point.z+.117,
      inspect:{eye:here(x,eye,z+d),target:point,up:upAt(S+x),vertical:34,horizontal:wide,back:'Step back'}});
  };
  view('seal-note','Read the repair slip',x,1.007,-36.287,.816,1.142,39);
  view('oriole-notice','Read the landing board',8.486,low+.742,-47.536,1.076,low+1.024,46);
}
