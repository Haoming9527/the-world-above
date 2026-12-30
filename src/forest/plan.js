// Shared by the streaming renderer and the preparation worker. Keep the
// integer hash and cell origins identical to scripts/forest/field.py.
import {riverGrowth} from './river.js'
export const NX=1792,NZ=2048,ARC=2*Math.PI*2560,LENGTH=20480
export const DX=ARC/NX,DZ=LENGTH/NZ
export const species=['plane','pine','willow','pear']
const heights=[16,17,13,7],radii=[7.50,8.16,7,3.38]

export function readPlan(data){
  if(data.length===NX*NZ)return data
  if(String.fromCharCode(...data.subarray(0,4))!=='TWA1')throw Error('Unknown tree plan')
  const roots=new Uint8Array(NX*NZ)
  let field=4+NX*NZ/8,word=4
  for(let z=0;z<NZ;z+=4)for(let x=0;x<NX;x+=4){
    let mask=data[word]|(data[word+1]<<8)
    word+=2
    const start=z*NX+x
    while(mask){
      const first=31-Math.clz32(mask&-mask)
      roots[start+(first&3)+NX*(first>>2)]=data[field++]
      mask=mask&(mask-1)
    }
  }
  if(field!==data.length)throw Error('Incomplete tree plan')
  return roots
}

export function hash32(x){
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return (x^(x>>>16))>>>0
}

// Bud break and years since a cut are shared across a compartment. Its
// grain runs obliquely through the woods. Repeat the first column at
// the chart seam. Leave the cultivated plots on their own schedules.
const columns=NX/16,rows=NZ/16,pitch=columns+1
const ages=new Float32Array(pitch*(rows+1))
for(let z=0;z<=rows;z++)for(let x=0;x<=columns;x++)
  ages[x+pitch*z]=hash32(x%columns+z*columns+95131)/2147483648-1

function cohort(p,index,seed){
  const z=(Math.floor(index/NX)+p.fz)/16
  const x=((index%NX+p.fx)/16+.483*z)%columns
  const i=Math.floor(x)+pitch*Math.floor(z)
  let u=x-Math.floor(x),v=z-Math.floor(z)
  u*=u*(3-2*u)
  v*=v*(3-2*v)
  const a=ages[i]+u*(ages[i+1]-ages[i])
  const b=ages[i+pitch]+u*(ages[i+pitch+1]-ages[i+pitch])
  const tender=a+v*(b-a)
  // Retain occasional veterans at the edges and let the lowest
  // regrowth admit light down to the understorey.
  const rank=((seed>>>10)&1023)/1023
  const cut=Math.max(0,Math.min(1,1.85*(tender-.21)-.39*rank))
  const reach=1-.48*cut
  const stretch=1-.07*tender-.51*cut
  p.height*=stretch
  p.h*=stretch
  p.width*=reach
  p.radius*=reach
  p.flush=Math.max(-.99,Math.min(.99,1.25*tender+.53*(rank-.5)))
  p.shade=Math.max(.565,p.shade*(1+.137*tender))
}

export function plot(index,code,out={}){
  const key=hash32(index+104729)
  const variant=hash32(index+533113)
  const fx=.13+.74*(key&1023)/1023
  const fz=.13+.74*((key>>>10)&1023)/1023
  const zone=(code>>4)&7
  const choice=(variant&1023)/1024
  // Broadleaf woodland, wind-exposed ridges, avenues, orchards, riparian
  // woods, high forest and the mixed hedges around open fields.
  let kind=0
  if(zone===1)kind=choice<.19?1:0
  else if(zone===2)kind=choice<.65?1:0
  else if(zone===3)kind=choice<.13?3:choice<.36?1:0
  else if(zone===4)kind=choice<.84?3:0
  else if(zone===5)kind=choice<.62?2:choice<.69?1:0
  else if(zone===6)kind=choice<.83?1:0
  else if(zone===7)kind=choice<.13?3:choice<.29?1:0
  const grade=.53+.049*(code&15)
  const stock=hash32(index+726182)
  // Suppressed saplings occupy the gaps under an older canopy. The
  // cultivated orchard and street avenues keep their selected age classes.
  const juvenile=(zone!==4&&zone!==3&&(stock&1023)<157)
  const growth=juvenile?.38+.43*((stock>>>11)&1023)/1023:1
  const base=(zone===4&&kind===0?grade*.735:grade)*growth
  const h=base*(.905+.228*((variant>>>10)&1023)/1023)
  const w=base*(.875+.26*((variant>>>20)&1023)/1023)
  const yaw=(key>>>20)/4096
  out.key=key
  out.s=(index%NX+fx-NX*.5)*DX
  out.z=(Math.floor(index/NX)+fz-NZ*.5)*DZ
  out.fx=fx
  out.fz=fz
  out.kind=kind
  out.variant=variant>>>31
  out.zone=zone
  out.deep=code>127
  out.height=heights[kind]*h
  out.radius=radii[kind]*w
  out.w=w
  out.h=h
  out.angle=kind===1?(.9+yaw*1.49):yaw*Math.PI*2
  const filtered=juvenile?.71:code>127?.865:zone===6?.87:.98
  out.shade=(.90+.19*((stock>>>21)&1023)/1023)*filtered
  out.width=w
  out.coppice=0
  out.fork=null
  out.flush=hash32(index+370933)/2147483648-1
  if(zone===5)riverGrowth(index,out)
  else if(out.deep&&(zone===1||zone===2||zone===6))cohort(out,index,stock)
  return out
}

function family(size,conifers,willows,pears,seed){
  if(size<7){
    if(willows>=.45*size)return 11
    if(pears>=.58*size)return 7
    return conifers>size*.55?10:8+(seed&1)
  }
  if(willows>size*.36)return 4+(seed&1)
  if(pears>=size*.63)return 6
  return (conifers>size*.52?2:0)+(seed&1)
}

export function expand(plots,compact=false){
  if(plots.length!==NX*NZ)throw Error('Incomplete woodland plan')
  const divisor=compact?2:1,mw=NX/divisor,mh=NZ/divisor
  const density=new Uint8Array(mw*mh*4)
  const tiles=[]
  const stride=8
  const block=256
  const buffer=new Float32Array(stride*8*(block/4)**2)
  const p={}
  // An isolated tree keeps its own azimuth and nursery plate. Width
  // determines both dimensions, freeing the second extent for rotation.
  function single(k,seed){
    buffer[k++]=p.s
    buffer[k++]=p.z
    buffer[k++]=p.height
    buffer[k++]=((seed>>>8)&65535)/32768-1
    buffer[k++]=1.4*p.width*heights[p.kind]
    buffer[k++]=p.angle
    buffer[k++]=12+2*p.kind+p.variant+.5+.46*p.flush
    buffer[k++]=p.shade
    return k
  }
  let trees=0,stands=0
  for(let tz=0;tz<NZ;tz+=block)for(let tx=0;tx<NX;tx+=block){
    let k=0
    for(let z=tz;z<tz+block;z+=4)for(let x=tx;x<tx+block;x+=4){
      let n=0,pine=0,willow=0,pear=0,border=false
      let loS=Infinity,hiS=-Infinity,loZ=Infinity,hiZ=-Infinity
      let total=0,tallest=0,tone=0,buds=0,surplus=0
      for(let j=z;j<z+4;j++)for(let i=x;i<x+4;i++){
        const id=i+NX*j,code=plots[id]
        if(!code)continue
        plot(id,code,p)
        n++
        if(p.kind===1)pine++
        if(p.kind===2)willow++
        if(p.kind===3)pear++
        if(p.zone===4||p.zone===7)border=true
        total+=p.height
        tone+=p.shade
        buds+=p.flush
        if(p.deep)surplus+=1.-p.width/p.w
        tallest=Math.max(tallest,p.height)
        const spread=radii[p.kind]*p.width
        loS=Math.min(loS,p.s-spread)
        loZ=Math.min(loZ,p.z-spread)
        hiS=Math.max(hiS,p.s+spread)
        hiZ=Math.max(hiZ,p.z+spread)
        if(compact){
          const target=((i>>1)+(j>>1)*mw)*4
          density[target]+=Math.round(p.radius*255/48)
          density[target+3]+=Math.round(p.height*255/128)
        }else{
          const target=id*4
          density[target]=Math.round(p.radius*255/12)
          density[target+1]=(p.deep?128:0)+Math.round(p.fx*127)
          density[target+2]=Math.round(p.fz*255)
          // Alpha receives the litter maps after expansion.
        }
      }
      if(!n)continue
      const seed=hash32(x+NX*z+6623)
      // Do not spread a row of field trees over the full width of its
      // planting cell. Preserve each break, gate and turn of the lane.
      if(n===1){
        k=single(k,seed)
        trees++
        stands++
        continue
      }
      if(n<=3||(border&&n<=8)){
        for(let j=z;j<z+4;j++)for(let i=x;i<x+4;i++){
          const id=i+NX*j,code=plots[id]
          if(!code)continue
          plot(id,code,p)
          k=single(k,seed)
        }
        trees+=n
        stands+=n
        continue
      }
      const row=family(n,pine,willow,pear,seed)
      const spread=(n<7?1.27:1.18)*(1.-.53*surplus/n)
      const drift=Math.min(1,(n-1)/7)
      buffer[k++]=(loS+hiS)*.5+((seed&255)/255-.5)*1.36*DX*drift
      buffer[k++]=(loZ+hiZ)*.5+((seed>>>24)/255-.5)*1.36*DZ*drift
      buffer[k++]=.66*tallest+.40*total/n
      buffer[k++]=((seed>>>8)&65535)/32768-1
      buffer[k++]=(hiS-loS)*spread
      buffer[k++]=(hiZ-loZ)*spread
      // Keep row in the integer part and mean leaf age in the
      // fraction. This replaces an unrelated random tint per patch.
      buffer[k++]=row+.5+.46*buds/n
      buffer[k++]=tone/n
      trees+=n
      stands++
    }
    if(k)tiles.push({tx,tz,block,data:buffer.slice(0,k)})
  }
  return {plots,density,mw,mh,tiles,trees,stands}
}
