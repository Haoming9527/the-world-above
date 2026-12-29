import {toXYZ,upAt} from '../../src/base/space.js'

const views={
  boat:[[-135,.33,-222],[-53,.74,-334],8.35,58,17],
  sill:[[-77,-.58,-322],[-80,-.84,-329],9.9,58,17],
  stake:[[-51.93,-1.16,-328.37],[-51.96,-2.17,-329.18],11.08,58,17],
  landing:[[-165,1.618,-332.49],[-165.31,-1.65,-331.31],7.33,58,17],
  fenders:[[-175.33,-.81,-322.71],[-165.28,-.74,-331.48],9.08,58,17],
  towpath:[[-158,1.625,-335.41],[-148,.3,-332],16.73,58,17],
  west:[[-355,76,-235],[-325,0,-165],8.94,52],
  high:[[308,113,-140],[172,0,-1],10.58,54],
  east:[[231,16,-111],[181,0,-77],8.62,47],
  island:[[305,133,-239],[0,13,-46],10.61,52],
  settlement:[[-357,11,-212],[-296,-.65,-139],10.42,45],
  bend:[[-337,1.63,-156.6],[-313,-2.13,-156],9.05,57],
  downstream:[[-298,1.51,-139.7],[-274,-2,-141.41],9.25,53],
  water:[[-285,-1.63,-144.8],[-278,-2.16,-141.41],9.25,53],
  bridge:[[191,2.84,29],[208,-1.55,53.7],10.28,61],
  reed:[[201.43,1.57,113],[214.5,-2.13,124.86],13.14,52],
  quay:[[109,3.7,-137],[155,-.56,-120],10.3,43],
  close:[[198.7,-.01,7.4],[199.52,-2.33,8.6],11.16,54],
  sunrise:[[-285,-1.63,-144.8],[-278,-2.16,-141.41],6.418,53],
  sunset:[[-285,-1.63,-144.8],[-278,-2.16,-141.41],17.71,53],
  night:[[-285,-1.63,-144.8],[-278,-2.16,-141.41],21.69,53],
  detail:[[-284.4,-1.86,-144.48],[-283.445,-2.27,-143.48],11.72,51],
  westward:[[-255,1.54,-130.1],[-315,-1.98,-151.3],7.29,57],
  dusk:[[-255,1.54,-130.1],[-315,-1.98,-151.3],17.29,57],
  bridgewalk:[[201.392,3.95,39.115],[201.3,-2.135,8.55],10.75,56]
}

export async function sample(app,raster){
  const {renderer,camera,time,rig,land}=app
  const gl=renderer.getContext(),hardware=gl.getExtension('WEBGL_debug_renderer_info')
  const banks=app.riverside
  const info={
    gpu:hardware&&gl.getParameter(hardware.UNMASKED_RENDERER_WEBGL),
    quality:app.settings.tier,viewport:[innerWidth,innerHeight],counts:land.survey.quay.riparian?.counts,
    banks:banks?.stats,compact:app.depot.compact,
    textureWidth:banks?.group.children[0].material.uniforms.uStone.value.image.width,
    raster:raster?(await import('../ways/raster.js')).verify(app):null
  }
  function aim(name){
    const [eye,target,hour,fov,t=6.23]=views[name]
    time.choose(hour,0);time.elapsed=t;time.snap=time.meter=true
    rig.set(hour,t)
    camera.fov=Math.max(fov,360/Math.PI*Math.atan(Math.tan(fov*.004*Math.PI)/camera.aspect))
    camera.updateProjectionMatrix()
    toXYZ(...eye,camera.position)
    upAt(eye[0],camera.up)
    camera.lookAt(toXYZ(...target))
    camera.updateMatrixWorld(true)
    return {height:eye[1]-land.height(eye[0],eye[2])}
  }
  const draw=()=>app.draw(0)
  function capture(name){
    const pose=aim(name)
    draw();draw();draw()
    return {error:gl.getError(),...pose,...banks?.stats}
  }
  const check=async perf=>(await import('./checks.js')).verify({app,banks,aim,draw,perf})
  return {info,capture,check}
}
