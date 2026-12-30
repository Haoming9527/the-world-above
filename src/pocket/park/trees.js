import * as T from 'three'
import {shadows} from './shade.js'
import {assetBytes} from '../../base/transfer.js'
import {rng,placeOnRim} from '../../base/space.js'

function nursery(bytes){
  let offset=0
  function take(Type,count){
    const part=new Type(bytes,offset,count)
    offset+=part.byteLength
    return part
  }
  return Array.from({length:7},()=>{
    const [n,indices]=take(Uint16Array,2)
    const data=take(Int16Array,n*5)
    const pos=new Float32Array(n*3),uv=new Float32Array(n*2)
    for(let i=0;i<n;i++){
      for(let k=0;k<3;k++)pos[3*i+k]=data[5*i+k]/1800
      uv[i*2]=data[5*i+3]/32000
      uv[i*2+1]=data[5*i+4]/32000
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setAttribute('uv',new T.BufferAttribute(uv,2))
    g.setAttribute('normal',new T.BufferAttribute(take(Int8Array,n*3),3,true))
    g.setAttribute('color',new T.BufferAttribute(take(Uint8Array,n*3),3,true))
    g.setIndex(new T.BufferAttribute(take(Uint16Array,indices),1))
    g.computeBoundingSphere()
    return g
  })
}

export async function avenue(app,shade){
  const shadow=shadows(app)
  const shape=nursery(await assetBytes('/pocket/park/avenue.bin'))
  const map=await app.depot.loader.loadAsync('/grove/compact/sprigs.webp')
  map.flipY=false
  map.colorSpace=T.SRGBColorSpace
  const wind={value:0}
  const leaves=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.234})
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.breeze=wind
    shader.uniforms.skyBounce=app.rig.uniforms.uSkylight
    shader.uniforms.directBeam=app.rig.uniforms.uFlux
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      vec3 pt=(instanceMatrix*vec4(position,1.)).xyz;
      float phase=dot(pt.xz,vec2(.28,-.19))+breeze*1.67;
      transformed.xz+=vec2(.006,-.004)*position.y*(sin(phase)+.33*sin(2.13*phase+pt.y));
    `)
    shader.fragmentShader='uniform vec3 skyBounce; uniform vec3 directBeam;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 sprig=texture2D(map,vMapUv);
      if(vMapUv.x>0.) diffuseColor*=sprig;
    `).replace('#include <opaque_fragment>',`
      // Return light from the opposite lining plus direct transmission through
      // thin leaves. Woody tissue receives diffuse sky only.
      vec3 transfer=skyBounce*.61;
      if(vMapUv.x>0.)transfer+=directBeam*vec3(.041,.056,.012);
      outgoingLight+=diffuseColor.rgb*transfer;
      #include <opaque_fragment>
    `)
  }
  const plant=new T.Object3D(),random=rng(527),garden=[]
  function grow(x,z,type,scale){
    const size=[0,16,16,0,7,.93,1.8][type]
    placeOnRim(plant,x,.119,z,random(0,6.28))
    plant.scale.set(scale,scale*random(.88,1.13),scale)
    plant.updateMatrix()
    const color=new T.Color(random(.73,1.18),random(.85,1.15),random(.71,1.03))
    const sphere=shape[type].boundingSphere.clone().applyMatrix4(plant.matrix)
    garden.push({matrix:plant.matrix.clone(),type,color,sphere})
    if(type<=4){
      app.barriers.post(x,z,(type===4?.17:.31)*scale)
      shade(x,z,size*scale*.45,size*scale*.43,.57)
      shadow.tree(x,z,size*plant.scale.y)
      shade(x,z,size*scale*.095,size*scale*.091,.84)
    }else shade(x,z,scale*.84,scale*.75,.4)
  }
  for(let side of [-1,1]){
    for(let z of [-99,-78,-48,19,31,84,141]){
      for(let x=10;x<217;x+=random(8,13)){
        const a=x*side,b=z+random(-3.2,3.2)
        grow(a,b,random()<.28?4:random()<.5?1:2,random(.7,1.14))
        if(z<0&&random()<.7){
          for(let j=0;j<4;j++)grow(a+side*random(1,3),b+random(-1.6,1.6),j===0?6:5,random(.58,1.21))
        }
      }
    }
    // Broken beds of sedge along the path. Leave an opening at each crossing.
    for(let z=-104;z< -34;z+=random(3,5)){
      if(Math.abs(z+65)<4)continue
      for(let j=0;j<5;j++)grow(side*random(3.5,5.6),z+random(-1.7,1.7),j===0?6:5,random(.49,1))
    }
    for(const x of [19,28])for(let z of [-15,-24,-33])grow(side*x,z,z===-24?1:4,.76)
  }
  shadow.finish()
  const sets=shape.map(g=>{
    const set=new T.InstancedMesh(g,leaves,garden.length)
    set.frustumCulled=false
    set.count=0
    set.instanceMatrix.setUsage(T.DynamicDrawUsage)
    app.scene.add(set)
    return set
  })
  const view=new T.Frustum(),matrix=new T.Matrix4()
  return camera=>{
    wind.value=app.time.elapsed
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const set of sets)set.count=0
    for(const {matrix,sphere,type,color} of garden){
      if(!view.intersectsSphere(sphere))continue
      const d=camera.position.distanceTo(sphere.center)
      if(d>(type>4?83:275))continue
      const set=sets[d<24&&type<5?(type===4?3:0):type]
      set.setMatrixAt(set.count,matrix)
      set.setColorAt(set.count++,color)
    }
    for(const set of sets){
      set.visible=set.count>0
      if(set.visible){
        set.instanceMatrix.needsUpdate=true
        set.instanceColor.needsUpdate=true
      }
    }
  }
}
