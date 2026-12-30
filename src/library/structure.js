import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {add,box,cyl,group,panel,roundShape} from '../base/form.js'

export const LEDGE=.344
export const LOWER=1.580
export const UPPER=2.026

/** Mill a real slot through each drawer. Preserve chart identifiers across the eased edges. */
function front(parent,m,x,w){
  const h=.220,thickness=.021,r=.0016
  const face=roundShape(w-2*r,h-2*r,.004)
  const slot=roundShape(.112,.022,.010)
  const pts=slot.getPoints(5)
  const hole=new T.Path(pts.map(p=>new T.Vector2(p.x,p.y+.061)))
  face.holes=[hole]
  const g=new T.ExtrudeGeometry(face,{
    depth:thickness-2*r,curveSegments:4,bevelSize:r,bevelThickness:r,bevelSegments:2
  })
  g.translate(0,0,-.5*thickness+r)
  g.clearGroups()
  const {position,normal,uv}=g.attributes
  const ids=new Uint8Array(position.count)
  for(let i=0;i<position.count;i++){
    const z=normal.getZ(i)
    ids[i]=z>.995?4:z<-.995?5:0
    // Keep the figured veneer continuous through all three cuts. The small
    // transverse slope carries the grain onto the inside of the slot.
    const depth=.5*thickness-position.getZ(i)
    uv.setXY(i,.32-position.getY(i)+.10*depth,x+position.getX(i)+.43+.35*depth)
  }
  g.setAttribute('chartFace',new T.BufferAttribute(ids,1))
  const indexed=mergeVertices(g,1e-6)
  indexed.userData.lmBox=[w,h,thickness]
  add(parent,indexed,m.pull,[x,.19,.651],null,'Through pull')
  panel(parent,m.oil,[x,.251,.623],[.140,.041,.004],.014,.0007)
  box(parent,m.champagne,[x,.259,.638],[.088,.0025,.009],.001)
}

export function banquette(parent,m){
  const b=group(parent,'Built-in seat')
  // The trim behind is 28 mm thick. Recess the rear edge above the existing skirt.
  box(b,m.dark,[0,.03,.324],[2.469,.06,.566],.0015,{swap:'x',v:.229})
  box(b,m.fumed,[0,.061,.352],[2.577,.021,.636],.002,{swap:'x',u:.53})
  box(b,m.dark,[0,.189,.326],[2.506,.235,.575],.0015)
  for(const side of [-1,1]){
    box(b,m.oak,[side*1.268,.189,.35],[.027,.235,.63],.003,{u:.16+side*.073})
    box(b,m.fumed,[side*1.257,.312,.35],[.048,.011,.63],.001)
  }
  for(let i=0;i<3;i++){
    front(b,m,(i-1)*.835,.831)
  }
  box(b,m.fumed,[0,.312,.341],[2.466,.011,.607],.001,{swap:'x'})
  box(b,m.oak,[0,.33075,.346],[2.590,.0265,.683],.0055,{swap:'x',u:.86,v:.14})
  // A joint separates the rear shoulder rail from the oak back slab.
  box(b,m.dark,[-.175,.558,.010],[2.236,.42,.018],.001)
  box(b,m.oak,[-.175,.556,.032],[2.224,.424,.026],.0028,{u:.11,v:.34,swap:'x'})
  box(b,m.fumed,[-.175,.771,.025],[2.208,.006,.032],.001,{swap:'x'})
  box(b,m.oak,[-.175,.790,.035],[2.233,.032,.058],.004,{swap:'x',v:.22})
  box(b,m.oak,[-1.272,.49,.349],[.036,.292,.607],.0048,{swap:'z',u:.23})
  box(b,m.oak,[-1.272,.648,.349],[.044,.024,.612],.006,{swap:'z',u:.77})
  for(const z of [.083,.609]){
    cyl(b,m.fumed,[-1.29005,.603,z],.005,.0008,16,.005,[0,0,Math.PI/2])
  }
}

export function shelves(parent,m){
  const b=group(parent,'Bracket shelves')
  for(const x of [-1.212,-.41,.425,1.212]){
    // Shallow satin metal strips tensioned to the wall at both ends.
    box(b,m.oil,[x,1.935,.010],[.016,.979,.019],.0022)
    for(const y of [1.466,2.396,1.767]){
      cyl(b,m.champagne,[x,y,.020],.005,.002,16,.005,[Math.PI/2,0,0])
      box(b,m.oil,[x,y,.0212],[.006,.0008,.0005],0,{rot:[0,0,x+.2]})
    }
    for(const top of [LOWER,UPPER]){
      const y=top-.027
      box(b,m.oil,[x,y-.025,.024],[.021,.05,.019],.002)
      box(b,m.oil,[x,y-.005,.144],[.019,.01,.234],.002)
      box(b,m.champagne,[x,y-.004,.267],[.0195,.008,.013],.0012)
      // Tapered web transfers load to the channel below.
      const shape=new T.Shape()
      shape.moveTo(.022,y-.047)
      shape.lineTo(.024,y-.0095)
      shape.lineTo(.176,y-.0095)
      shape.lineTo(.042,y-.041)
      shape.closePath()
      const web=new T.ExtrudeGeometry(shape,{depth:.006,bevelEnabled:false})
      web.translate(0,0,-.003)
      web.rotateY(-Math.PI/2)
      add(b,web,m.oil,[x,0,0])
    }
  }
  for(const h of [LOWER,UPPER]){
    box(b,m.oak,[0,h-.0135,.161],[2.528,.027,.278],.0032,{swap:'x',v:.432,u:h*.88})
    // A narrow strip of darker end-grain caps each shelf.
    for(const side of [-1,1]){
      box(b,m.fumed,[side*1.2665,h-.0135,.161],[.005,.026,.275],.0011,{swap:'z',u:.6})
    }
  }
}
