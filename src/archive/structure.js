import {group,box,cyl,turn,peg,quad,add} from '../base/form.js'
import {rng} from '../base/space.js'
import {fascia,plates} from './header.js'
import {PI,TAU,patch,sides,flat} from './craft.js'

// Gauge hall. The horizontal beds turn into radial courses at the imposts.
const spring=2.065,bed=.213,bottom=-.309,head=4.121
export const bays=[
  {x:-4.802,a:1.855,rise:1.391},
  {x:0,a:2.04,rise:1.505},
  {x:4.802,a:1.855,rise:1.391}
]
const piers=[[-7.5,-6.657],[-2.947,-2.04],[2.04,2.947],[6.657,7.5]]
export const roof=4.121
export const centerline=2.4935
export const rear=-9.688
export const wall=7.188

function arch(parent,m,{x,a,rise},far){
  const g=group(parent,'Segmental arch',[x,0,0])
  const R=(rise*rise+a*a)/(2*rise)
  const theta=Math.asin(a/R)
  const axis=spring+rise-R
  const steps=far?18:Math.round(2*theta*(R+.134)*12)
  function point(u,dr=0,z=0){
    const angle=theta*(2*u-1)
    return [(R+dr)*Math.sin(angle),axis+(R+dr)*Math.cos(angle),z]
  }
  for(const sign of sides){
    const fill=patch(steps,far?1:4,(u,v)=>{
      const [dx,y]=point(u),dy=y+(head-y)*v
      return [dx,dy,sign>0?bed:bottom,x+dx+1.5,dy]
    },sign<0)
    add(g,fill,m.brick)
  }
  const intrados=patch(steps,far?1:3,(u,v)=>{
    const z=(bottom-.021)*(1-v)+(bed+.04)*v
    return [...point(u,0,z),z+1.06,u*steps/12]
  })
  add(g,intrados,m.arch)
  function run(mat,r0,z0,r1,z1,n=steps){
    const strip=patch(n,1,(u,v)=>{
      const dr=r0+(r1-r0)*v,z=z0+(z1-z0)*v
      return [...point(u,dr,z),dr+z*.392,steps*u/12]
    },z0<0)
    add(g,strip,mat)
  }
  // Each custom UV strip follows one brick cut. Alternate courses in the scan
  // are offset by half a brick. The texture is four metres wide, 48 beds high.
  if(far)run(m.arch,0,bed+.04,.263,bed+.04)
  else {
    for(let j=0;j<steps;j++){
      const q=patch(1,1,(u,v)=>{
        const du=(j+u)/steps
        const base=((j*7)%14+((j%2)===0?.5:0))/3.75
        return [...point(du,.263*v,bed+.04),base+.264*v,(j+u)/12]
      })
      add(g,q,m.arch)
    }
    run(m.arch,0,bottom-.021,.261,bottom-.021)
    run(m.stone,.261,bottom-.021,.261,bottom)
  }
  run(m.stone,.263,bed+.04,.278,bed+.064)
  run(m.stone,.278,bed+.064,.311,bed+.064)
  run(m.stone,.311,bed+.064,.311,bed)
  const key=group(g,'Keystone')
  const half=.0113
  for(const [r0,z0,r1,z1] of [[-.036,bed+.04],[-.036,.306],[.356,.314]].map(([r,z],i,all)=>[r,z,...(all[i+1]??[.356,bed])])){
    add(key,patch(3,1,(u,v)=>{
      const dr=r0+(r1-r0)*v
      return [...point(.5+(2*u-1)*half,dr,z0+(z1-z0)*v),u*.162,dr]
    }),m.flags)
  }
  if(!far)for(const s of sides){
    add(key,patch(1,1,(u,v)=>{
      const r=-.036+.392*v
      return [...point(.5+s*half,r,bed+.04+u*(.053+.008*v)),u*.061,r]
    },s===1),m.flags)
  }
}

function piersAndSpandrels(root,m,far){
  for(const [a,b] of piers){
    const n=(a+b)/2,w=b-a
    box(root,m.brick,[n,head/2,(bottom+bed)/2],[w,head,bed-bottom],0,{u:a+1.5})
    for(const [h,y] of [[.361,.1805],[.083,spring-.0415]]){
      const cx=Math.sign(n)*(Math.abs(n)>6?Math.abs(n)-.0202:Math.abs(n))
      const width=w+(Math.abs(n)>6?.0404:.0808)
      box(root,m.stone,[cx,y,-.031],[width,h,.63],far?0:.006)
    }
    if(far)continue
    box(root,m.arch,[n,.389,-.031],[w,.056,.565])
    box(root,m.arch,[n,1.916,-.031],[w,.118,.564])
    for(const y of [.418,.498,1.826])box(root,m.arch,[n,y,.229],[w,.038,.033])
    box(root,m.stone,[n,1.988,-.031],[w+.00,.033,.607],.002)
  }
  for(const current of bays)arch(root,m,current,far)
  const lintel=group(root,'Drip course')
  box(lintel,m.stone,[0,4.035,.244],[15,.119,.062],far?0:.003)
  if(!far){
    box(lintel,m.arch,[0,3.953,.269],[15,.038,.086])
    box(lintel,m.stone,[0,4.102,.251],[15,.034,.077],.002)
  }
  fascia(root,m,far)
  if(!far)plates(root,m)
}

function seatSills(root,m,far){
  for(const s of sides){
    const x=4.802*s
    const window=group(root,'Daylight seat',[x,0,0])
    box(window,m.brick,[0,.186,-.052],[3.71,.372,.517],0,{u:x-.355})
    box(window,m.stone,[0,.410,-.073],[3.70,.076,.739],far?0:.005)
    // The lip is a loose timber lining. Open gaps at each end drain to the sill.
    if(!far)for(let j=0;j<3;j++)box(window,m.fumed,[0,.4535,-.327+j*.103],
      [2.145,.011,.101],.002,{swap:'x',u:j*.13,v:.272*j})
    const outer=s>0?1:-1
    for(const d of [1.155,1.425,1.695]){
      const fin=group(window,'Limestone baffle',[d*outer,0,-.024],s*.286)
      box(fin,m.stone,[0,1.205,0],[.083,1.514,.474],far?0:.004,{u:d*.73,v:-.857*d})
      if(!far){
        box(fin,m.iron,[0,1.972,0],[.097,.020,.486])
        box(fin,m.iron,[0,.458,0],[.098,.020,.489])
      }
    }
    box(window,m.iron,[1.424*outer,2.011,-.038],[.914,.058,.549])
    if(!far){
      box(window,m.brass,[1.424*outer,2.012,.24],[.906,.009,.006])
      for(const i of sides){
        const x=i*1.831
        box(window,m.iron,[x,1.248,.175],[.047,1.602,.074])
        box(window,m.iron,[x,1.248,-.266],[.047,1.602,.074])
      }
    }
  }
}

function floor(root,m,far){
  const f=group(root,'Reading room floor')
  const strip=(mat,x0,x1,z0,z1)=>{
    const q=quad(f,mat,[(x0+x1)/2,0,(z0+z1)/2],[x1-x0,z1-z0],flat,true)
    const uv=q.geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,x0+uv.getX(i)+.612,uv.getY(i)-z1+.828)
    return q
  }
  if(far){strip(m.flags,-7.5,7.5,-10,.337);return}
  // Flat inlays replace strips of paving. Adjacent faces share a level.
  strip(m.flags,-7.5,7.5,-1.009,.337)
  strip(m.flags,-7.5,7.5,-10,-6.623)
  strip(m.flags,-1.862,1.862,-6.623,-1.009)
  for(const s of sides){
    const panel=(mat,a,b,z0,z1)=>strip(mat,s>0?a:-b,s>0?b:-a,z0,z1)
    panel(m.iron,1.862,1.931,-6.623,-1.009)
    panel(m.brass,1.931,1.942,-6.623,-1.009)
    panel(m.iron,1.942,2.032,-6.623,-1.009)
    panel(m.flags,6.513,7.5,-6.623,-1.009)
    panel(m.iron,6.43,6.513,-6.623,-1.009)
    panel(m.iron,2.032,6.43,-6.623,-6.519)
    panel(m.iron,2.032,6.43,-1.113,-1.009)
    // The board texture runs up the grain. Break the joints at different spans.
    const start=2.032,pitch=(6.43-start)/23,rand=rng(s>0?192:504)
    for(let k=0;k<23;k++){
      const x=start+k*pitch
      let a=-6.519
      while(a< -1.113){
        let b=Math.min(-1.113,a+rand(.927,1.673))
        if(b> -1.372)b=-1.113
        const q=panel(m.board,x,x+pitch,a,b)
        const uv=q.geometry.attributes.uv,delta=(k%9)*1.7/9,base=rand(0,1.7-(b-a))
        for(let i=0;i<uv.count;i++)uv.setXY(i,delta+(i%2)*1.7/9,base+(i<2?b-a:0))
        a=b
      }
    }
  }
}

function columns(root,m,far){
  const c=group(root,'Original stanchions')
  const z=-5.734
  for(const sign of sides){
    const x=sign*centerline
    const post=group(c,'Cast column',[x,0,z])
    box(post,m.stone,[0,.125,0],[.527,.250,.527],far?0:.006)
    box(post,m.iron,[0,.294,0],[.418,.088,.418],far?0:.004)
    if(far){
      cyl(post,m.iron,[0,1.869,0],.153,3.062,10,.108)
      box(post,m.iron,[0,3.458,0],[.42,.116,.42])
      continue
    }
    turn(post,m.iron,[0,0,0],[
      [.182,.338],[.183,.369],[.161,.397],[.163,.438],[.149,.455],
      [.132,.519],[.113,.526],[.102,2.93],[.118,2.936],[.123,2.969],
      [.141,3.021],[.158,3.093],[.189,3.165],[.201,3.197],[.203,3.223],[.21,3.253]
    ],24)
    for(const [y,rad,h] of [[.443,.166,.016],[.526,.14,.023],[2.941,.126,.013],[3.217,.207,.014]])
      cyl(post,m.brass,[0,y,0],rad,h,24)
    for(let i=0;i<12;i++){
      const a=TAU*i/12
      const blade=group(post,'Rib',[0,0,0],a)
      peg(blade,m.iron,[0,2.954,.117],[0,3.182,.195],.012,5,.026)
      if(i%2===1)cyl(blade,m.brass,[0,3.15,.202],.012,.014,8,.014,[PI/2,0,0])
    }
    box(post,m.iron,[0,3.296,0],[.464,.086,.464],.005)
    box(post,m.iron,[0,3.428,0],[.336,.178,.352])
    for(const a of sides)for(const b of sides){
      cyl(post,m.brass,[a*.167,.353,b*.167],.016,.03,6)
      cyl(post,m.charcoal,[a*.192,3.245,b*.192],.019,.024,6)
    }
  }
  // One deep beam spans across the hall. The longitudinal girders sit in pockets.
  box(c,m.iron,[0,3.639,z],[14.387,.251,.155])
  for(const x of [-centerline,centerline])box(c,m.iron,[x,3.651,-4.991],[.132,.275,9.542])
  if(far)return
  for(const side of sides){
    const y=3.64+side*.117
    box(c,m.iron,[0,y,z],[14.387,.038,.292])
    box(c,m.brass,[0,y,z+.149],[14.35,.005,.004])
    for(const s of sides)box(c,m.iron,[s*centerline,y,-4.991],[.246,.04,9.542])
  }
  for(const s of sides){
    for(const opposite of sides){
      const x=s*centerline
      const brace=group(c,'Knee brace',[x,0,z],opposite<0?PI:0)
      // A spandrel takes the bearing down to the shoulder of the casting.
      const corn=(u,d)=>[.122+.777*u,3.262+.278*Math.sqrt(1-(u-1)**2)+d]
      add(brace,patch(14,1,(u,v)=>[...corn(u,v*.046),.072]),m.iron)
      add(brace,patch(14,1,(u,v)=>[...corn(u,v*.046),-.072],true),m.iron)
      add(brace,patch(14,1,(u,v)=>[...corn(u,0),-.072+.144*v]),m.iron)
      for(const d of [.27,.39,.51,.63]){
        const [a,b]=corn(d,.025)
        peg(brace,m.iron,[a,b,0],[a,3.531,0],.012,6)
      }
    }
  }
}

function vaults(root,m){
  const arch=group(root,'Limewash')
  const xs=[-wall,-centerline,centerline,wall]
  for(let i=0;i<3;i++){
    const width=xs[i+1]-xs[i]
    // Each strip has its own light chart to retain lamp falloff. The endpoint
    // normals follow the analytic vault so the specular lobe crosses each seam.
    const height=u=>3.698+.386*(1-(2*u-1)**2)
    const angle=u=>Math.atan((1-2*u)*1.544/width)
    const steps=24
    for(let k=0;k<steps;k++){
      const a=k/steps,b=(k+1)/steps,w=width/steps
      const x=xs[i]+(a+b)*width*.5
      const y=(height(a)+height(b))*.5
      const slant=Math.atan2(height(b)-height(a),w)
      const q=quad(arch,m.plaster,[x,y,(rear+bottom)/2],[w/Math.cos(slant),bottom-rear],[PI/2,0,slant,'ZXY'])
      const {normal,uv}=q.geometry.attributes
      for(let j=0;j<4;j++){
        const rad=angle(j%2?b:a)-slant
        normal.setXYZ(j,Math.sin(rad),0,Math.cos(rad))
        uv.setXY(j,xs[i]+(j%2?b:a)*width,uv.getY(j))
      }
    }
    for(const s of sides){
      const xx=xs[i+(s>0?1:0)]-s*.132
      box(arch,m.stone,[xx,3.733,-4.999],[.148,.09,9.383])
      box(arch,m.stone,[xx,3.687,-4.999],[.076,.019,9.383])
    }
  }
}

export function structure(root,m,blocks,far=false){
  const r=group(root,'Quay Works • 5936')
  // Backs and returns are full thickness. The front .337 m includes the apron.
  box(r,m.brick,[0,head/2,-9.844],[15,head,.312],0,{u:1.812})
  box(r,m.stone,[0,(head+4.28)/2,-4.89],[15,4.28-head,10.22])
  for(const s of sides){
    box(r,m.brick,[s*7.344,head/2,(rear+bottom)/2],[.312,head,bottom-rear],0,{u:s*1.374})
    if(far)continue
    const x=s*(wall-.033)
    box(r,m.stone,[x,.158,(rear+bottom)/2],[.066,.316,bottom-rear])
    box(r,m.stone,[x,.347,(rear+bottom)/2],[.103,.062,bottom-rear])
    box(r,m.stone,[x,2.802,(rear+bottom)/2],[.105,.106,bottom-rear])
    box(r,m.arch,[x,2.896,(rear+bottom)/2],[.101,.081,bottom-rear])
    // Outer limits of each wall, including the projecting seat lip.
    blocks.push([s*7.318,-4.985,.364,9.426])
    blocks.push([s*4.747,0,5.506,.83])
  }
  if(!far){
    box(r,m.stone,[0,.186,rear+.042],[14.368,.372,.084])
    box(r,m.stone,[0,2.802,rear+.044],[14.368,.106,.088])
    blocks.push([0,-9.797,15,.406])
    for(const s of sides)blocks.push([s*centerline,-5.734,.527,.527])
    vaults(r,m)
  }
  piersAndSpandrels(r,m,far)
  seatSills(r,m,far)
  columns(r,m,far)
  floor(r,m,far)
}
