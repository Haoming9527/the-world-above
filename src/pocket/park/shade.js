import * as T from 'three'
import {rng} from '../../base/space.js'

// Low-frequency solar silhouettes on the promenade. The high sun switches
// to the same crown viewed from above. Only the lower envelope of each
// planting intercepts the ground, keeping the layer independent of depth maps.
export function shadows(app){
  const random=rng(14923),points=[],tones=[],indices=[]
  function point(x,z,h,opacity){
    points.push(x,h,z)
    tones.push(opacity)
    return tones.length-1
  }
  function strip(x,z,w,h,d,vertical=false,tipX=x,tipZ=z,foot=0){
    const rows=vertical?[0,h]:[-d-.55,-d+.3,d-.3,d+.55]
    for(let i=0;i<rows.length;i++){
      const v=rows[i]
      for(let j=0;j<=2;j++){
        const top=vertical&&i===1
        const f=foot>0?.23:w>1?.51:.54
        const k=point((top?tipX:x)+w*(j-1),vertical?(top?tipZ:z):z+v,vertical?(top?v:foot):h,
          vertical?(j===1?f*(top?.34:1):.025):(i===1||i===2?.39:0))
        if(i&&j)indices.push(k-4,k-1,k,k-4,k,k-3)
      }
    }
  }
  function tree(x,z,h){
    strip(x,z,h*.026,h*.46,0,true)
    // A crown consists of branch fans at staggered heights. Shadow radius
    // accounts for penumbra at the collector's finite angular diameter.
    for(let i=0;i<7;i++){
      const a=i*2.399,b=h*random(.052,.207)
      const cx=x+b*Math.cos(a),cz=z+b*Math.sin(a)
      const y=h*(.48+.069*i),r=h*random(.156,.251)
      if(i%2===0)strip(x,z,h*.016,y,0,true,cx,cz,h*.29)
      const k=point(cx,cz,y,.39)
      for(let j=0;j<10;j++){
        const phi=j*Math.PI/5
        const size=r*random(.78,1.18)
        point(cx+size*Math.cos(phi),cz+size*Math.sin(phi),y+size*.53*Math.sin(phi),0)
        indices.push(k,k+1+j,k+1+(j+1)%10)
      }
    }
  }
  function finish(){
    for(let x=-216;x<216;x+=24){
      strip(x+12,-65,12,6.71,3.62)
      strip(x+12,-65,1.02,6.71,0,true)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setAttribute('amount',new T.Float32BufferAttribute(tones,1))
    g.setIndex(indices)
    const u=app.rig.uniforms
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{sun:u.uSun,flux:u.uFlux},
      vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        uniform vec3 sun;
        attribute float amount;
        varying vec3 vShadow;
        void main(){
          vec2 p=position.xz-position.y*sun.xz/max(sun.y,.16);
          float a=p.x/2560.;
          vec3 pt=vec3(2559.843*sin(a),2560.-2559.843*cos(a),p.y);
          vShadow=vec3(p,amount);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
          #include <logdepthbuf_vertex>
        }
      `,
      fragmentShader:`
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec3 vShadow;
        uniform vec3 flux;
        void main(){
          #include <logdepthbuf_fragment>
          float f=(1.-smoothstep(108.,119.,-vShadow.y))*(1.-smoothstep(148.,159.,vShadow.y));
          gl_FragColor=vec4(.008,.013,.017,f*vShadow.z*min(1.,flux.r*.205));
        }
      `
    })
    const shade=new T.Mesh(g,mat)
    shade.frustumCulled=false
    app.scene.add(shade)
  }
  return {tree,finish}
}
