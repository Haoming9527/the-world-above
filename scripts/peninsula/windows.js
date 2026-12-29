// Offline angular integration of the actual residential shader. A large
// terrace contains two distinct tenants. Keep their light separate all the
// way to the emitter triangles and to the transport sampling hierarchy.
import * as T from 'three';
import {windowGLSL} from '../../src/windows/index.js';

const vertexShader=/*glsl*/`
  attribute vec3 emissionExtent;
  uniform float rows;
  flat varying vec2 aperture;
  flat varying float roomNumber;
  void main(){
    // Match tenancy.js in the same shader stage. Replacing this expression
    // with JS double precision can select a different fitted room.
    roomNumber=dot(instanceMatrix[3].xyz,vec3(11.1831,17.17863,.01698));
    roomNumber+=emissionExtent.z*19.4;
    aperture=emissionExtent.xy;
    float y=(2.*float(gl_InstanceID)+position.y+1.)/rows-1.;
    gl_Position=vec4(position.x,y,0.,1.);
  }`;

const fragmentShader=windowGLSL+/*glsl*/`
  flat varying vec2 aperture;
  flat varying float roomNumber;
  uniform highp sampler2D incident;
  uniform int sequence;
  void main(){
    vec4 q=texelFetch(incident,ivec2(int(gl_FragCoord.x),sequence),0);
    uint key=uint(int(round(clamp(roomNumber,-1.e5,1.e5)*16384.)));
    // Decorrelate the residual error of small visible filament fittings
    // between adjacent tenants with the same architectural plan.
    q=fract(q+dwRand(key+7837u));
    q.w*=6.283185307;
    // Integrate outgoing radiance times cosine divided by pi, over the
    // pane and the outward hemisphere. The sampler already includes cosine.
    float mu=sqrt(1.-q.z);
    vec3 eye=vec3(sqrt(q.z)*vec2(cos(q.w),sin(q.w)),mu);
    vec2 program=aperture.y>3.1 ? vec2(.933,1.) :
                 aperture.x<3.28 ? vec2(.72,0.) : vec2(.027,0.);
    // Photons from the daylight plates are supplied independently.
    vec2 pixel=min(vec2(.072),aperture*.051);
    vec3 trans=behindWindow(q.xy,aperture,4.35*eye,vec3(0.),vec3(0.),
                            vec3(0.,0.,-1.),1.,roomNumber,pixel,program);
    float cover=.071+.72*pow(1.-mu,5.);
    vec3 glazing=vec3(.845,.908,.885)*trans;
    gl_FragColor=vec4(glazing*(1.-cover),1.);
  }`;

function halton(i,base){
  let n=i,frac=1/base,value=0;
  while(n>0){
    value+=frac*(n%base);frac/=base;n=Math.floor(n/base);
  }
  return value;
}

function directions(n,width){
  const q=new Float32Array(4*n);
  for(let i=0;i<n;i++){
    const k=i+1;
    q[4*i]=halton(k,2);q[4*i+1]=halton(k,3);
    q[4*i+2]=halton(k,5);q[4*i+3]=halton(k,7);
  }
  const source=new T.DataTexture(q,width,n/width,T.RGBAFormat,T.FloatType);
  source.needsUpdate=true;
  return source;
}

function trace(app,rows,n){
  const {renderer}=app;
  if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('Offline window integration needs float targets');
  const batch=Math.min(rows.length,192),width=Math.min(n,4096),source=directions(n,width);
  const geometry=new T.PlaneGeometry(2,2);
  const spec=new T.InstancedBufferAttribute(new Float32Array(batch*3),3);
  geometry.setAttribute('emissionExtent',spec);
  const target=new T.WebGLRenderTarget(width,batch,{type:T.FloatType,depthBuffer:false});
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,depthTest:false,depthWrite:false,
    uniforms:{...app.windows,rows:{value:batch},incident:{value:source},sequence:{value:0}},toneMapped:false});
  const mesh=new T.InstancedMesh(geometry,material,batch);
  mesh.frustumCulled=false;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,2);
  scene.add(mesh);
  const pixels=new Float32Array(width*batch*4),previous=renderer.getRenderTarget();
  const scaled=new T.Color();
  try{
    renderer.setRenderTarget(target);
    for(let first=0;first<rows.length;first+=batch){
      mesh.count=Math.min(batch,rows.length-first);
      for(let i=0;i<mesh.count;i++){
        const item=rows[first+i];
        mesh.setMatrixAt(i,item.instance);
        spec.setXYZ(i,item.width,item.height,item.room);
      }
      mesh.instanceMatrix.needsUpdate=spec.needsUpdate=true;
      for(let block=0;block<n/width;block++){
        material.uniforms.sequence.value=block;
        renderer.render(scene,camera);
        renderer.readRenderTargetPixels(target,0,0,width,batch,pixels);
        for(let i=0;i<mesh.count;i++){
          const colour=rows[first+i].colour;
          for(let k=0;k<width;k++){
            const j=4*(i*width+k);
            if(pixels[j+3]!==1)throw Error('A window integration row did not render');
            colour.add(scaled.fromArray(pixels,j));
          }
        }
      }
      for(let i=0;i<mesh.count;i++){
        const row=rows[first+i],colour=row.colour;
        colour.multiplyScalar(1/n);
        if(!(colour.r>=0&&colour.g>=0&&colour.b>=0&&Number.isFinite(colour.r+colour.g+colour.b))){
          throw Error('Invalid outgoing window radiance');
        }
        row.luminance=.2126*colour.r+.7152*colour.g+.0722*colour.b;
      }
    }
    if(renderer.getContext().getError())throw Error('Window integration failed');
  }finally{
    renderer.setRenderTarget(previous);
    mesh.dispose();geometry.dispose();material.dispose();target.dispose();source.dispose();
  }
}

export function windowEmission(app,{samples=32768}={}){
  if(!Number.isSafeInteger(samples)||samples<32||samples>131072||(samples&(samples-1))){
    throw Error('Window sample count must be a power of two, 32 through 131072');
  }
  const rows=[],instances=new WeakMap(),groups={};
  let panes=0;
  const world=new T.Matrix4(),unit=new T.Vector3();
  app.scene.updateMatrixWorld(true);
  app.scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh||mesh.userData.depthOnly||!mesh.material?.userData?.inhabited)return;
    if(mesh.geometry.attributes.position.count!==4||mesh.geometry.index?.count!==6)throw Error('Unknown apartment glazing');
    const name=mesh.parent.name;
    const parts=[];
    for(let i=0;i<mesh.count;i++){
      const instance=new T.Matrix4();
      mesh.getMatrixAt(i,instance);
      world.multiplyMatrices(mesh.matrixWorld,instance);
      const width=unit.setFromMatrixColumn(world,0).length();
      const height=unit.setFromMatrixColumn(world,1).length();
      const split=width>7.91?2:1;
      const rooms=[];
      for(let room=0;room<split;room++){
        const row={room,name,instance,width:width/split,height,colour:new T.Color(0)};
        rows.push(row);rooms.push(row);
      }
      parts.push(rooms);panes++;
    }
    instances.set(mesh,parts);
  });
  if(!rows.length)throw Error('No inhabited house windows found');
  trace(app,rows,samples);
  let lit=0,energy=0,peak=0,litSide=0;
  for(let i=0;i<rows.length;i++){
    const row=rows[i],flux=row.width*row.height*row.luminance;
    const group=groups[row.name]??={rooms:0,lit:0,energy:0};
    group.rooms++;group.energy+=flux;
    if(row.luminance>.0001){lit++;group.lit++}
    energy+=flux;peak=Math.max(row.luminance,peak);
    if(row.room===1&&(rows[i-1].luminance>.0001)!==(row.luminance>.0001))litSide++;
  }
  const stats={samples,panes,rooms:rows.length,lit,energy,peak,litSide,groups};
  if(!(lit>0&&lit<rows.length&&energy>0))throw Error('Invalid occupancy '+JSON.stringify(stats));
  const black=new T.Color(0),original=new T.Matrix4(),local=new T.Matrix4();
  // The solver handles two-sided emitters. Add a dark inner face just
  // inside each lit pane so rearward rays cannot illuminate another room.
  function panels(mesh,index,matrix,write){
    const rooms=instances.get(mesh)?.[index];
    if(!rooms)throw Error('Missing resident data for '+mesh.name);
    original.copy(matrix);
    for(const {room,colour,luminance} of rooms){
      const w=1/rooms.length,x=(room+.5)*w-.5;
      local.makeScale(w,1,1).setPosition(x,0,0);
      matrix.multiplyMatrices(original,local);
      write(colour);
      if(luminance>0){
        local.setPosition(x,0,-.002);
        matrix.multiplyMatrices(original,local);
        write(black);
      }
    }
    matrix.copy(original);
  }
  return {stats,panels,rows};
}
