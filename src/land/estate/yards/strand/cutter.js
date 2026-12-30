import * as T from 'three';
import {Frame} from '../../../../quay/works.js';

// Shallow-draft local cutter laid up on the haul-out apron. Stations
// progress from the raked transom (-1) to the rounded stem (+1). The
// beam is fullest aft of midships. The centreplate retracts into the
// shoe before the boat comes ashore.
const signs=[-1,1],pi=Math.PI;
const red=0x89342c,ivory=0xf8edcf,blue=0x255067,chine=0xb28958;
const bottom=u=>.806+.306*Math.max(-u,0)**3+.54*Math.max(u,0)**4;
const sheer=u=>2.214+.16*u*u+.059*u;
const beam=u=>.017+1.218*(1-.084*u-.749*u*u-.167*u*u*u);
const station=u=>-.214+3.548*u;
const mast=.641,head=10.192;
const iron=0x616b6b;

export function haulOut(survey,panel,run){
  const s=237.2,z=-307.24,yaw=-.435;
  const f=new Frame(s,survey.height(s,z),z,yaw);
  const at=(x,t)=>{
    const q=f.intrinsic(x,0,t);
    return [q.x,q.z];
  };
  panel(3,...at(-.027,-.682),10.931,5.443,yaw,.721);
  panel(2,...at(0,-2.965),10.793,1.032,yaw,.202);
  panel(6,...at(0,0),8.612,2.672,yaw,.688);
  panel(10.129,...at(-.215,0),7.094,2.239,yaw,.971);
  panel(10.864,...at(-.109,0),2.191,1.148,yaw,.45);
  // Bring the public path from the sail loft along the berth to the
  // stern. Keep the headsail stay, tow eye and tiller off the walk.
  run('haul out',3,1.618,[[243.19918601193018,-309.060120517393],at(3.87,-2.23),
    at(-3.9,-2.24),at(-4.983,-1.47),at(-4.983,.2)]);
  return f;
}

function side(u,h,sign,extra=0){
  const floor=bottom(u);
  const t=Math.max(0,Math.min(1,(h-floor)/(sheer(u)-floor)));
  const half=beam(u);
  const flair=Math.sqrt(t*(2-t));
  return [station(u)-.321*u*Math.abs(u)**1.47*(1-t)**2,h,
    sign*(.013+(half-.013)*flair+extra)];
}
const waterline=1.472;
const heights=u=>[bottom(u),waterline,waterline+.043,sheer(u)-.302,sheer(u)-.104,sheer(u)-.061,sheer(u)];
function planking(u,k,v){
  const bounds=heights(u),lo=bounds[k],hi=bounds[k+1];
  return lo+(hi-lo)*(k===0?v*v:v);
}

// UV lengths follow the boat, including the return at the transom.
// A 26 mm flat is left along the keel instead of collapsed faces.
function hull(patch){
  const dye=[red,0x305255,ivory,blue,chine,ivory];
  const bands=[8,1,4,2,1,1];
  for(const [k,n] of bands.entries()){
    for(const sign of signs)patch(44,n,(a,v)=>{
      const u=a*2-1,h=planking(u,k,v);
      return [...side(u,h,sign),3.548*u,h,.75+.207*(h-.81)];
    },dye[k],sign<0);
    for(const u of signs)patch(1,n,(t,v)=>{
      const h=planking(u,k,v),p=side(u,h,1);
      return [p[0],p[1],p[2]*(2*t-1),p[2]*(2*t-1),h,.875];
    },dye[k],u>0);
  }
  patch(44,1,(a,v)=>{
    const u=a*2-1;
    return [...side(u,bottom(u),2*v-1),3.548*u,v*.026,.726];
  },red);
  // A shallow crown sheds spray over the bright rubbing strake.
  patch(44,10,(a,t)=>{
    const u=a*2-1,v=t*2-1;
    return [station(u),sheer(u)+.042*(1-v*v),beam(u)*v,3.548*u,beam(u)*v];
  },ivory,true);
  for(const sign of signs){
    for(const dy of [0,.018])patch(44,1,(a,t)=>{
      const u=a*2-1;
      return [...side(u,sheer(u)-.083+dy,sign,.003+t*.034),3.548*u,t*.034,.803];
    },chine,(sign>0)===!!dy);
    patch(44,1,(a,t)=>{
      const u=a*2-1;
      return [...side(u,sheer(u)-.083+t*.018,sign,.037),3.548*u,t*.018];
    },chine,sign<0);
  }
}

// Shouldered tyres, bead rings and a dished rim. The centre strip
// carries the load against the paving. The shoulders, grooves and
// recessed dish are only resolved at walking distances.
function runningGear(b,axles,paint){
  const rubber=0x323432,oxide=0x696f69,metal=0xb7b6ab;
  const section=[
    [.333,.018,0x242423],[.322,.022,0x1b1a19],[.322,.026,0x1c1e1a],[.332,.031,rubber],
    [.332,.053,0x383837],[.323,.057,0x20201e],[.323,.061,0x191a17],[.332,.066,rubber],
    [.331,.075,0x41443f],[.325,.092,0x353735],[.309,.106,0x2c302e],
    [.288,.114,rubber],[.258,.118,0x3b3a34],[.246,.117,rubber],[.244,.12,0x3f413c],
    [.241,.121,0x444643],[.239,.117,rubber],[.222,.115,0x242321],[.216,.109,0x151513],
    [.211,.109,oxide],[.209,.122,metal],[.196,.122,metal],[.188,.117,0x878779],
    [.181,.092,oxide],[.161,.083,0x4a4e49],[.147,.088,0x767b74],
    [.129,.108,0xaaaa9b],[.116,.112,0x979989],[.037,.113,0x8e978a]
  ];
  const profile=[...section.slice().reverse().map(([r,z,c])=>[r,-z,c]),...section];
  const shape=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),48);
  const color=new T.Color(),values=[];
  for(let i=0;i<shape.attributes.position.count;i++){
    color.setHex(profile[i%profile.length][2]);values.push(color.r,color.g,color.b);
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(values,3));
  const mat=paint.clone();mat.vertexColors=true;
  mat.metalness=.123;mat.roughness=.95;
  const mesh=new T.InstancedMesh(shape,mat,4);
  const m=new T.Matrix4();
  let n=0;
  for(const x of axles)for(const side of signs){
    m.makeRotationX(pi*.5).setPosition(x,.329,side*1.026);
    mesh.setMatrixAt(n++,m.premultiply(b.frame.mat));
  }
  mesh.name='Reef & Line · trolley running gear';
  mesh.computeBoundingBox();mesh.computeBoundingSphere();
  mesh.castShadow=mesh.receiveShadow=true;
  b.group.add(mesh);b.parts.push({mesh,limit:101,level:2});
}

function cradle(b,m,paint){
  // Galvanised twin-axle trolley with independent pivoting saddles.
  // A longitudinal shoe carries the keel. The two fixed wheels on
  // each side are chocked and the tow end bears on a smaller caster.
  const track=.814,axles=[-1.099,-.349],y=.365;
  const roll=[pi*.5,0,0];
  runningGear(b,axles,paint);
  for(const sign of signs){
    const z=sign*track;
    b.box(paint,-.412,y,z,4.793,.146,.113,{color:iron});
    b.box(paint,-.394,y-.023,z+sign*.059,4.636,.066,.009,{color:0xab412e,level:2});
    for(let j=0;j<9;j++){
      const x=j*.538-2.552;
      b.box(paint,x,y-.023,z+sign*.065,.122,.064,.005,{color:0xe4b558,level:3});
      b.post(m.rail,x-.103,y+.028,z+sign*.057,.012,.014,{seg:12,rot:roll,level:3});
    }
    b.box(paint,-2.804,y,z,.123,.198,.166,{color:0x484f4f,level:2});
    b.box(paint,-2.874,y,z,.044,.144,.136,{color:0x9e2e19,level:2});
    const a=1.931,c=3.765;
    b.box(paint,(a+c)*.5,y,z*.5,Math.hypot(c-a,z)+.119,.142,.117,{yaw:Math.atan2(z,c-a),color:iron});
    for(const x of axles){
      const t=sign*1.026;
      b.post(paint,x,.329,t,.333,.036,{seg:48,rot:roll,color:0x323432});
      b.post(paint,x,.329,t,.319,.149,{seg:48,rot:roll,color:0x272723});
      b.post(paint,x,.329,t+sign*.075,.212,.013,{color:0x7e857e,seg:48,rot:roll});
      b.post(m.steel,x,.329,t+sign*.125,.081,.052,{seg:48,rot:roll,level:2});
      b.post(paint,x,.329,t+sign*.153,.061,.026,{seg:48,rot:roll,level:3,color:0x465550});
      for(let i=0;i<6;i++){
        const a=pi*i/3;
        const lug=x+.116*Math.cos(a),y=.329+.116*Math.sin(a);
        b.post(m.rail,lug,y,t+sign*.114,.023,.011,{seg:12,rot:roll,level:3});
        b.post(m.steel,lug,y,t+sign*.129,.015,.024,{seg:6,rot:roll,level:3});
      }
      const k=x===axles[0]?-1:1;
      b.box(m.rail,x+.347*k,.071,t,.173,.111,.181,
        {color:0x8f592b,rot:[0,0,-k*.235],level:2});
    }
    b.box(paint,-.724,.715,sign*.996,1.185,.067,.381,{color:iron});
    for(const k of signs){
      b.box(paint,-.724+.646*k,.592,sign*.996,.307,.058,.381,{color:iron,rot:[0,0,-k*1.086]});
      b.box(paint,-.724+.631*k,.519,sign*.793,.091,.387,.076,{color:iron,level:2});
    }
  }
  for(const x of axles)b.peg(m.rail,[x,.329,-1.057],[x,.329,1.057],.081,{seg:12});
  for(const x of [-2.723,-1.209,.74,1.893])b.box(m.steel,x,y,0,.127,.11,track*2);
  b.box(m.rail,-.218,.441,0,4.327,.129,.404,{color:iron});
  b.box(m.oil,-.218,.508,0,4.121,.058,.281);
  b.box(paint,-.214,.68,0,3.618,.294,.147,{color:red});
  b.box(paint,-.214,.837,0,3.524,.115,.148,{color:red});
  b.box(paint,3.817,y,0,.781,.137,.174,{color:iron});
  b.box(m.rail,4.224,y,0,.214,.110,.121);
  b.post(m.steel,4.301,.339,0,.107,.061,{seg:12});
  b.post(paint,3.865,.421,-.152,.057,.58,{color:iron,seg:12});
  b.post(paint,3.79,.136,-.152,.138,.096,{seg:48,rot:roll,color:0x343735});
  b.post(paint,3.79,.136,-.152,.079,.113,{seg:48,rot:roll,color:0x99502d,level:2});
  b.post(m.steel,3.79,.136,-.152,.046,.17,{seg:16,rot:roll,level:2});
  b.box(m.steel,3.865,.478,-.106,.184,.21,.158,{color:0x665e54});
  b.box(paint,3.865,.688,-.152,.258,.034,.057,{color:iron,level:2});
  b.post(m.rail,3.965,.762,-.152,.024,.133,{level:2});
  b.peg(m.rail,[3.817,y+.067,.083],[4.092,y+.067,.083],.028,{color:0x626053,level:2});
  for(const sign of signs){
    b.peg(m.steel,[3.79,.136,-.152+sign*.059],[3.865,.232,-.152+sign*.031],.036,{level:2});
  }
  for(const u of [-.628,.468])for(const sign of signs){
    const h=u<0?1.163:1.081,contact=side(u,h,sign);
    const [x,,z]=contact;
    const a=side(u,h-.001,sign),c=side(u,h+.001,sign);
    const tilt=Math.atan2(.002,c[2]-a[2])-(sign<0?pi:0);
    const pad=[x,h-.039*Math.cos(tilt),z+.039*Math.sin(tilt)];
    const anchor=[x,y,track*sign];
    b.box(paint,...pad,.296,.095,.316,{color:0x32332e,rot:[-tilt,0,0]});
    b.box(m.steel,x,h-.096*Math.cos(tilt),z+.096*Math.sin(tilt),
      .223,.026,.29,{rot:[-tilt,0,0],level:2});
    b.peg(paint,anchor,pad,.062,{color:iron});
    b.box(paint,x,.463,track*sign,.213,.114,.163,{color:0x58615d,level:2});
    for(const k of signs)b.post(m.steel,x+k*.087,.528,track*sign,.019,.031,{seg:8,level:3});
    for(const k of signs)b.peg(paint,[x+.356*k,y,track*sign],
      [x,h-.189,track*sign*.24+pad[2]*.76],.031,{color:iron,level:2});
  }
}

// Raised coach roof and companionway. The cockpit is buttoned down
// below its cover while the spars and lifting tackle remain rigged.
function cabin(b,m,paint,patch){
  const length=2.508;
  for(const sign of signs){
    patch(12,3,(a,t)=>{
      const width=.88-.197*a;
      return [-1.244+a*length,2.173+.782*t-.091*a,sign*(width-.109*t),a*length,t*.782];
    },ivory,sign<0);
    for(const x of [-.863,-.252,.359,.924]){
      const u=(x+1.244)/length,z=sign*(.88-.197*u-.071);
      const y=2.672-.091*u;
      // Portlight axes follow the rake and taper of the tumblehome.
      const rot=[pi*.5-.139*sign,.078*sign,0];
      b.post(m.brass,x,y,z,.139,.045,{rot,seg:48,color:0xad9461,level:2});
      b.post(paint,x,y,z+sign*.012,.107,.046,{rot,seg:48,color:0x293d43});
      b.post(m.steel,x,y,z+sign*.016,.089,.045,{rot,seg:48,color:0x4b5a64,level:3});
      for(let i=0;i<8;i++){
        const phi=i*pi*.25,dx=.124*Math.sin(phi),dy=.123*Math.cos(phi);
        b.post(m.brass,x+dx,y+dy,z+sign*(.023-.078*dx-.141*dy),.006,.009,{rot,seg:8,level:3});
      }
    }
    b.peg(m.oak,[-1.227,2.985,sign*.76],[1.24,2.893,sign*.565],.033,{tone:.875});
    b.peg(m.rail,[-.971,3.104,sign*.48],[.93,3.036,sign*.386],.021,{level:2});
    for(const u of [0,.5,1]){
      const x=-.971+u*1.901,h=3.104-.068*u,z=sign*(.48-.094*u);
      b.peg(m.rail,[x,h-.147,z],[x,h,z],.018,{level:2});
    }
    for(const x of [-1,1]){
      const a=(x+1)*.5;
      patch(4,4,(t,v)=>{
        const width=.88-.197*a-.109*v;
        return [-1.244+a*length,2.173+.782*v-.091*a,sign*width*t,t*.8,v*.782];
      },ivory,sign*x>0);
    }
  }
  patch(12,12,(a,t)=>{
    const v=2*t-1;
    return [-1.244+length*a,2.955-.091*a+.08*(1-v*v),v*(.771-.197*a),a*length,v*.755];
  },ivory,true);
  // Close the two crowns without pinched triangles at the corners.
  for(const i of [0,1]){
    const n=i?1:-1;
    patch(12,1,(t,v)=>{
      const j=2*t-1;
      return [-1.244+length*i+.001*n,2.955-.091*i+.08*(1-j*j)-v*.102,j*(.771-.197*i),t*1.42,v*.102];
    },ivory,i===0);
  }
  b.box(m.oak,-1.256,2.611,0,.048,.657,1.309,{tone:.743});
  b.box(m.walnut,-1.288,2.581,0,.032,.71,.632);
  for(let j=0;j<8;j++)b.box(m.oak,-1.31,2.498+j*.044,0,.047,.037,.503,
    {tone:.62+.11*(j%2),rot:[0,0,.216],level:3});
  b.box(paint,-.952,3.039,0,.75,.053,.717,{color:ivory});
  b.box(m.walnut,-1.313,3.024,0,.049,.088,.751);
  b.box(paint,-.932,3.082,0,.624,.037,.593,{color:0xf5dfb6,level:2});
}

function helm(b,m,patch){
  // Loft the rudder round the raked transom. The pintles are mounted
  // on separate shoes, leaving space for the blade to turn at the hull.
  const leading=h=>side(-1,h,1)[0]-.079;
  function blade(u,t){
    const h=.661+1.681*t;
    const chord=.189+.309*(1-t)**.692-.186*(1-t)**15;
    const x=leading(h)-.5*chord*(1-Math.cos(Math.PI*u));
    const half=.004+.035*Math.sin(Math.PI*u)**.77*(1.21-.47*u);
    return [x,h,half];
  }
  for(const sign of signs){
    for(let i=0;i<2;i++){
      patch(12,12,(u,v)=>{
        const t=i?.482+.518*v:.482*v;
        const [x,h,r]=blade(u,t);
        return [x,h,sign*r,u*.381,h,.741+.173*Math.sin(pi*u)];
      },i?0xa5663f:red,sign>0);
    }
    for(const u of [0,1])patch(1,24,(w,t)=>{
      const [x,h,r]=blade(u,t);
      return [x,h,sign*r*w,r*w,h,.814];
    },0x774b32,(sign>0)===!!u);
    for(const v of [0,1])patch(12,1,(u,t)=>{
      const [x,h,r]=blade(u,v);
      return [x,h,sign*r*t,u*.381,r*t,.913];
    },v?0x835436:red,(sign>0)!==!!v);
  }
  for(const h of [1.427,1.786,2.159]){
    const x=leading(h);
    b.post(m.brass,x+.036,h,0,.033,.152,{seg:16,level:2});
    b.post(m.rail,x+.036,h+.066,0,.042,.027,{seg:16,level:2});
    b.box(m.rail,x+.091,h-.031,0,.119,.07,.154,{level:2});
    b.box(m.brass,x+.022,h+.027,0,.073,.051,.102,{level:2});
    for(const sign of signs){
      b.box(m.brass,x-.084,h+.026,sign*.047,.193,.062,.012,{level:2});
      for(const dx of [-.146,-.042]){
        b.post(m.rail,x+dx,h+.026,sign*.054,.012,.021,{rot:[pi*.5,0,0],seg:8,level:3});
      }
    }
  }
  b.peg(m.oak,[-3.919,2.293,0],[-4.038,3.202,0],.038,{tone:.862,level:2});
  b.peg(m.walnut,[-4.018,3.122,0],[-4.062,3.326,0],.047,{level:2});
  b.box(m.brass,-3.92,2.304,0,.149,.074,.109,{level:2});
}

function rig(b,m){
  b.box(m.rail,mast,2.945,0,.361,.158,.324);
  b.post(m.oak,mast,(head+2.931)*.5,0,.114,head-2.931,{seg:16,color:0xe9b788});
  for(const h of [3.211,3.766,8.489,9.674,10.132]){
    b.post(m.rail,mast,h,0,.129,.109,{seg:16,color:0x98734d});
  }
  b.post(m.brass,mast,head+.061,0,.137,.136,{seg:16});
  b.post(m.brass,mast,head+.165,0,.078,.119,{seg:12,level:2});
  b.peg(m.oak,[-3.642,4.079,0],[mast,3.72,0],.066,{seg:16});
  b.peg(m.oak,[1.725,2.392,0],[4.492,2.591,0],.089,{seg:16});
  b.box(m.walnut,2.035,2.367,0,.179,.199,.267);
  b.box(m.walnut,3.311,2.458,0,.178,.175,.188);
  b.peg(m.rail,[4.389,2.584,0],[4.482,2.59,0],.102,{seg:16});
  // The shrouds fan to two pairs of chainplates. The bobstay
  // counteracts the pull of the outer forestay on the bowsprit.
  b.peg(m.rail,[3.072,1.669,0],[4.418,2.518,0],.017);
  b.peg(m.oil,[4.437,2.615,0],[mast,9.627,0],.018);
  b.peg(m.oil,[3.155,2.537,0],[mast,8.469,0],.018);
  b.peg(m.rail,[-3.632,4.079,0],[-3.571,4.074,0],.083);
  b.peg(m.oil,[-3.601,4.141,0],[mast,9.651,0],.014);
  // Sheet bridle cleated on the stern, clear of the cockpit cover.
  for(const sign of signs){
    b.box(m.brass,-3.644,2.337,sign*.498,.096,.074,.058,{level:2});
    b.peg(m.oil,[-3.644,2.357,sign*.498],[-3.601,2.718,0],.011);
    b.peg(m.oil,[-3.601,2.719,sign*.016],[-3.605,4.01,sign*.034],.012);
    b.post(m.oak,-3.601,2.722,sign*.015,.044,.031,{rot:[pi*.5,0,0],seg:16,level:2});
  }
  for(const sign of signs){
    for(const u of [-.048,.189]){
      const x=station(u),y=sheer(u),z=sign*beam(u);
      b.box(m.rail,x,y-.072,z,.106,.31,.034,{yaw:sign*(.041+u*.51)});
      const eye=[x,y+.017,z];
      b.peg(m.oil,eye,[mast,8.493,sign*.067],.014);
      b.peg(m.brass,eye,[x+.057,y+.397,z*.94],.028,{level:2});
    }
    // Two halyards lie just off the mast, secured around a belaying
    // pin beside the cabin hatch. The topping lift holds the boom.
    b.peg(m.rail,[mast,9.583,sign*.151],[mast,9.583,0],.061,{level:2});
    b.peg(m.oak,[mast,9.583,sign*.139],[mast+.091,3.112,sign*.16],.012,{color:0xcbb08d,level:2});
    b.box(m.rail,mast+.05,3.119,sign*.153,.221,.042,.109,{level:2});
    for(const u of [-.901,.746]){
      const x=station(u),z=sign*(beam(u)-.149),h=sheer(u)+.061;
      b.box(m.rail,x,h,z,.174,.033,.048,{level:2});
      b.box(m.rail,x,h-.038,z,.058,.076,.051,{level:2});
    }
  }
}

const bundle=t=>[-3.512+4.047*t,4.105-.357*t-.045*Math.sin(t*pi),.142+.11*t];
// The folded gaff and mainsail share a canvas sock. Sail ties compress
// it at four stations and crimp the loose fabric between the ties.
export function sailCovers(panels){
  const bag=(t,v)=>{
    const [x,y,r]=bundle(t),a=v*2*pi;
    const pleat=Math.sin(t*27.61+3*a)*.009+Math.cos(11*a-11.47*t)*.009;
    const sag=.021*Math.sin(4*pi*t)**2;
    const tight=Math.cos(4*pi*t)**30;
    const radius=r+pleat-.026*tight;
    const fold=.008*Math.cos(5*a+18*t)*(1-tight);
    const shape=v=>Math.sign(v)*Math.abs(v)**.731;
    const dy=(.948*radius+fold)*shape(Math.cos(a));
    const dz=(.875*radius+fold)*shape(Math.sin(a));
    return [x,y+dy-sag*(1.07-.62*Math.cos(a)),dz,4.047*t,v*1.229,
      .771+.183*Math.cos(a)+.048*Math.cos(11*a-11.47*t)];
  };
  panels(64,24,bag,0x963540,1,true);
  for(const i of [0,1]){
    panels(1,24,(t,v)=>{
      const [x,h,r]=bundle(i),[,y,z]=bag(i,v);
      const f=.026+.974*t;
      return [x+(i?1:-1)*(1-f)*.031,h+(y-h)*f,z*f,t*r,v*r*2*pi];
    },0x87323c,.783,!i);
  }
  // Fit the binding to the exact stitched triangles. Sampling the
  // analytic folds again at these intermediate points can put the
  // edge through the cover, especially at a compressed sail tie.
  function stitch(t,v){
    const x=t*64,y=v*24,i=Math.floor(x),j=Math.floor(y);
    const a=x-i,b=y-j,right=a+b>1;
    const p=bag((i+1)/64,j/24),q=bag(i/64,(j+1)/24);
    const r=right?bag((i+1)/64,(j+1)/24):bag(i/64,j/24);
    return r.map((h,k)=>h+(p[k]-h)*(right?1-b:a)+(q[k]-h)*(right?1-a:b));
  }
  for(const u of [.25,.5,.75]){
    panels(4,24,(t,v)=>{
      const q=stitch(u+.008*(t-.5),v);
      const height=.0047*Math.min(t*4,1,(1-t)*4);
      q[1]+=height*Math.cos(2*pi*v);q[2]+=height*Math.sin(2*pi*v);
      q[5]=1;
      return q;
    },0xeed5a7,.844,true);
  }
  for(const sign of signs){
    panels(64,2,(t,v)=>{
      const u=sign>0?.312:.672;
      const q=stitch(t,u+.017*v);
      q[2]+=sign*(.0051*Math.sin(pi*v)+.0013*v);
      return q;
    },0x6b2932,.816,true);
  }
  // Cockpit cover sheds rain towards the coamings.
  const cover=(a,t)=>{
    const v=t*2-1,x=-3.481+2.155*a,z=v*(.603+.221*a);
    const u=(x+.214)/3.548;
    const base=sheer(u)+.042*(1-(z/beam(u))**2);
    const sag=.073*Math.sin(a*pi);
    const ripple=.014*Math.cos(12*pi*a+1.23*Math.sin(pi*v))*(v**6);
    const rise=.063+(.242+.153*a-sag)*(1-v*v)+.014*Math.cos(6*pi*a)*v*v+ripple;
    return [x,base,z,rise];
  };
  panels(20,14,(a,t)=>{
    const [x,h,z,rise]=cover(a,t);
    return [x,h+rise,z,2.155*a,t*1.58];
  },0x953c3c,.894,true);
  for(const side of [0,1]){
    panels(20,2,(a,k)=>{
      const [x,h,z,rise]=cover(a,side);
      return [x,h-.021+k*(rise+.021),z,2.155*a,k*rise];
    },0x953c3c,.873,side===0);
    panels(14,4,(t,k)=>{
      const [x,h,z,rise]=cover(side,t);
      return [x,h-.021+k*(rise+.021),z,t*1.58,k*rise];
    },0x953c3c,.807,side===1);
  }
}

export function cutter(b,m,frame,patch){
  const paint=m.steel.clone();
  paint.roughness=.811;paint.metalness=.094;
  b.set(frame).detail(1);
  hull(patch);
  cradle(b,m,paint);
  cabin(b,m,paint,patch);
  helm(b,m,patch);
  rig(b,m);
  b.block(-.519,1.22,0,5.442,2.614,2.382);
  b.block(-3.538,1.604,0,1.057,2.055,1.723);
  b.block(2.626,1.686,0,1.037,1.986,1.526);
  b.block(3.465,1.356,0,2.021,2.64,.46);
}
