import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {TAU,smooth,clamp} from '../base/space.js'
import {pi,half,signs,frame,point,H,Z} from './site.js'
import {plate} from './plate.js'
import {table,crate} from './stalls.js'
import {mechanism} from './motion.js'
import {coated} from './paint.js'

const X=-12.574,D=-3.556,axis=.997,back=-.194,board=.992
const angle=1.74533

// A preserved windflower. Its colours are duller than a fresh anemone.
// The petiole has two branches flattened below gummed mounting ribbons.
function specimen(k){
  const p=k.p
  k.frame(.235,board+.002,.027,-.183,()=>{
    const stem=p.paint(0x656239,.874),stem2=p.paint(0x66613e,.841)
    for(const [x0,z0,x1,z1] of [[0,.066,-.009,.021],[-.009,.021,.003,-.016],[.003,-.016,0,-.044],
      [-.009,.021,-.047,.002],[-.009,.021,.035,.008]]){
      k.rod(stem2,[x0,.0011,z0],[x1,.0011,z1],.00107,{seg:6,open:true})
    }
    for(const s of signs){
      k.board(p.paint(0xd2bc8e,.882),s*.001,.00251,s<0?-.017:.051,.027,.00031,.007,{rot:[0,s*.174,0]})
      const a=s*.043,z=s>0?.008:.001
      for(let i=-1;i<2;i++){
        const b=1.065*s+i*.67
        k.grid(stem,3,4,(u,v)=>{
          const d=.026*v,w=.0051*Math.sin(v*3.093+.023)*(2*u-1)
          return [[a+d*Math.sin(b)+w*Math.cos(b),.0013+.00022*v,z-d*Math.cos(b)+w*Math.sin(b)],[0,1,0],[u,v],.61+.25*v]
        })
      }
    }
    for(let i=0;i<8;i++){
      const t=TAU*i/8+.079*Math.sin(i*1.36)
      const m=p.paint(i%2?0x865965:0x96505b,.81)
      k.grid(m,5,5,(u,v)=>{
        const a=(u-.5)*2,r=.002+.0382*v+.0008*Math.sin(u*17)*v
        const w=.0149*Math.pow(Math.sin(.027+v*3.078),.51)*a
        const h=.00192+.00027*i+.00062*a*a+.00011*Math.cos(23*u)*v
        return [[Math.sin(t)*r+Math.cos(t)*w,h,-.044-Math.cos(t)*r+Math.sin(t)*w],
          [0,1,0],[u,v],.49+.532*v+.087*Math.cos(u*34)*v]
      })
    }
    k.spool(p.paint(0x3d2823,.83),0,.00421,-.044,.0094,.003,{seg:17})
    for(let i=0;i<14;i++){
      const a=i*TAU/14
      k.spool(p.paint(0x685029,.74),.0084*Math.sin(a),.00588,-.044+.0084*Math.cos(a),.0012,.0006,{seg:5})
    }
  })
}

export function pressBench(k){
  const p=k.p
  k.frame(X,0,D,0,()=>{
    table(k,0,0,2.224,.989,.882,true)
    crate(k,-.459,.207,.073,-.109)
    crate(k,-.461,.465,.073,-.109)
    crate(k,.572,.207,-.157,.092)
    k.board(p.walnut,0,.916,.02,.887,.068,.439,{swap:true,step:.049})
    k.board(p.aged,0,.963,.02,.865,.026,.426,{swap:true})
    k.board(p.enamel,0,.983,.02,.816,.014,.39)
    k.detail(2,()=>{
      // Sheets of bibulous stock and a cut greyboard surround.
      for(let i=0;i<4;i++)k.board(i%2?p.slat:p.aged,0,.951+i*.0061,.021,.86,.00472,.429)
      k.board(p.paint(0xbaa280,.937),0,.9906,.02,.826,.0012,.394)
      k.board(p.paint(0xe1d6bf,.881),-.145,.99141,.022,.459,.00042,.314)
      plate(k,'letter',-.145,board,.022,.458,.304,{tilt:-half,mat:p.ink,nx:10,ny:8})
      plate(k,'herbarium',.234,board,.019,.276,.256,{tilt:-half,mat:p.ink,nx:6,ny:6})
      specimen(k)
      for(const s of signs){
        k.rod(p.brass,[s*.294-.048,axis,back],[s*.294+.048,axis,back],.0112,{seg:12})
        k.board(p.bell,s*.294,.966,back-.006,.077,.046,.006)
        k.board(p.green,s*.424,.931,.02,.042,.095,.46)
        for(const t of signs){
          k.spool(p.brass,s*.424,.983,.02+t*.16,.0094,.013,{seg:8})
          k.spool(p.iron,s*.424,.989,.02+t*.16,.0032,.005,{seg:7})
        }
      }
      // Family label on a bent brass card stand beside the press.
      k.board(p.bell,-.693,.885,.252,.192,.006,.112)
      k.board(p.pine,-.691,.954,.234,.224,.136,.015,{rot:[-.383,0,0]})
      plate(k,'price9',-.691,.956,.242,.208,.121,{tilt:-.383})
      // Thin tied stack of old records awaiting the press.
      k.frame(.713,.884,-.056,.136,()=>{
        for(let i=0;i<4;i++){
          k.board(p.walnut,0,.008+.054*i,0,.311,.016,.374,{rot:[0,.008*i,0]})
          k.board(i%2?p.slat:p.enamel,.003,.034+.054*i,.003,.301,.038,.357,{rot:[0,.008*i,0]})
        }
        k.board(p.walnut,0,.226,0,.316,.02,.373)
        for(const s of signs){
          k.board(p.aged,s*.09,.238,0,.009,.006,.397)
          for(const t of signs)k.board(p.aged,s*.09,.119,t*.194,.009,.24,.007)
        }
      })
    })
  })
  // The reading lamp is only a few hundred millimetres from the press.
  // Trace a small set of directional samples along its swept volume.
  const b=k.start(p.soot,{level:3})
  k.hingeSamples=b.position.length/3
  for(let i=0;i<3;i++){
    const a=i*angle/2,c=Math.cos(a),s=Math.sin(a)
    for(let u=-1;u<=1;u++)for(let v=0;v<3;v++){
      const r=.018+.191*v,y=axis+.026*c+r*s,z=D+back-.026*s+r*c
      for(const d of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
        k.vertex(X+.401*u,y,z,...d,0,0)
      }
    }
  }
  k.shot('press',X-.049,0,D+.913,X,.98,D+.126)
  k.shot('lid',X-.018,0,D+.91,X,1.288,D-.354)
  k.shot('letter',X-.018,0,D+.794,X,.992,D+.027)
}

// Reconstruct a cosine lobe at the moving surface normal using the six
// measured directions at each sample. Across each of the three angular
// stops the hinge motion blends between two sets of coefficients.
function hingeLight(k,obj){
  const m=obj.material,g=obj.geometry
  const {position:p,normal:n}=g.attributes
  const {archDiffuse:a,archFill:b}=k.parts.find(p=>p.level===3&&p.mesh.material===k.p.soot.mat).mesh.geometry.attributes
  const painted=g.attributes.color
  const rgb=painted?.array||new Float32Array(p.count*3)
  const rough=new Uint8Array(rgb.length)
  for(let j=0;j<p.count;j++){
    if(!painted)m.color.toArray(rgb,3*j)
    rough.set([Math.round(255*m.roughness),Math.round(255*m.metalness),255],3*j)
  }
  if(!painted)g.setAttribute('color',new T.BufferAttribute(rgb,3))
  g.setAttribute('patina',new T.Uint8BufferAttribute(rough,3,true))
  coated(m,obj.name)
  const from=new T.Vector3()
  const poses=[]
  for(let i=0;i<3;i++){
    const diffuse=new Uint8Array(4*p.count),fill=new Uint8Array(diffuse.length)
    const theta=-angle*i/2
    const rot=new T.Matrix4().makeRotationX(theta)
    for(let j=0;j<p.count;j++){
      from.fromBufferAttribute(n,j).applyMatrix4(rot)
      const u=clamp(p.getX(j)/.401+1,0,2),v=clamp((p.getZ(j)-.018)/.191,0,2)
      const first=k.hingeSamples+i*54
      const sum=[0,0,0,0,0,0,0,0]
      for(let x=0;x<3;x++)for(let z=0;z<3;z++){
        const w=(1-Math.abs(u-x))*(1-Math.abs(v-z))
        if(Math.abs(u-x)>=1||Math.abs(v-z)>=1)continue
        for(let j=0;j<3;j++){
          const q=from.getComponent(j)
          if(Math.abs(q)<.001)continue
          const n=4*(first+x*18+z*6+2*j+Number(q<0)),W=w*q*q
          for(let ch=0;ch<4;ch++){
            sum[ch]+=a.array[n+ch]*W
            sum[ch+4]+=b.array[n+ch]*W
          }
        }
      }
      for(let ch=0;ch<4;ch++){
        diffuse[j*4+ch]=Math.round(sum[ch])
        fill[j*4+ch]=Math.round(sum[ch+4])
      }
    }
    poses.push([diffuse,fill])
  }
  const attrs=['archDiffuse','archFill'].map((key,i)=>{
    const attr=new T.Uint8BufferAttribute(poses[0][i],4,true)
    attr.setUsage(T.DynamicDrawUsage)
    g.setAttribute(key,attr)
    return attr
  })
  return function light(t){
    const l=t<.5?0:1,f=t*2-l
    for(let i=0;i<2;i++){
      const src=poses[l][i],dst=poses[l+1][i],attr=attrs[i]
      for(let j=0;j<src.length;j++)attr.array[j]=Math.round(src[j]*(1-f)+dst[j]*f)
      attr.needsUpdate=true
    }
  }
}

export function openPress(k){
  const b=mechanism('Press • brass cleats and bail',.487,.601)
  const gold=0xb79055,antique=0x705635
  for(const s of signs){
    b.add(new T.BoxGeometry(.071,.006,.393),s*.312,.052,.211,gold)
    for(const t of signs){
      b.add(new T.CylinderGeometry(.01,.014,.011,10),s*.312,.057,.219+t*.154,antique)
      b.add(new T.CylinderGeometry(.0049,.0049,.003,7),s*.312,.065,.219+t*.154,gold)
    }
    b.add(new T.BoxGeometry(.082,.033,.021),s*.294,.016,.006,antique)
    b.add(new T.CylinderGeometry(.018,.015,.07,12),s*.084,.076,.314,gold)
    b.add(new T.CylinderGeometry(.024,.024,.021,12),s*.084,.056,.314,antique)
  }
  b.add(new T.CylinderGeometry(.012,.012,.202,16).rotateZ(half),0,.108,.314,gold)
  b.add(new T.CylinderGeometry(.0184,.0184,.13,16).rotateZ(half),0,.108,.314,0x4d3526)
  b.add(new T.BoxGeometry(.096,.041,.009),0,.024,.424,gold)
  const metal=b.done()
  const wood=k.app.depot.surface('oak',{color:0xa3775a})
  const g=new RoundedBoxGeometry(.862,.046,.423,3,.006)
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    uv.setXY(i,v*.42,u*.862)
  }
  g.translate(0,.026,.213)
  const lid=new T.Mesh(g,wood)
  lid.name='Press • oiled oak'
  const woodLight=hingeLight(k,lid),metalLight=hingeLight(k,metal)
  const mount=frame(X,axis,D+back)
  const pivot=mount.align(new T.Group())
  pivot.name='Vela family press'
  const door=new T.Group()
  door.add(lid,metal);pivot.add(door);k.out.add(pivot)
  const handle=new T.Vector3(0,.108,.314)
  const target=point(X-.135,board,D+.018)
  const state={want:0,amount:0}
  const atDesk=user=>Math.abs(user.p.y-H)<.226&&user.p.z>D+Z+.339
  k.app.actions.add({id:'flower-latch',point:()=>door.localToWorld(handle.clone()),radius:.221,
    label:()=>state.want?'Close the flower press':'Open the flower press',
    reach:1.99,sound:'flower-latch',enabled:atDesk,
    use(){
      if(state.amount!==state.want)return false
      state.want=1-state.want
    }})
  k.app.actions.add({id:'flower-letter',point:target,radius:.229,weight:1.22,reach:2.06,
    enabled:user=>state.amount>.961&&atDesk(user),sound:'paper',label:'Read the letter',
    inspect:{eye:point(X-.137,board+.529,D+.171),target,up:new T.Vector3(0,0,-1),
      vertical:35.6,horizontal:47.12,back:'Step back'}})
  k.app.shadows.add(lid,{follow:true})
  function update(d,dt){
    pivot.visible=d<48
    lid.visible=metal.visible=d<48
    if(state.amount===state.want)return
    state.amount=clamp(state.amount+dt*(state.want?1:-1)/.839,0,1)
    const t=smooth(0,1,state.amount)
    door.rotation.x=-angle*t
    woodLight(t);metalLight(t)
    pivot.updateMatrixWorld(true)
    if(state.amount===state.want)k.app.shadows.dirty()
  }
  return {state,pivot,door,update}
}
