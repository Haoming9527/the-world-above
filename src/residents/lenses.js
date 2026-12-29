import * as T from 'three';

// The clear surface bridges fitted metal rims. Vertical sag and the
// existing horizontal wrap both steer the reflections. The finished
// elements are separate from the opaque skin and frame batch.
export function lensGeometry(model){
  const p=[],ix=[];
  const rows=7;
  for(const side of model.lenses){
    const start=p.length/3;
    for(let i=0;i<side.length;i++){
      const [upper,lower]=side[i];
      const span=upper[1]-lower[1];
      for(let j=0;j<rows;j++){
        const t=j/(rows-1);
        const sag=.5*t*(1-t)*span*span/.142;
        for(let k=0;k<3;k++){
          p.push(upper[k]+t*(lower[k]-upper[k])+(k===2?sag:0));
        }
        if(i===0||j===0)continue;
        const a=start+i*rows+j;
        ix.push(a-1-rows,a-rows,a-1,a-rows,a,a-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

function lensMaterial(eye,street){
  const glass=new T.MeshStandardMaterial({
    name:'Sight • coated glass',color:0xaabcbd,transparent:true,side:T.DoubleSide,
    opacity:.032,roughness:.047,depthWrite:false
  });
  glass.forceSinglePass=true;
  glass.customProgramCacheKey=()=>'resident-optics-1-'+Number(street);
  glass.onBeforeCompile=shader=>{
    shader.uniforms.uResidentEye={value:eye};
    shader.vertexShader=`
      attribute vec3 delta;
      uniform vec3 uResidentEye;
    `+shader.vertexShader.replace('#include <project_vertex>',`
      vec3 here=(uResidentEye-cameraPosition)+delta+mat3(instanceMatrix)*transformed;
      vec4 mvPosition=vec4(mat3(viewMatrix)*here,1.);
      gl_Position=projectionMatrix*mvPosition;
    `);
    if(!street)return;
    // The street shader supplies the live reflection cube and atmospheric
    // transfer. Accumulate the front and rear interface in a single pass.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(1.-clamp(abs(dot(wEye,wNor)),.0,1.),5.);
      float interfaceTerm=.017+.92*edge;
      float filmLoss=.006+.019*edge;
      diffuseColor.a=clamp(interfaceTerm+filmLoss,.0,1.);
      vec3 sky=interfaceTerm*reflected*vec3(.948,1.,.985);
      vec3 sun=.26*min(vec3(4.),reflectedLight.directSpecular);
      outgoingLight=(sky+sun+filmLoss*reflectedLight.indirectDiffuse)/diffuseColor.a;
      #include <opaque_fragment>
    `);
  };
  return glass;
}

export function spectacles(group,models,eye,street,capacity){
  const material=lensMaterial(eye,street);
  const collection=models.map(model=>{
    if(!model.lenses)return null;
    const g=lensGeometry(model);
    const delta=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('delta',delta);
    const mesh=new T.InstancedMesh(g,material,capacity);
    mesh.name=model.style+' • spectacles';
    mesh.receiveShadow=true;mesh.frustumCulled=false;
    mesh.visible=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
    return {mesh,delta};
  });
  const available=collection.filter(Boolean);
  const q=new T.Quaternion(),dual=new T.Quaternion();
  const transform=new T.Matrix4();
  function reset(){for(const b of available)b.mesh.count=0}
  function put(type,matrix,pose){
    const batch=collection[type];
    if(!batch)return;
    // The head joint is rigid. Recover its translation from the paired
    // quaternions exactly as for the rim's skinned vertices.
    const {mesh,delta}=batch;
    q.fromArray(pose,40);
    const k=2./q.lengthSq();
    q.conjugate();
    dual.fromArray(pose,44).multiply(q);
    q.conjugate().normalize();
    transform.makeRotationFromQuaternion(q);
    transform.setPosition(k*dual.x,k*dual.y,k*dual.z).premultiply(matrix);
    const e=transform.elements,i=mesh.count++;
    mesh.setMatrixAt(i,transform);
    delta.setXYZ(i,e[12]-eye.x,e[13]-eye.y,e[14]-eye.z);
  }
  function flush(){
    for(const {mesh,delta} of available){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      for(const a of [mesh.instanceMatrix,delta]){
        a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);
        a.needsUpdate=true;
      }
    }
  }
  function dispose(){
    for(const {mesh} of available){mesh.dispose();mesh.geometry.dispose()}
    material.dispose();
  }
  return {reset,put,flush,dispose};
}
