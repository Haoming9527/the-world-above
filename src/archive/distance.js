import * as T from 'three'
import {box,cyl,group,material,ring,turn} from '../base/form.js'
import {batchRoom} from '../light/batch.js'
import {PI,inkUV,sides,print,tint} from './craft.js'
import {structure} from './structure.js'
import {tables,seats} from './desks.js'

// A low frequency estimate of illumination in the open bays. A local
// position, the existing lamp dimmer and a few broad pools replace a second
// transport atlas. The colour and roughness still sample the actual masonry.
function dimmer(mat,red,green,blue,day,kind){
  mat.userData.lantern=day
  mat.emissive.setRGB(red,green,blue)
  mat.emissiveIntensity=1
  mat.customProgramCacheKey=()=>'quay-bays-02-'+kind
  mat.onBeforeCompile=program=>{
    program.vertexShader='varying vec3 gaugeLocal;\n'+program.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ngaugeLocal=position;')
    program.fragmentShader='varying vec3 gaugeLocal;\n'+program.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float deep=smoothstep(.18,2.18,-gaugeLocal.z);
        float rear=smoothstep(5.,8.35,-gaugeLocal.z);
        float height=smoothstep(.26,2.,gaugeLocal.y);
        float band=1.-smoothstep(2.,3.9,gaugeLocal.y);
        float nearLight=1.-smoothstep(.32,1.8,abs(abs(gaugeLocal.x)-4.57));
        float spill=deep*(.237+.46*height+.33*rear*band+nearLight*.187);
        ${kind==='metal'?`
        float flags=1.-smoothstep(.0,.15,gaugeLocal.y);
        float jamb=step(5.83,abs(gaugeLocal.x))*(1.-smoothstep(.07,.27,gaugeLocal.z));
        spill+=.082*jamb+flags*smoothstep(.0,.4,-gaugeLocal.z)*.183;
        `:''}
        totalEmissiveRadiance*=diffuseColor.rgb*spill;
      `)
  }
}

export function streetModel(m){
  const far=group(null,'From the canal')
  structure(far,m,null,true)
  // At 52 m the whole facade occupies about 300 pixels. Keep the masses and
  // the colour break behind each opening. The far model has no light atlas.
  const plain=material(0xffffff,.77,.02,{name:'Stone and fittings',vertexColors:true})
  dimmer(plain,.391,.245,.127,.124,'metal')
  const masonry=m.brick.clone()
  masonry.vertexColors=true
  dimmer(masonry,.618,.292,.071,.071,'brick')
  const painted=m.paper.clone()
  painted.vertexColors=true
  dimmer(painted,.386,.343,.228,.185,'paper')
  far.updateMatrixWorld(true)
  const pos=new T.Vector3(),normal=new T.Vector3()
  far.traverse(o=>{
    if(!o.isMesh)return
    const source=o.material
    const brick=source===m.brick||source===m.arch
    const shade=new T.Color().fromArray(source.userData.albedo||source.color.toArray())
    const {normal:n}=o.geometry.attributes
    if(source===m.paper){
      o.material=painted
      tint(o,0xd5d4c8)
      return
    }
    if(brick)shade.setRGB(1,1,1)
    o.material=brick?masonry:plain
    tint(o,(i,p)=>{
      pos.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
      normal.fromBufferAttribute(n,i).transformDirection(o.matrixWorld)
      const inward=(Math.abs(pos.x)>7&&normal.x*Math.sign(pos.x)<-.55)||(pos.z< -9&&normal.z>.59)
      const floor=normal.y>.88&&pos.y<.04
      const damp=normal.y<-.25||pos.z<-.35||inward
      const fin=Math.abs(pos.x)>5.677&&pos.z<.261&&pos.z>-.30
      const gain=floor?(pos.z>0?.419:.147):damp?(brick?.181:.243):brick?.776:fin?.341:.519
      return shade.clone().multiplyScalar(gain)
    })
  })
  function mass(x,y,z,w,h,d,clr){
    return tint(box(far,plain,[x,y,z],[w,h,d]),clr)
  }
  function face(id,x,y,z,w,h,crop=false){
    const art=print(far,{paper:painted,compact:m.compact},id,[x,y,z],[w,h])
    tint(art,id==='rain0'&&!crop?0xffe6c6:(i,p)=>
      new T.Color(0xb1946a).multiplyScalar(.494+(.5+p.getY(i)/h)*.84))
    if(crop){
      const a=art.geometry.attributes.uv
      for(let i=0;i<a.count;i++)a.setXY(i,...inkUV(id,(25+407*(i%2))/1012,(60+349*(i<2?1:0))/486,m.compact))
    }
  }
  // These small shapes are particularly conspicuous against the street side.
  mass(2.4935,1.383,.231,.531,.711,.048,0x405949)
  mass(-2.4935,1.081,.231,.539,.261,.044,0x9c795d)
  tint(cyl(far,plain,[-2.4935,1.484,.227],.197,.028,15,.20,[PI/2,0,0]),0x435247)
  mass(0,2.802,-9.638,14.368,.105,.08,0x685a44)
  mass(0,.183,-9.636,14.34,.366,.088,0x815e38)
  mass(0,1.95,-9.156,2.594,3.9,1.058,0x3d271f)
  tint(cyl(far,plain,[0,2.946,-8.458],.466,.334,16,.466,[PI/2,0,0]),0x986d3f)
  mass(0,2.29,-8.349,2.344,.243,.336,0x96724a)
  mass(0,.419,-8.051,2.454,.838,1.253,0x392315)
  mass(0,1.429,-8.099,2.441,1.24,1.146,0x11221b)
  mass(-1.793,1.463,-7.77,.708,.912,.076,0x9b7e5b)
  for(const s of sides){
    mass(-1.793+.257*s,.606,-7.79,.038,1.16,.04,0x131b16)
    mass(-.188,1.423+.361*s,-7.478,1.493,.035,.035,0xb3996f)
    mass(-.188+.723*s,1.423,-7.478,.035,.71,.035,0xb3996f)
    for(let i=0;i<2;i++)mass(.838*s,.313+.203*i,-7.409,.235,.031,.034,0xab905a)
  }
  tint(ring(far,plain,[.885,1.103,-7.416],.173,.014,[0,0,0],13),0xb89159)
  face('rain0',-.188,1.423,-7.471,1.407,.67)
  face('works',-4.317,1.824,-9.604,3.079,1.558)
  for(let k=0;k<4;k++){
    const x=4.318+(k-1.5)*.831
    mass(x,1.823,-9.595,.709,1.085,.051,0xa98966)
    face('rain'+k,x,1.876,-9.515,.596,.511,true)
  }
  for(const s of sides){
    for(const u of [1.155,1.425,1.695]){
      mass((4.802+u)*s,1.966,-.024,.155,.048,.469,0x20332e)
    }
    for(const t of sides)mass(s*4.802+t*1.819,1.235,.221,.058,1.615,.069,0x29473e)
    mass(s*4.318,.459,-9.289,3.678,.913,.616,0x45302b)
    for(const z of [-3.124,-6.936])mass(s*6.88,1.0875,z,.375,2.175,2.471,0x554234)
  }
  for(const [x,z,w,d] of tables){
    mass(x,.74,z,w,.062,d,0x987556)
    for(const s of sides)for(const t of sides)mass(x+s*(w/2-.173),.36,z+t*(d/2-.171),.103,.72,.096,0x442e1d)
  }
  for(const [x,z,h] of [[-5.182,-3.707,1.153],[-3.231,-3.707,1.156],[4.217,-3.347,1.25]]){
    mass(x,(h+.77)/2,z,.027,h-.77,.027,0x6f573c)
    tint(cyl(far,plain,[x,h+.066,z],.084,.143,8,.214),0x194937)
    mass(x,h,z,.389,.028,.29,0xb9985b)
  }
  for(const [x,y,z,a] of seats){
    mass(x,.639,z-.225*Math.cos(a),.411,.387,.062,0x36241d)
  }
  for(const [x,z,y,r] of [[-4.576,-3.791,2.807,.218],[4.023,-3.202,2.937,.249],
    [-.703,-6.434,2.891,.254],[4.426,-7.386,3.087,.19],[-5.077,-7.084,2.979,.191]]){
    mass(x,(y+3.88)/2,z,.026,3.91-y,.026,0x272724)
    const lamp=turn(far,m.globe,[x,y,z],[[.001,-.824],[.868,-.451],[1,.023],[.773,.59],[.001,.63]],10)
    lamp.scale.setScalar(r)
    const {uv,position}=lamp.geometry.attributes
    for(let k=0;k<uv.count;k++)uv.setY(k,(position.getY(k)+.824)/1.454)
  }
  mass(4.263,.593,-.224,.594,.26,.178,0x4a3324)
  mass(4.263,.887,-.224,.217,.364,.181,0x3e3021)
  for(const [x,y,z,rad] of [[4.144,1.122,-.214,.241],[4.35,1.245,-.183,.182],[4.541,1.132,-.207,.146]]){
    tint(cyl(far,plain,[x,y,z],rad,.176,7,rad*.621),0x394728)
  }
  batchRoom(far)
  return far
}
