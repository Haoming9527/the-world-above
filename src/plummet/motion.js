import * as T from 'three'
import {smooth} from '../base/space.js'
import {Forge,machine,tau} from './forge.js'
import {flight,mechanism} from './dynamics.js'
import {regulator} from './clock.js'
import {BALL,CYCLE} from './measure.js'
import {chime,strike,gear,orb,slide,carriage,wheel,cradle,mallet} from './hoist.js'
import {consoleFrame,faceTilt,pivot,dialXY,arm,second,trigger,green} from './regulator.js'
import {movingWeights,travelling} from './surfaces.js'

// A local ray test for the moving sphere avoids refreshing the entire
// district shadow map every animation frame. Penumbra follows the apparent
// angular radius of the illuminant. Near contact also attenuates sky fill.
export function sphereShade(group,centre,exclude){
  const seen=new Set()
  group.traverse(o=>{
    const m=o.material
    if(!m||seen.has(m)||m.transparent||o.parent===exclude||!m.userData.transport)return
    seen.add(m)
    const before=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-minute-1'
    m.onBeforeCompile=(s,r)=>{
      before.call(m,s,r)
      s.uniforms.uFallingMinute=centre
      s.fragmentShader='uniform vec3 uFallingMinute;\n'+s.fragmentShader.replace(
        'float available=shadowVisibility(place,wNor);',`
        float available=shadowVisibility(place,wNor);
        vec3 deltaBall=uFallingMinute-place;
        float alongBall=dot(deltaBall,uLocalKey);
        float penumbra=.002+.004625*max(.0,alongBall);
        float crossBall=length(deltaBall-uLocalKey*alongBall);
        available*=mix(1.,smoothstep(.155-penumbra,.155+penumbra,crossBall),step(0.,alongBall));
        float distanceBall=max(.155,length(deltaBall));
        reflectedLight.indirectDiffuse*=1.-.86*max(.0,dot(deltaBall,wNor)/distanceBall)
          *min(1.,.024025/(distanceBall*distanceBall));
        `)
    }
  })
}
function warningLights(x,holder){
  const lens=new T.SphereGeometry(1,12,7)
  const mat=new T.MeshStandardMaterial({color:0x297856,metalness:.17,roughness:.27,
    emissive:0x5bdc82,emissiveIntensity:1.6,vertexColors:false})
  const greenEye=new T.Mesh(lens,mat)
  greenEye.name='Minute • Call lamp'
  greenEye.position.set(...green)
  greenEye.position.z-=.005
  greenEye.scale.set(.021,.021,.009)
  holder.add(greenEye)
  const lamps=new T.InstancedMesh(lens,mat,3)
  const v=new T.Matrix4()
  lamps.name='Minute • Crown lights'
  for(let i=0;i<3;i++){
    lamps.setMatrixAt(i,v.makeScale(.056,.032,.021).setPosition(-.338*i+.336,16.746,-.996))
  }
  x.add(lamps)
  function update(t,clock){
    const warning=clock.warning
    const ready=clock.available
    const pulse=warning?.54-.46*Math.cos((t+CYCLE.arm)*tau/CYCLE.arm*3):0
    mat.color.setHex(ready?0x41836b:warning?0xec9035:0x765040)
    mat.emissive.setHex(ready?0x68dca1:0xff8944)
    mat.emissiveIntensity=ready?1.81:warning?.83+5*pulse:.108
  }
  return update
}

export function animate(k,frames){
  const {app,out}=k
  const key=machine.point(0,BALL.h,0),foot=machine.point(flight.hit.x,flight.hit.y,0)
  const centre={value:key.clone()}
  const clock=regulator(
    ()=>app.sound?.play('plummet-release',key),
    ()=>app.sound?.play('plummet-strike',foot))
  const root=machine.align(new T.Group()),dial=consoleFrame.align(new T.Group())
  root.name='Minute • Mechanics'
  dial.name='Minute • Operator'
  dial.rotateX(faceTilt)
  out.add(root,dial)
  const lights=warningLights(root,dial)
  const fixed=movingWeights(frames),mass=movingWeights(frames),rails=movingWeights(frames),lever=movingWeights(frames,'switch')
  const parts=[],maps=new Map()
  function component(label,fn,weights,range=67,parent=root){
    const b=new Forge(app,k.p,'moving')
    fn(b)
    b.emit()
    const group=b.out
    group.name='Minute • '+label
    if(!maps.has(weights))maps.set(weights,new Map())
    const materials=maps.get(weights)
    let n=0
    for(const {mesh} of b.parts){
      const m=mesh.material
      if(!materials.has(m))materials.set(m,travelling(m,weights.u))
      mesh.material=materials.get(m)
      n+=mesh.geometry.index.count/3
    }
    parts.push({group,range,n,draws:b.parts.length})
    parent.add(group)
    return group
  }
  const ball=component('Falling sphere',orb,mass,176)
  const drive=component('Power head',carriage,rails,112)
  const teeth=component('Pinion',wheel,rails,40)
  const grip=component('Magnetic pickup',slide,rails,112)
  const sock=component('Hydraulic arrestor',cradle,fixed)
  const hammer=component('Maple striker',mallet,fixed,38)
  const hand=component('Regulator',second,lever,46,dial)
  const handle=component('Pull lever',arm,lever,57,dial)
  sock.rotation.z=flight.hit.tilt
  handle.position.set(...pivot)
  hand.position.set(...dialXY,-.063)
  const state={}
  let manual=0
  app.actions.add({
    id:'plummet-lever',point:trigger,radius:.903,reach:1.958,fixed:true,
    enabled:user=>clock.available&&user.p.z<103.61,
    sound:'switch',volume:.55,label:'Release the sphere',
    use(){manual=clock.time;return clock.call()}
  })

  function update(d,dt,scale,stats){
    clock.advance(dt)
    root.visible=d<176*scale
    dial.visible=d<57*scale
    if(!root.visible)return
    const t=clock.time
    for(const part of parts){
      part.group.visible=d<part.range*scale
      if(!part.group.visible)continue
      stats.draws+=part.draws
      stats.triangles+=part.n
    }
    stats.draws+=dial.visible?2:1
    stats.triangles+=dial.visible?576:432
    mechanism(t,state)
    const {x,y,rail,magnetX,magnetY,saddleX,saddleY,hammerGap}=state
    ball.position.set(x,y,0)
    machine.point(x,y,0,centre.value)
    mass.at(y)
    rails.at(rail)
    drive.position.y=rail
    teeth.position.set(gear.x,rail,gear.z)
    teeth.rotation.z=(rail-gear.y)/gear.r
    grip.position.set(magnetX,magnetY,0)
    sock.position.set(saddleX,saddleY,0)
    hammer.position.set(strike[0]+hammerGap,strike[1],strike[2])
    lights(t,clock)
    // During a manually requested drop the escapement advances to zero.
    // The short spring return completes before the sphere detaches.
    const dtArm=t+CYCLE.arm
    const rem=t<0?manual+(CYCLE.period-manual)*smooth(0,CYCLE.arm,dtArm):t
    hand.rotation.z=rem*tau/CYCLE.period
    handle.rotation.x=t<0?-1.047*(smooth(0,.213,dtArm)-smooth(.28,.691,dtArm)):0
  }
  return {clock,update,centre,ball,state}
}
