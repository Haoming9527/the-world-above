import {H,directions,half,tau,pi,machine} from './forge.js'
import {drive,cushion,instrument} from './hoist.js'
import {legend,plate} from './labels.js'
import {BALL} from './measure.js'

const x0=-.573,z0=.221
const left=-1.991,right=1.034,front=-.869,back=1.273
const roof=16.668

function curb(k){
  const p=k.p
  const a=machine.intrinsic(x0,0,z0)
  k.app.barriers.post(a.x,a.z,2.342,H-.244,19.11)
  k.turn(p.basalt,x0,0,z0,[[2.34,-.041],[2.34,.151],[2.316,.167],[2.28,.167],[2.28,.276],
    [2.239,.285],[2.237,.343],[2.215,.368],[2.101,.368],[1.889,.368],[1.407,.368],[1.139,.368],[0,.368]],112)
  k.turn(p.oxide,x0,0,z0,[[2.261,.183],[2.311,.183],[2.321,.187],[2.321,.251],
    [2.311,.263],[2.26,.263]],112)
  k.turn(p.bronze,x0,0,z0,[[2.214,.324],[2.249,.336],[2.25,.354],[2.222,.358]],112)
  k.rim(p.oil,-.478,.412,.204,3.154,.094,2.253,.019,{step:.321})
  k.rim(p.warm,-.478,.465,.204,3.091,.054,2.227,.009,{step:.38})
  // Drain slots surrounding the sealed drop bay. The well and all
  // moving gear lie behind the frame of the laminated screens.
  k.detail(1,()=>{
    for(let i=0;i<112;i++){
      const a=tau*i/112
      k.frame(x0+2.072*Math.sin(a),.369,z0+2.072*Math.cos(a),a,()=>{
        k.box(p.oil,0,0,0,.073,.002,.018)
        if(i%7===0)k.pin(p.warm,0,.002,.082,.026,.006,{seg:6})
      })
    }
  })
  for(const side of directions){
    k.frame(x0,0,z0,side*half,()=>{
      for(const a of [-.629,.629]){
        k.pin(p.oxide,a,.53,1.958,.043,.32)
        k.pin(p.bronze,a,.69,1.958,.055,.031)
      }
      k.tube(p.bronze,[[-.699,.603,1.958],[-.654,.679,1.958],[-.548,.713,1.958],
        [.552,.713,1.958],[.651,.679,1.958],[.699,.603,1.958]],.024,{segs:22,seg:10})
    })
  }
}
function fold(k,a,b,lo,ma,mb,t,m=k.p.oxide){
  const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)
  k.frame(a[0],0,a[1],-Math.atan2(dz,dx),()=>{
    const l=lo,u=ma,v=mb,d=t*.5
    const shared={step:.574}
    k.quad(m,[L,l,-d],[0,l,-d],[0,u,-d],[L,v,-d],shared)
    k.quad(m,[0,l,d],[L,l,d],[L,v,d],[0,u,d],shared)
    k.quad(m,[0,l,-d],[0,l,d],[0,u,d],[0,u,-d],shared)
    k.quad(m,[L,l,d],[L,l,-d],[L,v,-d],[L,v,d],shared)
    k.quad(m,[0,u,d],[L,v,d],[L,v,-d],[0,u,-d],shared)
    k.quad(m,[0,l,-d],[L,l,-d],[L,l,d],[0,l,d],shared)
  })
}
function stele(k){
  const p=k.p
  // Folded leaves follow the surviving piers on the west cheek of
  // the cistern. The sloping cuts take the rain toward the outer edge.
  const B=[-2.105,-.683],A=[-2.531,.043],C=[-2.038,1.039]
  const D=[-1.584,1.485],E=[-.418,1.67],F=[.436,1.513],G=[.91,1.045]
  fold(k,A,B,.326,18.533,18.024,.128)
  fold(k,A,C,.326,18.535,17.961,.141,p.split)
  fold(k,C,D,.326,17.969,17.363,.129)
  fold(k,D,E,.326,17.357,16.797,.097)
  fold(k,F,G,.326,17.648,17.219,.109)
  fold(k,E,F,.326,16.799,17.642,.084,p.split)
  fold(k,[.768,1.47],[1.085,.775],.334,17.191,16.789,.098,p.split)
  // Return on the leading edge, with a recessed slot open to the
  // instrument. Cool patina and a bronze spine sit between the leaves.
  k.box(p.dark,-2.062,8.56,-.678,.087,16.394,.11,{step:.58})
  k.box(p.bronze,-2.078,8.561,-.747,.059,16.401,.041,{step:.58})
  k.rim(p.oxide,-.472,16.756,.206,3.364,.19,2.388,.032,{step:.337})
  k.rim(p.warm,-.472,16.865,.216,3.212,.056,2.216,.016)
  k.rim(p.dark,-.48,16.608,.212,3.341,.118,2.32,.012)
  k.rim(p.patina,-.466,16.526,.199,3.217,.058,2.312,.009)
  k.box(p.bronze,-.443,16.633,-.994,3.318,.029,.034)
  k.box(p.light,-.558,16.48,-.316,2.541,.037,.082,{faces:32,step:.28})
  k.rim(p.oxide,-2.188,.462,.123,.692,.21,1.597,.013)
  k.rim(p.oxide,.625,.436,1.072,1.113,.147,.844,.009)
  for(const s of directions){
    k.rim(p.warm,-.48,16.292,.222+s*.691,2.91,.17,.163,.018)
  }
  // A ventilated stack of fixed folded blades, too fine for long views.
  k.detail(1,()=>{
    for(let j=0;j<10;j++){
      const y=16.991+.112*j
      const d=1-j*.053
      k.box(p.oxide,-2.016,y,.043,.528*d,.057,1.119*d,{rot:[.022,.047*j,0]})
    }
    for(let j=0;j<26;j++){
      const y=1.365+j*.586
      k.rod(p.warm,[-2.089,y,-.778],[-2.089,y,-.748],.015,{seg:6})
    }
    k.frame(-2.257,0,-.344,-1.076,()=>{
      plate(k,'tag',0,1.243,-.087,.195,{nails:35,r:.0054})
    })
    // Narrow weathered bronze edge caps follow the two irregular cuts.
    k.line(p.bronze,[A[0],18.554,A[1]],[B[0],18.043,B[1]],.051,.163)
    k.line(p.bronze,[A[0],18.554,A[1]],[C[0],17.982,C[1]],.047,.17)
  })
}

function enclosure(k){
  const p=k.p
  const xs=[left,right],zs=[front,back]
  for(const x of xs)for(const z of zs){
    k.box(p.dark,x,8.48,z,.059,16.032,.062,{step:.576})
    k.box(p.bronze,x+(x<0?-.023:.023),8.48,z-.016,.026,16.035,.054,{step:.852})
    k.rim(p.patina,x,.621,z,.096,.293,.107,.008)
    k.rim(p.oxide,x,16.283,z,.115,.411,.106,.009)
  }
  function panels(x,z,yaw,span){
    const w=span/2
    k.frame(x,0,z,yaw,()=>{
      const bounds=[.486,3.756,7.012,10.369,13.497,16.51]
      k.box(p.patina,0,.553,0,span,.127,.049)
      k.box(p.dark,0,.624,0,span,.018,.025)
      k.box(p.worn,0,.629,-.017,span,.009,.012)
      for(let i=1;i<bounds.length;i++){
        const top=bounds[i],bottom=i===1?.617:bounds[i-1]
        const h=top-bottom
        // Single laminated sheet. Its glass edge and dark sealant share
        // the same reveal as the fixing clips on both adjacent sheets.
        k.quad(p.pane,[w,bottom,0],[-w,bottom,0],[-w,top,0],[w,top,0],{step:1.027})
        if(i<bounds.length-1)k.box(p.edge,0,top,0,span,.009,.028)
        for(const s of directions){
          k.box(p.bronze,s*(w-.036),top-.018,-.022,.153,.143,.048)
          k.detail(1,()=>{
            for(const t of directions)k.rod(p.dark,[s*(w-.076),top+t*.052,-.057],
              [s*(w-.076),top+t*.052,-.045],.011,{seg:8})
          })
        }
        if(i<bounds.length-1)k.detail(1,()=>{
          for(const s of directions)k.box(p.warm,s*w*.695,top,-.012,.067,.044,.038)
        })
      }
    })
  }
  panels((right+left)/2,front,0,right-left)
  panels((right+left)/2,back,pi,right-left)
  panels(left,(front+back)/2,half,back-front)
  panels(right,(front+back)/2,-half,back-front)
  for(let j=0;j<22;j++){
    const x=left+.238+.0279*j
    k.box(p.black,x,.558,front-.026,.014,.083,.004)
    k.detail(1,()=>k.box(p.warm,x+.007,.558,front-.031,.004,.086,.018))
  }
}

function plumb(k){
  const p=k.p,z=-.413
  k.pin(p.bronze,0,16.35,z,.071,.315)
  k.pin(p.rail,0,16.182,z,.049,.042)
  k.pin(p.worn,0,8.807,z,.0034,14.74,{seg:8,rows:12})
  k.turn(p.bronze,0,0,z,[[.007,1.279],[.023,1.31],[.021,1.336],
    [.013,1.347],[.013,1.439],[.007,1.454],[0,1.459]])
  k.turn(p.glint,0,0,z,[[0,.888],[.015,.962],[.021,.981],[.082,1.075],
    [.089,1.106],[.09,1.165],[.075,1.201],[.038,1.233],
    [.031,1.251],[.031,1.286],[.022,1.304],[0,1.305]],36)
  k.pin(p.warm,0,1.112,z,.091,.017,{seg:32})
  for(const y of [1.084,1.138,1.154]){
    k.ring(p.oil,0,y,z,y<1.10?.085:.0895,.0017,{seg:24,cross:5,rot:[half,0,0]})
  }
  k.pin(p.oil,0,.682,z,.033,.387)
  k.turn(p.bronze,0,0,z,[[.04,.84],[.089,.857],[.092,.874],[.083,.881],[0,.881]],24)
  k.pin(p.mark,0,.881,z,.007,.002,{seg:12})
  k.box(p.worn,0,.796,-.592,.008,.006,.372)
}
function witness(k){
  const p=k.p
  const x=.552,z=.901
  k.box(p.dark,x,8.64,z,.186,15.9,.071,{step:.549})
  for(const s of directions)k.box(p.bronze,x+s*.097,8.636,z-.034,.021,15.916,.043)
  for(let i=0;i<=14;i++){
    const y=BALL.landing+i
    legend(k,'meter',x,y,z-.038,.168,{slice:i,nu:1,nv:1})
    k.detail(1,()=>{
      k.box(p.gold,x-.126,y,z-.024,.047,.01,.027)
      if(i===14)return
      for(let j=1;j<10;j++)k.box(p.worn,x-.109,y+.1*j,z-.042,
        j===5?.074:.036,j===5?.007:.004,.006)
    })
  }
  k.rim(p.oxide,x,.819,.876,.29,.697,.215,.011)
  k.rim(p.bronze,x,1.163,.876,.296,.034,.236,.006)
  k.rim(p.paint,x,16.262,.879,.23,.472,.151,.011)
  // Sealed rear access strips and asymmetric backlighting.
  k.box(p.patina,-.142,8.48,1.169,.13,16.08,.114,{step:.591})
  k.box(p.light,-.183,8.48,1.105,.024,15.74,.019,{step:.748,faces:1})
  k.box(p.patina,.743,8.49,.968,.065,15.93,.074)
  k.box(p.light,.738,8.496,.925,.017,15.87,.017,{step:.833,faces:1})
  k.box(p.bronze,-.113,8.48,1.109,.04,15.86,.021)
  // Both edge lamps are behind folded iron snoots. The visitor sees
  // their reflection in the ball but no direct filament from the path.
  for(const side of directions){
    const at=side===1?right:left
    k.frame(at-.064*side,0,front+.074,-.836*side,()=>{
      k.box(p.oil,0,8.543,0,.098,15.8,.073,{step:.436})
      k.box(p.light,0,8.543,.04,.053,15.72,.014,{step:.398,faces:2})
      for(const s of directions)k.box(p.bronze,.044*s,8.54,.039,.011,15.803,.029,{step:.667})
    })
  }
  k.box(p.dark,-.512,.592,-.794,2.708,.052,.084)
  k.box(p.light,-.512,.619,-.794,2.676,.008,.052,{step:.283,faces:16})
}

export function tower(k){
  k.mode='tower'
  curb(k)
  stele(k)
  drive(k)
  cushion(k)
  instrument(k)
  plumb(k)
  witness(k)
  enclosure(k)
  k.probe('foot',-1.388,1.376,-.167)
  for(let i=0;i<8;i++)k.probe('e'+i,-.822,BALL.landing+i*2,-.168)
  k.mode='deck'
}
