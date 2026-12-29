import * as T from 'three'
import {add,cyl,group,peg,turn} from '../base/form.js'
import {rng} from '../base/space.js'
import {TAU,dye,patch} from './common.js'
import {leaf} from './harvest.js'
import {deck} from './structure.js'

function blossom(parent,m,p,rand){
  const g=group(parent,'Pear blossom',p,rand(-.9,1.07))
  g.rotation.x=rand(-1.36,.32)
  g.rotation.z=rand(0,TAU)
  g.scale.setScalar(rand(.75,1.02))
  for(let j=0;j<5;j++){
    const a=TAU*j/5+rand(-.06,.052)
    // Petals open from a narrow claw. Their edges turn up toward the light.
    const r=rand(.010,.014)
    const shape=patch(3,4,(u,v)=>{
      const w=(u-.5)*r*.96*(.09+Math.sin(Math.PI*v)**.57)
      const l=r*v
      const z=r*((u-.5)**2*.64+.392*Math.sin(2.54*v)+.115*(j%2))
      return [l*Math.sin(a)+w*Math.cos(a),l*Math.cos(a)-w*Math.sin(a),z]
    })
    add(g,dye(shape,j%3===0?0xefcdba:0xf4eee1),m.pots)
    // A blossom can be seen from the terrace or from the counter.
    const rear=shape.clone()
    const idx=rear.index.array
    for(let k=0;k<idx.length;k+=3){
      const q=idx[k];idx[k]=idx[k+2];idx[k+2]=q
    }
    rear.computeVertexNormals()
    rear.translate(0,0,-.00018)
    add(g,rear,m.pots)
  }
  dye(cyl(g,m.pots,[0,0,.002],.0022,.008,6,.003,[Math.PI/2,0,0]),0xba8045)
}

export function spray(parent,m){
  const rand=rng(807365)
  const b=group(parent,'Flowering pear',[-1.592,deck,.083])
  // Fluted bottle from the potting shed. Five forks share one cut spur.
  const bottle=turn(b,m.glaze,[0,0,0],[
    [.0001,.002],[.045,0],[.057,.009],[.065,.046],[.063,.117],
    [.053,.152],[.026,.184],[.019,.201],[.019,.227],[.022,.230],
    [.022,.236],[.017,.237],[.015,.231],[.015,.201],[.022,.185]
  ],27)
  dye(bottle,(x,y,z)=>{
    const h=y+.014*Math.sin(x*108)+.009*Math.sin(z*183)
    return new T.Color(y<.011?0xb88460:h>.173?0x7a9280:0x3c615b).multiplyScalar(.91+.104*Math.sin(163*y))
  })
  const cut=[0,.007,0],throat=[.003,.241,.001],fork=[-.011,.369,-.026]
  const fork2=[-.078,.456,-.043],crown=[.048,.508,-.038],tip=[.133,.582,.018]
  // Use a local branch group so every node below has a direct parent node.
  const tree=group(b,'Pear spur')
  const line=(a,z,r=.0021,d=.001)=>{
    const length=new T.Vector3(...a).distanceTo(new T.Vector3(...z))
    if(length<.042)return peg(tree,m.fumed,a,z,r,6,d)
    const p=new T.Vector3(...a),q=new T.Vector3(...z)
    const k=p.clone().lerp(q,.518)
    k.x+=.058*length*Math.sin(k.y*47)
    k.z+=.071*length*Math.sin(k.y*129)
    peg(tree,m.fumed,a,k.toArray(),r,7,(r+d)/2)
    peg(tree,m.fumed,k.toArray(),z,(r+d)/2,7,d)
    // Short, swollen nodes carry the newest leaves.
    if(k.y>.255){
      const hh=k.clone()
      hh.x+=.005*Math.cos(146*k.y)
      hh.y+=.004
      hh.z+=.006
      peg(tree,m.dark,k.toArray(),hh.toArray(),r*.95,6,r*.73)
      leaf(tree,m,hh.toArray(),.026+.013*Math.abs(Math.cos(31*k.y)),24.72*k.y)
    }
  }
  line(cut,throat,.006,.005)
  line(throat,fork,.005,.0042)
  line(fork,fork2,.004,.0033)
  line(fork,crown,.0035,.0027)
  line(crown,tip,.0023,.0013)
  const bl=[fork2,[-.127,.541,-.022]],br=[fork2,[-.171,.475,-.009]]
  const tip2=[crown,[.024,.623,-.019]],tip3=[throat,[.112,.369,.067]]
  for(const [a,z] of [bl,br,tip2,tip3]){
    line(a,z,.0026,.0014)
    leaf(tree,m,z,rand(.039,.057),rand(-2.89,2.89))
  }
  for(const p of [bl[1],br[1],tip2[1],tip3[1],tip]){
    const first=new T.Vector3(...p)
    for(let j=0;j<2;j++){
      const end=first.clone().add(new T.Vector3((j-.5)*.028,rand(.010,.031),rand(.001,.022))).toArray()
      line(p,end,.00095,.00065)
      blossom(tree,m,end,rand)
    }
  }
  return b
}
