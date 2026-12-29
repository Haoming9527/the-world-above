import * as T from 'three';
import {group,add,scaleUV} from '../base/form.js';
import {B,C,P,Q,R,W,color,V,plate,lathe,art,patch,bar,H,PI,TAU,AX,AZ,flat,move,signs} from './supply.js';
import {can} from './bench.js';

function illustration(g,p,id,w,h,frame){
  const z=.034;
  B(g,p.aged,[0,0,.017],[w+.034,h+.034,.035],.003);
  B(g,p.stock,[0,0,z+.002],[w,h,.006]);
  art(g,p,id,[0,0,z+.0053],w-.019,h-.019);
  for(const s of signs){
    B(g,frame,[s*(w*.5+.0085),0,z+.003],[.022,h+.039,.019],.0015);
    B(g,frame,[0,s*(h*.5+.0085),z+.003],[w-.004,.022,.019],.0015,{swap:true});
  }
}

function hangingWheel(room,p,x,tire){
  const g=group(room,tire?'Bead seat':'Replacement rim',[x,2.888,-5.148]);
  const R0=tire?.328:.310;
  const t=tire?.023:.0125;
  const hook=R0-t-.011;
  B(g,p.dark,[0,hook,.017],[.056,.128,.034],.004);
  C(g,p.bronze,[0,hook+.045,.036],.008,.007,6,AZ);
  C(g,p.iron,[0,hook,.066],.011,.127,12,AZ);
  C(g,p.dark,[0,hook,.127],.023,.013,12,AZ);
  if(tire){
    R(g,p.rubber,[0,0,.079],R0,t,null,52,8);
    R(g,p.cork,[0,0,.093],R0-.007,.0094,null,52,6);
    R(g,p.stock,[0,0,.098],R0-.002,.0045,null,52,5);
    R(g,p.shadow,[0,0,.081],R0+.018,.006,null,52,5);
    // Paper inventory band crosses the tyre and returns behind the bead.
    const band=group(g,'Hold band');
    band.rotation.z=-1.96;
    B(band,p.card,[0,R0,.08],[.104,.051,.052],.006);
    B(band,p.oxide,[.037,R0,.081],[.013,.052,.053],.004);
  }else{
    lathe(g,p.nickel,[0,0,.078],[[.295,-.005],[.303,-.012],[.315,-.014],[.322,-.014],
      [.322,-.009],[.315,-.009],[.315,.009],[.322,.009],[.322,.014],[.308,.014],
      [.303,.012],[.295,.005],[.295,-.005]],48,AZ);
    R(g,p.dark,[0,0,.091],.307,.005,null,48,5);
    for(let i=0;i<24;i++){
      const a=i*TAU/24,x0=.295*Math.cos(a),y0=.295*Math.sin(a);
      C(g,p.iron,[x0,y0,.078],.003,.011,6,[0,0,a-H]);
    }
  }
}

function sign(room,p){
  const g=group(room,'Painted fascia',[.507,2.912,-5.148]);
  B(g,p.ink,[0,0,.014],[1.793,.441,.032],.005);
  B(g,p.bronze,[0,0,.03],[1.773,.42,.007],.003);
  art(g,p,'track',[0,0,.034],1.743,.392);
  for(const s of signs)for(const t of signs)
    C(g,p.bronze,[.877*s,t*.19,.036],.006,.008,6,AZ);
}

function broom(room,p){
  const g=group(room,'Sweep and pan',[-2.859,0,-4.053],H);
  const bristles=p.matte(0x79533a);
  // Split bundles bear on the terrazzo. The two metal ears on the face of
  // the old push broom take the load from the inclined shaft.
  for(let i=0;i<18;i++){
    const x=(i-8.5)*.021;
    const brush=B(g,i%7===1||i%5===0?p.umber:bristles,
      [x,.034,.143],[.021,.068,.075-.003*Math.cos(i*6)],0,{rot:[0,.015*Math.sin(i),0]});
    brush.scale.y=1-.0015*(1+Math.sin(i*5));
    brush.position.y=.034*brush.scale.y;
  }
  B(g,p.aged,[0,.076,.144],[.411,.038,.094],.006,{swap:true});
  B(g,p.indigo,[0,.095,.143],[.118,.015,.078],.005);
  for(const s of signs)C(g,p.nickel,[s*.043,.104,.143],.007,.006,6);
  const base=[0,.097,.143],end=[0,1.608,.078];
  P(g,p.wood,base,end,.014,12);
  P(g,p.iron,base,[0,.195,.139],.018,12);
  C(g,p.teal,end,.016,.071,12);
  B(g,p.fog,[0,1.431,.023],[.106,.071,.049],.005);
  for(const s of signs)C(g,p.ink,[s*.024,1.431,.072],.012,.06,10,AZ);
  // A pressed dustpan clips around the lower part of the shaft.
  const pan=group(g,'Pressed dustpan',[0,.339,.185]);
  pan.rotation.x=.06;
  B(pan,p.indigo,[0,.078,0],[.264,.188,.009],.003);
  B(pan,p.iron,[0,-.012,.007],[.267,.014,.013]);
  B(pan,p.blue,[0,.170,.032],[.264,.011,.068]);
  for(const s of signs)plate(pan,p.indigo,[s*.13,0,0],
    [[0,0],[.004,.17],[.064,.17],[.057,.118],[.025,.029]],.006,[0,-H,0]);
  P(pan,p.blue,[0,.166,.031],[0,.318,-.040],.014,10);
  C(pan,p.ink,[0,.315,-.039],.017,.046,12);
  B(g,p.dark,[0,.646,.144],[.023,.039,.063],.004);
}

function trackPump(room,p) {
  const g=group(room,'Track pump',[-2.615,0,-2.679],H-.177);
  B(g,p.ink,[0,.013,0],[.241,.026,.144],.009);
  for(const s of signs){
    Q(g,p.tread,[.076*s,.0265,0],[.077,.122],flat);
    B(g,p.dark,[s*.077,.03,0],[.061,.008,.018]);
  }
  C(g,p.iron,[0,.036,0],.046,.023,16);
  C(g,p.honey,[0,.326,0],.027,.594,18);
  for(const h of [.065,.566,.608])C(g,p.ink,[0,h,0],.029,.016,18);
  C(g,p.dark,[0,.621,0],.031,.025,18);
  C(g,p.nickel,[0,.683,0],.013,.107,14);
  C(g,p.ink,[0,.739,0],.029,.055,16);
  C(g,p.aged,[0,.746,0],.017,.303,14,AX);
  for(const s of signs)C(g,p.dark,[s*.148,.746,0],.019,.012,12,AX);
  W(g,p.rubber,[[.018,.059,0],[.06,.063,0],[.11,.26,.053],[.105,.69,.05],
    [.096,.776,0],[.097,.753,-.037],[.095,.504,-.035],[.05,.248,-.053]],.007,7,25);
  C(g,p.ink,[.05,.216,-.053],.011,.076,9);
  C(g,p.bronze,[.05,.188,-.053],.012,.025,9,AX);
}

function historicFrame(room,p) {
  const g=group(room,'Display · nickel brazed steel', [2.859,1.90,-3.35],-H);
  const tube=p.coat(0xc58540),trim=p.coat(0x4c6863);
  const BB=[0,0,.183],seat=[-.157,.531,.183],head=[.383,.538,.183];
  const low=[.441,.367,.183];
  const goose=(a,b,t)=>a.map((x,i)=>x*(1-t)+b[i]*t);
  const pipe=(a,b,r,s=tube,n=14)=>{
    const axis=V(b).sub(V(a)),length=axis.length();
    if(length<.083)return P(g,s,a,b,r,n);
    // Socket shadows at both ends must stop at the braze. Sample each
    // additional length of painted tube independently of the fittings.
    const geo=new T.CylinderGeometry(r,r,length,n,Math.ceil(length/.091),true);
    scaleUV(geo,TAU*r,length);
    const run=color(add(g,geo,s.mat,goose(a,b,.5)),s);
    run.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
    return run;
  };
  // Two double-padded wall arms carry the top tube under the lugs.
  for(const x of [-.071,.281]){
    const y=.506+(x+.157)*.013;
    B(g,p.ink,[x,y,.016],[.062,.212,.034],.004);
    for(const s of signs)C(g,p.iron,[x,y+s*.082,.035],.009,.006,6,AZ);
    C(g,p.iron,[x,y,.119],.01,.218,12,AZ);
    C(g,p.rubber,[x,y,.184],.013,.054,12,AZ);
    C(g,p.ink,[x,y+.009,.226],.011,.039,10);
  }
  pipe(BB,seat,.017);
  pipe(BB,low,.021);
  pipe(seat,head,.016);
  pipe(low,head,.022);
  for(const [a,b,r] of [[BB,seat,.0188],[BB,low,.0227],[seat,head,.018],[low,head,.024]]){
    for(const t of [0,.941])pipe(goose(a,b,t),goose(a,b,t+.059),r,trim,16);
  }
  for(const t of [.212,.246,.692,.728])pipe(goose(seat,head,t),goose(seat,head,t+.017),.0168,p.cream);
  pipe(goose(BB,seat,.482),goose(BB,seat,.621),.0177,trim);
  pipe(goose(BB,low,.348),goose(BB,low,.382),.0217,p.cream);
  for(const t of [.41,.545]){
    C(g,p.steel,move(goose(BB,low,t),0,0,.021),.004,.0048,7,AZ);
  }
  pipe(head,goose(low,head,1.137),.0215,p.iron);
  pipe(goose(low,head,-.155),low,.021,p.steel);
  const seatTop=goose(BB,seat,1.073);
  pipe(seat,seatTop,.0187);
  pipe(goose(BB,seat,1.047),seatTop,.021,p.nickel);
  pipe(goose(BB,seat,1.072),goose(BB,seat,1.075),.014,p.shadow);
  // Open bottom bracket, with the machined retaining edge exposed.
  lathe(g,p.nickel,BB,[[.017,-.038],[.026,-.038],[.028,-.035],[.028,.036],
    [.026,.039],[.017,.039],[.017,-.038]],20,AZ);
  R(g,p.dark,move(BB,0,0,.039),.021,.0026,null,24,5);
  for(const s of signs) {
    const rear=[-.437,.062,.183+s*.067],front=[.58,.062,.183+s*.052];
    W(g,tube,[move(BB,0,0,s*.021),[-.107,.012,.183+s*.046],[-.301,.044,.183+s*.062],
      rear],.0095,8,12);
    W(g,tube,[move(seat,0,0,s*.011),[-.216,.444,.183+s*.031],
      [-.354,.221,.183+s*.058],rear],.0083,8,12);
    const fork=goose(low,head,-.181),yoke=move(fork,.008,-.013,s*.041);
    pipe(fork,yoke,.016,trim);
    W(g,tube,[yoke,[.522,.181,.183+s*.052],[.547,.111,.183+s*.052],
      front],.013,10,11);
    for(const point of [rear,front]){
      plate(g,p.iron,point,[[-.014,.011],[-.015,-.003],[-.012,-.016],[-.006,-.016],
        [-.006,.001],[.006,.001],[.006,-.016],[.014,-.014],[.016,.015]],.009);
    }
  }
}

function cartons(g,p,x,y,z,w,h,d,id,sign=1){
  const at=[x,y+h*.5,z];
  B(g,p.fibre(id%2?0xcca878:0xdfbd8e),at,[w,h,d],.003);
  B(g,p.cork,move(at,0,h*.5-.018),[w+.002,.007,d+.002]);
  B(g,p.umber,move(at,w*.18*sign),[.032,h+.0011,d+.0012]);
  art(g,p,'parcel'+id,move(at,-w*.157*sign,0,d*.5+.00047),.119);
  B(g,p.umber,move(at,0,h*.5+.00065),[w*.98,.001,.006]);
}

function drawers(g,p,x,y,stack) {
  const tray=group(g,'Plywood tote',[x,y,0]);
  B(tray,p.aged,[0,.143,-.003],[.411,.286,.452],.002);
  B(tray,p.wood,[0,.149,.225],[.412,.287,.018],.003,{swap:true,u:stack*.879});
  B(tray,p.aged,[0,.254,.235],[.152,.036,.006],.003);
  B(tray,p.ink,[0,.254,.238],[.128,.022,.005],.002);
  B(tray,p.bronze,[0,.145,.236],[.136,.074,.005]);
  art(tray,p,'parcel'+stack,[0,.145,.239],.126);
  for(const s of signs)B(tray,p.aged,[s*.184,.149,.237],[.015,.286,.005]);
}

function store(room,p){
  const g=group(room,'Folding stock', [2.276,0,-4.841]);
  for(const s of signs)for(const t of signs){
    B(g,p.indigo,[s*.479,1.301,t*.228],[.043,2.602,.049],.003);
    B(g,p.iron,[s*.479,.026,t*.228],[.073,.052,.076]);
  }
  const levels=[.093,.459,.833,1.229,1.642,2.035,2.497];
  for(const [i,y] of levels.entries()){
    B(g,p.aged,[0,y-.021,.004],[.976,.043,.505],.002,{swap:true,v:i*.323});
    B(g,p.indigo,[0,y-.024,.252],[1.001,.048,.018]);
    for(const s of signs)C(g,p.iron,[s*.479,y-.021,.265],.006,.007,6,AZ);
  }
  for(let i=0;i<2;i++)for(const s of signs)drawers(g,p,.217*s,levels[i]+.0005,i*2+(s>0?1:0));
  cartons(g,p,-.214,.8335,0,.424,.337,.401,4);
  cartons(g,p,.204,.8335,.032,.363,.219,.299,5,-1);
  cartons(g,p,.225,1.0525,.047,.286,.109,.242,7);
  cartons(g,p,-.232,1.2295,-.066,.382,.233,.246,6);
  for(let i=0;i<4;i++)can(g,p,[.033+.103*i,1.2295,.115+.017*Math.sin(i*4)],i,.173*Math.cos(i*5));
  for(let i=0;i<3;i++)for(let j=0;j<[3,4,2][i];j++){
    const box=group(g,'Replacement tube',[-.271+i*.276,1.6425+.088*j,.09-.016*Math.cos(3*j+i)],
      .038*Math.sin(i+5*j));
    B(box,p.card,[0,.044,0],[.221,.088,.154],.002);
    B(box,p.umber,[0,.061,0],[.222,.007,.153]);
    art(box,p,'tube',[0,.044,.0772],.214);
  }
  cartons(g,p,-.186,2.0355,.021,.498,.341,.414,5,-1);
  cartons(g,p,.261,2.0355,.017,.347,.183,.301,6);
  cartons(g,p,.241,2.2185,.025,.286,.142,.271,4);
  return g;
}

export function walls(room,p) {
  sign(room,p);
  hangingWheel(room,p,-2.083,true);
  hangingWheel(room,p,-1.103,false);
  illustration(group(room,'Hub service print',[-2.859,1.765,-3.29],H),p,'shell',.807,1.047,p.stain);
  illustration(group(room,'Workshop print',[2.859,1.833,-1.386],-H),p,'loop',.412,.551,p.wood);
  broom(room,p);
  trackPump(room,p);
  apron(room,p);
  B(room,p.aged,[2.843,1.605,-3.268],[.033,.105,.552],.003,{swap:true});
  historicFrame(room,p);
  store(room,p);
}

function apron(room,p){
  const g=group(room,'Oiled apron',[2.859,.481,-2.507],-H);
  const denim=p.fibre(0x435b62),reinforcement=p.fibre(0x53686b);
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  const cloth=(u,v,dz=0)=>{
    const t=u*2-1;
    const neck=smooth((v-.535)/.338);
    const width=.258-.135*neck;
    const fold=.022*Math.sin(14*t+3.46*v)+.012*Math.cos(22*t-6*v);
    const sag=(1-t*t)*(.035+.019*Math.cos(v*12));
    const depth=.116+.021*Math.cos(4.67*v)-.013*t*t+(1-v*.84)*fold;
    return [width*t+.017*Math.sin(5.81*v+.34)*(1-v),1.052*v-sag*(1-v*.89),depth+dz,u*.508,v*1.084];
  };
  patch(g,denim,27,21,(u,v)=>cloth(u,v));
  // The bib is pulled towards two grommets at the shoulders. The pocket is
  // cut from slightly fresher cloth and follows the same folds along its hem.
  const pocket=(u,v)=>{
    const x=.202+.596*u,y=.312+.182*v;
    return cloth(x,y,.0031+.018*v*Math.sin(PI*u));
  };
  patch(g,reinforcement,18,7,pocket);
  const line=(fn,steps=14)=>Array.from({length:steps+1},(_,i)=>fn(i/steps).slice(0,3));
  W(g,p.cork,line(u=>pocket(u,.981)),.0018,5,18);
  W(g,p.cork,line(u=>pocket(u,.002)),.0018,5,18);
  W(g,p.umber,line(u=>cloth(u,.026,.001)),.0036,5,21);
  for(const s of signs){
    const edge=v=>cloth(.5+s*.498,v,.0014);
    W(g,p.umber,line(edge,20),.0037,5,21);
    const top=cloth(.5+.284*s,.957,.002).slice(0,3);
    C(g,p.bronze,top,.011,.008,10,AZ);
    C(g,p.shadow,move(top,0,0,.004),.005,.001,8,AZ);
    bar(g,p.umber,top,[s*.007,1.314,.073],.018,.006);
    const tie=cloth(.5+s*.488,.536).slice(0,3);
    W(g,p.cork,[tie,move(tie,.039*s,-.062,.016),move(tie,.021*s,-.198,.015),
      move(tie,.037*s,-.282,.023)],.006,5,11);
  }
  B(g,p.aged,[0,1.299,.017],[.134,.084,.034],.003,{swap:true});
  C(g,p.iron,[0,1.305,.064],.01,.081,10,AZ);
  C(g,p.dark,[0,1.305,.106],.019,.014,12,AZ);
  // A short wooden pencil peeks above the left pocket.
  const a=pocket(.194,.93).slice(0,3);
  const b=move(a,-.012,.081,.002);
  P(g,p.honey,move(a,0,0,-.005),b,.0044,6);
  P(g,p.aged,b,move(b,-.001,.014),.0044,6,.0009);
}
