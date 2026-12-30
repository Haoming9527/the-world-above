import * as T from 'three';
import {beamGLSL} from '../base/beam.js';
import {TAU,HOME,SUN_RADIUS} from '../base/space.js';
import {optics,stays} from './sunline.js';
import {Yard,rotate,P,wheelPoint as wp} from './alloy.js';
import {supportRings} from './anchors.js';
import {primaryStructure} from './support.js';
import {endWall} from './cap.js';
import {landVertex,worldFragment} from '../land/haze.js';

const V=(...a)=>new T.Vector3(...a);
const zero=V(0,HOME+1.6,0);

function transferRing(parent,rig,z0,r0,index){
  const kit=new Yard('Circumferential rail '+index);
  const spot=(t,r=r0,z=z0)=>wp(r,t,z);
  kit.hoop(r0,6.75,z0,P.zinc);
  kit.hoop(r0-10,1.46,z0+1.9,P.ceramic);
  kit.hoop(r0+15.3,2.49,z0-11.3,P.dark);
  kit.hoop(r0+15.3,2.49,z0+11.3,P.dark);
  const count=216;
  for(let i=0;i<count;i++){
    const a=i*TAU/count;
    const dir=rotate(a);
    const z=z0+(i%2===0?11:-11);
    const x=spot(a,r0+15,z),y=spot(a);
    kit.rod(x,y,1.35,P.steel,0,4);
    kit.rod(x,spot(a+TAU/count),1.03,P.steel,0,4);
    if(i%6===0){
      kit.box(y,21,19,32,dir,P.lip,2);
      kit.box(spot(a,r0-11),18,5,19,dir,P.oxide,3);
    }
  }
  stays(kit,z0,r0,spot);
  return kit.finish(parent,rig);
}

export function firmament(scene,rig,survey,context){
  const sky=new T.Group();
  sky.name='Spin axis, pressure domes and primary structure';scene.add(sky);
  const caps=[endWall(sky,rig,-1),endWall(sky,rig,1)];
  const {rail,feed,detail}=optics(sky,rig);
  const rings=supportRings.map(([z,r],i)=>transferRing(sky,rig,z,r,i+1));
  const supports=primaryStructure(sky,survey,context);
  const main=new T.Mesh(new T.SphereGeometry(1,64,32),new T.ShaderMaterial({
    name:'Solar image',uniforms:{...rig.uniforms,uProbe:{value:false}},vertexShader:landVertex,
    fragmentShader:worldFragment(`
      ${beamGLSL}
      uniform bool uProbe;
      void main(){
        #include <logdepthbuf_fragment>
        float angle=abs(dot(normalize(vN),normalize(cameraPosition-vP)));
        vec3 color=uProbe?vec3(0.):uFlux*emission*mix(1.-limbLoss,1.,angle);
        gl_FragColor=vec4(lightThroughAir(color,vP),1.);
      }
    `)
  }));
  // The material BRDF already receives the direct beam. A PMREM of
  // the same sub-texel emitter adds it a second time at the wrong angle.
  // Keep its atmospheric return, like the rest of the sky in the cube.
  main.onBeforeRender=(renderer)=>{
    main.material.uniforms.uProbe.value=!!renderer.getRenderTarget()?.isWebGLCubeRenderTarget;
  };
  sky.add(main);
  const display=context?.canvas??globalThis.document?.getElementById('world');
  function update(camera){
    supports.update(camera);
    const u=rig.uniforms;
    main.position.copy(u.uAperture.value);
    main.visible=u.uFlux.value.r>.0001;
    main.scale.setScalar(main.position.distanceTo(zero)*SUN_RADIUS);
    const focal=camera?.projectionMatrix?.elements[5]*(display?.height??1080)*.5;
    if(focal>0){
      detail(camera.position,focal);
      for(const gate of caps)gate.updatePort(camera.position,focal);
    }
    feed.update(camera,focal);
  }
  update();
  return {sky,main,rail,caps,rings,supports,feed,update};
}


