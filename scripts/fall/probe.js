import * as T from 'three'
import {toXYZ,toSHZ,upAt} from '../../src/base/space.js'
import {surfaces} from '../../src/fall/support.js'
import {drifts,assemble,stride} from '../../src/fall/wind.js'

export function investigate(app){
  const {renderer,camera,time,rig,fall,district}=app
  const gl=renderer.getContext()
  function table(){
    const start=performance.now()
    const sites=drifts(district),sur=surfaces(app)
    const rows=[]
    const p=new T.Vector3(),v=new T.Vector3()
    const totals=Array(12).fill(0)
    let size=0
    for(const [j,site]of sites.entries()){
      const data=assemble(site,sur)
      size+=data.byteLength
      const sample=[]
      for(let i=0;i<data.length;i+=stride){
        p.fromArray(data,i+12);toSHZ(p,v)
        const id=data[i+19]
        sample.push([id,+v.x.toFixed(5),+v.y.toFixed(5),+v.z.toFixed(5)])
        totals[id]++
      }
      if(sample.length)rows.push([j,site.path?.title||'grass',site.tree.id,sample])
    }
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {info:{gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),tier:app.settings.tier,dimensions:[innerWidth,innerHeight],touch:navigator.maxTouchPoints>0,indexBytes:fall.stats.indexBytes,sites:sites.length,held:rows.length,totals,size,time:performance.now()-start,compact:app.depot.compact,error:gl.getError()},rows}
  }
  function aim(eye,focus,hour=11.21,fov=58,t=6.23){
    time.choose(hour,0);time.elapsed=t;time.snap=time.meter=true
    rig.set(hour,t)
    camera.fov=Math.max(fov,360/Math.PI*Math.atan(Math.tan(fov*.004*Math.PI)/camera.aspect))
    camera.updateProjectionMatrix()
    toXYZ(...eye,camera.position)
    upAt(eye[0],camera.up)
    camera.lookAt(toXYZ(...focus))
    camera.updateMatrixWorld(true)
  }
  function shot(name){
    const views={
      dinner:[[-100.581,1.708,1.6],[-98.439,.133,.76],17.437,56],
      moon:[[-100.581,1.708,1.6],[-98.439,.133,.76],20.655,56],
      dawn:[[-99.199,.559,.982],[-98.734,.078,.748],6.678,52],
      warm:[[-99.199,.559,.982],[-98.734,.078,.748],8.298,52],
      flower:[[-99.199,.559,.982],[-98.734,.078,.748],11.72,52],
      slope:[[-134.831,.231,97.381],[-135.334,.096,97.281],8.81,44],
      walkpine:[[-134.514,1.707,99.435],[-135.713,.354,96.05],8.11,59],
      mitre:[[-77.542,.363,103.705],[-77.028,.059,104.062],11.231,45],
      survey:[[-111.548,.342,118.735],[-112.006,.059,118.882],11.267,44],
      gutter:[[-100.617,1.701,1.688],[-98.738,.081,.745],10.51,54],
      pollen:[[-99.125,.477,.972],[-98.715,.081,.749],10.347,55],
      seed:[[-17.993,.382,143.519],[-18.361,.057,143.206],10.983,52],
      strip:[[-135.023,.176,97.394],[-135.293,.116,97.28],9.19,37],
      walk2:[[-134.743,1.711,98.204],[-135.241,.052,97.147],9.91,57],
      clock:[[-134.478,.419,97.332],[-135.367,.121,97.298],14.89,47],
      close:[[-135.187,.169,97.439],[-135.344,.095,97.286],11.28,52],
      pear:[[-101.849,1.713,2.095],[-98.72,.13,.759],11.7,63],
      elm:[[-99.18,.56,.987],[-98.738,.072,.731],11.7,51],
      bloom:[[-19.039,.248,143.434],[-18.93,.058,143.56],10.95,47],
      corolla:[[87.19,.233,-80.659],[87.126,.08,-80.518],11.8,44],
      eves:[[-134.972,.331,97.131],[-135.347,.102,97.251],8.17,53],
      palm:[[50.201,.164,136.374],[50.072,.084,136.494],9.21,47],
      wing:[[-99.105,.149,.839],[-98.99,.082,.717],11.37,41],
      cone:[[-134.972,.331,97.131],[-135.347,.102,97.251],10.53,53],
      cone2:[[-117.698,.216,113.243],[-117.945,.092,113.422],11.157,47],
      need:[[-132.91,.435,82.689],[-132.683,.06,82.923],10.92,56],
      leaf:[[36.986,.263,129.638],[36.746,.068,129.853],10.67,47],
      slot:[[-116.791,.358,13.199],[-116.54,.065,12.831],10.52,48],
      catchment:[[-116.927,.569,48.239],[-116.561,.078,48.557],11.639,57],
      willow:[[160.871,.231,125.654],[160.604,.063,125.812],11.8,51],
      twig:[[57.105,.371,136.197],[56.938,.059,136.458],11.91,54],
      trail:[[-120.801,1.716,112.666],[-117.91,.124,113.424],10.52,59],
      edge:[[-133.657,1.69,95.016],[-135.35,.13,97.273],9.97,61],
      pine:[[-133.7,1.71,76],[-133.39,.1,80],10.62,61],
      walk:[[-117.93,1.71,-39.72],[-113.41,.05,-39.69],10.5,62]
    }
    const base=name.endsWith('-base')
    aim(...views[name.replace(/-base$/,'')])
    fall.group.visible=true
    app.draw(0);app.draw(0)
    if(base){fall.group.visible=false;app.draw(0)}
    return {...fall.stats,error:gl.getError()}
  }
  return {table,aim,shot}
}
