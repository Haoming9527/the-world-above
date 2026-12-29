// Curves are drawn in units of metres. No flower has a camera-facing part.
// Cut length, opening angle and scale vary separately from pigment.
import * as T from 'three'
import {TAU,mix,smooth} from '../base/space.js'
const {sin,cos,PI,abs,pow}=Math
const white=0xffffff
const RGB=new T.Color()
const point=(a,r,y)=>[r*sin(a),y,r*cos(a)]

class Tissue{
  constructor(level){
    this.level=level
    this.near=level===0
    this.far=level===2
    this.p=[];this.c=[];this.m=[];this.indices=[]
    this.angle=0
    this.rotation=0
    this.h=0
  }
  origin(y=0,angle=0,rotation=0,x=0,z=0){
    this.angle=angle;this.rotation=rotation
    this.x=x;this.h=y;this.z=z
  }
  grid(nx,ny,fn,skip=0){
    const first=this.p.length/3,row=nx+1
    const sa=sin(this.angle),ca=cos(this.angle),sr=sin(this.rotation),cr=cos(this.rotation)
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny
      const [[x,y,z],colour,amount,petal=0,leaf=0]=fn(u,v)
      const b=y*sa+z*ca
      this.p.push(this.x+x*cr+b*sr,this.h+y*ca-z*sa,this.z+b*cr-x*sr)
      RGB.set(colour).multiplyScalar(amount)
      this.c.push(RGB.r,RGB.g,RGB.b)
      this.m.push(u,v,petal,leaf)
      if(i&&j){
        const n=first+j*row+i
        if(skip!==1||j!==ny)this.indices.push(n-row-1,n-row,n)
        if(skip!==-1||j!==1)this.indices.push(n-row-1,n,n-1)
      }
    }
  }
  // A slim tube with an explicit basal contact and the last node just
  // under the flower. The small inclination stops stiff axial repetition.
  stem(H,r,c=0x639047){
    this.grid(this.near?6:this.far?3:4,this.near?2:1,(u,v)=>{
      const a=TAU*u
      return [[sin(a)*r+sin(v*PI)*r*.55,v*H,cos(a)*r],c,.49+.43*v]
    })
  }
  // Long glaucous foliage pinched along the midrib and twisting at the tip.
  ribbon(a,level,width,length,bend,clr0=0x629251){
    const blade=!this.far&&width>=.016
    const n=this.near?6:blade?4:2
    this.grid(this.near?4:blade?2:1,n,(u,v)=>{
      const t=2*u-1,A=a+.28*v+.074*sin(v*5.1+a)
      const r=.002+pow(v,1.49)*bend+.286*abs(t)*width*sin(PI*v)
      const l=width*(.026+.974*pow(sin(PI*pow(v,.862)),.72))
      const h=level+length*v*(1-.089*v*v)+.003*t*sin(v*PI)
      return [[r*sin(A)+t*l*cos(A),h,r*cos(A)-t*l*sin(A)],
        clr0,(.51+.51*v)*(1+.164*abs(t)+.087*sin(8.3*v+a)),0,1]
    })
  }
  // Near-spherical seed heads and stamen rings. The planar top is
  // intentionally interrupted at the centre by a second whorl of pollen.
  button(y,r,h,c,petal=0){
    this.grid(this.near?13:this.far?5:7,this.near?5:this.far?2:3,(u,v)=>{
      const a=mix(-.53,1.487,v)
      return [point(u*TAU,r*cos(a),y+h*sin(a)),c,.61+.39*v,petal]
    })
  }
  finish(name){
    const g=new T.BufferGeometry()
    g.name='Fresh cuts • '+name+' / '+this.level
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setAttribute('vein',new T.Float32BufferAttribute(this.m,4))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

// Two alternating whorls each carry three tepals. The edge of the outer
// whorl rolls inward over the inner one. The inner surface sees less sky.
function tulip(t){
  t.stem(.434,.00383)
  t.ribbon(.85,.157,.021,.319,.038,0x638858)
  t.ribbon(3.528,.19,.019,.301,.069,0x739767)
  if(!t.far)t.ribbon(5.22,.244,.016,.222,.039,0x6d9565)
  t.origin(.43,.081,1.321)
  if(t.far){
    t.grid(6,2,(u,v)=>[point(TAU*u,v===0?.0038:v===1?.0172:.026,v*.064),white,.45+v*.59,1])
    t.grid(6,1,(u,v)=>[point(TAU*u,(1.01-v)*.0172,.064-.006*v),white,.93-.47*v,1])
    return
  }
  if(t.near){
    t.stem(.032,.00277,0xaf9c46)
    for(let a=0;a<6;a++){
      const theta=a*TAU/6
      t.grid(4,1,(u,v)=>[[.00134*sin(TAU*u)+.006*sin(theta),.017+.014*v,
        .00134*cos(TAU*u)+.006*cos(theta)],0x745230,.77+.22*v])
    }
  }
  for(let i=0;i<6;i++){
    const inner=i%2===1,q=inner?.794:1
    const H=(inner?.063:.065)+.0026*sin(i*3.73)
    t.grid(t.near?6:3,t.near?6:3,(u,tall)=>{
      const v=tall+.054*sin(tall*PI)
      const b=u*2-1
      const w=.061+1.064*pow(sin(.026+2.996*pow(v,.84)),.382)
      const a=i*TAU/6+b*w+.207*v
      const radial=(.0033+.0215*pow(sin(PI*v*.77),.68))*q
      const fold=.00063*sin(b*12.4+i*3)+.00077*sin(b*6.2-i*4.42)
      const r=radial+.0026*sin(PI*v)*(1-b*b)+v**3*(.0033*sin(i*2.45)+fold-.0035*b*b)
      const y=v*H+v**3*(fold-.00455*b*b)-.00137*b*v
      const light=(.31+.74*pow(v,.8))*(inner?.827:1)*(1+.075*b+.083*sin(2.17*i))
      return [point(a,r,y),white,light,1,inner?-2:-1]
    })
  }
}

function corolla(t,type){
  const trump=type==='narcissus',aster=type==='aster'
  const headY=aster?.468:trump?.438:.407
  t.stem(headY,trump?.0034:.00265,trump?0x758443:0x4c773d)
  if(trump){
    t.ribbon(1.327,.104,.0113,.415,.09,0x5d7956)
    t.ribbon(3.724,.161,.0094,.32,.049,0x64805a)
    if(!t.far)t.ribbon(5.77,.17,.008,.307,.042)
  }else{
    const n=t.far?3:5
    for(let i=0;i<n;i++)t.ribbon(TAU*i/n,.249+(i%2)*.029,
      aster?.011:.015,aster?.124:.077,.061+.013*sin(i*2.7),0x42692e)
    if(!t.far&&!aster)for(let i=0;i<4;i++){
      t.ribbon(1.17*i,.266,.008,.048,.077,0x446735)
    }
  }
  t.origin(headY-.003,trump?.963:.571,0)
  const count=trump?6:aster?13:8
  const size=trump?.045:aster?.028:.04
  if(t.far){
    t.grid(8,1,(u,v)=>[point(TAU*u,.003+v*size,.008*v),white,.39+.59*v,1])
    t.grid(7,1,(u,v)=>[point(TAU*u,(1.01-v)*size*.33,.005+v*.009),trump||aster?0xfbb646:0x372633,1])
    return
  }
  for(let i=0;i<count;i++){
    const a=i*TAU/count,inner=i%2===1
    const openness=inner?.012:.004
    const length=size*(.968+.055*sin(7.49*i))
    t.grid(t.near?(aster?2:4):2,t.near?4:2,(u,v)=>{
      const e=2*u-1
      const g=pow(sin(.035+3.088*pow(v,1.048)),.52)
      const w=(aster?.0042:trump?.0168:.0157)*e*g
      const r=.0029+length*v
      const y=(.0003+.00101*inner)+.00129*e+.0074*sin(v*PI)*.69+
        openness*v*v+.00114*sin(6.23*u+2.27*i)*v+.0037*g*e*e
      const c=trump?.68+.36*v:aster?.59+.45*v:.23+.78*pow(v,.46)
      return [[sin(a)*r+cos(a)*w,y,cos(a)*r-sin(a)*w],white,c*(1+.079*abs(e)),1]
    })
  }
  if(trump){
    const profile=[[.006,.001,0xcc7115],[.008,.009,0xe89f15],[.011,.015,0xffd340],[.012,.016,0xf3781d],[.0102,.016,0xf1691d],[.0085,.014,0xffde55],[.004,.005,0x886019]]
    t.grid(t.near?26:10,t.near?6:3,(u,v)=>{
      const [r,y,c]=profile[Math.round(v*6)],flute=sin(TAU*u*9)
      return [point(TAU*u,r*(1+flute*.07),y*(1+flute*.061)),c,.962+.065*flute]
    })
    t.button(.005,.004,.005,0xc69932)
  }else{
    t.button(.008,aster?.0062:.0091,.0068,aster?0xc48621:0x28152b)
    if(t.near){
      const n=aster?10:19
      t.grid(n*2,2,(u,v)=>{
        const a=u*TAU,w=.5+.5*cos(a*n)
        const r=(aster?.007:.0112)*(.72+.28*v)
        return [point(a,r,.004+(.006+w*.003)*v),aster?0xf7cf3a:v<.8?0x2e1e39:0x756375,.83+.21*w]
      })
    }
  }
}

function branch(t,type){
  const bay=type==='bay'
  t.stem(.464,.0024,bay?0x684325:0x94524a)
  const n=t.far?7:bay?17:15
  for(let i=0;i<n;i++){
    const a=bay?i*2.4:Math.floor(i/2)*1.64+(i%2)*PI
    const y=.143+.309*(bay?i/n:Math.floor(i*.5)/Math.ceil(n*.5))
    const size=(bay?.097:.063)*(.838+.124*sin(57*i)+.17*(1-i/n))
    const raise=.28+.56*(i/n)**3+.22*sin(i*5.084)
    t.grid(t.near?3:t.far?1:2,t.near?4:t.far?2:3,(u,v)=>{
      const w=(2*u-1)*size*(bay?.148:.414)*pow(sin(.021+v*3.087),bay?.76:.55)
      const r=v*size
      return [[sin(a)*r+cos(a)*w,y+raise*r+.0063*sin(PI*v)+.161*abs(w),cos(a)*r-sin(a)*w],
        white,.51+.39*v+.09*i/n,1,1]
    })
  }
}

export function specimen(type,level=0){
  const t=new Tissue(level)
  t.origin()
  if(type==='tulip')tulip(t)
  else if(type==='bay'||type==='gum')branch(t,type)
  else corolla(t,type)
  return t.finish(type)
}
