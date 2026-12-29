import {pi,half,signs,posts} from './site.js'
import {cut} from './fresh.js'
import {enamel,plate} from './plate.js'

const tulips=[
  [2,2,0,0,1,1,0,0],
  [0,0,1,1,2,2,2,1],
  [1,1,0,0,0,2,1,1]
]
const bulbs=[[4,4,5,5,4,5],[5,4,4,4,5,5]]
const north=[[3,3,8,8,3,3],[8,8,3,3,3,8]]
const foliage=[[6,6,7,7,6,6],[7,6,7,6,6,7]]
// Species, named colour range, stems, spread (m) and nominal cut length.
const lots=[
  ['tulip','apricot',20,.165,1],['tulip','snow',20,.165,1],
  ['tulip','crimson',20,.162,1.028],['anemone','wine',14,.152,.939],
  ['narcissus','butter',14,.149,.96],['narcissus','snow',15,.149,.942],
  ['bay','bay',8,.148,1.152],['gum','gum',10,.167,1.398],
  ['aster','cloud',19,.147,.939]
]

function colours(k,j,alt){
  const p=k.p
  if(j===6)return p.paint(alt?0xb26c48:0x8b523c,.86)
  if(j===7)return p.pine
  return alt?p.zinc:p.metal(0x8e9593,.811,.47)
}

export function pail(k,type,x,y,z,r,num,ticket){
  k.frame(x,y,z,k.rng(-.14,.14),()=>{
    const p=k.p,bay=type===6
    const h=bay?.208:k.rng(.264,.317)
    const shell=type<=5&&num%5===2?p.teal:colours(k,type,num%3!==0)
    const innerR=bay?.68:.785
    const R=r*innerR
    k.detail(1,()=>{
      k.profile(shell,0,0,0,[[R,0,.68],[R+.003,.016],[r-.004,h-.044],[r,h-.015],
        [r+.003,h-.004],[r-.004,h],[r-.011,h-.003,.797],[r-.014,h-.107,.48]],23)
      const water=p.paint(0x455249,.139,.116)
      const D=r-(bay?.013:.017)
      k.grid(bay?p.bed:water,bay?15:19,1,(u,v)=>{
        const A=u*pi*2,R=D*(1.001-v)
        const dx=Math.sin(A)*R,dz=Math.cos(A)*R
        return [[dx,h-(bay?.031:.066),dz],[0,1,0],[dx+x,dz+z]]
      })
    })
    k.detail(2,()=>{
      if(bay){
        k.profile(shell,0,0,0,[[r-.004,h-.061],[r+.004,h-.058],
          [r+.01,h-.009],[r-.002,h-.005]],23)
      }else{
        // The stiffening bead shares its angular pitch with the pail
        // wall so that it stays in contact at every angle.
        k.profile(p.zinc,0,0,0,[[r-.009,h-.062],[r-.001,h-.06],
          [r,h-.054],[r-.007,h-.052]],23)
      }
      if(!bay&&num%3===0){
        // Hinged carrying handle laid against the side away from the aisle.
        for(const s of signs)k.spool(p.zinc,s*(r-.002),h-.084,0,.011,.037,{seg:7})
        k.tube(p.zinc,[[-r,h-.085,0],[-r*.78,h-.146,.11],[0,h-.194,.155],
          [r*.78,h-.146,.11],[r,h-.085,0]],.0031,{segs:9,seg:4})
      }
    })
    if(ticket)tag(k,'price'+type,0,h,r,-.34+k.rng(-.124,.082))
    if(type!==6&&num%4===0)k.detail(2,()=>tissue(k,r,h,num%3===0,num))
    const a=[...lots[type]]
    // Quantities change through morning sales and the taller cuts lean
    // out farther on partially emptied display pails.
    const sellThrough=.933+.122*Math.sin(num*1.244+type*.92)
    a[2]=Math.max(6,Math.round(a[2]*sellThrough))
    a[3]*=1.13-.125*sellThrough
    if(type===3&&num%4===1)a[1]='lavender'
    if(type===3&&num%5===3)a[1]='indigo'
    if(type===8&&num%3===0)a[1]='snow'
    if(type===0&&num%3===2)a[1]='pink'
    a[4]*=k.rng(.865,1.146)
    a[3]*=r/.158*(type===6?1.24:1.431)
    cut(k,0,h-(bay?.038:.126),0,...a)
  })
}

export function tag(k,label,x,y,z,tilt=-.126){
  const p=k.p,h=.123,w=.207
  k.detail(2,()=>{
    // Waxed paper held in a split cane. The card leans toward the reader.
    k.board(p.slat,x,y+.046,z+.047,.011,.188,.011)
    k.board(p.iron,x,y-.021,z+.025,.041,.045,.059)
    k.board(p.silver,x,y-.032,z+.051,.021,.022,.013)
    k.board(p.slat,x,y+.106,z+.078,w+.002,h+.002,.004,{rot:[tilt,0,0]})
    plate(k,label,x,y+.106,z+.0807,w,h,{tilt,mat:p.ink})
    k.board(p.soot,x,y+.163,z+.082+tilt*.06,.042,.014,.006)
    k.board(p.iron,x,y+.129,z+.058,.019,.024,.029)
  })
}

function step(k,x,y,z,w,h,m){
  const p=k.p
  k.board(m,x,y+h/2,z,w,h,.488,{step:.46})
  k.board(p.slat,x,y+h-.019,z,w+.022,.046,.507,{swap:true,step:.83})
  k.detail(2,()=>{
    k.board(p.walnut,x,y+.023,z+.247,w,.044,.017)
    for(let i=0;i<=3;i++){
      const u=(i-1.5)*.318
      if(Math.abs(u)<w*.47)k.board(p.aged,x+u,y+h*.5,z+.248,.04,h-.036,.019)
    }
    for(let i=1;i<=3;i++)if(h*(i+1)/4<h+.001)
      k.board(p.walnut,x,y+h*i/4,z+.244,w,.006,.004)
  })
}

function rack(k,id,rows){
  const p=k.p,n=rows[0].length,w=n*.538,dx=id===0?-.426:-.666
  const support=id===0?p.oak:id===1?p.aged:id===2?p.pine:p.copper
  const tiers=rows.length,z0=tiers===3?.591:.443
  const heights=[.274,.561,.864]
  for(let j=0;j<tiers;j++){
    const z=z0-j*.521,y=heights[j]+(tiers===2?.117:0)
    for(let i=0;i<n/2;i++)step(k,dx+(i-(n/2-1)*.5)*1.076,0,z,1.071,y,support)
    let last=-1
    for(let i=0;i<n;i++){
      const x=dx+(i-(n-1)*.5)*.491
      const type=rows[j][i],r=k.rng(.152,.176),zig=k.rng(-.037,.034)
      pail(k,type,x+k.rng(-.043,.043),y+.004,z+zig,r,i+7*j+6*id,!j&&type!==last&&i<n-1)
      last=type
    }
    k.board(p.iron,dx,y+.034,z+.236,w+.006,.062,.026)
    if(!j)k.detail(2,()=>{
      for(const s of signs)plate(k,'crate',dx+(w*.5-.562)*s,y*.545,z+.267,.402,.114)
    })
  }
  k.block(dx,.056,w+.042,1.598,-.111,1.849)
  k.board(p.green,dx,.391,-.688,w+.044,.775,.078,{step:.2})
  k.detail(1,()=>{
    for(const s of signs)k.board(p.pine,dx+s*(w*.5+.016),.457,-.688,.066,.906,.069)
  })
}

export function table(k,x,z,w,d,h=.887,patina=false){
  const p=k.p
  const top=patina?p.aged:p.oak
  k.frame(x,0,z,0,()=>{
    k.block(0,0,w,d,-.121,h+.231)
    for(const s of signs)for(const t of signs){
      k.board(p.pine,s*(w*.5-.091),h*.5,t*(d*.5-.081),.069,h,.069)
      k.board(p.soot,s*(w*.5-.091),.061,t*(d*.5-.081),.084,.122,.084,{level:2})
    }
    for(const s of signs)k.board(p.green,0,h-.116,s*(d*.5-.071),w-.112,.151,.053)
    k.board(top,0,.181,0,w-.106,.048,d-.097,{swap:true})
    for(let b=0;b<4;b++)k.board(top,0,h-.028,(b-1.5)*d/4,w,.056,d/4-.002,
      {step:.22,swap:true,tone:k.rng(.85,1.048)})
    k.detail(2,()=>{
      k.board(p.pine,0,h-.056,d*.5,.997*w,.014,.018)
      for(const s of signs){
        for(const t of signs){
          k.spool(p.iron,s*(w*.5-.11),h+.0001,t*(d*.5-.041),.006,.002,{seg:7})
        }
      }
    })
  })
}

export function crate(k,x,y,z,yaw=0){
  const p=k.p
  k.frame(x,y,z,yaw,()=>{
    k.detail(1,()=>{
      k.board(p.aged,0,.017,0,.582,.034,.376)
      for(const s of signs){
        k.board(p.oak,s*.275,.137,0,.033,.214,.374)
        k.board(p.oak,0,.146,s*.177,.527,.221,.017,{swap:true})
      }
    })
    k.detail(2,()=>{
      for(const s of signs){
        k.board(p.walnut,s*.292,.187,0,.004,.044,.114)
        k.board(p.slat,0,.233,s*.194,.589,.051,.019)
        for(const t of signs)k.board(p.oak,s*.271,.106,t*.193,.036,.213,.017)
      }
      plate(k,'crate',0,.123,.186,.373,.107)
    })
  })
}

export function lantern(k,x,y,z,span){
  const p=k.p
  k.frame(x,y,z,0,()=>{
    k.spool(p.iron,0,span*.5,0,.013,span,{seg:6})
    k.spool(p.copper,0,.119,0,.064,.15,{seg:10})
    k.profile(p.green,0,0,0,[[.267,-.074],[.278,-.063],[.259,-.035],[.142,.112],[.079,.115]],18)
    k.profile(p.cream,0,0,0,[[.067,.086],[.133,.089],[.259,-.071]],16)
    k.orb(p.lit,0,-.085,0,[.143,.092,.143],{seg:12,rows:6})
    k.detail(2,()=>{
      k.spool(p.bell,0,.179,0,.072,.037,{seg:12})
      k.ring(p.bell,0,-.073,0,.263,.006,{rot:[half,0,0],cross:4,seg:22})
    })
  })
}

function overhead(k,id){
  const p=k.p
  const left=id===0?-2.66:-2.323,right=id===0?3.057:2.904
  const y=3.195
  for(const x of [left,right]){
    k.board(p.pine,x,(y+.092)/2,-.551,.067,y+.092,.072)
    k.spool(p.bell,x,3.235,-.551,.061,.098,{seg:10})
    k.block(x,-.551,.091,.091,-.221,3.425)
    k.detail(1,()=>{
      k.rod(p.copper,[x,2.715,-.551],[x,3.202,.538],.019,{seg:6})
      k.board(p.green,x,y,.084,.053,.059,1.407)
    })
  }
  k.board(p.pine,(left+right)/2,y,-.551,right-left,.098,.092)
  k.board(p.green,(left+right)/2,y,.672,right-left,.053,.058,{level:1})
  const a=id===0?-.79:id===1?-.987:id===2?-.579:-.244
  const signH=2.594+(id%2)*.054
  enamel(k,'grower'+id,a,signH,.661,1.785,.48,id===1?p.oxide:p.pine)
  for(const s of signs){
    k.spool(p.bell,a+s*.696,(signH+3.171)/2,.665,.009,3.171-signH,{seg:6})
    k.spool(p.green,a+s*.696,signH+.263,.659,.021,.071,{seg:8})
  }
  lantern(k,left+.309,2.671,-.551,y-2.671)
  lantern(k,1.748,2.634,-.551,y-2.634)
}

export const growers=[
  [7.49,-3.49,0,tulips],[7.334,3.57,pi,bulbs],
  [-8.247,3.664,pi,north],[-7.389,-3.707,0,foliage]
]
export function stalls(k){
  const p=k.p
  growers.forEach(([x,z,yaw,stock],id)=>{
    k.frame(x,0,z,yaw,()=>{
      rack(k,id,stock)
      overhead(k,id)
      const desk=id===0?2.422:1.939
      const w=id===0?1.291:1.764
      table(k,desk,.067,w,1.163,.897,id%2===1)
      crate(k,desk-.197,.206,.177,-.069)
      crate(k,desk-.217,.462,.155,-.048)
      if(id)crate(k,desk+.427,.206,.118,.007)
      if(id!==2)k.visitor(desk-.19,0,-.941,.069,false)
    })
  })
  k.visitor(3.807,0,-1.519,2.669)
  k.visitor(-10.491,0,1.731,-.126)
  k.shot('buckets',6.824,0,-1.022,6.76,1.178,-3.328)
  k.shot('tulips',6.426,0,-2.349,6.21,1.167,-3.263)
  k.shot('anemone',-7.44,0,2.381,-7.51,1.004,3.34)
  k.shot('cream',6.494,0,1.602,7.021,1.167,3.189)
  k.shot('foliage',-7.936,0,-2.422,-8,1.003,-3.529)
  k.shot('signs',10.771,0,-1.324,7.673,1.775,-3.38)
}
function tissue(k,r,h,tint,pattern){
  const p=k.p
  const wrap=tint?p.paint(0xc19b69,.734):p.paint(0xdedac0,.784)
  const inner=tint?p.paint(0xdab782,.74):p.enamel
  const V=(u,v,d=0)=>{
    const a=Math.PI*(.16+u*1.744),q=Math.sin(a*3.43+pattern*1.706)
    const crinkle=.006*Math.sin(a*6.21)+.0021*Math.sin(17.8*a)
    const R=.06+(r*1.08-.062)*v+(crinkle+d)*v
    const H=h-.057+v*(.190+.067*q+.044*Math.sin(1.75*a))
    const Nnormal=[Math.sin(a)*.929,-.37,Math.cos(a)*.929]
    return [[Math.sin(a)*R,H,R*Math.cos(a)],Nnormal,[u,v],.715+.294*v]
  }
  k.grid(wrap,18,2,V)
  k.grid(inner,18,2,(u,v)=>{
    const [P,N,U,C]=V(u,v,-.00063)
    return [P,N.map(a=>-a),U,C*.814]
  },{flip:true})
}
