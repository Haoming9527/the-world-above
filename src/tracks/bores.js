import { toSHZ } from '../base/space.js';
import { coat as m, stationFrame, offsetFrame, section } from './mesh.js';
import { eachStation, sampleSpan } from './course.js';

const sides=[-1,1];
const wall=5.74,spring=2.11,rise=4.56;
export const lampStep=12;
const archCurve=(n,r=0)=>{
  const p=[];
  for(let i=0;i<=n;i++){
    const t=i*Math.PI/n,c=Math.cos(t),s=Math.sin(t);
    const q=Math.hypot(c/wall,s/rise);
    p.push([(wall+r)*c,spring+(rise+r)*s,m.bore,.95,-c/(wall*q),-s/(rise*q)]);
  }
  return p;
};
const arc=[32,32,32].map(n=>archCurve(n));
const lining=arc.map(p=>[[wall,-.56,m.wall,.67],[wall,.42,m.wall,.69],[wall,1.25,m.wall,.91],
  ...p,[-wall,1.25,m.wall,.91],[-wall,.42,m.wall,.63],[-wall,-.56]]);
const shoulder=[[5.138,.42,m.tread,.93],[wall+.01,.42,m.fascia,.71],[wall+.01,-.8,m.soffit,.66],[5.138,-.8]];
const handrail=pipe(5.469,1.381,.037,10,m.zinc);
function pipe(x,y,r,n,mat){
  const p=[];
  for(let j=0;j<=n;j++){
    const t=2*Math.PI*j/n,c=-Math.cos(t),s=Math.sin(t);
    p.push([x+r*c,y+r*s,mat,.92,c,s]);
  }
  return p;
}
const water=pipe(5.562,.738,.09,12,m.oxide);
const optic=pipe(4.433,4.593,.033,7,m.seal);
const returnLine=pipe(4.617,4.627,.057,10,m.rubber);

const duct=section(4.39,4.572,.33,.176,m.iron,.78);
const channel=section(4.377,4.461,.37,.055,m.zinc,.84);

function abutment(g,course,cut,tier){
  const f=stationFrame(course,cut.start),d=cut.sign;
  // The earth slopes across the end of each wing. Continue the cheek
  // walls and service penetrations down to the same buried foundation.
  let base=-5.73;
  for(const x of [-6.9,-5.34,0,5.34,6.9])for(const z of [-.24,1.37,2.57]){
    const p=toSHZ(course.line.point(cut.start+d*z,x));
    base=Math.min(base,course.height(p.x,p.z)-p.y-.82);
  }
  const back=stationFrame(course,cut.start+d*1.48);
  g.box(back,m.footing,0,(base-1.855)*.5,0,12.135,-1.855-base,1.91,.83);
  for(const s of sides){
    g.box(f,m.pier,6.266*s,(base+.71)*.5,0,1.086,.71-base,.337,.85);
    g.box(f,m.wall,5.462*s,-.034,0,.604,.905,.143,.84);
    g.box(f,m.pier,5.46*s,(base-.419)*.5,0,1.12,-.419-base,.41,.87);
    g.box(f,m.pier,4.263*s,-1.385,.674*d,1.358,1.884,1.418,.84);
    if(!tier)continue;
    // Bring the parapet handrail around the corner to the cut. Finish
    // the two lower tubes in a post anchored to the end of the ledge.
    g.rod(f,m.green,[s*5.086,.65,-.115*d],[s*5.086,1.552,-.115*d],.051,10);
    g.rod(f,m.zinc,[s*5.086,1.55,0],[s*5.355,1.524,0],.037,10);
    g.box(f,m.green,s*5.355,.959,0,.069,1.141,.071,.92,3);
    if(tier!==2)continue;
    // Flashed openings cast into the abutment receive the cable gallery,
    // signalling line and deck drain. Their ends fall inside the seals.
    g.box(f,m.iron,4.378*s,-1.123,-.057*d,.590,.347,.098,.79);
    g.box(f,m.seal,4.378*s,-1.124,-.116*d,.483,.264,.048,.62);
    for(const [x,y,z,r] of [[3.89,-1.198,-.035,.081],[5.22,-.86,-.205,.088]]){
      g.box(f,m.iron,x*s,y,d*(z-.023),.314,.332,.071,.85);
      g.rod(f,m.seal,[s*x,y,d*(z-.113)],[s*x,y,d*z],r+.041,12);
      g.rod(f,m.zinc,[s*x,y,d*(z-.126)],[s*x,y,d*(z-.083)],r+.026,12);
    }
    g.box(f,m.guard,s*6.227,-.76,-.183*d,.318,.754,.052,.94);
  }
}

function retainingWall(g,course,frames,cut,tier){
  const start=cut.start;
  for(const s of sides){
    const rows=frames.map(f=>{
      const p=toSHZ(course.line.point(f.d,s*6.65));
      const h=course.height(p.x,p.z)-p.y;
      const top=cut.wallTop(f.d);
      const base=Math.min(-2.23,h-.72);
      return [[wall,base,m.wall,.50],[wall,.424,m.wall,.69],[wall,top-.194,m.soffit,.75],
        [wall-.053,top-.18,m.fascia,.83],[wall-.053,top-.027,m.chalk,.99],
        [wall-.026,top,m.chalk],[6.855,top,m.fascia],[6.834,top-.167,m.soffit,.91],
        [6.81,top-.184,m.wall,.71],[6.81,base]];
    });
    g.taper(frames,rows,s);
    if(tier){
      g.sweep(frames,section(5.355,1.524,.069,.061,m.green),null,s);
      const a=frames[0].d,b=frames.at(-1).d;
      eachStation(a,b,2.25,.1,d=>{
        const f=stationFrame(course,d);
        g.box(f,m.green,s*5.389,.953,0,.068,1.089,.068,1,3);
        if(tier===2)g.box(f,m.iron,s*5.389,.437,0,.139,.046,.162,.85);
      });
      if(tier===2)eachStation(a,b,7.8,1.41,d=>{
        if(cut.wallTop(d)<1.41)return;
        const f=stationFrame(course,d);
        g.box(f,m.iron,s*5.722,.797,0,.064,.178,.333,.82);
        g.box(f,m.seal,s*5.688,.797,0,.018,.114,.273,.68);
        for(let i=-2;i<=2;i++)g.box(f,m.zinc,s*5.67,.797,i*.049,.023,.115,.011,.71,3);
        g.box(f,m.fascia,s*5.689,.937,0,.14,.083,.431,.94);
      });
    }
  }
  if(Math.abs(frames.at(-1).d-start)<.004||Math.abs(frames[0].d-start)<.004)
    abutment(g,course,cut,tier);
}

export function boreBed(g,page,segment,fs,tier) {
  if(!segment.bore&&!segment.cut)return;
  for(const s of sides)g.sweep(fs,shoulder,null,s);
  if(segment.cut){
    retainingWall(g,page.course,fs,segment.cut,tier);
    return;
  }
  g.sweep(fs,lining[tier]);
  if(!tier)return;
  for(const s of sides){
    g.sweep(fs,duct,null,s);
    if(tier===2) {
      g.sweep(fs,channel,null,s);
      g.sweep(fs,optic,null,s);
      g.sweep(fs,returnLine,null,s);
    }
    let a=segment.a;
    const close=b=>{
      if(b>a+.002){
        const subset=sampleSpan(page.course,a,b,tier===2?1.6:4.6);
        g.sweep(subset,handrail,null,s);
        if(tier===2){
          g.sweep(subset,water,null,s);
          eachStation(a,b,2.6,.24,d=>{
            const f=stationFrame(page.course,d);
            g.box(f,m.iron,s*5.60,1.366,0,.305,.052,.062,.76,3);
            g.box(f,m.zinc,s*5.728,1.366,0,.043,.131,.117,.79);
            g.box(f,m.iron,s*5.68,.73,0,.179,.101,.078,.77);
            g.rod(f,m.iron,[s*5.562,.738,-.035],[s*5.562,.738,.035],.099,10);
          });
        }
      }
    };
    // Do not obstruct the recessed emergency exits.
    eachStation(a-1.1,segment.b+1.1,240,s>0?66:180,d=>{
      close(d-1.07);a=d+1.07;
    });
    close(segment.b);
  }
}

function mouthGeometry(g,page,cut,tier,mark) {
  const f=stationFrame(page.course,cut.mouth),s=cut.sign,top=cut.crown;
  const fan=arc[tier],outer=archCurve(fan.length-1,.266);
  const slab=(p,q,r,t,z,mat,ao=1)=>{
    const push=v=>g.vertex(f,v[0],v[1],z,0,0,-s,mat,ao);
    const i=push(p);push(q);push(r);push(t);
    if(s>0)g.face(i,i+1,i+2,i+3);else g.face(i,i+3,i+2,i+1);
  };
  // A thick, closed headwall hides the cut end from a high approach.
  for(let i=1;i<fan.length;i++) {
    const p=fan[i-1],q=fan[i];
    slab(p,q,[q[0],top],[p[0],top],0,m.wall);
    if(tier)slab(p,q,outer[i],outer[i-1],-.043*s,m.chalk,.96);
  }
  if(tier){
    const edge=offsetFrame(f,0,0,-s*.043);
    const short=s>0?[edge,f]:[f,edge];
    g.sweep(short,fan.map(p=>[p[0],p[1],m.chalk,.94,p[4],p[5]]));
    g.sweep(short,outer.slice().reverse().map(p=>[p[0],p[1],m.chalk,.9,-p[4],-p[5]]));
  }
  const roof=stationFrame(page.course,cut.mouth+s*3.14);
  g.box(roof,m.pier,0,(top+7.08)/2,0,13.62,top-7.08,6.28,.94,s>0?32:16);
  g.box(f,m.chalk,0,top+.016,0,13.95,.194,.62);
  g.box(f,m.green,0,top-.174,-s*.067,13.62,.098,.17,.85);
  for(const dir of sides) {
    g.box(f,m.wall,dir*6.283,(top-2.23)*.5,s*3.04,1.086,top+2.23,6.08,.89);
    if(!tier)continue;
    g.box(f,m.chalk,dir*5.874,(spring-.05)*.5,-s*.04,.268,spring+.05,.085,.96);
    const bracket=stationFrame(page.course,cut.mouth+s*.25);
    g.box(bracket,m.zinc,dir*4.632,4.37,0,.58,.078,.159,.83);
    g.box(bracket,m.zinc,dir*4.335,4.76,0,.075,.834,.147,.86);
    g.box(bracket,m.iron,dir*4.559,4.493,-s*.211,.431,.265,.13,.84);
    g.rod(bracket,m.rubber,[dir*4.59,4.51,-s*.21],[dir*5.6,4.1,-s*.14],.082,10);
    g.rod(bracket,m.iron,[dir*5.413,1.373,-s*.16],[dir*5.748,1.361,-s*.12],.043,8);
    g.rod(bracket,m.oxide,[dir*5.56,.738,-s*.21],[dir*5.83,.72,-s*.12],.091,10);
    g.box(f,m.green,dir*5.455,3.51,-s*.105,.287,.408,.216);
    g.box(f,m.dot,dir*5.455,3.51,-s*.226,.157,.216,.036);
    g.box(f,m.guard,dir*5.775,1.55,-s*.094,.139,1.24,.053);
    if(tier===2) {
      g.box(f,m.green,dir*5.455,3.76,-s*.219,.351,.051,.313);
      g.box(f,m.weather,dir*1.135,7.853,-s*.046,.116,1.038,.089,.84);
      g.box(f,m.iron,dir*6.211,top+.148,-s*.013,.454,.073,.452);
      g.box(f,m.zinc,dir*6.08,top-.12,-s*.25,.19,.992,.19);
      g.box(f,m.bulb,dir*6.08,top+.305,-s*.23,.304,.229,.303);
    }
  }
  if(tier){
    const place=offsetFrame(f,0,7.84,-s*.086,s>0?Math.PI:0);
    mark(g,place,cut.id,0,'rim');
    g.box(f,m.green,0,8.407,-s*.119,3.61,.095,.28,.98);
    g.box(f,m.strip,0,8.349,-s*.205,3.36,.032,.064,.99);
  }
}

function fixture(g,f,s,tier){
  g.box(f,m.warmWhite,s*5.475,2.275,0,.126,.913,.116,1,3);
  if(tier){
    g.box(f,m.iron,s*5.635,2.286,0,.219,1.098,.198,.67);
    g.box(f,m.zinc,s*4.651,4.365,0,.62,.075,.093,.91);
    g.box(f,m.zinc,s*4.346,4.76,0,.047,.833,.091,.95);
  }
  if(tier===2){
    for(const t of sides){
      g.box(f,m.zinc,s*5.503,2.275+t*.488,0,.186,.085,.152,.91);
      g.box(f,m.seal,s*5.635,2.275+t*.413,0,.248,.072,.259,.79);
      g.box(f,m.zinc,s*5.528,2.275,t*.067,.073,.929,.023,.83);
    }
    g.box(f,m.iron,s*4.51,4.581,0,.402,.126,.093,.78);
    g.rod(f,m.zinc,[s*4.377,4.38,0],[s*4.887,4.674,0],.027,6);
    // Power drops follow the curve of the wall rather than passing through
    // its face. The dim companion light faces the maintainer's footing.
    g.rod(f,m.rubber,[s*4.643,4.52,0],[s*5.181,3.936,0],.026,8);
    g.box(f,m.zinc,s*5.236,3.93,0,.172,.16,.137,.85);
    g.rod(f,m.rubber,[s*5.181,3.936,0],[s*5.393,3.418,0],.026,8);
    g.rod(f,m.rubber,[s*5.393,3.418,0],[s*5.62,2.738,0],.026,8);
    g.box(f,m.iron,s*5.47,3.416,0,.161,.094,.089,.74);
    g.box(f,m.green,s*5.581,1.327,0,.333,.057,.246);
    g.box(f,m.warmWhite,s*5.499,1.287,0,.119,.028,.188);
  }
}
function niche(g,f,s,tier,mark){
  // A pressure-rated refuge door. The handrail and hydraulic line both
  // turn back into the wall instead of leaving an exposed end at the gate.
  g.rings(f,m.iron,[[.409,.237,.952,5.532*s,0,.67],[2.817,.237,.952,5.532*s,0,.91]],0,.069,1);
  g.box(f,m.zinc,s*5.383,2.931,0,.748,.296,1.658,.88);
  g.box(f,m.iron,s*5.384,.433,0,.688,.033,1.723,.81);
  g.box(f,m.stripe,s*5.276,1.559,0,.137,2.253,1.648,.88);
  g.box(f,m.seal,s*5.21,1.557,0,.091,2.187,1.527,.85);
  g.box(f,m.green,s*5.164,1.561,0,.079,2.134,1.463,.94);
  if(!tier)return;
  g.box(f,m.jade,s*5.009,2.933,0,.079,.072,1.426);
  g.box(f,m.jade,s*5.063,2.783,0,.147,.027,1.376);
  mark(g,offsetFrame(f,s*5.111,2.341,0,-s*Math.PI/2),'exit',0,'rim');
  if(tier===2){
    for(const k of sides) {
      g.rod(f,m.zinc,[s*5.466,1.381,k*1.107],[s*5.512,1.381,k*1.029],.037,10);
      g.rod(f,m.zinc,[s*5.51,1.381,k*1.029],[s*5.75,1.381,k*1.029],.037,10);
      g.rod(f,m.oxide,[s*5.562,.738,k*1.085],[s*5.773,.738,k*.95],.092,12);
      g.rod(f,m.iron,[s*5.562,.738,k*1.227],[s*5.562,.738,k*1.148],.112,12);
      g.box(f,m.iron,s*5.726,1.372,k*1.028,.052,.099,.14,.78);
      g.box(f,m.zinc,s*5.105,1.347,k*.516,.073,.164,.127);
      g.box(f,m.iron,s*5.107,1.774,k*.477,.039,.548,.052,.78);
      g.box(f,m.iron,s*5.107,1.774+k*.279,0,.039,.052,.998,.81);
      g.box(f,m.zinc,s*5.076,1.774+k*.276,0,.021,.028,1.014,.91);
    }
    g.box(f,m.mine,s*5.115,1.777,0,.024,.516,.92,.85);
    g.box(f,m.iron,s*5.096,1.351,0,.082,.086,1.012,.86);
    g.box(f,m.zinc,s*5.047,1.351,0,.063,.059,.931,.87);
    g.box(f,m.zinc,s*5.111,.663,0,.044,.304,1.382,.75);
    for(const y of [.839,1.58,2.211]){
      g.box(f,m.iron,s*5.121,y,-s*.734,.074,.221,.094,.76);
      g.rod(f,m.zinc,[s*5.064,y-.089,-s*.734],[s*5.064,y+.089,-s*.734],.029,10);
    }
    g.box(f,m.oxide,s*5.556,2.035,1.49,.432,.751,.562);
    g.box(f,m.iron,s*5.336,2.035,1.49,.027,.679,.487,.78);
    g.box(f,m.oxide,s*5.309,2.035,1.49,.043,.651,.462,.86);
    mark(g,offsetFrame(f,s*5.275,2.19,1.49,-s*Math.PI/2),'fire');
    g.box(f,m.cream,s*5.281,1.96,1.49,.032,.159,.157);
    g.box(f,m.oxide,s*5.265,1.96,1.49,.065,.082,.078);
  }
}

function ventilator(g,f,tier){
  for (const s of sides) {
    const x=s*1.66;
    g.box(f,m.iron,x,6.122,0,.517,.87,2.507,.73);
    if(tier===2)for(const sign of sides){
      g.rod(f,m.zinc,[x,5.59,sign*.637],[x,5.59,sign*.717],.469,24);
      g.rod(f,m.weather,[x,5.59,sign*1.684],[x,5.59,sign*1.77],.468,24);
      g.box(f,m.zinc,x,6.226,sign*.679,.841,.153,.138,.92);
      for(const side of sides)g.rod(f,m.iron,[x+side*.303,5.86,sign*.679],[x+side*.379,6.441,sign*.679],.038,8);
    }
    g.rod(f,m.zinc,[x,5.59,-1.76],[x,5.59,1.76],.456,tier===2?24:10);
    for(const z of sides){
      g.rod(f,m.green,[x,5.59,z*1.338],[x,5.59,z*1.584],.468,tier===2?24:10);
      g.rod(f,m.seal,[x,5.59,z*1.351],[x,5.59,z*1.745],.421,tier===2?24:10);
      if(tier===2){
        for(let i=-3;i<=3;i++){
          const h=i*.116,w=Math.sqrt(.411*.411-h*h);
          g.box(f,m.zinc,x,5.59+h,z*1.624,w*2,.028,.087,.72);
        }
      }
      g.box(f,m.seal,x,5.59,z*1.181,.648,.651,.019,.37);
    }
  }
}
export function boreFittings(g,page,tier,mark) {
  for(const cut of page.mouths)mouthGeometry(g,page,cut,tier,mark);
  for(const {a,b,bore} of page.segments){
    if(!bore)continue;
    for(const s of sides) {
      eachStation(a,b,lampStep,s>0?0:lampStep*.5,d=>{
        const f=stationFrame(page.course,d);
        fixture(g,f,s,tier);
      });
      if(!tier)continue;
      eachStation(a,b,240,s>0?66:180,d=>niche(g,stationFrame(page.course,d),s,tier,mark));
      eachStation(a,b,48,s>0?6:24,d=>{
        const f=stationFrame(page.course,d);
        g.box(f,m.green,s*5.594,1.976,-.13,.328,.197,.601);
        g.box(f,m.jade,s*5.393,1.976,-.13,.085,.138,.501);
        if(tier===2) {
          const place=offsetFrame(f,s*5.338,1.976,-.13,-s*Math.PI/2);
          const dz=240*Math.round((d-(s>0?66:180))/240)+(s>0?66:180)-d;
          mark(g,place,dz*s>0?'direction':'reverse',0,'rim');
        }
      });
    }
    if(tier)eachStation(a,b,174,29,d=>ventilator(g,stationFrame(page.course,d),tier));
  }
}
