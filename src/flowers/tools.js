import {pi,half,signs} from './site.js'
import {plate,disc} from './plate.js'
import {growers,pail} from './stalls.js'

const TAU=pi*2

function waste(k,x,y,z,n,width,hue){
  const p=k.p
  const leaf=p.paint(0x596b34,.768)
  for(let j=0;j<n;j++){
    const fall=j%4===1
    const m=fall?p.paint(hue,.481):leaf
    const w=fall?k.rng(.012,.021):k.rng(.005,.012)
    k.frame(x+k.rng(-width,width),y+.0004+j*.00017,z+k.rng(-.125,.125),k.rng(0,TAU),()=>{
      k.grid(m,2,4,(u,v)=>{
        const t=u*2-1,r=w*t*Math.sqrt(Math.sin(.041+3.064*v))
        const h=.0011*t*t+.002*v*v+.001*Math.cos(v*3)*t
        return [[r,h,-v*(fall?.039:.057)],[0,1,0],[u,v],.646+.32*v]
      })
    })
  }
}

function snips(k,x,y,z,a){
  k.frame(x,y,z,a,()=>{
    const p=k.p
    // Spring pruners with a bypass blade, retained pivot and bowed grips.
    for(const s of signs){
      const tip=s>.5?.104:.091
      k.tube(s>0?p.silver:p.pewter,[[0,.011+s*.003,0],[.017*s,.01+s*.003,-.043],
        [.016*s,.009+s*.003,-.065],[.021,.009+s*.003,-tip]],.007,{segs:6,seg:5})
      k.tube(s>0?p.oxide:p.green,[[s*.009,.011,.006],[s*.02,.009,.04],
        [s*.038,.01,.079],[s*.039,.009,.118]],.009,{segs:7,seg:8})
    }
    k.spool(p.bell,0,.011,0,.012,.018,{seg:10})
    k.spool(p.iron,0,.023,0,.005,.006,{seg:6})
    k.rod(p.soot,[-.025,.011,.048],[.025,.011,.048],.004,{seg:6})
    for(let i=0;i<8;i++)k.rod(p.zinc,[-.022+i*.006,.011,.048],[-.019+i*.006,.011,.048],.0055,{seg:6,open:true})
  })
}

function twine(k,x,z,h,col){
  const p=k.p,t=p.paint(col,.872)
  k.frame(x,0,z,0,()=>{
    k.spool(p.walnut,0,h/2,0,.031,h,{seg:12})
    k.spool(t,0,h*.49,0,.054,h*.83,{seg:16})
    for(let i=0;i<9;i++)k.spool(t,0,.016+.0092*i,0,.055,.0054,{seg:16,tone:k.rng(.762,1)})
    for(const y of [.005,h-.005])k.spool(p.slat,0,y,0,.061,.0095,{seg:16})
    k.spool(p.soot,0,h+.0006,0,.009,.002,{seg:12})
  })
}

function dispenser(k){
  const p=k.p
  k.frame(-.061,0,-.247,0,()=>{
    k.board(p.pine,0,.016,0,.717,.033,.296)
    for(const s of signs){
      k.board(p.green,s*.341,.131,0,.029,.229,.102)
      k.board(p.bell,s*.34,.078,.093,.024,.097,.031)
      k.spool(p.silver,s*.337,.252,0,.012,.015,{seg:8})
    }
    k.rod(p.bell,[-.391,.198,0],[.391,.198,0],.017,{seg:12})
    const kraft=p.paint(0xbe965f,.86)
    k.rod(kraft,[-.312,.198,0],[.312,.198,0],.121,{seg:28,rows:2})
    for(const s of signs){
      k.ring(p.walnut,s*.313,.198,0,.038,.005,{rot:[0,half,0],seg:20,cross:4})
      k.ring(p.slat,s*.313,.198,0,.113,.002,{rot:[0,half,0],seg:20,cross:4})
    }
    k.rod(p.zinc,[-.349,.097,.103],[.349,.097,.103],.009,{seg:8})
    k.board(p.silver,0,.057,.156,.712,.025,.011,{rot:[.394,0,0]})
    k.grid(kraft,8,16,(u,v)=>{
      // Paper leaves the front of the roll, passing beneath the brake.
      const z=.119+v*.556
      const Y=.002+.17*Math.exp(-v*18.474)
      return [[.618*(u-.5),Y+.0022*Math.sin(u*28)*v*v,z],[0,1,0],[u,v]]
    },{flip:true})
    plate(k,'wrap',0,.0055,.488,.38,.123,{tilt:-half,mat:p.ink})
  })
  twine(k,.351,.096,.131,0x96654a)
  twine(k,.481,.037,.116,0xb3985b)
  k.tube(p.aged,[[.378,.115,.097],[.401,.012,.132],[.438,.0016,.235],
    [.447,.0012,.378],[.424,.001,.451]],.0011,{segs:17,seg:5})
  snips(k,.212,.006,.318,-.62)
  waste(k,-.379,.001,.317,16,.177,0xcf433c)
  k.shot('paper',.108,-.897,.959,-.027,.019,-.029)
}

function balance(k){
  const p=k.p
  const enamel=p.paint(0x2d5b50,.319,.147)
  const metal=p.metal(0xb9b4a7,.52,.68)
  k.frame(-.282,0,.121,.122,()=>{
    for(const s of signs)for(const t of signs)k.spool(p.rubber,s*.156,.015,t*.139,.029,.03,{seg:10})
    k.board(enamel,0,.042,0,.427,.056,.367)
    k.board(p.pine,0,.079,0,.392,.029,.331)
    k.spool(enamel,0,.211,-.027,.124,.259,{seg:23,taper:.729})
    k.spool(p.zinc,0,.391,-.027,.04,.183,{seg:14})
    k.rod(enamel,[0,.249,-.085],[0,.249,.122],.176,{seg:27})
    k.rod(p.bell,[0,.249,.121],[0,.249,.149],.169,{seg:34})
    disc(k,'scale',0,.249,.15,.162,32)
    k.ring(p.brass,0,.249,.153,.162,.0069,{seg:32,cross:5})
    k.rod(p.oxide,[0,.249,.157],[-.101,.188,.157],.0034,{seg:6,taper:.532})
    k.rod(p.bell,[0,.249,.153],[0,.249,.166],.011,{seg:13})
    k.profile(metal,0,.461,-.027,[[.034,0],[.064,.006],[.129,.027],[.19,.062],[.229,.112],
      [.231,.119],[.223,.121],[.211,.105],[.169,.067],[.092,.029],[.004,.02]],26)
    // Dormant bulbs here are loose, sold by weight. Root tufts and
    // papery necks sit at different angles in the shallow weighing pan.
    for(let i=0;i<8;i++){
      const a=i*TAU/7
      const r=i===7?0:.095
      const h=i===7?.564:.539
      const x=r*Math.cos(a),z=r*Math.sin(a)-.027
      const skin=p.paint(i%2?0xbca069:0x907245,.79)
      k.frame(x,h,z,k.rng(-pi,pi),()=>{
        k.orb(skin,0,0,0,[.037,.041,.034],{seg:12,rows:8})
        k.rod(skin,[0,.015,0],[.013,.066,0],.032,{seg:9,taper:.239})
        k.rod(p.aged,[.009,.059,0],[.024,.075,0],.009,{seg:6,taper:.361})
      })
    }
  })
  k.board(p.aged,.339,.012,-.03,.564,.024,.674,{rot:[0,-.088,0]})
  for(let i=0;i<5;i++){
    k.board(p.slat,.218+i*.063,.034,-.102,.063,.019,.33,{rot:[0,-.119,.098]})
  }
  k.spool(p.copper,.563,.105,.126,.072,.139,{seg:15})
  k.spool(p.soot,.563,.174,.126,.064,.004,{seg:14})
  for(let i=0;i<12;i++){
    const x=.563+k.rng(-.038,.038),z=.126+k.rng(-.035,.035)
    k.board(i%2?p.slat:p.oak,x,.219,z,.017,k.rng(.171,.226),.004,{rot:[k.rng(-.29,.29),k.rng(-pi,pi),k.rng(-.19,.19)]})
  }
  waste(k,.199,.002,.478,8,.461,0xf3d450)
  k.shot('scale',-.32,-.897,1.027,-.257,.301,.214)
}

function cutter(k){
  const p=k.p
  k.frame(.176,0,-.082,-.171,()=>{
    k.board(p.aged,0,.018,0,.771,.036,.48)
    for(let i=0;i<6;i++)k.board(p.slat,(i-2.5)*.124,.038,0,.121,.012,.473)
    for(const s of signs)k.board(p.pine,-.139,.071,s*.205,.069,.108,.041)
    k.rod(p.bell,[-.181,.113,-.211],[-.095,.113,-.211],.022,{seg:10})
    k.rail(p.silver,-.139,.111,-.214,.401,.276,.013,.075)
    k.rail(p.iron,-.139,.142,-.23,.443,.292,.019,.026)
    k.rod(p.oxide,[-.139,.418,.264],[-.139,.506,.424],.023,{seg:13})
    k.frame(0,0,.052,half,()=>{
      // A roll of fine paper keeps the newly clipped ends damp.
      k.rod(p.slat,[-.169,.081,.273],[.158,.081,.273],.038,{seg:14})
    })
    for(let i=0;i<12;i++){
      const z=-.137+i*.019
      k.rod(p.paint(i%2?0x507747:0x6c8938,.82),[-.294,.048,z],[.213,.048,z+.042],.0039,{seg:6})
    }
  })
  snips(k,-.438,0,.309,.044)
  twine(k,-.747,.019,.157,0xb89661)
  twine(k,-.67,-.161,.139,0x5a7262)
  waste(k,.41,.001,.42,22,.32,0x91437a)
  k.shot('shear',-.051,-.897,1.188,0,.124,.055)
}

function wateringCan(k){
  const p=k.p
  k.frame(-.238,0,.016,-.27,()=>{
    k.profile(p.teal,0,0,0,[[.148,0],[.152,.013],[.139,.253],[.126,.266],[.062,.27],[.061,.266],[.127,.254],[.137,.045]],25)
    k.spool(p.soot,0,.036,0,.134,.009,{seg:18})
    k.rod(p.teal,[.116,.038,0],[.397,.301,0],.046,{taper:.374,seg:13})
    k.rod(p.bell,[.384,.287,0],[.431,.321,0],.021,{taper:2.91,seg:18})
    k.rod(p.brass,[.431,.321,0],[.438,.326,0],.059,{seg:28})
    // Offset punched rings in the face of the detachable brass rose.
    for(let ring=0;ring<3;ring++){
      const n=5+ring*6,R=.015+.0168*ring
      for(let i=0;i<n;i++){
        const a=(i+.5*ring)*2*pi/n,b=R*Math.sin(a),c=R*Math.cos(a)
        const x=.438-.581238*b,y=.326+.813733*b
        k.rod(p.soot,[x,y,c],[x+.00037,y+.000264,c],.00225,{seg:6})
      }
    }
    k.rod(p.green,[.139,.213,0],[.253,.17,0],.009,{seg:9})
    k.tube(p.green,[[-.122,.219,0],[-.215,.239,0],[-.232,.168,0],[-.217,.087,0],[-.137,.089,0]],.012,{seg:8,segs:18})
    k.tube(p.bell,[[-.113,.258,0],[-.142,.388,0],[-.098,.414,0],[.016,.417,0],[.092,.391,0],[.111,.238,0]],.012,{seg:9,segs:25})
    k.rod(p.oak,[-.104,.418,0],[.046,.418,0],.019,{seg:12})
    k.ring(p.bell,0,.254,0,.136,.006,{rot:[half,0,0],seg:21,cross:4})
  })
  pail(k,6,.579,.001,-.226,.149,4,false)
  snips(k,.432,.002,.28,.857)
  waste(k,.16,.0005,.429,12,.347,0x618739)
  k.shot('can',-.052,-.897,.97,-.061,.138,.024)
}

export function equipment(k){
  const jobs=[dispenser,balance,cutter,wateringCan]
  growers.forEach(([x,z,yaw],i)=>{
    k.frame(x,0,z,yaw,()=>k.frame(i===0?2.422:1.939,.897,.067,0,()=>{
      k.detail(2,()=>jobs[i](k))
    }))
  })
}
