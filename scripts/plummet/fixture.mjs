import * as T from 'three'
import {construct} from '../../src/plummet/index.js'
import {createSurfaces} from '../../src/surfaces/index.js'
import {createFieldSurfaces} from '../../src/fieldmats/index.js'
import {Barriers} from '../../src/controls/physics.js'
import {decks} from '../../src/quay/plinth.js'
export function assemble(compact=false){
  const loader={load:url=>Object.assign(new T.Texture(),{name:url})}
  const actions=new Map()
  const app={depot:{compact,loader,surface:createSurfaces(loader,{compact}),field:createFieldSurfaces(loader,{compact})},
    barriers:new Barriers(),world:{places:[]},actions:{add:a=>actions.set(a.id,a)}}
  app.ward={access:decks(app)}
  const kit=construct(app)
  return {app,kit,actions}
}
if(process.argv[1]?.endsWith('fixture.mjs')){
  for(let i=0;i<2;i++){
    const t=performance.now(),{kit,app}=assemble(!!i)
    let verts=0,tris=0,far=0
    const groups=kit.parts.map(({mesh,near,far:low})=>{
      const n=mesh.geometry.attributes.position.count
      verts+=n
      tris+=near.count/3
      far+=(low?.count||0)/3
      return {name:mesh.name,verts:n,near:near.count/3,far:(low?.count||0)/3}
    })
    if(i===0)console.table(groups)
    console.log({verts,tris,far,ms:performance.now()-t,barriers:app.barriers.items.length,
      plants:kit.beds.length,visitors:kit.visitors.length})
  }
}
