import {InstancedBufferGeometry,Float32BufferAttribute} from 'three'
import {TAU,rng} from '../base/space.js'

// X and Z are multiples of the measured spread or corolla diameter.
// Y is a fraction of plant height. Only a petal or a petiole needs a
// height offset in transverse units, stored in detail.w.
export const names=['blades','filaments','annuals','spikes','swath']
export function template(kind,compact=false){
  const pos=[],uv=[],detail=[],indices=[]
  const add=(x,y,z,u,v,type,offset,tone,rise=0)=>{
    const id=pos.length/3
    pos.push(x,y,z);uv.push(u,v);detail.push(type,offset,tone,rise)
    return id
  }
  const strip=base=>indices.push(base,base+1,base+2,base+2,base+1,base+3)
  if(kind===0||kind===3||kind===4){
    // Each scanned spray follows a different, folded surface. The crown
    // spreads out over the root, so leaves remain visible from directly above.
    const spikes=kind===3,swath=kind===4
    const count=spikes?1:2
    for(let j=0;j<count;j++){
      const a=j*1.739,c=Math.cos(a),s=Math.sin(a)
      const base=pos.length/3
      const across=spikes||swath?1:2,rings=swath?1:2
      for(let k=0;k<=rings;k++)for(let i=0;i<=across;i++){
        const t=k/rings,f=i/across,blade=(f-.5)*(1.-.027*k)
        const bend=(spikes?.51:.97)*(t*t*(.254+.027*j)-.042*t)
        const shift=(.041+.128*t)*blade*(j?1:-1)
        const arc=(f-.5)**2*(swath?.29:.44)
        const z=(j?.033:-.096)+bend+shift*t+arc
        const x=blade+.063*(j?1:-1)*t
        const energy=swath?(i===j?1.17:.73):t===0?1.:(j?.913:1.)*(1.05-.094*(2*f-1)**2)
        add(c*x-s*z,t*energy,s*x+c*z,f,t,swath?5:0,j*3,j?.94:1.)
        if(k&&i){
          const l=base+(k-1)*(across+1)+i-1,r=l+across+1
          indices.push(l,l+1,r,r,l+1,r+1)
        }
      }
    }
  }else if(kind===1){
    // Independent tapered blades break up the fans at shoe height.
    const r=rng(69310)
    const blades=compact?11:32
    for(let i=0;i<blades;i++){
      const a=(i+r(-.31,.31))*TAU/blades,c=Math.cos(a),s=Math.sin(a)
      const shift=r(-.476,.442),offset=r(-.352,.352),w=r(.0031,.00735)
      const h=r(.43,1.17),bow=r(.042,.169),tone=r(.72,1.23)
      const base=pos.length/3
      for(let j=0;j<3;j++){
        const t=j*.5
        for(let k=0;k<(j===2?1:2);k++){
          const x=shift+bow*t*t
          const z=offset+(2*k-1)*w*(1.-t*.56)
          add(c*x-s*z,h*(t+.109*j*(2-j)),s*x+c*z,j===2?.5:k,t,1,i,tone)
        }
      }
      strip(base);indices.push(base+2,base+3,base+4)
    }
  }else if(kind===2){
    // A familiar low rosette under a slender, triangular stalk. The
    // corolla tips, disk, stalk and petioles all share the same attachment.
    for(let j=0;j<4;j++){
      const a=j*2.399963,c=Math.cos(a),s=Math.sin(a)
      const span=[2.38,1.84,2.17,1.31][j],offset=[0,.053,0,.11][j]
      const base=pos.length/3
      for(let k=0;k<3;k++)for(let i=0;i<2;i++){
        const t=k*.5
        const x=t*span
        const z=(i-.5)*(.64+t*.52)+.17*t*t
        add(c*x-s*z,offset,s*x+c*z,i,t,2,0,.845+.049*j,
          .076+t*(.66+.24*j)-t*t*(.374+.113*j)+z*.141*t)
      }
      strip(base);strip(base+2)
    }
    const stem=pos.length/3
    for(let j=0;j<3;j++)for(let k=0;k<3;k++){
      const a=k*TAU/3
      const x=Math.cos(a)*.037,z=Math.sin(a)*.037
      add(x,j*.5,z,0.,0.,3,0,1.)
    }
    for(let j=0;j<2;j++)for(let k=0;k<3;k++){
      const a=stem+j*3+k,b=stem+j*3+(k+1)%3
      indices.push(a,b,a+3,b,b+3,a+3)
    }
    const bud=add(0,1.,0,.5,.5,4,0,1.,.021)
    for(let i=0;i<8;i++){
      const a=i*TAU/8,d=i%2?.708:.50
      const x=Math.cos(a)*d,z=Math.sin(a)*d
      add(x,1,z,.5+x,.5+z,4,0,1.,.114+.091*x-.118*z+.029*Math.cos(i*2.95))
      indices.push(bud,bud+1+(i+1)%8,bud+1+i)
    }
  }else throw RangeError('Unknown plant type')
  const g=new InstancedBufferGeometry()
  g.name=names[kind]
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('detail',new Float32BufferAttribute(detail,4))
  g.setIndex(indices)
  return g
}
