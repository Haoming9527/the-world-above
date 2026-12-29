import {group,cyl,peg,ring,wire,ball} from '../base/form.js';
import {rng,TAU} from '../base/space.js';
import {box,turn,both,H,dye,paint,wood,slip,timber,grid} from './common.js';
import {potStack,bottle,cup,pineCase} from './wares.js';

export const wash=[-2.469,-2.784,.767,2.668];
const lip=.908;

function porcelain(g,p){
  // Each section runs clockwise through four radiused corners. The profile
  // travels up the apron, over the rolled lip and down to a drain at y=.68.
  const sections=[
    [.349,.256,.062,.638],[.365,.272,.053,.645],[.371,.277,.047,.677],
    [.377,.281,.042,.891],[.375,.279,.041,.901],[.369,.273,.042,lip],
    [.348,.252,.058,lip],[.342,.246,.052,.903],[.339,.243,.052,.894],
    [.322,.226,.057,.735],[.308,.209,.055,.714],[.266,.192,.076,.699],
    [.077,.077,.0765,.681],[.036,.036,.0356,.678]
  ];
  const n=6,stride=n+1;
  const bowl=grid(g,p.enamelware,stride*4,sections.length-1,(u,t,i,j)=>{
    const [w,d,r,y]=sections[j],k=Math.floor(i/stride)%4;
    const a=H*(k+(i%stride)/n);
    const x=(k===0||k===3?1:-1)*(w-r)+r*Math.cos(a);
    const z=(k<2?-1:1)*(d-r)-r*Math.sin(a);
    return [x,y,z,x+.41*y,z+.63*y];
  },'Glazed apron');
  dye(bowl,(x,y,z)=>y<.689?0xd6cbb3:0xf7f0e4);
  cyl(g,p.steel,[0,.677,0],.037,.006,24);
  cyl(g,p.seal,[0,.6804,0],.028,.001,24);
  for(let i=0;i<4;i++)box(g,p.steel,[0,.681,0],[.055,.001,.003],0,{rot:[0,i*Math.PI/4,0]});
  cyl(g,p.steel,[0,.682,0],.006,.003,12);
}

function plumbing(g,p){
  const mixer=group(g,'Cross taps',[0,.895,-.359]);
  for(const s of both){
    const x=s*.139;
    turn(mixer,p.bronze,[x,0,0],[[.031,0],[.032,.008],[.028,.013],[.018,.018],
      [.015,.089],[.019,.107],[.016,.119],[.01,.123],[.009,.16]],17);
    cyl(mixer,p.oil,[x,.095,0],.021,.021,8);
    const hand=group(mixer,'Cross handle',[x,.153,0],.149*s);
    for(const a of [0,H]){
      const bar=group(hand,'Handle',undefined,a);
      peg(bar,p.bronze,[-.04,0,0],[.04,0,0],.0047,9);
      for(const b of both)ball(bar,p.bronze,[b*.037,0,0],.0067,7);
    }
    cyl(mixer,p.enamel,[x,.161,0],.011,.005,13);
    dye(cyl(mixer,p.paint,[x,.1637,0],.0031,.00052,9),s<0?0xa0372b:0x356579);
  }
  peg(mixer,p.bronze,[-.139,.072,0],[.139,.072,0],.0103,13);
  cyl(mixer,p.bronze,[0,.103,0],.0163,.081,18);
  wire(mixer,p.bronze,[[0,.12,0],[0,.301,0],[0,.38,.023],[0,.432,.096],
    [0,.434,.192],[0,.397,.26],[0,.331,.278]],.0132,13,31);
  cyl(mixer,p.bronze,[0,.321,.278],.017,.032,16,.015);
  cyl(mixer,p.steel,[0,.301,.278],.015,.009,16);
  cyl(mixer,p.seal,[0,.296,.278],.011,.002,14);
}

function towel(g,p){
  const o=group(g,'Cotton over the worktop',[.387,.897,.386]);
  const drape=grid(o,p.apron,30,22,(u,t)=>{
    const fold=.013*Math.sin(20*u+6*t)+.005*Math.sin(31*u-t);
    const hem=.008*Math.sin(8*u)+.003*Math.sin(11*u);
    const a=Math.min(1,Math.max(0,(t-.56)/.155))*H;
    const x=(u-.5)*.249+.014*Math.sin(4*t+u);
    const z=.026*Math.cos(a)-.566*Math.max(0,t-.715)+fold*Math.max(0,1-t/.839);
    const y=-.026+.026*Math.sin(a)-.545*Math.max(0,.56-t)+Math.max(.00032,(.011+fold)*(t>.62?.42:.26))+Math.max(0,.45-t)*hem;
    return [x,y,z,u*.249,t*.484];
  },'Striped tea towel');
  dye(drape,(x,y,z,i)=>{
    const u=i%31,t=Math.floor(i/31);
    return t===1||u===1||u===29?0xcfc3a5:u===3||u===4||u===26||u===27?0x3f685e:0xf4efdc;
  });
}

function potShelf(g,p){
  for(const y of [1.791,2.268]){
    box(g,p.fumed,[0,y-.022,-.201],[2.563,.044,.376],.004,timber);
    for(const x of [-1.111,.061,1.118]){
      box(g,p.oil,[x,y-.058,-.208],[.043,.032,.337],.003);
      box(g,p.bronze,[x,y-.167,-.392],[.036,.241,.036],.002);
      peg(g,p.oil,[x,y-.275,-.385],[x,y-.057,-.085],.012,8);
    }
  }
  for(let i=0;i<5;i++)potStack(g,p,[-1.091+i*.214,1.791,-.174],1.34+i*.024,[2,4,1,3,2][i]);
  const upper=pineCase(g,p,[-.728,2.268,-.183],0,.769,.325,.182,0);
  for(let i=0;i<4;i++)potStack(upper,p,[(i-1.5)*.144,.018,-.001],1.034,i===1?3:1);
  for(let i=0;i<4;i++)bottle(g,p,[.291+.203*i,1.791,-.197+Math.sin(i)*.045],
    [1.084,1.591,.853,1.387][i],[0x765035,0x849786,0x405548,0x6b4427][i]);
  for(let i=0;i<5;i++)potStack(g,p,[-.104+i*.264,2.268,-.201],1.62+.047*i,[2,1,2,2,3][i]);
  peg(g,p.bronze,[.23,1.624,-.227],[1.047,1.624,-.227],.0097,12);
  for(const x of [.23,1.047])peg(g,p.oil,[x,1.624,-.227],[x,1.624,-.411],.0121,9);
  for(let i=0;i<3;i++){
    const x=.526+.214*i;
    wire(g,p.oil,[[x,1.612,-.246],[x,1.638,-.236],[x,1.63,-.212],
      [x,1.598,-.203],[x,1.568,-.185],[x,1.589,-.173]],.0032,6,9);
    if(i===1)continue;
    const brush=group(g,'Soft brush',[x,1.562,-.171]);brush.rotation.z=.082*(i-1);
    ring(brush,p.bronze,[0,.013,0],.0125,.0027,[0,0,0],13);
    cyl(brush,p.fumed,[0,-.102,0],.0128,.208,10,.0087);
    cyl(brush,p.bronze,[0,-.205,0],.021,.043,14,.017);
    dye(cyl(brush,p.paint,[0,-.268,0],.026,.087,11,.02),0xc8a77a);
  }
}

export function service(root,p){
  const g=group(root,'Wash station',[wash[0],0,wash[1]],H);
  box(g,p.dark,[0,.082,0],[2.537,.164,.643]);
  box(g,p.fumed,[0,.366,-.018],[2.611,.538,.702],.003,timber);
  box(g,p.fumed,[-.951,.739,-.018],[.709,.208,.702],.003,timber);
  box(g,p.fumed,[.735,.739,-.018],[1.141,.208,.702],.003,timber);
  for(let i=0;i<5;i++){
    const x=(i-2)*.515,dy=i===1||i===2?.076:0;
    wood(g,p,0xaa907a,[x,.449-dy,.329],[.505,.658-dy*2,.045],.002,{u:i*.289});
    wood(g,p,0xd1af97,[x,.449-dy,.351],[.406,.546-dy*2,.021],.003,{u:i*.321});
    cyl(g,p.bronze,[x+.115,.567-dy,.387],.018,.052,14,.026,[H,0,0]);
  }
  const x=-.217;
  const z=.108;
  for(const s of both){
    const a=x+s*.376;
    const b=1.334*s;
    box(g,p.limestone,[(a+b)/2,.868,0],[Math.abs(b-a),.054,.767],.0028);
  }
  box(g,p.limestone,[x,.868,-.279],[.753,.054,.209],.002);
  box(g,p.oil,[x,.64,z],[.726,.052,.507],.004);
  const sink=group(g,'Belfast basin',[x,0,z]);
  porcelain(sink,p);
  plumbing(sink,p);
  box(g,p.bronze,[0,1.754,-.041],[2.296,.026,.042],.003);
  box(g,p.grow,[0,1.736,-.032],[2.28,.012,.018],.002);
  box(g,p.cinder,[0,1.288,-.376],[2.678,.784,.079]);
  const rand=rng(7361);
  const colors=[0x84a197,0xb6c5b7,0x94b1a1,0x88a194,0xa1b8ac,0x8fa899];
  for(let k=0;k<5;k++)for(let i=0;i<17;i++){
    slip(g,p,colors[Math.floor(rand(0,6))],[(i-8)*.1573,.974+.1568*k,-.335],
      [.154,.154,.013],0,{u:rand(0,1),v:rand(0,1)});
  }
  towel(g,p);potShelf(g,p);
  bottle(g,p,[-.861,.895,-.046],1.385,0x865f36);
  cup(g,p,[-1.056,.895,.151]);
  for(let i=0;i<2;i++)potStack(g,p,[.801+i*.261,.895,-.088+.176*i],1.586-i*.387,2+i);
}
