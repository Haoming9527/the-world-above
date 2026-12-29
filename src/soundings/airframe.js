import * as T from 'three';
import {V,Yard,m} from './forms.js';
import {length,profile,uAt,point,gores,motor,outlet} from './flight.js';
const {sin,cos,sqrt,PI}=Math;
const turn=2*PI;

function* envelope(b){
  // Cosine spacing keeps the small radius of curvature at either end.
  const n=[18,54,118][b.level],k=[16,64,160][b.level];
  const angles=Array.from({length:k+1},(_,j)=>{
    const a=turn*j/k;
    return {a,y:sin(a),z:cos(a),dy:sin(5*a),dz:cos(5*a),gy:sin(gores*a),gz:cos(gores*a)};
  });
  const p=V(),normal=V();
  for(let i=0;i<=n;i++){
    const u=.5-.5*cos(PI*i/n),x=(u-.5)*length;
    const r=profile(u),kink=.00042+.00081*u,l=sin(8*u),h=cos(8*u);
    const d=(profile(u+1e-6)-profile(u-1e-6))*5e5;
    for(const {a,y,z,dy,dz,gy,gz} of angles){
      const gather=1+.3*(dy*h+dz*l),slope=.3*(dz*h-dy*l);
      const f=1+kink*gather*gz,rad=r*f;
      p.set(x,rad*y,rad*z);
      if(i===0||i===n)normal.set(i===0?-1:1,0,0);
      else{
        const axial=(d*f+r*(.00081*gather+8*kink*slope)*gz)/length;
        const along=kink*(5*slope*gz-gores*gather*gy)/f;
        normal.set(-axial,y-along*z,z+along*y).normalize();
      }
      b.vert(p,normal,m.pearl,u,a);
    }
    if(i%12===11)yield;
  }
  b.connect(0,n,k);yield;

  // The socket at the bow can be captured by a mooring head for transfer
  // and recharging. Short spring battens transfer its load into doubled gores.
  if(!b.level)return;
  b.strut(V(-10.86,0,0),V(-10.71,0,0),.123,m.shell,.388,24);
  b.strut(V(-10.927,0,0),V(-10.835,0,0),.08,m.steel,.122,20);
  b.strut(V(-11.126,0,0),V(-10.91,0,0),.043,m.dark,.058,16);
  b.strut(V(-11.158,0,0),V(-11.113,0,0),.082,m.nickel,.082,16);
  b.egg(V(-11.156,0,0),[.046,.082,.082],m.dark,6);
  for(let j=0;j<8;j++){
    const a=turn*(j+.25)/8;
    const n=b.level===2?28:12;
    // Narrow batten sleeves close flush against the cell at the aft tip.
    b.grid(n,6,(u,v)=>{
      const x=-10.747+1.37*u;
      const t=v*2-1;
      const arc=.066*(1-.38*u);
      const h=.007+.023*(1-t*t)*Math.min(1.,(1.-u)*5.);
      return {p:point(x,a+t*arc/profile(uAt(x)),h)};
    },m.shell);
    if(b.level<2)continue;
    for(const x of [-10.623,-10.16,-9.467]){
      b.strut(point(x,a,.018),point(x,a,.038),.016,m.nickel,.014,7);
    }
    const ring=(x,r)=>V(x,r*sin(a),r*cos(a));
    b.strut(ring(-10.87,.224),ring(-10.777,.224),.023,m.steel,.023,6);
  }
  if(b.level===2){
    for(let i=0;i<5;i++){
      const x=-11.082+.012*i;
      b.strut(V(x,0,0),V(x+.009,0,0),.055,m.nickel,.055,32);
    }
    b.strut(V(-10.885,0,0),V(-10.851,0,0),.142,m.dark,.142,32);
    b.strut(V(-10.849,0,0),V(-10.815,0,0),.17,m.nickel,.172,36);
    b.strut(V(-10.791,0,0),V(-10.709,0,0),.302,m.steel,.411,52,false);
  }
  b.strut(V(10.668,0,0),V(10.878,0,0),.196,m.teal,.094,16);
  b.egg(V(10.9,0,0),[.095,.085,.085],m.whiteLamp,5);
}

function* tail(b){
  // Chord and thickness change independently. The four root profiles sit
  // just inside the gas cell. Lift loads travel via the leading spar and stays.
  for(let k=0;k<4;k++){
    const a=k*PI/2,side=k%2;
    const P=(x,r,w=0)=>V(x,r*cos(a)-w*sin(a),r*sin(a)+w*cos(a));
    const tip=side?4.48:4.24;
    function wing(u,v,sign){
      const lead=5.84+1.747*v+.183*Math.max(0,(v-.92)/.08)**2;
      const trail=10.266+.326*v-.098*Math.max(0,(v-.94)/.06)**2;
      const x=lead+(trail-lead)*u;
      const base=profile(uAt(x))-.051;
      const r=base+(tip-base)*v;
      const width=.015+.422*sqrt(u)*(1-u)*(.81-.32*v);
      return P(x,r,sign*width);
    }
    const n=[2,9,22][b.level],h=[1,5,15][b.level];
    for(const sign of [-1,1]){
      b.grid(n,h,(u,v)=>({p:wing(u,v,sign)}),m.fin,sign<0);
    }
    const border=(u,v,U,V)=>b.quad(wing(u,v,-1),wing(U,V,-1),wing(U,V,1),wing(u,v,1),m.shell);
    for(let i=0;i<n;i++)border((i+1)/n,1,i/n,1);
    for(let i=0;i<h;i++){
      border(0,(i+1)/h,0,i/h);border(1,i/h,1,(i+1)/h);
    }
    if(!b.level)continue;
    if(b.level===2){
      // Capped reinforcement saddle adjoining both faces of each fin.
      for(const sign of [-1,1]){
        b.grid(n,4,(u,v)=>{
          const e=wing(u,.009+.033*(1-v),sign);
          const d=V(0,-sin(a),cos(a));
          const edge=V(0,e.y,e.z).normalize();
          return {p:e.addScaledVector(d,sign*(.01+v*v*.123)).addScaledVector(edge,.035-.034*v)};
        },m.shell,sign>0);
      }
    }
    const cleat=wing(.30,.81,1);
    const collar=point(4.63,PI/2-a-.182,.143);
    b.strut(collar,cleat,.0095,m.wire,.0095,5,false);
    b.strut(point(4.63,PI/2-a-.182,-.022),collar,.069,m.shell,.035,8);
    b.egg(cleat,[.065,.064,.065],m.nickel,4);
    if(side){
      const light=wing(.74,1,0);b.egg(light,[.162,.079,.085],m.dark,5);
      const lens=P(light.x,tip+.068);
      b.egg(lens,[.094,.061,.066],k===1?m.redLamp:m.greenLamp,5);
    }
    if(b.level===2){
      for(let j=0;j<4;j++){
        const t=.18+j*.245;
        b.strut(wing(.796,t-.028,1),wing(.796,t+.028,1),.026,m.steel,.026,8);
      }
      const p=wing(.31,.72,1),q=wing(.31,.72,-1);
      const near=wing(.258,.80,1),far=wing(.258,.80,-1);
      b.strut(p,near,.014,m.steel);b.strut(q,far,.014,m.steel);
    }
    yield;
  }
}

// The rounded intake lip is open on both sides. Each pair of solid twisted
// blades turns inside the shroud, clear of the stationary spider and wiring.
function* fans(b){
  const {x,y,z,r}=motor;
  for(const s of [-1,1]){
    const at=(a=0,o=0,d=0)=>V(x+d,y+o*sin(a),s*z+o*cos(a));
    const post=at(0,0,.224);
    b.strut(V(x+.192,y+.053,s*.39),post,.073,m.steel,.062);
    b.strut(V(x+.616,y+.163,s*.37),post,.059,m.dark,.038);
    b.strut(at(0,0,-.162),at(0,0,.244),.097,m.dark,.099);
    if(!b.level) {
      b.strut(at(0,1.04*r,-.021),at(0,-1.04*r,.005),.066,m.shell,.066,4);
      continue;
    }
    b.egg(at(0,0,-.16),[.094,.097,.097],m.shell,b.level===2?14:6);
    b.egg(at(0,0,.241),[.113,.100,.100],m.dark,b.level===2?12:6);
    const rings=[[-.141,.024],[-.129,.014],[-.086,.010],[.096,.029],[.124,.034],[.124,.044],[-.108,.057],[-.134,.044],[-.141,.024]];
    const n=b.level===2?96:30;
    b.grid(8,n,(u,v,i)=>{
      const [d,rim]=rings[i];return {p:at(v*turn,r+rim,d)};
    },m.guard);
    for(let i=0;i<4;i++){
      const a=(i+.04)*PI/2;
      b.strut(at(a,.070,.195),at(a,r+.037,.079),.018,m.dark,.014,6,false);
    }
    if(b.level===2){
      for(let j=0;j<7;j++){
        const d=.036+j*.016;
        b.strut(at(0,0,d),at(0,0,d+.009),.109,m.steel,.109,24);
      }
      b.strut(at(0,0,-.14),at(0,0,-.073),.10,m.red,.1,28);
      for(let j=0;j<8;j++){
        const q=j*PI/4;
        b.strut(at(q,.055,-.246),at(q,.055,-.212),.009,m.nickel,.009,7);
      }
      for(let j=0;j<2;j++){
        b.strut(V(x+.54+.12*j,y+.167,s*.403),V(x+.54+.12*j,y+.178,s*.513),.079,m.steel,.067,12);
      }
      for(let j=0;j<8;j++){
        const q=j*turn/8+.07;
        b.strut(at(q,r+.048,.051),at(q,r+.018,.073),.011,m.nickel,.01,6);
      }
    }
    b.drive=s;
    for(let i=0;i<2;i++){
      const angle=i*PI;
      b.grid(b.level===2?22:12,b.level===2?14:8,(u,v)=>{
        const pitch=.69-.415*u;
        const sweep=s*.116*u*u;
        const chord=(.054+.067*sin(PI*u)**.7)*(.58+.42*(1-u));
        const width=cos(v*turn)*chord;
        return {p:at(angle+sweep,.073+u*(r-.073),-.018+s*width*sin(pitch)+.012*sin(v*turn))
          .addScaledVector(V(0,cos(angle),-sin(angle)),width*cos(pitch))};
      },m.black);
    }
    b.drive=0;yield;
  }
}

function* cabin(b){
  // Instrument car on two load rails. The seal follows the curved envelope
  // and the aluminum channels transfer weight into the suspension curtains.
  for(const s of [-1,1]){
    b.box([-1.57,-2.923,s*.435],[5.29,.116,.104],m.steel,.023);
    b.box([-1.57,-3.007,s*.428],[5.25,.087,.112],m.dark,.016);
  }
  b.box([-1.61,-3.227,0],[3.97,.83,.92],m.shell,.211);
  b.box([-1.671,-3.608,0],[3.55,.225,.808],m.teal,.093);
  b.box([-2.729,-3.790,0],[.615,.417,.676],m.dark,.106);
  b.egg(V(-3.583,-3.371,0),[.217,.218,.291],m.dome,[3,6,10][b.level]);
  b.strut(V(-2.742,-4.021,0),V(-2.742,-3.964,0),.093,m.steel);
  if(!b.level)return;
  yield;
  for(const s of [-1,1]){
    for(let j=0;j<6;j++){
      const x=-4.12+.976*j;
      const angle=-PI/2+s*.405;
      const head=point(x,angle,.089),foot=V(x+.145,-2.965,s*.477);
      const line=V().subVectors(foot,head);
      b.strut(head,foot,.011,m.dark,.011,6,false);
      b.strut(point(x,angle,-.018),head,.065,m.steel,.024,8);
      b.strut(head,head.clone().addScaledVector(line,.207),.019,m.nickel,.02,8);
      b.box(foot.toArray(),[.081,.115,.065],m.steel,.017);
      if(b.level===2){
        // A flexible, tapered patch distributes each stay's tension.
        b.grid(8,24,(u,v)=>{
          const a=u*.196*cos(turn*v),w=u*.119*sin(turn*v);
          const at=point(x+a,angle+w/profile(uAt(x+a)),.01+.018*(1-u)**2);
          return {p:at};
        },m.shell);
        b.strut(head.clone().addScaledVector(line,.68),foot,.021,m.steel,.021,8);
        b.strut(foot.clone().add(V(0,0,.032*s)),foot.clone().add(V(0,0,.045*s)),.019,m.nickel,.018,6);
      }
    }
    yield;
    b.box([-1.845,-3.122,s*.461],[2.75,.097,.016],m.teal,.006);
    b.box([-.61,-3.122,s*.462],[.136,.103,.018],m.gold);
    b.box([-1.87,-3.355,s*.455],[1.07,.284,.037],m.steel,.014);
    if(b.level===1){
      b.box([-1.87,-3.355,s*.475],[.916,.185,.008],m.dark);
    }else{
      b.box([-1.87,-3.355,s*.475],[.948,.209,.009],m.black);
      for(let j=0;j<9;j++){
        const q=new T.Quaternion().setFromAxisAngle(V(0,1,0),s*.29);
        b.box([-2.297+.103*j,-3.353,s*.494],[.085,.201,.009],m.dark,.003,q);
        b.box([-2.342+.103*j,-3.353,s*.507],[.01,.201,.011],m.steel);
      }
      for(const x of [-3.12,-.681]){
        b.box([x,-3.338,s*.459],[.443,.249,.017],m.teal,.008);
        b.box([x,-3.338,s*.462],[.42,.232,.019],m.shell,.007);
        for(const side of [-1,1])for(const t of [-1,1]){
          const d=x+.177*side,h=-3.338+.09*t;
          b.strut(V(d,h,s*.466),V(d,h,s*.479),.011,m.steel,.011,6);
        }
        b.box([x,-3.293,s*.474],[.138,.018,.013],m.dark);
      }
      b.box([-2.696,-3.367,s*.466],[.226,.172,.026],m.red,.011);
      b.box([-2.692,-3.346,s*.482],[.165,.055,.009],m.chalk);
      for(let j=0;j<3;j++)b.box([-2.747+.053*j,-3.413,s*.482],[.009,.042,.007],m.chalk);
      b.strut(V(-3.36,-3.57,s*.225),V(-3.708,-3.65,s*.238),.031,m.steel,.021,12);
      b.strut(V(-3.69,-3.65,s*.238),V(-3.936,-3.68,s*.241),.022,m.dark,.014,12);
    }
    yield;
    // Wide skids straddle the instrument reel without crossing its path.
    for(const [x,start] of [[-2.94,-3.27],[-.568,-.25]]){
      b.strut(V(x,-3.49,s*.298),V(start,-4.207,s*.635),.037,m.dark);
      b.strut(V(x,-3.49,s*.298),V(.5*(x+start),-3.84,s*.466),.054,m.nickel);
    }
    b.strut(V(-3.404,-4.217,s*.635),V(-.086,-4.217,s*.635),.042,m.tread);
    b.strut(V(-3.404,-4.217,s*.635),V(-3.566,-4.102,s*.635),.042,m.tread);
    if(b.level===2){
      b.egg(V(-3.404,-4.217,s*.635),[.044,.044,.044],m.tread,6);
      b.strut(V(-3.566,-4.102,s*.635),V(-3.644,-4.049,s*.635),.045,m.gold,.045,12);
      for(const x of [-3.27,-.25]){
        b.strut(V(x-.074,-4.217,s*.635),V(x+.074,-4.217,s*.635),.054,m.steel,.054);
        b.box([x,-4.174,s*.629],[.128,.122,.115],m.dark,.024);
        b.strut(V(x,-4.172,s*.653),V(x,-4.172,s*.693),.023,m.nickel,.023,6);
      }
    }
  }
}

function soundingLine(b){
  // The lowest point of the cable and every component of the pod share a
  // single local origin. The shader moves them by the measured payout.
  const a=V(outlet.x,outlet.y,outlet.z);
  b.drive=2;
  b.strut(a,a.clone().add(V(0,-1,0)),.0064,m.wire,.0064,6,false);
  b.drive=3;
  const fine=b.level===2,n=fine?34:10;
  const axis=(top,bottom,r1,mat,r2=r1,count=n)=>{
    b.strut(V(0,top,0),V(0,bottom,0),r1,mat,r2,count);
  };
  if(!b.level){
    axis(.01,-.854,.145,m.chalk,.16,4);
    b.drive=0;return;
  }

  // The cap and base carry the instrument and logger. Open conical
  // shields pass the cross-flow. A dark inner wall catches reflected sun.
  axis(.014,-.078,.016,m.gold,.029,10);
  axis(-.053,-.148,.037,m.nickel,.058,10);
  axis(-.106,-.124,.073,m.shell,.117);
  axis(-.121,-.164,.117,m.chalk,.184);
  if(fine)axis(-.163,-.171,.181,m.chalk,.201);
  axis(-.15,-.578,.051,m.dark,.053);
  axis(-.546,-.601,.151,m.chalk,.142);
  axis(-.595,-.778,.126,m.teal,.117);
  axis(-.77,-.826,.117,m.dark,.071);
  axis(-.807,-.863,.072,m.red,.053);
  axis(-.857,-.888,.068,m.steel,.061);
  b.egg(V(0,-.882,0),[.056,.054,.056],m.whiteLamp,fine?8:4);
  for(let j=0;j<6;j++){
    const y=-.184-.059*j;
    if(!fine){
      axis(y,y-.032,.143,m.chalk,.204);
      continue;
    }
    const plate=[[.071,0],[.129,-.003],[.198,-.037],[.201,-.041],[.199,-.045],[.128,-.012],[.071,-.008],[.071,0]];
    for(const [start,end,material] of [[0,4,m.chalk],[4,7,m.black]]){
      b.grid(end-start,n,(u,v,i)=>{
        const [r,d]=plate[i+start];
        return {p:V(r*cos(turn*v),y+d,r*sin(turn*v))};
      },material,true);
    }
  }
  b.strut(V(.065,-.651,0),V(.658,-.651,0),.009,m.dark);
  b.strut(V(.104,-.651,0),V(.256,-.651,0),.018,m.nickel,.01);
  b.quad(V(.358,-.651,0),V(.65,-.651,0),V(.665,-.421,0),V(.514,-.421,0),m.red);
  if(fine){
    for(let j=0;j<3;j++){
      const a=turn*(.078+j/3),x=.102*sin(a),z=.102*cos(a);
      b.strut(V(x,-.126,z),V(x,-.616,z),.006,m.steel,.006,7);
      b.strut(V(x,-.115,z),V(x,-.142,z),.013,m.dark,.013,6);
      b.strut(V(x,-.59,z),V(x,-.613,z),.012,m.dark,.012,6);
    }
    axis(-.039,-.046,.027,m.dark,.027,15);
    axis(-.065,-.078,.036,m.dark,.036,15);
    axis(-.261,-.463,.058,m.steel,.058,24);
    axis(-.604,-.626,.133,m.steel);
    axis(-.735,-.766,.122,m.tread);
    axis(-.763,-.781,.123,m.nickel);
    for(const h of [-.655,-.67,-.685,-.70,-.715]){
      axis(h,h-.006,.128,m.dark,.128);
    }
    for(const side of [-1,1]){
      b.box([-.014,-.682,side*.124],[.115,.088,.016],m.shell,.006);
      b.box([-.014,-.67,side*.132],[.076,.011,.002],m.teal);
      for(let j=0;j<7;j++){
        const x=-.046+j*.011;
        b.box([x,-.696,side*.132],[j%3===0?.006:.002,.023,.002],m.black);
      }
    }
    b.strut(V(.352,-.651,0),V(.518,-.419,0),.008,m.steel,.005,8);
    b.strut(V(.658,-.651,0),V(.664,-.42,0),.006,m.steel,.004,8);
    b.strut(V(.514,-.421,0),V(.665,-.421,0),.005,m.gold,.005,8);
    b.strut(V(.311,-.651,0),V(.379,-.651,0),.012,m.red,.012,8);
    b.strut(V(.645,-.651,0),V(.674,-.651,0),.013,m.gold,.013,8);
  }
  b.drive=0;
}

export function* stages(level){
  const b=new Yard(level);
  yield* envelope(b);yield* tail(b);yield* cabin(b);yield* fans(b);
  soundingLine(b);yield;
  return b.finishMesh();
}
export function airframe(level){
  const parts=stages(level);
  let step;
  do{step=parts.next()}while(!step.done);
  return step.value;
}
