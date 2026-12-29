import {long,wide,pi,half,signs} from './site.js'
import {crate,table,lantern,pail} from './stalls.js'
import {enamel} from './plate.js'

function growingPot(k,x,y,z,r,h,style,green,size){
  const p=k.p
  const terracotta=[0x9d5336,0xb47553,0xc78860,0x734731]
  const body=p.paint(terracotta[style%terracotta.length],.793)
  k.detail(1,()=>{
    k.profile(body,x,y,z,[[r*.656,0,.61],[r*.667,.06*h],[r*.898,.8*h],[r*.987,.814*h],
      [r,h],[r*.919,h],[r*.877,h*.81,.734]],r<.18?13:19)
    const R=r*.895
    k.grid(p.bed,16,1,(u,v)=>{
      const X=R*(1.006-v)*Math.sin(pi*2*u),Z=R*(1.006-v)*Math.cos(pi*2*u)
      return [[x+X,y+.907*h,z+Z],[0,1,0],[x+X,z+Z]]
    })
  })
  if(green)k.plant(green,x,y+h*.871,z,size,.819)
}
function basket(k,x,z,n){
  const p=k.p
  k.frame(x,0,z,k.rng(-pi,pi),()=>{
    const h=k.rng(2.724,3.047)
    growingPot(k,0,h,0,.235,.259,n,'ivy',.312)
    k.plant('shrub',0,h+.223,0,k.rng(.26,.342))
    k.detail(1,()=>{
      k.profile(p.iron,0,h,0,[[.149,.023],[.176,.024],[.185,.042]],15)
      for(let i=0;i<3;i++){
        const a=i*2*pi/3,dx=Math.sin(a),dz=Math.cos(a)
        k.rod(p.soot,[.179*dx,h+.03,.179*dz],[.244*dx,h+.24,.244*dz],.005,{seg:5})
        k.rod(p.bell,[.244*dx,h+.24,.244*dz],[0,h+.818,0],.004,{seg:5,open:true})
      }
      k.spool(p.iron,0,(4.291+h+.817)*.5,0,.006,4.303-h-.817,{seg:6})
    })
  })
}
function trough(k,x,z,w,feed){
  const p=k.p,h=.772
  table(k,x,z,w,.788,h,true)
  k.frame(x,h,z,0,()=>{
    const n=Math.round(w/1.229)
    for(let i=0;i<n;i++){
      const d=w/n,dx=(i+.5)*d-w*.5
      k.board(p.green,dx,.077,0,d-.034,.147,.654,{step:.61})
      k.board(p.bed,dx,.152,0,d-.087,.008,.59,{faces:16})
      k.board(p.copper,dx,.124,.331,d-.043,.043,.031)
      const plants=i%2===0?4:3
      for(let j=0;j<plants;j++){
        const xx=dx+(j-(plants-1)*.5)*(d-.147)/plants
        const size=k.rng(.255,.389)
        k.plant((j+1+i)%3===0?'grass':'shrub',xx,.14,k.rng(-.117,.127),size,k.rng(.76,.91))
      }
      if(i%2===0)crate(k,dx,.206-h,.057,k.rng(-.13,.13))
      k.detail(2,()=>{
        const col=p.paint(i%2?0xe0cdaa:0xdec2a7,.75)
        k.board(col,dx+.135,.263,.203,.059,.254,.006,{rot:[-.164,0,.177]})
        for(let l=0;l<3;l++)k.board(p.iron,dx+.117,.339-l*.012,.194,.034-l*.006,.004,.002)
      })
    }
    if(feed){
      k.rod(p.copper,[-w*.5,.239,-.311],[w*.5,.239,-.311],.022,{seg:8,rows:3})
      for(const s of signs)k.spool(p.green,s*(w*.5-.013),-.269,-.311,.029,.995,{seg:9})
    }
  })
}
function cart(k,x,z,yaw,full){
  const p=k.p
  k.frame(x,0,z,yaw,()=>{
    k.block(0,0,2.1,1.018,-.113,1.71)
    const wheel=.17
    for(const s of signs){
      k.rod(p.pewter,[.693*s,wheel,-.477],[.693*s,wheel,.477],.021,{seg:9})
      for(const t of signs){
        k.rod(p.soot,[.693*s,wheel,.377*t],[.693*s,wheel,.459*t],wheel,{seg:16})
        k.rod(p.teal,[.693*s,wheel,.461*t],[.693*s,wheel,.47*t],.124,{seg:16})
        k.rod(p.zinc,[.693*s,wheel,.468*t],[.693*s,wheel,.487*t],.044,{seg:9})
        k.board(p.pine,s*.694,.24,.311*t,.05,.218,.054)
      }
      k.board(p.green,0,.337,s*.342,1.956,.106,.038)
      k.board(p.pine,.036,.706,s*.349,1.902,.044,.042)
    }
    for(const h of [.347,.669]){
      k.board(p.oak,0,h,0,1.912,.044,.747,{swap:true})
      for(const s of signs)k.board(p.green,.951*s,h+.046,0,.042,.137,.732)
    }
    for(const t of signs){
      for(const s of signs)k.spool(p.green,s*.941,.691,t*.32,.03,.759,{seg:8})
      k.rod(p.bell,[t*.941,1.066,-.329],[t*.941,1.066,.329],.028,{seg:10})
    }
    crate(k,-.464,.371,.016,.061)
    crate(k,.208,.371,-.085,-.04)
    if(full){
      for(let i=0;i<4;i++){
        const a=-.682+i*.451
        pail(k,(i===2?1:i%2?7:0),a,.692,k.rng(-.09,.09),.166,7-i,false)
      }
    }else{
      crate(k,-.463,.693,.023,-.1)
      crate(k,-.446,.952,.029,.041)
      growingPot(k,.317,.692,.018,.227,.246,1,'shrub',.428)
    }
  })
}

function sink(k){
  const p=k.p
  k.frame(-6.12,0,-8.691,0,()=>{
    k.block(0,0,2.346,1.061,-.147,1.16)
    for(const s of signs){
      k.board(p.green,s*1.042,.424,0,.095,.852,.858)
      k.board(p.green,0,.651,s*.382,2.21,.102,.068)
      k.board(p.enamel,0,.808,s*.378,2.288,.237,.054,{step:.105})
      k.board(p.silver,0,.939,s*.378,2.304,.026,.06)
      k.board(p.enamel,s*1.116,.811,0,.061,.242,.734)
      k.board(p.silver,s*1.116,.939,0,.067,.025,.744)
    }
    k.board(p.enamel,0,.695,0,2.199,.058,.748,{step:.181})
    k.board(p.enamel,0,.807,0,.046,.226,.762)
    k.board(p.silver,0,.93,0,.049,.019,.718)
    k.board(p.iron,0,1.241,-.488,2.334,.791,.122)
    k.board(p.copper,0,1.247,-.411,2.281,.721,.046,{step:.25})
    enamel(k,'water',.589,1.431,-.344,.729,.267,p.pine,{nx:6,ny:3})
    // A small continuous overflow keeps the propagation water oxygenated.
    k.rod(p.copper,[-1.293,1.24,-.337],[-.61,1.24,-.337],.028,{seg:10})
    k.spool(p.copper,-1.274,.631,-.339,.036,1.249,{seg:10})
    k.block(-1.269,-.332,.122,.119,-.142,1.29)
    k.rod(p.bell,[-.613,1.239,-.401],[-.613,1.239,-.148],.064,{seg:14})
    k.tube(p.brass,[[-.614,1.247,-.191],[-.614,1.263,-.062],[-.614,1.222,.043],[-.614,1.168,.05]],.022,{segs:14,seg:10})
    k.spool(p.copper,-.612,1.16,.05,.028,.04,{seg:14})
    k.spool(p.iron,-.612,1.312,-.197,.013,.071,{seg:10})
    k.rod(p.oxide,[-.684,1.351,-.197],[-.54,1.351,-.197],.02,{seg:10})
    for(const s of signs){
      k.spool(p.silver,.524*s,.73,.075,.073,.014,{seg:17})
      k.spool(p.soot,.524*s,.738,.075,.052,.003,{seg:17})
      k.spool(p.pewter,.524*s,.348,.071,.044,.696,{seg:10})
    }
    k.board(p.paint(0x427571,.112,.237),-.552,.846,0,1.041,.009,.695,{step:.159,faces:16})
    k.spool(p.chalk,-.612,.997,.05,.0059,.297,{seg:8,taper:1.71})
    k.detail(2,()=>{
      for(let i=0;i<9;i++){
        k.board(p.zinc,.139+i*.098,.959,.004,.046,.021,.814)
      }
      for(let i=0;i<3;i++)growingPot(k,.239+.317*i,.969,-.018,.131,.164,i,
        i===0?'shrub':'grass',i===0?.182:.259)
      k.board(p.pine,0,.404,.408,2.308,.293,.065)
      k.board(p.teal,0,.655,.394,2.308,.083,.049)
    })
    k.shot('water',.316,0,1.624,.112,1.056,-.037)
  })
}

function lights(k){
  const p=k.p
  k.rod(p.iron,[-15.387,7.388,0],[15.387,7.388,0],.019,{seg:6,rows:14})
  for(const x of [-13.14,-4.38,4.38,13.14]){
    const y=Math.abs(x)>8?4.182:4.947
    lantern(k,x,y,0,7.39-y)
    k.detail(1,()=>{
      k.spool(p.teal,x,y+.441,0,.063,.103,{seg:12})
      k.profile(p.cream,x,y+.289,0,[[.011,0],[.142,.064],[.142,.084],[.048,.106]],16)
    })
  }
  for(const s of signs){
    for(const z of [-7.88,7.88]){
      const x=s*6.57
      lantern(k,x,3.197,z,4.274-3.197)
    }
    k.frame(s*long,0,0,s*half,()=>{
      for(const t of signs){
        const x=t*3.482
        k.board(p.green,x,3.013,.303,.189,.71,.125)
        k.rail(p.green,x,3.319,.334,3.319,1.123,.082,.082)
        k.rail(p.green,x,2.852,.348,3.308,1.089,.042,.038)
        lantern(k,x,2.967,1.069,.352)
      }
    })
    // The two river doors each retain a single lamp above the arch.
    k.frame(0,0,wide*s,s>0?0:pi,()=>{
      k.rail(p.pine,0,4.249,.27,4.459,.998,.054,.062)
      lantern(k,0,4.051,.971,.405)
    })
  }
  k.frame(-12.574,0,-3.556,0,()=>{
    k.spool(p.pine,-.923,1.299,-.283,.019,.843,{seg:8})
    k.spool(p.green,-.923,.894,-.283,.113,.024,{seg:14})
    k.tube(p.bell,[[-.923,1.678,-.283],[-.862,1.797,-.285],[-.689,1.81,-.246],[-.604,1.78,-.219]],.014,{seg:8,segs:8})
    lantern(k,-.604,1.618,-.219,.164)
  })
}

export function nursery(k){
  sink(k)
  lights(k)
  trough(k,7.574,-8.707,6.04,true)
  k.frame(-7.866,0,8.731,pi,()=>trough(k,0,0,5.276,true))
  cart(k,14.232,-6.721,-half+.142,true)
  cart(k,-14.046,6.357,half-.084,false)
  for(const s of signs){
    for(const x of [-10.95,-2.19,6.57])basket(k,x,s*6.471,x<0?1:2)
    for(const t of signs){
      const x=s*(long+1.038),z=t*4.243
      growingPot(k,x,0,z,.441,.651,0,'shrub',.836)
      k.circle(x,z,.474,-.224,1.621)
      growingPot(k,x+.109*s,0,z+t*.812,.303,.417,2,'grass',.96)
      k.circle(x+.109*s,z+t*.812,.342,-.187,1.052)
    }
  }
  for(const [x,z] of [[11.653,8.431],[9.281,8.359],[-10.373,-8.467],[3.637,-8.406]]){
    growingPot(k,x,0,z,.412,.507,2,'shrub',.712)
    k.circle(x,z,.424,-.184,1.68)
    growingPot(k,x-.779,0,z-.161,.247,.317,0,'grass',.685)
    k.circle(x-.779,z-.161,.292,-.136,.971)
  }
  for(let i=0;i<3;i++){
    crate(k,5.372+i*.642,.002,8.491,k.rng(-.07,.07))
    crate(k,5.379+i*.642,.261,8.476,k.rng(-.07,.07))
  }
  k.block(6.011,8.476,1.977,.512,-.136,.628)
  k.shot('nursery',4.296,0,-5.98,8.994,1.143,-8.557)
  k.shot('service',.38,0,-4.37,-6.141,1.026,-8.721)
  k.shot('delivery',11.146,0,-5.602,14.289,1.015,-6.712)
}
