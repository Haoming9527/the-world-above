import * as T from 'three';
import {add} from '../base/form.js';

// Integrate a narrow local occlusion lobe along the rolling weight. The room
// contact pass cannot see the part hidden immediately behind that edge.
export function hemContact(parent,panels,day,open,gather,motion){
  const geo=new T.BufferGeometry(),index=[],st=[];
  const states={position:[],positionHalf:[],positionClose:[]};
  for(const {geo:g,columns} of panels){
    const n=g.attributes.position.count;
    for(let i=n-columns;i<n;i++){
      const j=st.length/2;
      for(const name in states){
        const a=g.attributes[name];
        for(let k=0;k<4;k++)states[name].push(a.getX(i),a.getY(i),a.getZ(i));
      }
      st.push(-1,-1,-1,1,1,-1,1,1);
      index.push(j,j+1,j+2,j+2,j+1,j+3);
    }
  }
  for(const name in states)geo.setAttribute(name,new T.Float32BufferAttribute(states[name],3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));
  geo.setIndex(index);
  geo.computeBoundingSphere();geo.boundingSphere.radius+=.12;
  const mat=new T.MeshBasicMaterial({color:0x0d0905,transparent:true,depthWrite:false});
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uTime:day.uTime,uOpen:open,uGather:gather});
    s.vertexShader=motion+'varying vec3 localHold;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=breeze(folded(position,positionHalf,positionClose));
      localHold=vec3(uv,transformed.y);
      transformed.xz+=uv*.038;
      transformed.y=.00023;
    `);
    s.fragmentShader='varying vec3 localHold;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float r=dot(localHold.xy,localHold.xy);
      diffuseColor.a=(.137*exp(-9.2*r)+.036*exp(-3.3*r))*
        (1.-smoothstep(.002,.021,localHold.z));
      #include <opaque_fragment>
    `);
  };
  const shade=add(parent,geo,mat);
  shade.name='Flax • floor contact';
  shade.renderOrder=6;
  return shade;
}
