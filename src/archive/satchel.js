import {add,group} from '../base/form.js'
import {V,sides,patch,PI,tint} from './craft.js'

// A borrowed book bag over one end of the bentwood rail. The two narrow seams
// gather the cloth. Its contents press outwards below the draw of the strap.
const {sin,cos,abs,sqrt,pow}=Math
function body(u,v,s,edge=0){
  const x=2*u-1
  const base=pow(1-v,5)
  const heel=.167-.011*base-.012*v*v
  const width=heel+.0021*sin(v*11+x)+.0027*cos(v*31+x*3)*base
  const X=.132+.022*(1-v)+x*width+.0036*sin(x*4+v*7)
  const foot=.213+.038*(.154+x*.156+.0036*sin(x*4))+.061*Math.max(abs(x)-.72,0)**2
  const top=.557+.009*x-.012*sin(x*4.7)+.012*cos(x*7.8)-.046*cos(x*1.56)
  const Y=foot+(top-foot)*v
  const tuck=.007*sin(x*7.9+v*3.8)+.0022*sin(x*21-v*5)
  const fold=.003*cos(x*17+v*5)+.004*sin(x*11-v*6)+.0024*cos(v*26-x*6)
  const broad=sqrt(1-.88*x**6)
  const opening=.052-.030*v**3-.009*base
  const Z=-.284-.007*v+tuck+s*(edge+broad*(opening+fold))
  return [X,Y,Z,X,Y]
}

export function bag(chair,m,back){
  const g=group(chair,'Archive carrier')
  const thread=0x9f6635,linen=0xae7741,twine=0x87522d
  function sew(nx,ny,f,flip,ink=linen,name='Canvas'){
    const h=patch(nx,ny,f,flip)
    return add(g,tint(h,ink),m.grain,[0,0,0],null,name)
  }
  for(const side of sides){
    sew(24,15,(u,v)=>body(u,v,side),side<0)
    sew(24,12,(u,v)=>{
      const p=body(u,v,side,-.00184)
      p[1]+=.002*(1-v)**4
      return p
    },side>0,0x794724,'Inside')
    sew(24,2,(u,v)=>body(u,.963+.037*v,side,.0018),side<0,thread,'Hem')
    sew(24,1,(u,v)=>body(u,1,side,-.00184+.00364*v),side<0,linen,'Fold')
    const end=side>0?1:0
    const gusset=(u,v)=>{
      const l=body(end,v,-1),r=body(end,v,1)
      const p=l.map((x,i)=>x+u*(r[i]-x))
      p[0]+=side*(.0037-.009*v)*sin(PI*u)
      return [p[0],p[1],p[2],u*.037,p[1]]
    }
    sew(4,15,gusset,side>0,thread,'Gusset')
    sew(3,11,(u,v)=>{
      const p=gusset(u,v)
      p[0]-=side*.0016
      return p
    },side<0,twine,'Backing')
    sew(24,2,(u,v)=>body(u,.049+v*.017,side,.0015),side<0,twine,'Lower welt')
    for(const h of [.189,.769]){
      sew(2,14,(u,v)=>body(h+.076*u,.05+v*.935,side,.0023),side<0,thread,'Cotton tape')
      sew(1,14,(u,v)=>body(h+.006*u,.05+v*.935,side,.00254),side<0,0xd1965c,'Selvedge')
    }
  }
  // Folded foot and the top edge of the book just visible inside.
  for(const f of [0,1]){
    sew(24,3,(u,v)=>{
      const a=body(u,0,-1,-.00184*f),b=body(u,0,1,-.00184*f)
      return [a[0],a[1]+.002*f,a[2]+v*(b[2]-a[2]),a[0],v*.09]
    },f===1,f===1?0x6a3820:twine)
  }
  sew(8,3,(u,v)=>{
    const x=.043+.208*u
    return [x,.504+.027*u,-.29+.012*(.5-v)-.0021*u,x,v*.017]
  },false,0xd7bd88,'Page edges')
  for(const s of sides){
    sew(8,1,(u,v)=>{
      const x=.043+.208*u
      const y=.215+.038*x
      return [x,y+v*(.504+.027*u-y),-.29+.006*s-.0021*u,x,v*.281]
    },s<0,0x323827,'Cloth binding')
    const x=s>0?.251:.043,y=.215+.038*x,z=s>0?-.2921:-.29
    sew(1,1,(u,v)=>[x,y+v*((s>0?.531:.504)-y),z+.012*(u-.5),u*.012,v*.281],
      s>0,s>0?0x384233:0xd7bd88,'Spine')
  }

  // Construct a ruled strap over the actual chord of the segmented back.
  // U is the cut width. Each section runs from the lower left reinforcement,
  // over the crest of the rail, around its end and down to the opposite seam.
  function strap(x){
    const start=body(.185+.091*x,.984,-1,.0031)
    const end=body(.755+.098*(1-x),.978,1,.0031)
    const across=.757+x*.089
    const t=across*15,n=Math.floor(t),a=t-n
    function crest(r,v,h=0,d=0){
      const p=V(...back(n/15,v,r)),q=V(...back((n+1)/15,v,r))
      return p.lerp(q,a).add(V(0,h,d)).toArray()
    }
    return [
      start,[.079+x*.032,.629,-.312+.008*x],
      crest(1,.937,.008,-.008),crest(1,1,.0016,-.003),
      crest(.5,1,.00155),crest(0,1,.00188,.003),
      crest(0,.974,.002,.024),
      [.159+x*.023,.750+.022*x,-.187-.006*x],
      [.203+x*.012,.725+.022*x,-.181-.015*x],
      [.238+.006*x,.704+.023*x,-.196-.024*x],
      [.253+.019*x,.644+.019*x,-.228-.026*x],
      end
    ].map(p=>V(...p))
  }
  const count=strap(0).length-1
  function point(u,j,k){
    const path=strap(u)
    const n=path[j]
    const h=path[Math.min(j+1,count)].clone().sub(path[Math.max(j-1,0)])
    const w=strap(1)[j].sub(strap(0)[j])
    const p=n.addScaledVector(w.cross(h).normalize(),k)
    return [p.x,p.y,p.z,u*.036,j*.054]
  }
  for(const s of sides){
    sew(6,count,(u,v,i,j)=>point(u,j,s*.00105),s<0,thread,'Strap')
    sew(1,count,(u,v,i,j)=>point(s>0?1:0,j,(2*u-1)*.00105),s>0,twine,'Strap edge')
  }
  for(const s of [.066,.907]){
    for(const side of sides)sew(1,count,(u,v,i,j)=>point(s+.021*u,j,side*.00125),side<0,0xe6b677,'Strap stitch')
  }
}
