import {DataUtils} from 'three'
import {WATER,mix,smooth,clamp} from '../base/space.js'

// Distances on the municipal plan. The line through the bridge abutments
// follows the route survey. The other tangent bounds the curved viaduct
// for its crossing of this bank, including the pier at (191.17, -34.10).
export const reaches=[[-495,-260,-190.28,-84],[110.5,-165,240,237]]
export function room(s,z,earth=false) {
  const [a,b,c,d]=reaches[+(s>0)]
  const edge=Math.min(s-a,z-b,c-s,d-z)
  const city=earth&&s>0?Infinity:Math.max(-224-s,s-169,-114.7-z,z-152)
  if(s<0)return Math.min(edge,city)
  const span=Math.abs(.1808746962*s+.9835061486*z-77.56359063)
  const rail=Math.abs(.967*(z+34.10)-.2548*(s-191.17))
  return Math.min(edge,city,span-6.3,rail-8.1)
}

function metres(q,s,z) {
  const x=Math.floor(s),y=Math.floor(z)
  const {values:h,w}=q
  const i=x+768+(y+768)*w
  return mix(mix(h[i],h[i+1],s-x),mix(h[i+w],h[i+w+1],s-x),z-y)
}

// Both reaches cross each diagonal s+z=t once. Follow this intrinsic
// coordinate, smooth the sub-grid steps for the *design* line and measure
// the slope before touching the ground. The waterline itself stays pinned.
function trace(q,east) {
  const t0=east?-52:-728, t1=east?501:-289
  const raw=[]
  for(let t=t0-12;t<=t1+12;t++) {
    let a=east?48:-520,b=east?290:-141
    for(let j=0;j<18;j++) {
      const u=.5*(a+b)
      if(metres(q,u,t-u)>WATER)a=u
      else b=u
    }
    const s=(a+b)*.5,z=t-s
    const ds=metres(q,s+.65,z)-metres(q,s-.65,z)
    const dz=metres(q,s,z+.65)-metres(q,s,z-.65)
    raw.push([s,Math.hypot(ds,dz)/1.3])
  }
  const run=[]
  let arc=0
  for(let i=0;i<=t1-t0;i++) {
    let s=0,slope=0,w=0
    for(let j=-9;j<=9;j++) {
      const u=Math.exp(-.047*j*j)
      const p=raw[i+12+j]
      s+=u*p[0];slope+=u*p[1];w+=u
    }
    s/=w;slope/=w
    const z=i+t0-s
    if(i)arc+=Math.hypot(s-run[i-1].s,z-run[i-1].z)
    run.push({s,z,arc,slope})
  }
  for(let i=0;i<run.length;i++){
    const a=run[Math.max(0,i-2)],b=run[Math.min(run.length-1,i+2)]
    const length=Math.hypot(b.s-a.s,b.z-a.z)
    run[i].tx=(b.s-a.s)/length
    run[i].tz=(b.z-a.z)/length
  }
  return {run,t0}
}

function grade(q,box,{run,t0}){
  const [a,b,c,d]=box
  const {values:h,half,stride,pixelStride=1,w}=q
  let changed=0
  for(let z=b+1;z<d;z++)for(let s=Math.floor(a)+1;s<c;s++){
    let p=run[s+z-t0]
    if(!p||Math.abs(p.s-s)>20)continue
    const along=(s-p.s)*p.tx+(z-p.z)*p.tz
    const j=clamp(Math.round(s+z-t0+along*(p.tx+p.tz)),0,run.length-2)
    p=run[j]
    const across=(z-p.z)*p.tx-(s-p.s)*p.tz
    if(across>12||across< -8.56)continue
    const limit=room(s,z,true)
    if(limit<=1.55)continue
    const i=s+768+(z+768)*w
    const old=h[i]-WATER
    if(!old)continue
    const distance=Math.max(.012,across*Math.sign(old))
    const u=p.arc+(s-p.s)*p.tx+(z-p.z)*p.tz
    // Above the east wharf the surveyed water crosses the corner of the
    // civic reservation. Cut that small arc more steeply, retaining a
    // six-metre maximum here and keeping every plant outside the reservation.
    const reserve=s<0?40:Math.max(37-s-z,s+z-69)
    const width=Math.min(5.64+6.06*smooth(0,22,reserve),9.18+1.27*Math.sin(.119*u)+.76*Math.sin(.31*u+1.2)+.43*Math.sin(.68*u),
      8.95+2.75*smooth(-421,-394,s))
    const extent=old>0?width:7.31+.686*Math.sin(.094*u+1.13)+.352*Math.sin(.325*u)
    if(distance>=extent)continue
    // A common positive scale of all four offsets from WATER in a cell
    // leaves its entire bilinear zero set unchanged. Ease the logarithm of
    // that scale along the contour at the ends and by both crossings.
    const k=clamp(Math.max(.345,2.66/width)/p.slope,.068,.935)
    const foot=room(s+across*p.tz,z-across*p.tx,true)
    const bound=mix(foot,limit,smooth(.88,5.35,distance))
    const influence=smooth(1.55,18.6,bound)*smooth(1.55,3.65,limit)
    const fade=(1-Math.pow(k,influence))/(1-k)
    let pin=false
    for(let y=i-w;y<=i+w&&!pin;y+=w){
      pin=(h[y-1]-WATER)*old<=0||(h[y]-WATER)*old<=0||(h[y+1]-WATER)*old<=0
    }
    let design=k*old
    if(!pin){
      const t=distance/extent
      const bank=2.5*t*(1+t*(1-t))
      const rill=Math.sin(u*.75+1.94*distance)*.059+Math.sin(u*.264-1.36*distance+.5)*.095
      const lip=Math.max(.12,bank+rill*Math.sin(t*Math.PI)*smooth(5.64,8.1,width))
      // Continue the shallow fall beneath the water. A submerged gravel
      // shoulder rolls gradually into the surveyed channel. Never deepen
      // the shallow outer reaches or leave a sharp edge at the join.
      const bed=3.015*smooth(.027,1,t)+.307*distance*(1-t)*(1-t)
      const ripple=.052*Math.sin(u*.32+.84*distance)*smooth(.69,2.45,distance)
      const target=old>0?Math.min(old,lip):Math.max(old,-bed-ripple)
      // The submerged shoulder bears the toe stones. Landward end
      // approaches the uncut turf with zero change in slope.
      design=mix(design,target,smooth(.48,1.38,distance))
      design=mix(design,old,smooth(.80,1,t))
    }
    const next=Math.fround(WATER+mix(old,design,fade))
    if(Math.abs(next-h[i])<.000001)continue
    h[i]=next
    half[(s+768)*pixelStride+(z+768)*stride]=DataUtils.toHalfFloat(h[i])
    changed++
  }
  return changed
}

// Run exactly once at survey load, before buildings, navigation, camera,
// foliage or the river read a height. The original PNG remains untouched.
export function applyBanks({quay}){
  if(quay.riparian)return quay.riparian
  if(quay.w!==1537||quay.stride<quay.w)throw Error('Unknown Tamarind inset')
  const lines=[trace(quay,false),trace(quay,true)]
  const counts=lines.map((line,i)=>grade(quay,reaches[i],line))
  quay.map.needsUpdate=true
  return quay.riparian={counts,lines}
}
