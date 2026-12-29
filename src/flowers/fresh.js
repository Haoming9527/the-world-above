import * as T from 'three'
import {rng,Y,TAU} from '../base/space.js'
import {specimen} from './botany.js'
import {coated} from './paint.js'
import {ties} from './ties.js'

const pollen={
  apricot:[0xee7524,0xee6015,0xff9840,0xf89a16],
  crimson:[0x981e27,0xc71529,0xb52938,0xd92837],
  butter:[0xffcc29,0xe5ac17,0xffdc18],
  pink:[0xf08f94,0xd8526d,0xf7a3aa],
  snow:[0xf0ecd7,0xf9f6e9,0xf1eeda],
  lavender:[0xbd80c5,0x8b527e,0xc080bc],
  wine:[0x742044,0xac2744,0xa43144],
  cloud:[0xf7c5bf,0xea9fb8,0xf8d2bf],
  indigo:[0x5347b4,0x4c3993,0x654dbc],
  bay:[0x5f8248,0x708544,0x678652],
  gum:[0x739979,0x79a188,0x668771]
}

export function cut(k,x,y,z,type,colour,count,spread=.164,size=1){
  k.buckets??=[]
  const seq=k.buckets.length
  const f=k.standing(x,y,z)
  const rand=rng(61180000+seq*573)
  const starts=[]
  const hue=pollen[colour]
  const greens=type==='gum'||type==='bay'
  const r=rand(0,TAU),bowX=rand(-.042,.044),bowZ=rand(-.047,.044)
  for(let i=0;i<count;i++){
    const a=i*2.399963+r+rand(-.065,.065)
    const band=Math.sqrt((i+.45)/count)
    const extent=spread*band*rand(.857,1.106)
    const lx=extent*Math.sin(a)*(1+.117*Math.cos(r))+bowX
    const lz=extent*Math.cos(a)*(1-.079*Math.sin(r))+bowZ
    const scale=rand(.853,1.273)*(.68+.32*size)
    const h=rand(.851,1.132)*(1.09-.125*band*band)*size
    const p=new T.Vector3(lx*.323,rand(-.017,.017),lz*.323)
    const tip=new T.Vector3(lx*.677,.431*h,lz*.677)
    const tilt=new T.Quaternion().setFromUnitVectors(Y,tip.clone().normalize())
    // Flower heads on the perimeter turn out toward the aisle. The
    // interiors face several azimuths, as in an upright cut bunch.
    const rY=greens||type==='tulip'?rand(0,TAU):a+rand(-1.44,1.44)
    tilt.multiply(new T.Quaternion().setFromAxisAngle(Y,rY))
    const rot=tilt.premultiply(f.q)
    const m=new T.Matrix4().compose(p.clone().applyMatrix4(f.mat),rot,
      new T.Vector3(scale,tip.length()/.431,scale))
    const rgb=new T.Color(hue[Math.floor(rand()*hue.length)]).multiplyScalar(rand(.82,1.09))
    starts.push({m,rgb})
  }
  // Sampling positions carry no triangles. They reuse the transport
  // stream to interpolate sky and local pendant light across each bunch.
  const b=k.start(k.p.soot,{level:3})
  const first=b.position.length/3
  for(const n of [[0,1,0],[0,.312,.95],[0,.312,-.95]]){
    k.vertex(x,y+size*.461,z,...n,0,0)
  }
  k.buckets.push({type,x,y,z,f,first,starts,centre:f.point(0,.331*size,0)})
}

function tissue(){
  const m=coated(new T.MeshStandardMaterial({side:T.DoubleSide}),'Petals and young leaves')
  const setup=m.onBeforeCompile
  m.customProgramCacheKey=()=> 'swift-petals-9'
  m.onBeforeCompile=s=>{
    setup(s)
    s.vertexShader=`
      uniform float uTime;
      attribute vec4 vein;
      centroid varying vec4 veins;
    `+s.vertexShader
      .replace('attribute vec3 patina;','')
      .replace('swiftFinish=patina;','swiftFinish=vec3(.504-.085*max(.0,vein.w),0.,1.);')
      .replace('#include <color_vertex>',`
        vColor=vec4(color.xyz*mix(vec3(1.),instanceColor.rgb,vein.z),1.);
        veins=vein;
      `)
      .replace('swiftIrradiance=houseLight();',`
        vec3 anchor=instanceMatrix[3].xyz;
        float q=clamp(position.y*2.24,0.,1.);
        float phase=anchor.z*7.07+anchor.x*5.57+uTime*1.72;
        float heat=sin(anchor.x*173.88+anchor.y*476.37+anchor.z*414.57);
        float turn=sin(anchor.z*173.63-anchor.x*221.71);
        // The cut bows towards the light. The head opens a little more
        // on some stems while all points at a common node stay attached.
        transformed.xz*=1.+.17*heat*q*q;
        transformed.xz+=q*q*vec2(heat*.012,turn*.014);
        transformed.x+=q*q*.0032*(sin(phase)+.27*sin(.512*phase+uTime*.694));
        transformed.z+=q*q*.0025*cos(phase*.921);
        swiftIrradiance=houseLight()*(.274+.738*q*q)*(.966+.122*heat);
        // The low light among the nested tepals picks up the coloured
        // tissue beside it. The last few millimetres are thin and pale.
        if(vein.w<-.5){
          float lip=smoothstep(.732-.119*turn,1.,vein.y);
          float amber=clamp((instanceColor.g-instanceColor.b*1.4)*5.,0.,1.);
          float pale=smoothstep(.45,.83,instanceColor.b);
          vec3 warm=vec3(1.035,.18+.537*amber,.053+.035*turn);
          vec3 tip=mix(warm,vec3(1.062,1.041,.995),pale);
          vColor.rgb=mix(vColor.rgb,tip,lip*(.117+.375*amber+.094*heat));
          vColor.rgb=mix(vColor.rgb,vec3(.149,.213,.058),.62*(1.-smoothstep(.0,.24,vein.y)));
          transformed.xz+=position.xz*(.276*turn*lip-.018)*vein.y;
          transformed.y+=.0018*vein.y*(heat+turn*vein.x)+.005*turn*(vein.y-.5)*vein.y;
        }
        if(vein.w>.5)vColor.rgb*=vec3(.94+.143*turn,.916+.121*turn,.94+.175*heat);
      `)
    s.fragmentShader='centroid varying vec4 veins;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 leaf=veins.xy;
        float width=fwidth(leaf.x);
        float striation=.033*sin(32.*leaf.x+leaf.y*2.)+.044*sin(leaf.x*87.-leaf.y*3.);
        float rib=.226*exp(-abs(leaf.x-.5)*62.)*max(.0,veins.w);
        diffuseColor.rgb*=1.+(rib+striation*(1.-smoothstep(.005,.08,width)));
        if(veins.w<-.5){
          float edge=abs(2.*leaf.x-1.+.088*sin(leaf.y*5.1+veins.w));
          float lip=smoothstep(.772,1.,leaf.y);
          float fold=smoothstep(.63,1.,edge)*(1.-lip);
          float hidden=.34+.66*smoothstep(.085,.77,leaf.y);
          float glint=.062*cos(leaf.x*13.-.7)+.165*lip;
          float vein=sin(leaf.x*107.+sin(37.*leaf.x)+cos(leaf.y*5.7));
          glint+=.038*vein*(1.-smoothstep(.006,.041,width));
          diffuseColor.rgb*=(1.-.49*fold*hidden)*(1.+glint);
        }
      `)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        float back=max(0.,-dot(wNor,normalize(sLight-place)));
        // View-facing blade and petal normals see a different fraction of
        // the bright roof. Preserve a lower fill from the pale paving.
        reflectedLight.indirectDiffuse*=.949+.497*wNor.y;
        float grazing=1.-abs(dot(wEye,wNor));
        float thinEdge=veins.w<-.5?smoothstep(.46,1.,veins.y):.19;
        reflectedLight.indirectSpecular+=swiftIrradiance*thinEdge*.093*grazing*grazing;
        float thin=mix(.17,.337,veins.z);
        reflectedLight.directDiffuse+=uFlux*diffuseColor.rgb*available*(back*thin*.31831);
      `)
  }
  return m
}

export function fresh(k){
  const m=tissue(),sets=new Map()
  // Turn individual crowded stems at their submerged cut ends. The
  // arrangement is solved offline, including the lean of nearby bunches.
  const foot=new T.Vector3(),scale=new T.Vector3(),rotation=new T.Quaternion()
  for(const [id,i,x,y,z,w,h] of ties){
    const start=k.buckets[id]?.starts[i]
    if(!start||k.buckets[id].type!=='tulip')continue
    start.m.decompose(foot,rotation,scale)
    rotation.set(x,y,z,w).normalize()
    scale.y=h
    start.m.compose(foot,rotation,scale)
  }
  const {archDiffuse,archFill}=k.parts.find(p=>p.level===3&&p.mesh.material===k.p.soot.mat).mesh.geometry.attributes
  const combined=(attribute,first)=>{
    const source=attribute.array
    const a=4*first
    return [0,1,2,3].map(i=>Math.round(.524*source[a+i]+.238*(source[a+i+4]+source[a+i+8])))
  }
  for(const bunch of k.buckets){
    const {type,first,starts}=bunch
    bunch.day=combined(archDiffuse,first)
    bunch.fill=combined(archFill,first)
    if(!sets.has(type))sets.set(type,{buckets:[],count:0,layers:[]})
    const set=sets.get(type)
    set.buckets.push(bunch)
    set.count+=starts.length
  }
  for(const [type,set] of sets){
    for(let i=0;i<3;i++){
      const g=specimen(type,i)
      const day=new T.InstancedBufferAttribute(new Uint8Array(set.count*4),4,true)
      const fill=new T.InstancedBufferAttribute(new Uint8Array(set.count*4),4,true)
      g.setAttribute('archDiffuse',day)
      g.setAttribute('archFill',fill)
      const mesh=new T.InstancedMesh(g,m,set.count)
      mesh.name=g.name
      mesh.count=0
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.setColorAt(0,new T.Color())
      mesh.frustumCulled=true
      mesh.matrixAutoUpdate=false
      mesh.visible=false
      mesh.castShadow=false
      mesh.receiveShadow=false
      k.out.add(mesh)
      if(i<2)k.app.shadows.add(mesh,{side:T.DoubleSide}).frustumCulled=false
      set.layers.push({mesh,day,fill})
    }
  }
  const last=new T.Vector3(Infinity,Infinity,Infinity)
  const current=new T.Vector3(),forward=new T.Vector3(),relative=new T.Vector3()
  let q=-1,cone=0,projection=0
  const total={triangles:0,draws:0,flowers:0}
  return function display(camera,quality){
    const eye=camera.position
    current.set(0,0,-1).applyQuaternion(camera.quaternion)
    const halfAngle=Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.hypot(camera.aspect,1))
    const f=Math.cos(halfAngle+.161)
    // Visible facet size rises with focal length and output height. Let
    // close specimens retain their smooth whorls in a large viewport.
    const height=k.app.renderer?.domElement?.height||1080
    const focal=height*camera.projectionMatrix.elements[5]*.5
    const gain=quality===3?Math.min(1.44,Math.sqrt(Math.max(1,focal/943))):1
    if(q===quality&&last.distanceToSquared(eye)<.14**2&&forward.dot(current)>.994&&
       Math.abs(f-cone)<.02&&Math.abs(projection-gain)<.055)return total
    projection=gain
    q=quality;last.copy(eye);forward.copy(current);cone=f
    const factor=[.564,.78,1,1.286][quality]
    total.triangles=total.draws=total.flowers=0
    for(const set of sets.values()){
      for(const {mesh} of set.layers)mesh.count=0
      for(const bunch of set.buckets){
        const d=eye.distanceTo(bunch.centre)
        if(d>54*factor)continue
        // Maintain coarse stock behind the eye for reflection probes.
        // A generous angular and metric margin protects incoming stems.
        const outside=relative.subVectors(bunch.centre,eye).dot(forward)<d*cone-.579
        const lod=outside?2:d<2.109*factor*gain?0:d<8.5*factor?1:2
        const {mesh,day,fill}=set.layers[lod]
        for(const item of bunch.starts){
          const i=mesh.count++
          mesh.setMatrixAt(i,item.m)
          mesh.setColorAt(i,item.rgb)
          day.array.set(bunch.day,i*4)
          fill.array.set(bunch.fill,i*4)
        }
      }
      for(const {mesh,day,fill} of set.layers){
        mesh.visible=mesh.count>0
        if(!mesh.visible)continue
        total.draws++
        total.triangles+=mesh.geometry.index.count/3*mesh.count
        total.flowers+=mesh.count
        for(const a of [day,fill,mesh.instanceMatrix,mesh.instanceColor]){
          a.clearUpdateRanges()
          a.addUpdateRange(0,a.itemSize*mesh.count)
          a.needsUpdate=true
        }
        mesh.computeBoundingSphere()
      }
    }
    return total
  }
}
