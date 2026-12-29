import {posts,bays,signs,pi,half,long,wide,core,bay} from './site.js'
 
const cy=4.91,rad=5.25,arc=Math.acos(core/rad)
const outer=wide+.242
const roofY=z=>6.472-2.052*(z-core)/(outer-core)
const cap=10.019
const eave=2*long+.39

function column(k,x,z,tone){
  const p=k.p
  k.board(p.sill,x,.158,z,.504,.316,.504)
  k.board(p.lintel,x,.347,z,.443,.062,.443)
  k.block(x,z,.517,.517,-.181,.423)
  k.circle(x,z,.169,-.067,8.341)
  k.spool(p.pine,x,1.053,z,.15,1.371,{seg:14,rows:5,taper:.969})
  // A continuous cast fluting. Receivers along the full length catch
  // shadows from the collars without sampling inside the adjacent metal.
  k.grid(p.cream,40,11,(u,v)=>{
    const a=2*pi*u,sn=Math.sin(a),cs=Math.cos(a),y=1.756+5.636*v
    const r=.132-.011*v+.005*Math.cos(10*a),dr=-.05*Math.sin(10*a)
    const nx=r*sn-dr*cs,nz=r*cs+dr*sn,len=Math.hypot(nx,nz)
    return [[x+r*sn,y,z+r*cs],[nx/len,.002,nz/len],[u*2*pi*.127,y]]
  },{tone,xs:4,ys:4})
  k.board(p.green,x,7.43,z,.345,.246,.392)
  k.detail(1,()=>{
    k.profile(p.green,x,0,z,[[.213,.37],[.209,.423],[.17,.44],[.154,.531]],16)
    k.profile(p.green,x,0,z,[[.14,1.539],[.172,1.545],[.173,1.564],[.153,1.58],[.145,1.719],
      [.163,1.744],[.16,1.784],[.129,1.817]],16)
    k.profile(p.pale,x,0,z,[[.117,6.738],[.141,6.779],[.137,6.89],[.127,6.91],
      [.153,7.068],[.204,7.264],[.214,7.306],[.191,7.344]],16)
    k.spool(p.teal,x,1.644,z,.157,.024,{seg:18})
    k.spool(p.cream,x,4.342,z,.149,.133,{seg:18})
    k.spool(p.bell,x,1.759,z,.166,.024,{seg:18})
  })
  k.detail(2,()=>{
    for(const s of signs)for(const t of signs){
      k.spool(p.iron,x+s*.17,.39,z+t*.17,.019,.034,{seg:6})
    }
  })
}

const chord=(a,r)=>[cy+r*Math.sin(a),r*Math.cos(a)]
function bow(k,x,edge){
  const p=k.p
  const w=edge?.208:.143,a0=arc,span=pi-arc*2
  const opt={left:a0,right:pi-a0,xs:2}
  k.arch(edge?p.green:p.cream,x,cy,0,rad,rad,w,.164,32,opt)
  k.detail(1,()=>{
    k.arch(p.cream,x,cy,0,rad-.414,rad-.414,w*.804,.091,32,opt)
    if(edge)k.arch(p.cream,x,cy,0,rad+.09,rad+.09,w+.038,.052,32,opt)
    const points=18,step=span/points
    for(let i=0;i<points;i++){
      const a=a0+i*step,b=a+step
      k.rail(p.cream,x,...chord(a,rad-.41),...chord(b,rad-.067),.059,.041)
      k.rail(p.cream,x,...chord(b,rad-.41),...chord(a,rad-.067),.059,.041)
    }
    for(const s of signs){
      // Hollow quadrant brackets take the horizontal load at the post.
      k.arch(p.cream,x,5.874,s*(core-1.554),1.535,1.535,.113,.119,10,
        {left:s>0?0:half,right:s>0?half:pi})
      k.board(p.cream,x,7.354,s*(core-1.03),.121,.105,2.127)
      k.rail(p.cream,x,7.311,s*core,7.317,s*4.124,.135,.164)
      k.rail(p.cream,x,7.341,s*3.543,8.412,s*3.423,.084,.052)
      k.ring(p.cream,x,7.025,s*(core-.382),.256,.035,{seg:14,cross:5,rot:[0,half,0]})
    }
    if(!edge){
      k.rail(p.iron,x,7.389,-core,7.389,core,.026,.026)
      k.spool(p.iron,x,8.584,0,.014,2.471,{seg:6})
      k.spool(p.bell,x,7.387,0,.053,.104,{seg:8})
    }
    k.detail(2,()=>{
      for(let i=1;i<18;i++){
        const a=a0+i*step
        k.rail(p.pale,x,...chord(a,rad-.454),...chord(a,rad-.037),.107,.026)
      }
    })
  })
}

function lean(k,s){
  const p=k.p
  const y=roofY(core),e=roofY(outer)
  const columnSide=core*s
  // The lean-to slopes toward the visible eaves gutter. It meets the
  // ventilating clerestory above the shaded side market.
  k.board(p.green,0,6.448,columnSide,eave,.21,.232)
  k.board(p.cream,0,7.468,columnSide,eave,.152,.257)
  k.quad(p.chalk,[-long,6.409,columnSide],[long,6.409,columnSide],
    [long,7.484,columnSide],[-long,7.484,columnSide])
  k.quad(p.clear,[-long,y,columnSide],[long,y,columnSide],[long,e,s*outer],[-long,e,s*outer])
  for(const x of posts){
    k.rail(p.cream,x,y,columnSide,e,s*outer,.139,.143,{step:.907})
    k.detail(1,()=>{
      k.rail(p.cream,x,y-.348,columnSide,e-.115,s*wide,.091,.069)
      for(let i=0;i<5;i++){
        const z=core+i*.934
        k.rail(p.cream,x,roofY(z)-.305,s*z,roofY(z+.633),s*(z+.633),.047,.052)
      }
      if(Math.abs(x)<long-.1){
        k.rail(p.cream,x,4.273,columnSide,4.273,s*wide,.061,.084)
        k.rail(p.cream,x,5.855,columnSide,4.25,s*(core+2.329),.057,.071)
      }
    })
  }
  k.detail(1,()=>{
    for(let i=1;i<5;i++){
      const z=core+(outer-core)*i/5
      k.board(p.cream,0,roofY(z)-.029,s*z,eave,.082,.063)
    }
    for(let i=1;i<49;i++)if(i%7){
      const x=-long+bay*i/7
      k.rail(p.cream,x,y,columnSide,e,s*outer,.048,.081,{step:1.945})
      k.board(p.cream,x,6.943,columnSide,.065,1.017,.062)
    }
  })
}

function lantern(k){
  const p=k.p
  // The louvred box sits just above the edge of the last roof glass.
  // Its upper windows are tilted open to keep water off the vent slot.
  for(const s of signs){
    k.board(p.pine,0,cap+.014,s*1.065,eave,.208,.138)
    k.board(p.green,0,10.943,s*1.061,eave,.131,.141)
    k.quad(p.chalk,[-long,cap+.151,s*1.214],[long,cap+.151,s*1.214],
      [long,10.895,s*1.071],[-long,10.895,s*1.071])
    k.quad(p.chalk,[-long,11.527,0],[long,11.527,0],
      [long,10.927,s*1.224],[-long,10.927,s*1.224])
    k.board(p.pine,0,10.914,s*1.227,eave,.116,.071)
    for(const x of posts){
      k.board(p.cream,x,10.482,s*1.044,.112,.907,.131)
      k.rail(p.cream,x,11.533,0,10.917,s*1.235,.117,.089)
    }
    k.detail(1,()=>{
      for(let i=1;i<42;i++)if(i%6){
        const x=-long+bay*i/6
        k.rail(p.cream,x,11.525,0,10.917,s*1.235,.049,.064)
        k.rail(p.cream,x,cap+.112,s*1.218,10.926,s*1.069,.052,.054)
      }
      k.board(p.cream,0,cap+.124,1.215*s,eave,.062,.049)
    })
  }
  k.board(p.green,0,11.54,0,eave,.132,.134)
  for(const s of signs){
    k.frame(long*s,0,0,s*half,()=>{
      k.board(p.green,0,10.491,0,2.148,.989,.061)
      k.detail(1,()=>{
        for(let i=0;i<5;i++)k.board(p.teal,0,10.147+.172*i,.048,1.992,.104,.109,{rot:[-.347,0,0]})
        k.profile(p.bell,0,11.559,0,[[.077,0],[.062,.125],[.101,.177],[.081,.232],[.025,.257],[.008,.639]],10)
      })
      k.board(p.cream,0,10.036,0,2.316,.139,.152)
    })
  }
}

export function roof(k){
  const p=k.p
  for(const x of posts){
    for(const s of signs)if(Math.abs(x)<long-.01)column(k,x,core*s,k.rng(.896,1.02))
    bow(k,x,Math.abs(x)>=long-.01)
  }
  for(const s of signs){
    lean(k,s)
    const stop=Math.acos(1.055/rad)
    // Each of the six courses lies on its own straight chord. The clear
    // panes have true inclinations instead of a smooth cylindrical normal.
    for(let i=0;i<6;i++){
      const [ay,az]=chord(arc+(stop-arc)*i/6,rad)
      const [by,bz]=chord(arc+(stop-arc)*(i+1)/6,rad)
      k.quad(p.clear,[-long,ay,az*s],[long,ay,az*s],[long,by,bz*s],[-long,by,bz*s])
      k.board(p.cream,0,ay-.018,az*s,eave,.074,.069,{level:i%2?1:0})
      k.detail(1,()=>{
        for(let j=1;j<49;j++)if(j%7){
          const x=-long+j*bay/7
          k.rail(p.cream,x,ay,az*s,by,bz*s,.046,.071)
        }
      })
    }
  }
  lantern(k)
  k.shot('vault',5.35,0,.641,-.67,7.091,-1.373)
}
