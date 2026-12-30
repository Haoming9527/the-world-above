import * as T from 'three'
import {cloudsFor,streetGLSL,coverage,motion,sampleLeaves} from './material.js'
import {airGLSL} from '../land/haze.js'
import {crowns,facets,tissue} from './border-stock.js'

// The two shrubs differ in shape and leaf colour but share one set of
// faces. Their sites retain the original stem, scale, yaw and variation.
export function borderShell(){
  const shape=new T.BufferGeometry()
  // Per form store XYZ, RGB and transfer from +X, −X, +Z, −Z and
  // overhead. Homologous tips share two coefficients for the breeze.
  const data=new Float32Array(crowns[0].length/11*24)
  for(const [variant,stock] of crowns.entries()){
    for(let offset=0;offset<stock.length;offset+=11){
      const at=offset/11*24+variant*11
      for(let j=0;j<11;j++)data[at+j]=stock[offset+j]/(j<3?1000:j<6?4096:255)
      if(!variant){
        const height=Math.max(0,data[at+1])/1.8
        data[at+22]=.3*Math.pow(height,1.52)*(.82+.23*Math.hypot(data[at],data[at+2])/1.2)
        data[at+23]=height*.16
      }
    }
  }
  const attributes=new T.InterleavedBuffer(data,24)
  const use=(key,size,i)=>shape.setAttribute(key,new T.InterleavedBufferAttribute(attributes,size,i))
  use('position',3,0);use('firstLeaf',4,3);use('firstSide',4,7)
  use('secondForm',3,11);use('secondLeaf',4,14);use('secondSide',4,18)
  use('twig',2,22)
  shape.setIndex(facets)
  shape.name='shrub-border'
  return shape
}

export function borderMaterial(rig,clouds,shadows){
  const map=new T.DataTexture(Uint8Array.from(atob(tissue),c=>c.charCodeAt(0)),64,32)
  map.name='Grove • shrub sections'
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  const material=sampleLeaves(new T.ShaderMaterial({
    name:'Grove • clipped garden crowns',
    uniforms:{uTissue:{value:map},...rig.uniforms,...clouds?.shadowUniforms,...shadows?.uniforms},
    defines:{SURVEY_TREE:1},
    vertexShader:cloudsFor(clouds)+/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      ${motion}
      uniform vec3 uAperture;
      attribute vec3 secondForm;
      attribute vec4 firstLeaf,secondLeaf,firstSide,secondSide;
      varying vec3 vWorld,vProbe,vNormalG,vRay;
      varying vec4 vLeaves,vSection;
      varying vec3 vDirect;
      void main(){
        float form=step(1.5,instanceColor.y);
        float age=instanceColor.y-3.*form;
        vec3 p=mix(position,secondForm,form);
        vec4 leaf=mix(firstLeaf,secondLeaf,form);
        vec4 side=mix(firstSide,secondSide,form);
        vec4 wp=instanceMatrix*vec4(swayGrove(p),1.);
        vWorld=wp.xyz;
        mat3 basis=mat3(instanceMatrix);
        vec3 light=normalize(uAperture-wp.xyz);
        vec3 scales=vec3(length(basis[0]),length(basis[1]),length(basis[2]));
        vec3 axis=(light*basis)/scales;
        vec2 cos2=axis.xz*axis.xz;
        vec2 horizontal=mix(side.xz,vec2(leaf.w,side.y),step(vec2(0.),axis.xz));
        float lateral=dot(horizontal,cos2)/max(.0001,cos2.x+cos2.y);
        float sun=mix(lateral,side.w,smoothstep(.265,1.,axis.y));
        vec3 relative=p-vec3(form*.11,.86,0.);
        vNormalG=normalize(basis*(relative*vec3(1.,1.31,1.)/(scales*scales)));
        vec3 metric=vec3(1.,1.14,1.);
        vSection=vec4(relative*metric,form);
        vRay=((cameraPosition-wp.xyz)*basis)*metric/(scales*scales);
        // The fit includes internal shade. A small bias toward the sun
        // reduces double shadowing while retaining neighbouring blockers.
        vProbe=wp.xyz+light*scales.y*(.22+max(.0,-dot(relative,axis)));
        vec3 colour=leaf.rgb*vec3(1.+.18*age,1.+.039*age,1.-.16*age);
        vLeaves=vec4(colour,instanceColor.x);
        vDirect=vec3(sun,cloudVisibility(wp.xyz,uAperture,uTime)*smoothstep(-.05,.04,axis.y),instanceColor.z);
        gl_Position=projectionMatrix*viewMatrix*wp;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${airGLSL}
      ${streetGLSL(shadows)}
      ${coverage}
      varying vec3 vWorld,vProbe,vNormalG,vRay;
      varying vec4 vLeaves,vSection;
      varying vec3 vDirect;
      uniform sampler2D uTissue;
      uniform bool uLeafAA;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 p=vSection.xyz;
        float footprint=min(length(dFdx(p)),length(dFdy(p)));
        transition(vLeaves.w);
        vec3 light=dirLight(vWorld),n=normalize(vNormalG);
        vec3 eye=normalize(cameraPosition-vWorld);
        vec3 up=groundUp(vWorld);
        // Octahedral coordinates keep both scans on the moving crown.
        vec2 uv=p.xz/max(.001,dot(abs(p),vec3(1.)));
        if(p.y<0.)uv=(1.-abs(uv.yx))*sign(uv);
        float lod=clamp(log2(max(1.,footprint*8.)),0.,3.);
        // Stay inside one 32² tile across both levels of a trilinear
        // sample. The guard grows continuously across integer LODs.
        float margin=exp2(min(lod+1.,3.))*(.5/32.);
        uv=clamp(.5+.5*uv,margin,1.-margin);
        uv.x=.5*(uv.x+vSection.w);
        vec4 tips=textureLod(uTissue,uv,lod);
        // Compare the ray's distance from the core with measured local
        // reach. Once several tips share a pixel, preserve aggregate area.
        float impact=length(cross(p,normalize(vRay)));
        float unresolved=smoothstep(.08,.42,footprint);
        float rim=1.005+1.63*(tips.r-.38)+.45*(tips.g-.5);
        float extent=mix(max(.58,rim),tips.r+.665,unresolved);
        float alpha=smoothstep(-.054,.054,extent-impact);
        if(alpha<(uLeafAA?.08:.5))discard;
        float shadow=shadowVisibility(vProbe,dot(n,light)<0.?-n:n);
        float phase=dot(eye,light),elevation=max(.0,dot(eye,up));
        float incline=dot(up,light),upper=smoothstep(.265,1.,incline);
        // The five projections encode an average over view directions.
        // Recover the brighter face at high sun and low backlit glints.
        float viewGain=1.+.49*upper*pow(max(.0,phase),2.)+
          (1.-upper)*(.27*elevation*elevation+.20*(1.-abs(phase)));
        float glint=pow(max(.0,-phase),3.)*(1.-upper)*(.0029+.0065*smoothstep(.0,.75,dot(n,up)));
        vec3 pigment=vLeaves.rgb*clamp(1.+4.11*(tips.g-.5),.39,1.82);
        float solar=mix(tips.b,tips.a,upper)*(255./106.);
        vec3 sky=uSkylight*((.744+.138*elevation*elevation)*pigment+.0019);
        vec3 beam=(pigment*vec3(1.186,1.084,1.094)+.0071)*(solar*viewGain*vDirect.x/hPi);
        vec3 colour=(sky+uFlux*(beam+glint)*vDirect.y*shadow)*vDirect.z;
        gl_FragColor=vec4(lightThroughAir(colour,vWorld),uLeafAA?alpha:1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }))
  material.addEventListener('dispose',()=>map.dispose())
  return material
}
