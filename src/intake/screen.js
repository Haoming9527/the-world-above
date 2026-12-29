import {upAt,mix} from '../base/space.js';
import {S,pi,here,signs} from './works.js';
import {guard,low,stair} from './landing.js';
import {plaque,hood} from './inscriptions.js';

function rodY(k,m,x,y,z,h,r,seg=12,taper=1){
  k.rod(m,[x,y,z],[x,y+h,z],r,{seg,taper});
}
function lampPost(k,x,y,z){
  const p=k.p;
  k.circle(x,z,.126,y-.025,y+2.351);
  k.rod(p.green2,[x,y,z],[x,y+2.42,z],.068,{seg:9,taper:.667});
  k.detail(1,()=>{
    k.box(p.green2,x,y+.041,z,.217,.081,.217);
    rodY(k,p.green,x,y+.058,z,.397,.101,12,.86);
    rodY(k,p.bronze,x,y+.42,z,.069,.104);
    rodY(k,p.bronze,x,y+2.202,z,.141,.071,14,1.8);
    rodY(k,p.lamp,x,y+2.337,z,.292,.115,16,1.24);
    rodY(k,p.green2,x,y+2.628,z,.118,.191,16,.318);
    rodY(k,p.brass,x,y+2.619,z,.034,.192,16,1);
    rodY(k,p.bronze,x,y+2.743,z,.059,.048,9,.714);
  });
}

function path(k){
  const p=k.p;
  const a=-44.628,b=-35.271,c=-42.092,d=-48.394;
  function floor(x0,x1,z0,z1){
    const w=x1-x0,h=z1-z0;
    k.box(p.cement,(x1+x0)*.5,-.226,(z1+z0)*.5,w,.452,h,{step:.479});
    k.floor(x0,x1,z0,z1,0,'The river screen','concrete');
  }
  floor(a,b,-41.326,-37.52);floor(a,c,d,-41.326);
  // A continuous public rail skirts the machinery. The watertight concrete
  // boxes underneath carry the cable ducts back to the valve room.
  for(const [x0,z0,x1,z1] of [
    [-42.071,-36.801,-42.071,-37.668],[-39.147,-36.801,-39.147,-37.668],
    [-42.071,-37.668,a+.089,-37.668],[-39.147,-37.668,b-.09,-37.668],
    [b-.09,-37.668,b-.09,-41.226],[b-.09,-41.226,c-.092,-41.226],
    [c-.092,-41.226,c-.092,d+.102],[c-.092,d+.102,a+.089,d+.102],
    [a+.089,d+.102,a+.089,-37.668],
  ])guard(k,[x0,0,z0],[x1,0,z1],{height:1.14});
  for(const x of [a+.374,c-.408,b-.398]){
    for(const z of x>b-1?[-38.203,-40.908]:[-38.26,-41.0,-44.394,-48.078]){
      rodY(k,p.plinth,x,-4.74,z,4.434,.254,10);
      k.detail(1,()=>rodY(k,p.iron,x,-2.862,z,.57,.271,12));
    }
  }
  k.box(p.blue,(a+b)*.5,-1.804,-40.913,b-a,.52,1.17);
  k.box(p.green2,c-.227,-.849,-44.74,.301,.94,6.331);
  k.detail(1,()=>{
    for(let j=0;j<4;j++){
      const x=-42.709+j*1.624;
      k.box(p.iron,x,-.013,-39.941,1.338,.032,.972);
      k.box(p.steel,x,-.001,-39.941,1.276,.015,.906);
      for(const s of signs){
        k.box(p.iron,x+s*.488,.008,-39.941,.083,.006,.294);
        k.box(p.zinc,x+s*.488,.012,-39.941,.035,.004,.223);
      }
    }
    k.frame(-39.647,0,-41.212,pi,()=>{
      k.box(p.green2,0,.724,0,.152,.708,.091);
      plaque(k,'service',0,.736,-.079,.751,.531);
      hood(k,0,1.073,-.021,.785,.189);
    });
  });
  k.shot('intake',-42.654,0,-45.144,-39.38,-.639,-44.102);
  k.shot('trashrack',-40.392,0,-39.257,-39.786,.339,-43.613);
  k.shot('barScreen',-42.641,0,-47.724,-40.286,-2.369,-44.334);
}

function mechanism(k){
  const p=k.p;
  const left=-40.492,right=-35.430,centre=(left+right)*.5;
  const z=-42.162;
  const baseY=-.562;
  const endZ=-47.321,bottom=-3.796;
  const point=(x,f,h=0)=>[x,mix(baseY,bottom,f)+h,mix(z,endZ,f)];
  for(const x of [left,right]){
    rodY(k,p.blue,x,-4.619,z,4.479,.318,12);
    rodY(k,p.blue,x,-4.611,endZ+.713,1.116,.268,12);
    k.box(p.green2,x,.629,z,.264,2.07,.256);
    k.line(p.green2,point(x,0),point(x,1),.226,.229);
    k.detail(1,()=>{
      k.box(p.green,x,.002,z,.433,.312,.441);
      k.box(p.bronze,x,.172,z,.451,.044,.465);
      k.box(p.brass,x,1.349,z,.411,.049,.411);
      k.line(p.green2,[x,.186,z],[x,-1.903,z-2.106],.139,.094);
      k.line(p.bronze,point(x,0,.168),point(x,1,.168),.074,.124);
    });
  }
  k.box(p.green2,centre,1.466,z,right-left+.548,.254,.341,{step:.629});
  for(let i=0;i<=7;i++){
    const t=i/7;
    k.line(p.green2,point(left,t,-.102),point(right,t,-.102),.107,.164);
  }
  k.detail(1,()=>{
    // Inclined coarse rack. A fixed manifold with finer screens lies
    // behind it, ahead of the twin buried rising mains.
    const n=71;
    for(let i=0;i<n;i++){
      const x=mix(left+.119,right-.119,i/(n-1));
      k.line(i%6===0?p.iron:p.steel,point(x,0),point(x,1),.027,.119,{step:6.4});
    }
    k.box(p.bronze,centre,1.554,z,5.814,.042,.417);
    k.box(p.green,centre,1.652,z,5.727,.16,.412);
    k.rod(p.steel,[left-.333,1.106,z],[right+.496,1.106,z],.078,{seg:12});
    for(const s of signs){
      const x=centre+s*1.947;
      k.rod(p.green2,[x-.302,1.106,z],[x+.301,1.106,z],.166,{seg:16});
      for(const a of signs)k.rod(p.green,[x+a*.287,1.106,z],[x+a*.326,1.106,z],.226,{seg:18});
      for(let j=0;j<12;j++){
        const t=x+.257-.0463*j;
        k.rod(p.bronze,[t-.017,1.106,z],[t+.018,1.106,z],.18,{seg:12,open:true});
      }
      const f=.519;
      k.rod(p.steel,[x,1.243,z-.122],point(x,f,.276),.019,{seg:8});
      k.rod(p.green,point(x,f,.018),point(x,f,.302),.065,{seg:10});
      k.box(p.green,x,1.344,z,.175,.603,.204);
    }
    k.rod(p.green,[right-.131,1.107,z],[right+.437,1.107,z],.268,{seg:20});
    k.rod(p.ochre,[right+.457,1.107,z],[right+.577,1.107,z],.22,{seg:16});
    const f=.519;
    k.line(p.green2,point(left,f,.221),point(right,f,.221),.174,.17);
    k.line(p.ochre,point(left,f,.134),point(right,f,.134),.072,.261);
    k.detail(2,()=>{
      for(let i=0;i<n-1;i++){
        const x=mix(left+.119,right-.119,(i+.5)/(n-1));
        k.line(p.zinc,point(x,f-.014,.061),point(x,f+.085,.266),.021,.032);
      }
    });
  });
}

function staffs(k){
  const p=k.p;
  k.detail(1,()=>{
    for(const [z,shift] of [[-42.691,0],[-46.861,.055]]){
      // Both staffs stand clear of the rake envelope. Their brackets
      // are bolted to the side of the cable duct.
      const x=-41.126;
      for(const y of [-.283,-1.069]){
        k.box(p.bronze,x-.56,y,z,1.214,.063,.121);
        k.box(p.green2,x-.989,y,z,.111,.126,.207);
      }
      k.box(p.green2,x,-1.752,z,.143,3.794,.147);
      k.box(p.creamPaint,x-.099,-1.931,z,.063,2.791,.199);
      k.box(p.bronze,x-.052,-.493,z,.169,.062,.221);
      // Hundred-millimetre witness marks and a red float vs the stone
      // control datum. A second column is the downstream reading.
      for(let i=0;i<23;i++){
        const y=-2.671+shift+i*.1;
        k.box(i%5===0?p.red:p.iron,x-.137,y,z-.021,.021,i%5===0?.034:.026,i%5===0?.143:.079);
      }
      k.rod(p.red,[x,-2.686,z],[x,-2.547,z],.202,{seg:16});
      k.rod(p.zinc,[x+.131,-2.621,z],[x+.131,.108,z],.016,{seg:7});
      k.tube(p.bronze,[[x+.13,.056,z],[x+.124,.162,z],[x,.213,z],[x-.126,.169,z],[x-.203,.102,z]],.022,{seg:8,segs:9});
    }
  });
}

export function fishScreen(k){
  path(k);mechanism(k);staffs(k);
  for(const [x,y,z] of [
    [-44.141,0,-47.885],[-35.738,0,-40.823],
    [-33.114,0,-40.714],[-12.674,low*.5,-40.791],[8.137,low,-38.961],
    [-7.768,low,-44.619],[1.335,low,-47.487],[16.625,low,-44.463],
    [24.979,low,-48.417],[stair.x1+1.347,0,-37.168],
  ])lampPost(k,x,y,z);
}

export function screenActions(k){
  const x=-39.647;
  k.app.actions.add({id:'river-screen',label:'Read about the screens',point:here(x,.736,-41.108),radius:.284,
    reach:1.961,inspect:{eye:here(x,1.008,-40.036),target:here(x,.736,-41.108),up:upAt(S+x),
      vertical:36,horizontal:49,back:'Step back'}});
}
