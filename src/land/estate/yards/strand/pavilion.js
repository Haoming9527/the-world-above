import {Quaternion} from 'three';
import {Y,rng} from '../../../../base/space.js';

// A market fly is pulled down at the four eaves and jacked up from a
// cruciform truss. Keep the middle clear for the public crossing. Each
// gore narrows to the steel head. The catenary at its hem and the belly
// between rafters are real geometry, including the turned-down flounce.
export function flowerStall(app,b,tent,panels,index,signs,flowers){
  const {w,d,edge,peak,cloth,trim,tables}=tent;
  const m=app.quay.m,pi=Math.PI;
  const corners=[[-w,-d],[w,-d],[w,d],[-w,d]].map(a=>a.map(u=>u*.5));
  const paint=m.steel.clone();
  paint.metalness=.036;paint.roughness=.963;
  const head=index?-.232:.381;
  const stem=0x5d5954,shoe=0x394441;
  b.box(m.rail,head,peak-.021,0,.19,.093,.19,{color:shoe});
  b.post(m.brass,head,peak+.057,0,.051,.081,{seg:12,level:2});
  b.post(m.steel,head,peak-.261,0,.069,.532,{seg:12,color:stem});
  for(const [i,[x,z]] of corners.entries()){
    const [u,v]=corners[(i+1)%4],span=Math.hypot(u-x,v-z);
    const n=2*Math.round(span/.848);
    const fly=(a,t)=>{
      const along=x+(u-x)*a,across=z+(v-z)*a;
      const hem=Math.sin(pi*a),fold=Math.sin(pi*t);
      const r=.016+.984*t;
      const y=peak+(edge-peak)*t-.201*fold-.072*hem*t-.021*fold*Math.sin(pi*n*a*.5)**2;
      return [head+(along-head)*r,y,across*r,(a-.5)*span*r,t*Math.hypot(peak-edge,(i&1?w:d)*.5),
        .972-.044*fold+.025*Math.cos(pi*n*a)];
    };
    panels(n*2,9,fly,cloth,1);
    const flap=(a,t)=>{
      const [x,y,z]=fly(a,1),bow=Math.sin(a*pi*n*.5);
      const length=.213+.044*bow*bow;
      const ease=1+t*(.003+.0019*bow);
      return [x*ease,y-length*t,z*ease,a*span,length*t,.83+.08*t+.044*bow];
    };
    panels(n*2,3,(a,t)=>flap(a,t*.746),cloth,.936);
    panels(n*2,1,(a,t)=>flap(a,.746+.254*t),trim,.966);
    // Eave beam, knee brace, collar and diagonal to the apex socket.
    const top=edge-.194;
    // Seat each beam inside the folded edge, with the collar spanning
    // the gap back to the mast. Clear the cloth over the short sides.
    b.box(m.rail,(x+u)*.5-(x===u?.087*Math.sign(x):0),top,(z+v)*.5-(z===v?.087*Math.sign(z):0),
      Math.abs(x-u)||.102,.137,Math.abs(z-v)||.102,{color:stem});
    const foot=x-.041*Math.sign(x),heel=z-.041*Math.sign(z);
    b.peg(m.rail,[foot,top-.05,heel],[head,peak-.468,0],.062,{seg:12,color:stem});
    b.peg(m.rail,[foot,top-.39,heel],[head,peak-.788,0],.037,{seg:12,color:stem,level:2});
    for(let j=1;j<=4;j++){
      const a=(j-.452)*.22;
      const tie=(t,drop)=>[foot+(head-foot)*t,top+(peak-.418-top)*t-drop,(1-t)*heel];
      b.peg(m.oil,tie(a-.09,.05),tie(a,.378),.017,{seg:10,level:3});
      b.peg(m.oil,tie(a,.378),tie(a+.09,.05),.017,{seg:10,level:3});
    }
    const high=top+.074;
    b.post(m.rail,x,high*.5,z,.078,high,{seg:12,color:stem});
    b.post(m.steel,x,high-.19,z,.092,.413,{seg:12,color:shoe,level:2});
    b.post(m.steel,x,.189,z,.103,.31,{seg:12,color:shoe});
    b.box(m.cinder,x,-.065,z,.474,.247,.474);
    b.box(m.rail,x,.078,z,.316,.055,.316,{color:shoe,level:2});
    b.solidPost(x,high*.5,z,.119,high);
    b.block(x,.011,z,.474,.23,.474);
    for(const k of [-1,1]){
      b.peg(m.steel,[x,top-.497,z],[x-(k>0?Math.sign(x)*.683:0),top-.043,z-(k<0?Math.sign(z)*.683:0)],
        .028,{seg:12,color:shoe,level:2});
      for(const j of [-1,1])b.post(m.guard,x+k*.119,.117,z+j*.119,.018,.029,{seg:8,level:3});
    }
  }
  b.post(m.rail,head,peak-.493,0,.084,.715,{seg:12,color:stem,level:2});
  if(!index){
    // Reuse the winter garden licence on the outer fly. The sign is
    // hung from the eave, above both the public route and the counter.
    const y=edge-.634,z=-d*.5+.091,x=-1.897;
    for(const k of [-1,1])b.post(m.brass,x+k*.629,y+.284,z,.013,.429,{seg:12});
    b.box(paint,x,y,z,1.957,.427,.058,{color:0x32412b});
    b.box(m.brass,x,y+.204,z,2.019,.039,.087,{tone:.788,level:2});
    signs?.nursery(b.at(x,y,z-.031,pi),1.874,.385);
  }
  const rand=rng(67936+index),q=new Quaternion(),spin=new Quaternion();
  function sprig(x,y,z,size,kind){
    q.copy(b.frame.q).multiply(spin.setFromAxisAngle(Y,rand(-pi,pi)));
    app.woods.grove.add(kind,b.frame.point(x,y,z),q,size,-1,rand(.779,.998),1,53);
  }
  for(const [i,table] of tables.entries()){
    const {x,z,width:len,depth,h}=table;
    // Knock-down trestles and timber rails. Each tray is stood on the
    // board. Leave the short high counter clear for wrapping.
    const sections=Math.ceil(len/2.183);
    b.box(m.oak,x,h-.036,z,len,.072,depth,{tone:.863});
    b.block(x,h*.5,z,len,h,depth);
    for(const side of [-1,1]){
      b.box(m.oak,x,h-.127,z+side*(.5*depth-.07),len-.172,.116,.07,{tone:.812});
      for(let j=0;j<=sections;j++){
        const at=x+(.5-j/sections)*(len-.433);
        b.box(m.rail,at,(h-.154)*.5,z+side*depth*.269,.066,h-.092,.074,{color:shoe});
        b.box(m.sable,at,.023,z+side*depth*.269,.097,.064,.115,{level:3});
        if(side>0)b.box(m.rail,at,.181,z,.074,.068,depth*.548,{color:shoe,level:2});
      }
    }
    if(!index&&i===2){
      // The cutter bar clips onto the counter. A roll of kraft paper
      // feeds over it, beside brown twine and a stack of folded bags.
      for(const side of [-1,1])b.box(paint,x+side*.298,h+.113,z+.21,.033,.247,.049,{color:shoe,level:2});
      b.peg(m.rail,[x-.331,h+.141,z+.21],[x+.331,h+.141,z+.21],.029,{level:2});
      b.peg(m.cream,[x-.275,h+.141,z+.21],[x+.275,h+.141,z+.21],.111,{color:0xd4ad83,seg:16,level:2});
      b.box(m.rail,x,h+.051,z+.084,.588,.041,.033,{level:2});
      for(let j=0;j<7;j++)b.box(m.cream,x-.113,h+.005+.01*j,z-.154,.365,.009,.294,
        {color:0xceab7b,tone:1+.17*Math.sin(j*8.14),yaw:Math.sin(2.68*j)*.036,level:3});
      b.post(m.oak,x+.219,h+.071,z-.118,.044,.148,{level:3,seg:12});
      b.post(m.cream,x+.219,h+.062,z-.118,.072,.128,{color:0xc39769,level:2,seg:12});
      continue;
    }
    const n=Math.floor(len/.691);
    for(let j=0;j<n;j++){
      const at=x+(.5*n-j-.5)*.686;
      const tray=(!i&&!index)||(index&&i===1);
      if(tray){
        const rise=(!index&&j<2?.102:index?.184:.126)+.017*(j%2);
        b.box(paint,at,h+rise*.5,z,.664,rise,.622,{color:(i+j)%3?0x755440:0x697268,level:2});
        b.box(m.dark,at,h+rise,z,.614,.023,.559,{level:3,tone:.418});
        // Timber trays have separately fastened edge rails, a dark
        // wet fill and short, dyed markers for each sowing.
        for(const k of [-1,1]){
          b.box(m.oak,at,h+rise+.012,z+k*.298,.66,.044,.031,{tone:.783,level:3});
          b.box(m.oak,at+k*.317,h+rise+.012,z,.03,.044,.582,{tone:.683,level:3});
        }
        const tag=at+.063*Math.sin(4.71*j);
        b.box(m.cream,tag,h+rise+.107,z-.234,.052,.209,.009,{color:0xe3d7b3,rot:[-.104,0,0],level:3});
        b.box(m.cream,tag,h+rise+.187,z-.251,.052,.028,.012,
          {color:[0x964839,0x47735a,0xdda644][j%3],rot:[-.104,0,0],level:3});
        for(const k of [-1,1])for(const l of [-1,1]){
          const bloom=!index&&j%2===0&&l<0;
          sprig(at+k*.156,h+rise,z+l*.141,bloom?.071:rand(.122,.197),(i+j+k+l)%3?'grass':'shrub');
          if(bloom)flowers.plant(at+k*.145,h+rise+.006,z+l*.122,[0xe29f2e,0xc45142,0xe6c65e][j/2],1);
        }
      }else{
        const tint=j%3?0xc7754e:0x476562;
        for(const k of [-1,1]){
          const centre=at+k*.161,t=z+rand(-.11,.11),r=rand(.125,.152),rise=r*rand(1.62,2.23);
          b.post(paint,centre,h+rise*.435,t,r*.736,rise*.871,{color:tint,seg:36,taper:1.238,level:2});
          b.post(paint,centre,h+rise-.032,t,r,.07,{color:tint,seg:36,level:2,tone:.959});
          b.post(paint,centre,h+rise-.067,t,r*.95,.014,{color:tint,seg:36,tone:.769,level:3});
          b.post(m.oil,centre,h+rise+.001,t,r*.876,.012,{seg:36,level:3});
          sprig(centre,h+rise,t,rand(.071,.116),'grass');
          flowers.plant(centre,h+rise+.004,t,[0xe2a630,0xd25841,0xffefd1][(i+j)%3],
            (j+i+k)%3===0?2:3);
        }
      }
    }
  }
}
