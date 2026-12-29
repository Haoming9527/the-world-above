// Diagnostic for the isolated WebGL test only. Record immutable allocations,
// then identify them through the texture handles used by the room's meshes.
// Clones and shared metalness/roughness maps count once per GPU allocation.
export function allocationMeter(renderer){
  const gl=renderer.getContext()
  const storage=gl.texStorage2D
  const objects=new WeakMap()
  gl.texStorage2D=function(target,levels,format,w,h){
    storage.call(gl,target,levels,format,w,h)
    if(target!==gl.TEXTURE_2D)return
    const key=gl.getParameter(gl.TEXTURE_BINDING_2D)
    // WebIDL converts Three.js's log2 value to integer GLsizei.
    objects.set(key,{levels:Math.trunc(levels),format,w,h})
  }
  return function measure(roots,room){
    const seen=new Map()
    for(const root of roots){
      root.traverse(part=>{
        const m=part.material
        if(!m)return
        for(const [channel,t] of Object.entries(m)){
          if(!t?.isTexture)continue
          const url=t.image?.src||''
          const embedded=room==='kitchen'&&m.name==='Asian pear'
          if(!embedded&&!url.includes('/'+room+'/'))continue
          renderer.initTexture(t)
          const handle=renderer.properties.get(t).__webglTexture
          if(seen.has(handle))continue
          const alloc=objects.get(handle)
          if(!alloc)throw Error('No allocation for '+url)
          if(![gl.SRGB8_ALPHA8,gl.RGBA8].includes(alloc.format))throw Error('Unexpected GL format '+alloc.format)
          let bytes=0
          for(let i=0;i<alloc.levels;i++){
            bytes+=4*Math.max(1,alloc.w>>i)*Math.max(1,alloc.h>>i)
          }
          seen.set(handle,{name:embedded?'pear-'+channel:url.split('/').pop(),...alloc,bytes})
        }
      })
    }
    gl.texStorage2D=storage
    const textures=Array.from(seen.values())
    return {textures,bytes:textures.reduce((n,x)=>n+x.bytes,0)}
  }
}
