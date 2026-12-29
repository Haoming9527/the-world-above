import {signs,long,wide,pi,half,ramp} from './site.js'

function paving(k,m,x0,x1,z0,z1,step,shift=0){
  const nx=Math.ceil((x1-x0)/step),nz=Math.ceil((z1-z0)/step)
  k.grid(m,nx,nz,(u,v)=>{
    const x=x0+u*(x1-x0),z=z1-v*(z1-z0)
    const dx=(ramp(x-.001,z)-ramp(x+.001,z))*500
    const dz=(ramp(x,z-.001)-ramp(x,z+.001))*500
    return [[x,ramp(x,z),z],[dx,1,dz],[x+shift,-z+shift]]
  },{xs:Math.max(1,Math.floor(2.1/step)),ys:Math.max(1,Math.floor(3/step))})
}
function parterre(k,x,z,w,d,type){
  const p=k.p,h=.438
  k.frame(x,0,z,0,()=>{
    k.board(p.red,0,.186,0,w,.372,d)
    k.block(0,0,w+.109,d+.109,-.2,h)
    k.board(p.bed,0,.385,0,w-.31,.044,d-.31,{step:.42,faces:16})
    for(const s of signs){
      const n=Math.ceil(w/1.29)
      for(let i=0;i<n;i++)k.board(p.stone,(i+.5)*w/n-w*.5,.403,s*(d*.5-.067),
        w/n-.004,.07,.239,{tone:k.rng(.89,1.04)})
      const count=Math.ceil((d-.378)/1.24)
      for(let i=0;i<count;i++)k.board(p.stone,s*(w*.5-.067),.403,(i+.5-.5*count)*(d-.378)/count,
        .239,.07,(d-.378)/count-.004,{tone:k.rng(.89,1.04)})
    }
    k.plant(type,0,.394,0,type==='pear'?k.rng(.9,1.04):.68,.94)
    const n=Math.floor(w*d*.63)
    for(let i=0;i<n;i++){
      const a=k.rng(.39,w-.39)-w*.5,b=k.rng(.39,d-.39)-d*.5
      if(a*a+b*b<.39)continue
      k.plant(i%4===0?'shrub':'grass',a,.37,b,k.rng(.56,1.03),k.rng(.69,.94))
    }
    k.detail(2,()=>{
      for(const s of signs){
        k.board(p.iron,s*(w*.5-.241),.409,0,.009,.014,d-.378)
        k.board(p.iron,0,.409,s*(d*.5-.203),w-.481,.014,.009)
      }
    })
  })
}

function bench(k,x,z,yaw,sit=false){
  const p=k.p
  k.frame(x,0,z,yaw,()=>{
    for(const s of signs){
      k.board(p.iron,s*.804,.218,0,.056,.336,.421)
      k.board(p.green,s*.804,.036,0,.115,.072,.51)
      k.board(p.green,s*.804,.379,0,.086,.062,.506)
      k.rail(p.green,s*.804,.326,-.149,.914,-.295,.051,.054)
      k.detail(2,()=>{
        k.board(p.copper,s*.804,.643,0,.038,.064,.424)
        k.spool(p.green,s*.804,.533,.181,.02,.201,{seg:8})
      })
    }
    for(let i=-2;i<=2;i++)k.board(p.oak,0,.431,i*.105,2.14,.042,.095,{swap:true,tone:k.rng(.8,1.12)})
    for(let i=0;i<3;i++)k.board(p.oak,0,.608+i*.114,-.173-i*.028,2.14,.103,.033,{swap:true,rot:[-.24,0,0]})
    k.block(0,0,2.14,.58,-.16,.93)
    if(sit)k.visitor(-.364,0,.059,0,true)
  })
}

export function grounds(k){
  const p=k.p
  k.floor()
  const xs=[-24.5,-22.5,-long,-2,2,long,22.5,24.5],zs=[-18.5,-16.5,-wide,-2,2,wide,16.5,18.5]
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
    const inner=i>=3&&i<=5&&j>=3&&j<=5
    const lane=i===4||j===4
    const m=inner?(lane?p.tile:p.floor):lane?p.stone:p.court
    const step=inner?.348:lane?.55:.803
    paving(k,m,xs[i-1],xs[i],zs[j-1],zs[j],step,inner&&!lane?.761:0)
  }
  for(const s of signs){
    k.board(p.grey,0,-.16,s*18.451,49,.41,.098,{faces:s>0?2:1})
    k.board(p.grey,s*24.45,-.16,0,.1,.41,37,{faces:s>0?8:4})
    // Narrow recessed catch channels border both stem aisles. Stone
    // lips, sheet grating and periodic joints are modelled separately.
    k.board(p.pewter,0,-.016,s*2.063,30.4,.035,.139)
    k.detail(2,()=>{
      for(let i=-2;i<=2;i++){
        k.board(p.soot,0,.0023,s*2.063+i*.022,30.36,.002,.011)
      }
      for(let i=-11;i<=11;i++)k.board(p.zinc,i*1.32,.0033,s*2.063,.013,.002,.119)
    })
    for(const t of signs){
      parterre(k,s*10.93,t*14.09,11.89,3.48,'pear')
      parterre(k,s*20.73,t*7.32,2.86,6.28,s*t>0?'plane':'pear')
      bench(k,s*8.122,t*11.77,t>0?pi:0,s===-1&&t===1)
    }
  }
  k.shot('river',1.67,0,-17.3,-1.86,3.84,-7.89)
  k.shot('gate',23.47,-.02,1.84,15.21,3.76,-.49)
  k.shot('walk',17.86,0,-.74,3.913,2.14,.841)
  k.shot('hall',11.387,0,-.59,-3.83,3.36,.46)
}
