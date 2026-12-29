import {posts,bays,signs,pi,half,long,wide,core,bay} from './site.js'
import {enamel,disc,plate} from './plate.js'

const crown=4.294
const glassWall=.012

// Outside is +Z. In each bay a low brick spandrel supports sloping stone
// sills. The segmental window head returns through the entire wall.
function head(k,x,w,y,r,up,pier=false){
  const p=k.p,R=w*.5
  for(const s of signs){
    k.grid(p.wall,16,pier?5:2,(u,v)=>{
      const a=(1-u)*pi,X=x+R*Math.cos(a),sill=y+r*Math.sin(a)
      const Y=sill+v*(up-sill)
      return [[X,Y,s*.166],[0,0,s],[X*s,Y]]
    },{flip:s<0,xs:2,ys:pier?3:1})
  }
  k.frame(x,0,0,half,()=>{
    k.arch(pier?p.lintel:p.sill,0,y,0,R,r,.381,.165,20,{xs:2})
    k.detail(1,()=>{
      k.arch(p.shell,0,y,0,R+.082,r+.082,.409,.042,24)
    })
    k.detail(2,()=>{
      for(let i=1;i<16;i++){
        const a=pi*i/16
        for(const s of signs)k.rail(p.grey,s*.191,y+(r-.081)*Math.sin(a),(R-.081)*Math.cos(a),
          y+(r+.062)*Math.sin(a),(R+.062)*Math.cos(a),.003,.006)
      }
    })
  })
  for(const s of signs)k.board(p.lintel,x,y+r+.037,s*.198,.155,.237,.087)
}

function sash(k,x,w,n=6,y=1.018,spring=3.333,top=crown){
  const p=k.p,R=w*.5,r=Math.min(.636,.219*w)
  if(y>0){
    k.board(p.wall,x,(y-.055)*.5,0,w,y-.055,.331,{step:.422})
    k.board(p.band,x,.119,0,w,.238,.359,{step:.65})
    k.board(p.sill,x,y-.097,0,w+.042,.123,.455,{step:.722})
    k.board(p.stone,x,y-.022,0,w+.079,.046,.487)
  }
  head(k,x,w,spring,r,top,y<=0)
  if(!y)return
  // Cut each sash from the same arc as its surrounding brickwork.
  k.board(p.green,x,y+.068,0,w,.133,.114,{step:1.013})
  k.board(p.cream,x,spring,0,w,.112,.095,{step:.854})
  k.board(p.cream,x,(y+spring)*.5,0,w,.085,.087,{level:1,step:.914})
  k.grid(p.clear,16,1,(u,v)=>{
    const a=(1-u)*pi,dx=R*Math.cos(a),h=(spring+r*Math.sin(a)-y)*v
    return [[x+dx,y+h,glassWall],[0,0,1],[dx,h]]
  },{xs:4})
  k.detail(1,()=>{
    for(let i=0;i<=n;i++){
      const u=i/n,dx=(u-.5)*w
      const h=spring+r*Math.sqrt(1-(u*2-1)**2)-y
      k.board(i===0||i===n?p.green:p.cream,x+dx,y+h/2,.021,
        i%3?.041:.097,h,.096,{step:.679})
    }
  })
  k.detail(2,()=>{
    for(const s of signs)k.board(p.cream,x,(y+spring)*.5+s*.561,.023,w,.026,.042,{step:1.392})
    k.board(p.copper,x,y+.106,.091,.657,.046,.082)
    for(const s of signs)k.board(p.iron,x+s*.257,y+.091,.091,.052,.061,.122)
    k.board(p.soot,x,y+.014,-.061,w,.026,.116)
  })
}

function pier(k,x,w,h,ornate=false){
  const p=k.p
  k.board(p.wall,x,h/2,0,w,h,.476,{step:.51})
  k.board(p.red,x,.292,0,w+.07,.584,.577,{step:.192})
  k.board(p.sill,x,.133,0,w+.117,.266,.639)
  k.board(p.lintel,x,.574,0,w+.112,.119,.627)
  k.board(p.stone,x,h-.127,0,w+.149,.254,.683)
  k.detail(1,()=>{
    k.board(p.sill,x,h-.295,0,w+.037,.103,.532)
    k.board(p.shell,x,h-.034,0,w+.174,.077,.74)
    if(ornate)for(const s of signs)k.board(p.sill,x,3.24,s*.258,w+.091,.103,.108)
  })
}

// The six side bays are separate casements. The central bay is the
// unobstructed river crossing and includes a hanging direction plate.
function eaves(k){
  const p=k.p,post=.413
  for(let i=0;i<posts.length;i++){
    const x=posts[i]
    if(i>0&&i<7)pier(k,x,post,crown)
    if(i===7)break
    const b=bays[i],opening=Math.abs(b)<.01
    sash(k,b,bay-post,6,opening?0:1.07,opening?3.284:3.35)
    if(!opening)k.block(b,0,bay-.01,.522,-.22,crown)
    else for(const s of signs)k.block(s*(bay*.5-post*.5),0,post,.61,-.22,crown)
  }
  k.board(p.pine,0,4.325,0,30.98,.155,.472)
  k.board(p.green,0,4.398,.245,31.202,.083,.126)
  k.detail(1,()=>{
    k.rod(p.iron,[-15.53,4.322,.36],[15.53,4.322,.36],.087,{rows:10,seg:9})
    for(const x of [posts[1],posts[6]]){
      k.rod(p.copper,[x,.205,.437],[x,4.327,.437],.069,{seg:10,rows:2})
      k.rod(p.pine,[x,.035,.437],[x,.411,.437],.087,{seg:10,rows:1})
      k.circle(x,.438,.091,-.2,4.5)
      k.detail(2,()=>{
        for(let i=0;i<4;i++){
          k.spool(p.soot,x,.463+i*1.237,.437,.078,.044,{seg:10})
          k.board(p.iron,x,.463+i*1.237,.339,.093,.06,.139)
        }
        k.board(p.pewter,x,.004,.554,.477,.009,.394)
        for(let j=-3;j<=3;j++)k.board(p.soot,x+j*.059,.011,.587,.032,.006,.251)
      })
    }
  })
}

function sideGable(k,s){
  const p=k.p,x=s*(core+wide)/2
  const w=wide-core-.53
  sash(k,x,w,8,1.021,3.344)
  // Slender vertical glazing bars carried to the lean-to rafter.
  const h=u=>6.412-(u-.5)*s*1.792-.907
  k.board(p.green,x,crown+.048,0,w,.151,.229,{step:.897})
  k.quad(p.chalk,[x-w*.5,crown,0],[x+w*.5,crown,0],[x+w*.5,h(1),0],[x-w*.5,h(0),0])
  for(let i=0;i<=8;i++){
    const a=i/8,H=h(a)-crown
    k.board(p.cream,x+w*(a-.5),crown+H/2,.017,i%4?.048:.094,H,.092,{level:i%4?1:0})
  }
  k.frame(x,0,0,half,()=>k.rail(p.cream,0,h(0),-w*.5,h(1),w*.5,.205,.14))
  k.block(x,0,wide-core+.04,.551,-.24,6.4)
}

function fan(k){
  const p=k.p,r=5.25,cy=4.91,theta=Math.acos(core/r)
  for(let i=0;i<2;i++){
    const left=theta+(i?(pi-2*theta)*.5:0),right=left+(pi-2*theta)*.5
    k.grid(p.clear,16,1,(u,v)=>{
      const a=right-u*(right-left),x=r*Math.cos(a),y=cy+r*Math.sin(a)
      return [[x,7.376+(y-7.376)*v,0],[0,0,1],[x,v]]
    },{xs:2})
  }
  k.quad(p.clear,[-core,5.438,0],[core,5.438,0],[core,7.376,0],[-core,7.376,0])
  k.board(p.pine,0,5.443,0,9.138,.247,.312)
  k.board(p.green,0,7.433,0,9.199,.196,.304)
  k.detail(1,()=>{
    for(let i=-7;i<=7;i++)k.board(i%4?p.cream:p.green,i*core/8,6.425,.011,i%4?.053:.129,1.961,.118)
    k.board(p.cream,0,6.831,.041,9.123,.075,.064)
    k.board(p.cream,0,7.279,.033,9.138,.043,.125)
    for(let i=-7;i<=7;i++){
      const a=i*(half-theta)/8,X=r*Math.sin(a),Y=cy+r*Math.cos(a)
      k.frame(0,0,.041,half,()=>k.rail(p.cream,0,7.47,X*.16,Y,X,.092,i%3?.048:.083))
    }
    k.frame(0,0,.081,half,()=>{
      k.arch(p.cream,0,7.476,0,1.696,1.089,.187,.081)
      k.arch(p.green,0,7.476,0,3.01,1.806,.129,.063)
    })
  })
}

function front(k,east){
  const p=k.p
  for(const s of signs){
    sideGable(k,s)
    pier(k,s*wide,.57,4.444)
    pier(k,s*core,.49,6.543)
    pier(k,s*2.402,.51,5.563,true)
    k.board(p.wall,s*3.473,2.705,0,1.65,5.41,.395,{step:.404})
    k.board(p.band,s*3.473,.274,0,1.65,.548,.489,{step:.242})
    k.board(p.stone,s*3.473,.575,0,1.65,.092,.518)
    k.block(s*3.366,0,2.438,.576,-.273,5.626)
    k.block(s*wide,0,.692,.698,-.22,4.48)
    k.detail(1,()=>{
      for(const j of signs){
        k.board(p.red,s*3.477,2.432,j*.199,1.38,3.146,.043,{step:.379})
        k.board(p.wall,s*3.477,2.425,j*.229,1.14,2.914,.056,{step:.202})
        k.board(p.lintel,s*3.477,.954,j*.244,1.28,.111,.079)
      }
      k.board(p.stone,s*3.477,4.45,0,1.655,.141,.53)
      k.board(p.green,s*core,7.008,0,.214,1.308,.238)
    })
    if(s>0&&east||s<0&&!east)enamel(k,'trading',s*3.477,1.594,.281,.652,.868)
    else enamel(k,'year',s*3.477,1.751,.283,.877,.335,p.bell)
  }
  sash(k,0,4.294,8,0,3.246,5.44)
  k.board(p.green,0,4.812,.211,4.397,1.085,.162)
  enamel(k,'front',0,4.971,.302,4.265,.657,p.pine,{nx:28,ny:5,xs:7,ys:5})
  enamel(k,'market',0,4.472,.303,4.256,.289,p.pine,{nx:24,ny:2,xs:6,ys:2})
  k.board(p.lintel,0,5.468,.19,4.422,.154,.408)
  k.board(p.cream,0,4.255,.247,4.42,.074,.171)
  k.detail(1,()=>{
    for(const s of signs)k.board(p.bell,s*2.182,4.831,.315,.036,1.061,.066)
    k.board(p.bell,0,4.633,.315,4.414,.032,.066)
    // A shallow rain hood with a downturned opal strip in the outer lip.
    for(const s of signs)k.rail(p.pine,s*1.77,5.268,.323,5.402,.768,.039,.046)
    k.board(p.teal,0,5.442,.579,4.227,.047,.509,{step:.57})
    k.board(p.green,0,5.382,.818,4.283,.114,.062,{step:.57})
    k.board(p.lit,0,5.404,.732,3.845,.033,.029,{step:.361,faces:32})
    for(const q of signs){
      k.board(p.pine,q*2.124,1.6,0,.089,3.208,.429)
      k.block(q*2.139,0,.093,.461,-.171,3.783)
      k.board(p.lintel,q*2.14,3.241,0,.263,.135,.486)
    }
  })
  fan(k)
  // The moving hands are mounted independently on the stepped cast case.
  k.rod(p.pine,[0,6.426,-.173],[0,6.426,.211],.812,{seg:56,rows:1})
  k.rod(p.bell,[0,6.426,.218],[0,6.426,.272],.747,{seg:56,rows:1})
  disc(k,'clock',0,6.426,.274,.694,48)
  k.frame(0,0,-.183,pi,()=>disc(k,'clock',0,6.426,0,.69,48))
  k.detail(1,()=>{
    k.ring(p.green,0,6.426,.227,.772,.058,{seg:48,cross:6})
    k.ring(p.brass,0,6.426,.274,.702,.018,{seg:48,cross:6})
  })
}

export function walls(k){
  for(const s of signs){
    k.frame(0,0,s*wide,s>0?0:pi,()=>eaves(k))
    k.frame(s*long,0,0,s*half,()=>front(k,s>0))
  }
}
