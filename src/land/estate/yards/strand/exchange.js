import {bindings} from './lettering.js';
import {Frame} from '../../../../quay/works.js';
import {rng} from '../../../../base/space.js';

const left=-3.624,right=3.618,centre=-.135,back=-.628;
const end=[-3.126,3.117];
const low=2.856;
const height=x=>low+(x-centre)*(x<centre?-.202:.252);
const sides=[-1,1];

// A pair of seats in the lee of the glass screen. Residents arriving
// from the inner arc can use the bookcase directly from the pavement.
// Both ends open onto the public apron, even with all four seats full.
export function exchangePlan(survey,panel,run){
  const s=205.75,z=-320.03,yaw=-.244;
  const f=new Frame(s,survey.height(s,z),z,yaw);
  const at=(u,v)=>{
    const q=f.intrinsic(u,0,v);
    return [q.x,q.z];
  };
  panel(2,...at(-.072,-.337),9.189,5.716,yaw,.934);
  panel(3,...at(0,.217),6.806,3.585,yaw,.382);
  panel(6,...at(0,back),6.577,.346,yaw,.071);
  panel(6,...at(centre,back),1.412,.817,yaw,.078);
  panel(10.316,...at(centre,back),1.365,.636,yaw,.061);
  for(const x of end)panel(6,...at(x,back),.441,.641,yaw,.08);
  for(const x of [left,right]){
    panel(100+.5*(low+height(x)),...at(.5*(x+centre),0),Math.abs(x-centre),3.012,yaw);
  }
  const west=[203,-324-1/3],east=[210+2/3,-322];
  run('books',1,1.581,[west,at(-2.139,-2.399),at(centre,-2.131),at(2.188,-2.197),east]);
  run('reading',2,1.478,[west,at(-4.184,-1.602),at(-4.168,.981),at(-3.715,1.443),
    at(-1.96,1.434),at(2.194,1.417),at(3.748,1.423),at(4.137,.796),at(4.18,-1.382),east]);
  const benches=[at(-1.954,.068),at(1.786,.067)];
  return {f,benches};
}

const verdigris=0x48756e,gilt=0xbe975d;
function butterfly(b,m,paint){
  // Purlins, standing seams and lining stop at the central valley.
  // The trough falls through the bookcase chase into a closed shoe.
  for(const x of [left,right]){
    const dx=Math.abs(x-centre),dy=height(x)-low;
    const length=Math.hypot(dx,dy),angle=Math.atan(dy/(x-centre));
    const rot=[0,0,angle],u=(x+centre)*.5,y=low+.5*dy;
    b.box(m.oak,u,y,0,length,.182,3.02,{rot,tone:.87,grain:'x'});
    b.box(paint,u,y+.116,0,length,.077,3.094,{rot,color:verdigris});
    for(const k of sides){
      b.box(paint,u,y+.056,k*1.54,length+.035,.242,.057,{rot,color:verdigris});
      b.box(m.brass,u,y-.062,k*1.544,length+.056,.038,.061,{rot,tone:.741,level:2});
    }
    for(let i=-4;i<=4;i++)b.box(paint,u,y+.159,i*.344,length,.046,.021,
      {rot,color:0x5e8273,level:2});
    for(let i=0;i<19;i++){
      const t=(i-9)*.156;
      b.box(m.oak,u,y-.099,t,length-.021,.031,.15,
        {rot,tone:.617+.207*Math.cos(i*2.34),level:2,u:.789*i,v:.614*i,grain:'x'});
    }
    b.box(paint,x,height(x)+.019,0,.081,.347,3.144,{color:verdigris});
  }
  b.box(paint,centre,low+.109,0,.273,.142,3.147,{color:0x3d635b});
  b.post(paint,centre,1.447,-.121,.07,2.921,{color:verdigris});
  b.post(m.rail,centre,.133,-.121,.109,.311,{seg:16});
  for(const h of [.286,1.681,2.407]){
    b.post(paint,centre,h,-.121,.094,.041,{seg:16,color:0x38524c,level:2});
    b.box(m.rail,centre,h,-.221,.056,.05,.15,{level:2});
  }
}

function casework(b,m,paint,signs){
  const seed=rng(36476),titles=[];
  const cloth=[0x32534d,0x89452d,0xf0c067,0x632b24,0x32475b,0x626534,0xdab491];
  const x=centre,z=-.641;
  b.box(m.limestone,x,.173,z,1.556,.492,.763,{tone:.75});
  b.box(m.walnut,x,1.406,-.478,1.348,2.039,.419);
  b.box(m.oak,x,2.249,z,1.366,.412,.714,{tone:.518,grain:'x'});
  b.box(paint,x,2.48,z,1.475,.114,.88,{color:verdigris});
  b.box(paint,x,2.295,-1.007,1.324,.361,.064,{color:0x26544c});
  signs?.books(b.at(x,2.295,-1.042,Math.PI),1.254,.303);
  b.box(m.oak,x,.559,z,1.357,.286,.723,{tone:.795,grain:'x'});
  for(const s of sides){
    b.box(m.oak,x+s*.651,1.389,z,.078,2.116,.754,{tone:.821});
    b.box(m.brass,x+s*.651,1.498,-1.028,.052,1.788,.029,{level:2});
  }
  for(let j=0;j<5;j++){
    const y=.713+j*.342;
    b.box(m.oak,x,y,z,1.297,.042,.798,{tone:.846,grain:'x',u:.574*j,v:.763*j});
    b.box(m.walnut,x,y-.008,-1.04,1.255,.033,.019,{level:3,grain:'x'});
    if(j===4)continue;
    let u=-.591;
    while(u<.514){
      const width=seed(.028,.071),h=seed(.174,.293),d=seed(.173,.282);
      const at=x+u+width*.5;
      const color=cloth[Math.floor(seed(0,cloth.length))];
      b.box(paint,at,y+.021+h*.5,-.685-.5*d,width,h,d,{level:2,color});
      b.box(m.cream,at,y+.021+h+.0004,-.685-.5*d,width-.006,.0014,d-.011,
        {tone:.831,level:3,color:0xe0c698});
      titles.push({x:at,y:y+.021,z:-.685-d,w:width,h,color});
      u+=width+.004;
      if(j===1&&u>0)break;
    }
    if(j===1)for(let i=0;i<4;i++){
      const frame=b.frame;
      b.set(frame.offset(x+.352,y+.043+.043*i,-.821,.036*Math.sin(i*4.78)));
      b.box(paint,0,0,0,.331,.043,.226,{level:3,color:cloth[i]});
      b.box(m.cream,0,0,-.114,.323,.035,.003,{level:3,tone:.794+.042*i,color:0xe8d2ad});
      b.set(frame);
    }
  }
  if(signs)bindings(b,titles);
  b.block(x,1.15,-.576,1.49,2.671,1.107);
}

export function exchange(app,b,site,signs){
  const m=app.quay.m,paint=m.steel.clone();
  paint.metalness=.106;paint.roughness=.761;
  b.set(site.f).detail(1);
  butterfly(b,m,paint);
  casework(b,m,paint,signs);
  b.block(0,1.341,back,6.492,2.731,.244);
  for(const x of end){
    const h=height(x)-.122;
    b.box(m.limestone,x,.103,back,.426,.47,.592,{tone:.768});
    b.box(paint,x,.454,back,.252,.367,.344,{color:verdigris});
    b.box(m.oak,x,.5*h,back,.184,h,.293,{tone:.712});
    b.box(paint,x,h-.04,0,.147,.142,2.956,{color:0x496860});
    for(const k of sides){
      const u=x-k*.054;
      b.peg(paint,[u,h-.897,back],[u,h-.111,k*1.322],.046,{color:verdigris});
      b.post(m.brass,x+k*.098,.468,back,.024,.132,{seg:12,rot:[0,0,Math.PI*.5],level:3});
    }
    const a=centre+.722*Math.sign(x),length=Math.abs(x-a),mid=(x+a)*.5;
    const span=length-.11;
    b.box(m.walnut,mid,.406,back,span,.931,.094,{grain:'x'});
    const count=Math.ceil(span/.138),w=span/count;
    for(let i=0;i<count;i++){
      const p=mid+w*(i+.5-count*.5);
      for(const k of sides)b.box(m.oak,p,.44,back+k*.062,w-.008,.891,.034,
        {tone:.654+.176*Math.cos(i*3.17+k),level:2});
    }
    for(const y of [.927,2.518]){
      b.box(paint,mid,y,back,span,.093,.203,{color:verdigris});
      b.box(m.brass,mid,y-.039,back+.097,span,.017,.037,{level:2});
    }
    // The glazed panel is recessed into the two weather rails. Slender
    // bronze studs mark its edge at standing and sitting eye heights.
    b.pane(m.glass,mid,1.722,back,span,1.53);
    for(let i=0;i<7;i++){
      const x=mid+(i-3)*span*.12;
      b.post(paint,x,1.453,back,.014,.024,{seg:12,color:gilt,rot:[Math.PI*.5,0,0],level:3});
    }
    b.box(paint,a,1.762,back,.078,1.604,.184,{color:verdigris});
    b.peg(paint,[a,2.556,back],[a,height(a)-.09,back],.037,{color:verdigris,level:2});
  }
}
