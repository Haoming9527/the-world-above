import * as T from 'three';
import {group,box,cyl,ring,ball,peg,wire,panel,leaf,quad,paper} from '../base/form.js';
import {HOME,rng} from '../base/space.js';
import {paint,label,arrow,line,disk,flower,plaque} from './wayfinding.js';
import {join,sides} from './finish.js';
import {HALL,FRONT,AXIS} from './address.js';

const half=Math.PI/2;

function parcels(root,m){
  const unit=group(root,'Post room',[-2.856,0,4.389]);
  box(unit,m.walnut,[0,.647,.162],[2.315,1.219,.334],.011);
  box(unit,m.sable,[0,.052,.111],[2.211,.102,.273],.005);
  box(unit,m.cinder,[0,1.249,.164],[2.384,.051,.376],.007,{swap:true});
  for(let i=0;i<7;i++){
    const x=(i-3)*.319;
    box(unit,m.fumed,[x,.583,.323],[.308,.961,.029],.004,{u:.285*i,v:.251*i});
    box(unit,m.oil,[x,.934,.332],[.155,.039,.025],.004);
    box(unit,m.brass,[x,.933,.348],[.123,.013,.015],.002);
    box(unit,m.rail,[x,1.144,.331],[.309,.137,.023],.004);
    box(unit,m.metal,[x,1.171,.343],[.25,.019,.013],.002);
    box(unit,m.champagne,[x,1.179,.351],[.248,.014,.012],.002,{rot:[.346,0,0]});
    const mat=paper(256,77,(g,w,h)=>{
      g.fillStyle=paint.enamel;g.fillRect(0,0,w,h);label(g,'17  '+String.fromCharCode(65+i),128,56,47,paint.ivory,'center');
    });
    leaf(unit,mat,[x,1.118,.345],[.113,.034]);
    cyl(unit,m.guard,[x+.094,1.119,.343],.013,.011,16,undefined,[half,0,0]);
    if(i===2||i===6)box(unit,m.white,[x,1.158,.371],[.184,.004,.083],.001,{rot:[.26,0,i===2?.02:-.047]});
  }
  const parcel=group(unit,'Delivery',[-.527,1.276,.171],.067);
  box(parcel,m.hessian,[0,.106,0],[.421,.212,.283],.007);
  box(parcel,m.walnut,[0,.212,0],[.397,.002,.044],.0006);
  for(const sign of sides){
    box(parcel,m.white,[sign*.126,.214,0],[.006,.003,.287],.00071);
    box(parcel,m.white,[sign*.126,.106,.142],[.006,.212,.002]);
  }
  box(parcel,m.white,[.023,.163,.144],[.147,.062,.001]);
  box(parcel,m.ochre,[-.137,.08,.144],[.103,.043,.001]);
  box(unit,m.fumed,[0,2.12,.046],[2.283,1.17,.064],.007);
  box(unit,m.hessian,[0,2.119,.08],[2.215,1.103,.008]);
  const sheet=paper(1536,864,(g,w,h)=>{
    g.fillStyle='#ded6b6';g.fillRect(0,0,w,h);
    label(g,'TAMARIND QUAY    /    GARDEN COMMITTEE',78,118,31,paint.enamel,'left',700);
    flower(g,w-139,114,96,paint.enamel);
    line(g,paint.enamel,3,77,182,w-78,182);
    label(g,'Keepers of the trees',74,355,121,paint.enamel,'left',520,'Newsreader',980);
    label(g,'22 April       08.00       East orchard gate',81,438,46,'#974c31');
    label(g,'Help the school graft the first pears of spring.',81,575,44,paint.ink,'left',495);
    label(g,'Find us past the tram, on the path to the river.',81,647,44,paint.ink,'left',495);
    label(g,'Bring your own gloves. We’ll bring the tea.',81,719,44,paint.ink,'left',495);
    g.translate(1297,484);g.rotate(.21);g.fillStyle='#968b34';
    g.beginPath();g.moveTo(-14,-99);g.bezierCurveTo(-71,-92,-139,-6,-127,75);
    g.bezierCurveTo(-123,165,108,174,114,68);g.bezierCurveTo(106,-16,60,-105,-14,-99);g.fill();
    line(g,'#6a4c35',12,-6,-67,1,-151,21,-185);
    g.fillStyle='#4c623f';g.beginPath();g.moveTo(6,-156);g.quadraticCurveTo(-135,-211,-136,-110);
    g.quadraticCurveTo(-73,-73,6,-156);g.fill();
  });
  leaf(unit,sheet,[-.289,2.1,.087],[1.235,.694],[0,0,-.017]);
  for(const i of sides)for(const j of sides)ball(unit,m.brass,[-.29+.562*i,2.1+j*.307,.087],.009,12);
  const note=paper(512,690,(g,w,h)=>{
    g.fillStyle='#294f50';g.fillRect(0,0,w,h);
    const c='#ede2ca';
    label(g,'Reed',40,152,109,c,'left',450,'Newsreader');
    label(g,'Line',40,239,109,c,'left',450,'Newsreader');
    label(g,'APRIL     /    6341',43,594,31,c,'left',700);
    label(g,'Pier 2      06.10 – 19.40',43,637,28,c,'left',470);
    for(let y=0;y<10;y++){
      const h=352+9*y;g.beginPath();g.moveTo(-20,h);
      for(let x=-20;x<538;x++)g.lineTo(x,h+.077*x+(30+y*1.025)*Math.sin(x*.011+.047*y));
      g.strokeStyle=y===4?'#cb904e':c;g.lineWidth=y===4?9:3;g.stroke();
    }
  });
  leaf(unit,note,[.717,2.187,.087],[.484,.652],[0,0,.065]);
  ball(unit,m.ochre,[.687,2.462,.09],.011,16);
  box(unit,m.champagne,[0,2.682,.094],[2.236,.023,.056],.005);
  box(unit,m.lamp,[0,2.666,.094],[2.207,.012,.043],.003);
}

const plinth=4.994;

// The leaves move relative to their mounts. Keep these same transforms for
// the full-travel clearance test. Zero selects the pair beside the glazing.
export function galleryPlants(side){
  if(side===0)return [
    ['pachira',[-4.45,.001,7.393],1.439,1.076],
    ['tomato',[-3.913,.001,7.58],-1.047,.899]
  ];
  const x=plinth*side,east=side===1;
  return [
    // Turn the long shoot into the gallery and the vines clear of their neighbours.
    [east?'pachira':'calathea',[x,.291,5.218],east?-1.73:-1.3,east?.954:1.14],
    ['heart',[x,.345,4.728],east?.441:-2.166,.857]
  ];
}

function gardenHall(root,m,plant){
  // The sprung bench is carried by the balustrade uprights.
  const rest=group(root,'Waiting bench',[3.672,0,7.911]);
  for(const dx of [-1.095,0,1.095]){
    box(rest,m.powder,[dx,.205,.061],[.071,.405,.082],.006);
    box(rest,m.powder,[dx,.372,-.014],[.061,.048,.489],.005);
    box(rest,m.powder,[dx,.537,.189],[.061,.673,.056],.005,{rot:[.123,0,0]});
    box(rest,m.rail,[dx,.026,.063],[.149,.052,.264],.006);
    for(const j of sides)cyl(rest,m.brass,[dx,.056,.066+.091*j],.008,.013,6);
  }
  for(let k=0;k<6;k++){
    const z=-.247+.079*k;
    box(rest,m.fumed,[0,.422,z],[2.526,.054,.074],.007,{swap:true,u:.113*k,v:.24*k});
    for(const x of sides)cyl(rest,m.brass,[x*1.096,.449,z],.00425,.002,18);
  }
  for(let i=0;i<3;i++){
    box(rest,m.oak,[0,.636+i*.093,.137+i*.0114],[2.512,.087,.057],.006,{swap:true,u:.1*i,rot:[.123,0,0]});
  }
  // Small scars of denser, darker stone cap each anchored head.
  for(const side of sides){
    const x=plinth*side;
    box(root,m.cinder,[x,.227,5.15],[.671,.458,1.448],.016);
    box(root,m.resin,[x,.459,5.15],[.556,.024,1.324],.011);
    for(const placement of galleryPlants(side))plant(root,...placement);
    box(root,m.powder,[x,.096,5.15],[.708,.085,1.471],.008);
  }
  for(const placement of galleryPlants(0))plant(root,...placement);
}

export function createGallery(parent,m,plants,keep=false){
  const root=group(parent,'The gallery',[0,HALL,0]);
  const rand=rng(546);
  const plant=(g,id,xyz,yaw,size=1)=>{
    const p=plants.plant(id);const original=p.material;
    p.material=original.clone();p.material.onBeforeCompile=original.onBeforeCompile;
    p.material.customProgramCacheKey=original.customProgramCacheKey;
    p.position.set(...xyz);p.rotation.y=yaw;p.scale.setScalar(size);
    g.add(p);
  };
  box(root,m.concrete,[0,-.193,6.368],[11.145,.317,4.015],.009);
  box(root,m.cinder,[0,-.023,6.313],[10.84,.022,3.995]);
  const z0=4.376;
  const w=10.8/18,d=(8.22-z0)/6;
  for(let k=0;k<6;k++)for(let i=0;i<18;i++){
    const x=(i-8.5)*w,z=z0+(k+.5)*d;
    box(root,m.tread,[x,-.012,z],[w-.002,.024,d-.002],.0012,{u:rand(0,1.99),v:rand(0,1.99)});
  }
  for(const s of sides){
    const x=s*5.47;
    box(root,m.concrete,[x,1.47,6.37],[.14,3.081,4.054],.003);
    box(root,m.seal,[s*5.383,.072,6.387],[.036,.143,4.042],.003);
    box(root,m.limestone,[s*4.81,1.498,4.294],[1.264,3.017,.174],.006);
    // A replaceable facing sits over the reverse of the party wall.
    const from=s===-1?-4.244:AXIS+.614,to=s===-1?AXIS-.614:4.241;
    const width=to-from;
    box(root,m.limestone,[(from+to)*.5,1.474,4.383],[width,2.957,.016],.001);
    box(root,m.walnut,[(from+to)*.5,.058,4.4],[width,.114,.032],.002,{swap:true});
    for(let i=0;i<13;i++){
      box(root,m.fumed,[s*5.37,1.495,5.489+i*.201],[.081,3.09,.093],.003,{u:.159*i,v:.127*i});
    }
  }
  box(root,m.limestone,[AXIS,2.693,4.382],[1.229,.661,.018]);
  box(root,m.rail,[AXIS,.002,4.428],[1.207,.005,.096],.0014);
  box(root,m.sable,[AXIS,.006,4.784],[1.182,.013,.596],.004);
  for(let i=0;i<39;i++)box(root,m.hessian,[AXIS,.014,4.505+i*.01462],[1.15,.005,.01],.001);
  box(root,m.concrete,[0,3.134,6.347],[11.162,.291,4.146],.006);
  box(root,m.soffit,[0,2.977,6.36],[10.77,.03,3.99]);
  for(const side of sides){
    for(const z of [4.911,7.879]){
      box(root,m.oil,[side*2.772,2.931,z],[5.06,.06,.081],.012,{swap:true});
      box(root,m.lamp,[side*2.772,2.902,z],[4.93,.014,.053],.004);
    }
    const a=side<0?-5.43:AXIS+1.527,b=side<0?AXIS-1.527:5.43,w=b-a,c=(a+b)/2;
    const z=8.216;
    box(root,m.concrete,[c,.066,z],[w,.135,.213],.007);
    box(root,m.oil,[c,.139,z],[w,.042,.164],.004);
    const n=4;
    for(let i=0;i<=n;i++){
      const x=a+i*w/n;
      box(root,m.powder,[x,1.522,z],[.04,2.94,.071],.004);
      box(root,m.champagne,[x,1.521,z-.038],[.019,2.899,.026],.002);
      box(root,m.sable,[x,.233,z],[.069,.231,.09],.004);
      if(i!==0)quad(root,m.glass,[x-.5*w/n,1.56,z],[w/n-.002,2.812]);
    }
    box(root,m.walnut,[c,1.026,z-.051],[w,.073,.099],.009,{swap:true});
    box(root,m.champagne,[c,.982,z-.039],[w,.019,.056],.002);
    box(root,m.fumed,[c,2.78,z-.05],[w,.273,.114],.004,{swap:true});
  }
  box(root,m.cinder,[AXIS,.001,8.21],[3.104,.003,.086],.0009);
  for(const side of sides){
    box(root,m.rail,[AXIS+side*.917,.0021,8.232],[.488,.004,.11],.001);
  }
  // The raised lettering belongs to the dwelling rather than the lift lobby.
  plaque(root,m,[1.25,1.54,4.409],[.484,.261],(g,w,h)=>{
    g.fillStyle=paint.enamel;g.fillRect(0,0,w,h);
    flower(g,106,147,93,paint.brass);
    label(g,'17 D',416,222,167,paint.ivory,'center',500,'Newsreader');
    line(g,paint.brass,2,61,272,w-61,272);
    label(g,'L I A N   ·   1 7 D',w/2,348,40,paint.ivory,'center',500);
  },0,{plate:m.champagne,thick:.028,emissive:.105});
  parcels(root,m);
  gardenHall(root,m,plant);
  const fixed=keep?null:join(root);
  return {root,fixed};
}

export function galleryActions(actions){
  const point=(x,y,z)=>new T.Vector3(x,HALL+y,z);
  const enable=u=>u.local&&u.p.z>4.42&&u.p.z<FRONT;
  actions.add({id:'orchard-card',label:'Read the garden notice',enabled:enable,point:point(-3.14,2.1,4.479),radius:.655,reach:2.923,sound:'paper',
    inspect:{eye:point(-3.14,2.076,5.918),target:point(-3.14,2.1,4.479),vertical:33,horizontal:49,back:'Look up'}});
  actions.add({id:'waiting-bench',label:'Rest in the gallery',enabled:enable,point:point(3.672,.495,7.862),radius:.662,reach:2.01,
    inspect:{eye:point(3.329,1.19,7.869),target:point(-1.001,1.31,7.286),vertical:62,horizontal:54,back:'Stand up'}});
}
