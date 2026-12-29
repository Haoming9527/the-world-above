import * as T from 'three';
import {Y,TAU,rng,mix,smooth,clamp} from '../base/space.js';
import {group,box,cyl,peg,wire,panel,leaf,paper} from '../base/form.js';
import {join} from '../quay/finish.js';
import {plaque,paint,arrow,label,flower,disk,line} from '../quay/wayfinding.js';
import {turn,half,both,walk,frame,walls,east,west,lane,path} from './site.js';

const opening=2.338;
const shade='#204640',butter='#f1e7c9',verdigris='#7aaf9d',copper='#d7994b';
// Older bricks rise out of the soil below the replaced lime wash. A
// slotted cap clears the iron sockets so each side can move separately.
function course(ctx,item,a,b){
  const {app,K,m,rand}=ctx;
  const {at,place}=item;
  const n=Math.max(4,Math.ceil((b-a)/2.817));
  const w=(b-a)/n;
  const quay=place==='Water gate',school=place==='School orchard',blind=place==='Landing';
  for(let j=0;j<n;j++){
    const u=a+w*(j+.5),f=at(u),t=rand(.712,1.087);
    K.set(f);
    // Inside the wall is -Z.
    const hose=(quay&&u< -14.14)||(school&&u< -9.31);
    const h=hose?1.158:quay?.782:blind?.711:.544;
    K.box(m.concrete,0,.052,0,w+.009,.322,.348,{tone:.597});
    K.box(m.brick,0,h*.5+.06,0,w+.002,h-.021,.283,{tone:t,u:2.973*j,v:0});
    K.box(m.cinder,0,.209,0,w+.003,.086,.316,{tone:.783,level:2});
    K.box(m.brick,0,.122,0,w-.01,.174,.352,
      {tone:t*.628,level:2,color:0xb4af91,u:2.92*j,v:0});
    const peak=h+.129;
    K.box(m.seal,0,h+.054,0,w,.035,.311,{level:2});
    for(let i=-1;i<=1;i++){
      const l=w/3,x=i*l;
      const centre=x+rand(-.0008,.001);
      ctx.course.stone(f,centre,h+.115);
      K.box(m.limestone,centre,h+.115,.002,l-rand(.004,.008),.113,.382,
        {level:1,tone:t*rand(.591,.927),u:x+w*j});
      if(rand()<.33){
        K.box(m.cinder,x,h+.02,.144,l*.94,.011,.027,{level:3,tone:.573});
      }
    }
    // Stays for training branches plus eye bolts on the old brickwork.
    const top=1.357+(quay?.115:0);
    const taller=hose?top+.31:top;
    const post=at(u-.5*w+.057);
    K.set(post);
    K.box(m.steelBlue,0,(peak+taller)/2,-.018,.052,taller-peak+.12,.069,{level:1});
    K.box(m.guard,0,peak+.059,-.018,.089,.065,.104,{level:2});
    K.box(m.champagne,0,taller+.063,-.018,.068,.04,.086,{level:3,tone:.618});
    for(const e of both){
      K.post(m.rail,.032*e,peak+.094,.019,.007,.027,{level:4,seg:6});
    }
    K.set(f);
    const end=j===n-1;
    ctx.course.bar(f,taller);
    K.box(m.powder,0,taller,0,w+.012,.044,.052,{level:1});
    K.box(m.fumed,0,taller+.033,0,w-.006,.035,.065,{level:2,swap:true,tone:rand(.77,.981)});
    const low=peak+.136;
    const levels=hose?2:quay?3:4;
    for(let i=0;i<levels;i++){
      const y=mix(low,taller-.134,i/Math.max(1,levels-1));
      ctx.course.stay(f,y);
      K.box(m.rail,0,y,-.051,w+.004,.009,.008,{level:2,tone:.688});
      K.box(m.rail,-w*.5+.058,y,-.04,.05,.021,.096,{level:3});
    }
    if(end||j===0||j%3===2){
      const x=end?w*.5-.051:-w*.5+.061;
      if(end)K.box(m.steelBlue,x,(peak+taller)*.5,-.017,.052,taller-peak+.141,.068,{level:2});
      K.box(m.brick,x,.5*(h+.158),0,.347,h+.196,.387,{level:1,tone:t*.848});
      K.box(m.limestone,x,h+.239,0,.437,.082,.472,{level:1,tone:t*.757});
    }
    K.block(0,.652,0,w+.016,1.494,.352);
    // Creepers colonise the outside of a few old sections. Keep them
    // out of the five metres used by the sliding gate.
    if((quay||blind||school)&&Math.abs(u)>4.786&&rand()<.42){
      const scale=rand(.34,.61);
      const p=f.intrinsic(rand(-.62,.62),.005,.39);
      app.woods.plant('shrub',p.x,p.z,{size:scale,h:.01,shade:.84,solid:false,theta:u});
    }
  }
}

function pier(K,m,x,high,b){
  const crown=high+.144;
  K.box(m.concrete,x,.136,0,b+.097,.399,b+.131,{tone:.734});
  K.box(m.brick,x,high*.5+.129,0,b,high-.157,b,{tone:.971,u:x});
  K.box(m.limestone,x,.354,0,b+.099,.134,b+.109,{tone:.741,level:1});
  K.box(m.limestone,x,high+.057,0,b+.048,.082,b+.059,{level:1,tone:.864});
  K.box(m.cinder,x,crown,0,b+.067,.096,b+.078,{tone:.798,level:1});
  K.box(m.limestone,x,crown+.094,0,b+.14,.11,b+.143,{tone:.882});
  K.box(m.ochre,x,crown+.151,0,b+.101,.026,b+.103,{level:2,tone:.614});
  K.block(x,high*.5,0,b+.089,high+.198,b+.121);
  // Recessed sockets on opposite faces.
  for(const s of both){
    const z=s*(b/2+.011);
    K.box(m.sable,x,high*.713,z,b*.46,.313,.045,{level:2});
    K.box(m.lamp,x,high*.713,z+s*.028,b*.33,.223,.032,{level:2});
    K.box(m.powder,x,high*.713+.159,z+s*.049,b*.511,.049,.159,{level:2});
    for(const dy of [-.067,0,.067])K.box(m.oil,x,high*.713+dy,z+s*.054,b*.411,.011,.022,{level:3});
  }
}

function entrance(ctx,openingLine){
  const {app,K,m,letters}=ctx;
  const {f,place,angle}=openingLine;
  const school=place==='School orchard',main=place==='East gate';
  const wood=school||main,k=wood?.641:.496;
  const h=wood?2.911:1.939;
  K.set(f);
  const x0=opening+.5*k;
  for(const d of both)pier(K,m,d*x0,h,k);
  const holder=f.align(group(letters,place+' · enamel'));
  if(wood){
    for(const s of both){
      K.box(m.powder,0,2.79,s*.349,2*x0+.338,.175,.092,{level:1});
      K.box(m.fumed,0,2.972,s*.337,2*x0+1.183,.24,.145,{level:1,swap:true});
      K.box(m.steelBlue,0,3.116,s*.331,2*x0+1.183,.064,.111,{level:2});
    }
    const length=2*x0+1.165;
    for(let i=-6;i<=6;i++){
      K.box(m.fumed,length*.075*i,3.214,0,.111,.14,1.188,{level:1,tone:.957+.11*Math.sin(i)});
      K.box(m.rail,length*.075*i,3.29,0,.117,.023,1.198,{level:2,tone:.68});
    }
    for(const s of both){
      K.box(m.champagne,s*x0,2.914,.414,.14,.266,.02,{level:2});
      K.peg(m.steelBlue,[s*x0,2.746,-.391],[s*x0,2.428,-.829],.031,{level:3});
      K.peg(m.powder,[s*x0,2.46,-.85],[s*x0,2.449,-.421],.033,{level:2});
    }
  }
  const plaqueY=wood?2.774:1.699;
  if(wood){
    K.box(m.champagne,0,plaqueY,.427,4.007,.512,.071,{level:2});
    K.box(m.powder,0,plaqueY,.041,4.072,.536,.795,{level:1});
    plaque(holder,m,[0,plaqueY,.472],[3.962,.475],(g,w,h)=>{
      g.fillStyle=shade;g.fillRect(0,0,w,h);
      flower(g,104,91,105,copper);
      label(g,'Old Seed Garden',225,139,122,butter,'left',477,'Newsreader',884);
      line(g,'#af8d55',2,1193,38,1193,153);
      label(g,main?'EAST GATE':'ORCHARD   03',w-64,110,46,butter,'right',546,'Manrope',301);
    },0,{plate:m.powder,emissive:.526,resolution:1600});
    plaque(holder,m,[0,plaqueY,-.424],[3.97,.472],(g,w,h)=>{
      g.fillStyle=shade;g.fillRect(0,0,w,h);
      flower(g,95,h*.51,91,copper);
      label(g,main?'East gate':'Tamarind Station',222,h*.716,92,butter,'left',567,'Manrope',912);
      arrow(g,w-123,h*.5,87,-half,butter);
    },turn,{emissive:.427,resolution:1232,thick:.068});
  }else{
    const x=-x0;
    K.box(m.powder,x,2.371,0,.143,.497,.182,{level:1});
    plaque(holder,m,[x,2.502,0],[1.461,.416],(g,w,h)=>{
      g.fillStyle=shade;g.fillRect(0,0,w,h);
      label(g,'Old Seed Garden',w*.5,h*.662,78,butter,'center',493,'Newsreader',w-63);
      line(g,copper,3,32,h*.827,w-32,h*.827);
    },0,{emissive:.429,thick:.113});
  }
}

// Two mounted runners, outboard of the wall. The continuous sliding
// coordinates drive both visible leaves and collision at the same instant.
function eastGate(ctx){
  const {app,K,m}=ctx;
  const origin=frame(east,lane,half);
  const rail=.534;
  const groupGate=origin.align(group(app.scene,'East gate · nursery track'));
  K.set(origin);
  K.box(m.powder,0,.057,rail,9.812,.053,.223,{level:1});
  K.box(m.steel,0,.085,rail,9.701,.017,.024,{level:3});
  const contact=m.ochre.clone(),jade=0x5b9873;
  contact.emissive.setHex(0x98bf83);contact.emissiveIntensity=.346;
  contact.color.setHex(jade);contact.name='Track clear';
  const eye=paper(296,296,(g,w,h)=>{
    g.fillStyle='#28423e';g.fillRect(0,0,w,h);
    disk(g,148,148,109,'#ba945c');disk(g,148,148,102,'#24423a');
    for(const d of both)arrow(g,148+d*45,146,67,d<0?turn:0,'#f3da9f');
    line(g,butter,6,148,99,148,194);
  },{metalness:.162,roughness:.476});
  const gates=both.map(d=>{
    const g=group(groupGate,'East gate · cedar');
    const length=2.436;
    for(const s of both){
      box(g,m.steelBlue,[s*(length/2-.051),1.013,0],[.103,1.869,.091],.002);
      box(g,m.fumed,[0,1.013+s*.765,0],[length-.083,.142,.071],.003,{swap:'z'});
      box(g,m.seal,[s*1.213,.863,0],[.018,1.375,.087],.002);
      cyl(g,m.steel,[s*.977,.148,0],.051,.091,16,.051,[half,0,0]);
      box(g,m.oil,[s*.977,.157,0],[.156,.073,.119],.004);
    }
    peg(g,m.champagne,[-d*1.141,.291,0],[d*1.116,1.746,0],.027,12);
    for(const s of both){
      for(const y of [.321,1.797]){
        const plate=group(g,'Riveted corner',[s*1.137,y,-.052]);
        panel(plate,m.powder,[0,0,0],[.139,.161,.012],.018,.002);
        for(const u of both)for(const v of both)
          cyl(plate,m.champagne,[.041*u,.053*v,-.009],.0089,.013,6,.0089,[half,0,0]);
      }
    }
    box(g,m.oil,[0,1.167,.007],[2.205,.047,.048],.004);
    box(g,m.powder,[0,1.174,-.044],[2.236,.036,.052],.003);
    for(let i=-8;i<=8;i++){
      const x=i*.133;
      box(g,m.rail,[x,1.013,0],[.023,1.416,.021],.002);
      const board=box(g,m.fumed,[x,.687,-.036],[.102,.996,.04],.002);
      const uv=board.geometry.attributes.uv;
      for(let t=0;t<uv.count;t++)uv.setXY(t,uv.getX(t)+i*.314,uv.getY(t)+Math.sin(i*.632)*.14);
      for(const y of [.325,1.108])cyl(g,m.guard,[x,y,-.057],.006,.008,8,.006,[half,0,0]);
    }
    for(const side of both){
      panel(g,m.powder,[-d*1.128,1.128,side*.047],[.246,.321,.033],.029,.002);
      for(const u of both)for(const v of both)cyl(g,m.satin,[-d*1.128+u*.089,1.129+v*.126,side*.069],.0073,.012,8,.0073,[half,0,0]);
      const c=group(g,'Touch bar',[-d*1.128,1.128,side*.068],side<0?turn:0);
      panel(c,m.brass,[0,0,0],[.157,.186,.021],.014,.002);
      leaf(c,eye,[0,.011,.0109],[.126,.126]);
      box(c,m.guard,[0,-.071,.0108],[.093,.015,.008],.001);
      box(c,contact,[0,-.071,.0154],[.081,.008,.002],.0007);
    }
    join(g);
    // Dynamic prisms are evaluated globally even when they cross a bin.
    const hit=app.barriers.box(east+rail,lane,length,.128,-.034,2.031,half,()=>true);
    return {g,d,hit};
  });
  for(const s of both){
    K.box(m.powder,s*2.633,.232,rail+.23,.537,.398,.257,{level:1});
    K.box(m.rail,s*2.633,.441,rail+.23,.576,.036,.271,{level:2});
    K.block(s*2.633,.382,rail+.23,.567,.652,.253);
    K.box(m.steelBlue,s*2.577,1.892,.368,.235,.149,.161,{level:2});
    K.box(m.copper,s*2.577,1.87,.418,.176,.122,.044,{level:3});
    K.box(m.steelBlue,s*2.577,1.907,.572,.238,.09,.194,{level:2});
    const x=s*4.98;
    K.box(m.steelBlue,x,.997,rail,.154,1.934,.211,{level:1});
    K.block(x,.976,rail,.179,1.951,.228);
    K.box(m.rubber,x-s*.131,.911,rail,.113,.561,.121,{level:2});
    K.box(m.oil,x,.084,rail,.285,.167,.287,{level:2});
    // Finger guards around the pockets beside the two piers.
    for(const z of [rail+.108,rail-.12]){
      K.box(m.steelBlue,s*3.772,1.185,z,2.419,.054,.045,{level:2});
      for(const y of [.458,.824,1.503,1.785])K.box(m.rail,s*3.772,y,z,2.379,.016,.019,{level:2});
    }
    K.block(s*3.761,1,rail,2.393,2.058,.298);
  }
  const relay=origin.point(0,1.122,rail);
  const state={open:false,travel:0,slide:0,busy:false};
  function sense(){
    const {p,flight}=app.user;
    return !flight&&p.y<1.967&&Math.abs(p.z-lane)<opening+.27&&Math.abs(p.x-east-rail)<.477;
  }
  const attach=()=>{
    state.slide=smooth(0,1,state.travel);
    state.busy=state.travel>0&&state.travel<1;
    contact.emissive.setHex(state.busy?0xfba638:0x98bf83);
    contact.emissiveIntensity=state.busy?2.31:state.open?1.636:.346;
    contact.color.setHex(state.busy?0xd18c31:jade);
    const offset=1.224+state.slide*2.312;
    for(const {g,d,hit} of gates){
      g.position.set(d*offset,0,rail);hit.z=lane-g.position.x;
    }
  };
  function update(dt){
    if(state.travel>.039&&sense())state.open=true;
    const last=state.travel;
    state.travel=clamp(last+(state.open?1:-1)*dt/3.113,0,1);
    if(state.travel!==last){
      attach();
      if((state.travel===1||!state.travel)&&Math.abs(app.user.p.x-east)<32)
        app.sound.play('latch',relay,.563);
    }
  }
  app.actions.add({id:'east-gate',point:relay,label:()=>state.open?'Close the east gate':'Open the east gate',
    radius:1.14,reach:4.241,enabled:()=>Math.abs(app.user.p.y)<.275&&Math.abs(app.user.p.z-lane)<2.32,
    use:()=>{
      if(state.open&&sense())return {message:'Step clear of the track'};
      state.open=!state.open;app.sound.play('latch',relay,.331);
    }});
  app.world.mechanisms.push(update);
  app.quay.light.decorate(groupGate);attach();
  return {group:groupGate,gates,update,state};
}
export function enclose(ctx){
  for(const wall of walls()){
    const space=wall.place==='School orchard'||wall.place==='East gate'?.641:.496;
    course(ctx,wall,wall.lo+.136,-opening-space);
    course(ctx,wall,opening+space,wall.hi-.136);
    entrance(ctx,wall);
  }
  return eastGate(ctx);
}
