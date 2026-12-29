import * as T from 'three';

// Ground footprints include the soft falloff around each object. The cycle
// and its dock are separate so a vacant bay cannot darken a missing wheel.
export const footprints={
  bicycle:[1.17,2.31,.573],cycle:[1.04,2.31,.573],charger:[1.19,1.08,-.148],
  bench:[2.48,1.303,0],cafe:[2.452,1.229,0],bollard:[.602,.602,0],
  fountain:[1.178,1.256,-.097],recycle:[2.181,1.322,0],parcel:[2.43,1.26,0],cart:[.924,.914,0]
};
export const columns=4,rows=3;
const tiles=Object.keys(footprints);

export function imprint(item,part){
  const name=part.key.startsWith('bike')?(item.parts[0].key==='charger'?'cycle':'bicycle'):part.key;
  if(!Object.hasOwn(footprints,name))return null;
  const id=tiles.indexOf(name);
  const [w,d,z]=footprints[name],m=part.mat.slice();
  for(let i=0;i<3;i++){
    m[12+i]+=m[4+i]*(.0032+item.shim)+m[8+i]*z;
    m[i]*=w;
    m[8+i]*=d;
  }
  // Under a tyre the 42 mm contact blocks almost the whole hemisphere,
  // yet a filtered street shadow can be wider than that tyre.
  const strength=name==='cycle'||name==='bicycle'?.813:name==='cart'?.692:.535;
  return {mat:m,rgb:[(id%columns)/columns,(rows-1-Math.floor(id/columns))/rows,strength]};
}

export function groundShade({loader,compact}){
  const map=loader.load('/civic/paving.webp');
  map.anisotropy=compact?2:4;map.colorSpace=T.NoColorSpace;
  const geometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const material=new T.ShaderMaterial({
    name:'Aster Works · ground occlusion',uniforms:{shadeMap:{value:map}},
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-1,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vGround;
      void main(){
        mat4 frame=modelMatrix*instanceMatrix;
        vec4 p=frame*vec4(position,1.);
        vec3 toEye=cameraPosition-p.xyz;
        float extent=length(toEye);
        float elevation=dot(frame[1].xyz,toEye)/max(extent,.01);
        float fade=smoothstep(.008,.043,elevation)*(1.-smoothstep(39.,62.,extent));
        vGround=vec3(instanceColor.xy+uv/vec2(${columns}.,${rows}.),instanceColor.z*fade);
        gl_Position=projectionMatrix*viewMatrix*p;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vGround;
      uniform sampler2D shadeMap;
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor=vec4(0.,0.,0.,texture2D(shadeMap,vGround.xy).r*vGround.z);
      }
    `
  });
  return {geometry,material};
}
