import * as T from 'three';

// A first diffuse reflection from the nearest actual downward-facing
// display fixture. The area is the exposed lower diffuser, in m². Its
// projected solid angle falls to zero behind the hood. Keeping the
// strongest emitter per object avoids a large array of punctual lights.
export function lightCounters(parts){
  const M=new T.Matrix4(),p=new T.Vector3(),fixtures=[];
  for(const mesh of parts){
    const {material,instanceMatrix,count}=mesh;
    if(!instanceMatrix||!material.userData.lantern)continue;
    for(let i=0;i<count;i++){
      mesh.getMatrixAt(i,M);
      const e=M.elements;
      const area=Math.hypot(...e.slice(0,3))*Math.hypot(...e.slice(8,11));
      fixtures.push({point:new T.Vector3().setFromMatrixPosition(M),area});
    }
  }
  for(const mesh of parts){
    const {material:mat,geometry,count}=mesh;
    if(!mesh.instanceMatrix||mat.transparent||mat.userData.lantern||mat.userData.houseTransfer)continue;
    const table=new Float32Array(4*count);
    let lit=0;
    for(let i=0;i<count;i++){
      mesh.getMatrixAt(i,M);p.setFromMatrixPosition(M);
      if(M.getMaxScaleOnAxis()>4.36)continue;
      let strongest=.0,nearest=null;
      for(const f of fixtures){
        const y=f.point.y-p.y,d2=p.distanceToSquared(f.point);
        if(y<-.042||d2>9.91)continue;
        const power=f.area*Math.max(.049,y)/Math.pow(.076+d2,1.5);
        if(power>strongest){nearest=f;strongest=power}
      }
      if(nearest){
        nearest.point.toArray(table,4*i);table[4*i+3]=nearest.area;lit++;
      }
    }
    if(!lit)continue;
    geometry.setAttribute('shelfLight',new T.InstancedBufferAttribute(table,4));
    const key=mat.customProgramCacheKey(),previous=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>key+'-shop-light-1';
    mat.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer);
      shader.vertexShader='attribute vec4 shelfLight; varying vec4 shopLight;\n'+shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n shopLight=shelfLight;');
      shader.fragmentShader='varying vec4 shopLight;\n'+shader.fragmentShader
        .replace('#include <lights_fragment_end>',`
          if(shopLight.w>0.){
            vec3 towards=shopLight.xyz-place;
            float squareDistance=max(.0001,dot(towards,towards));
            float omega=shopLight.w/(squareDistance+.32*shopLight.w);
            float angle=max(.0,towards.y)*max(.0,dot(wNor,towards))/squareDistance;
            float cut=1.-smoothstep(4.88,10.2,squareDistance);
            irradiance+=vec3(1.,.547,.227)*(3.25*(.144+.856*uNight)*angle*omega*cut);
          }
          #include <lights_fragment_end>
        `);
    };
    mat.needsUpdate=true;
  }
  return fixtures.length;
}
