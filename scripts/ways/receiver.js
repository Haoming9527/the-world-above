// Compare the actual atlas to a ray/box intersection on a tilted plane.
import * as T from 'three';
import {streetShadow,shadowGLSL} from '../../src/light/blocks.js';
import {groundReceiverGLSL} from '../../src/land/relief.js';

export function sampleReceiver({renderer,rig}){
  const atlas=new Map([0,1,2,3].map(tier=>[tier,streetShadow(renderer,rig,tier)]));
  const width=512,height=256;
  const rt=new T.WebGLRenderTarget(width,height,{depthBuffer:false});
  const key=rig.uniforms.uAperture;
  const n=new T.Vector3(),sight=new T.Vector3(),tangent=new T.Vector3();
  const origin=new T.Vector3(),up=new T.Vector3(),step=new T.Vector4();
  const axis=new T.Vector3(1,0,0);
  const view={position:new T.Vector3()};
  const previous=renderer.getRenderTarget();
  const geom=new T.PlaneGeometry(2,2);
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const out=new Uint8Array(width*height*4);
  const results=[];
  const paint=new T.MeshBasicMaterial();
  const plane=new T.Mesh(new T.PlaneGeometry(440,1240),paint);
  const box=new T.Mesh(new T.BoxGeometry(1,1,1),paint);
  const make=(ground,map)=>{
    const material=new T.ShaderMaterial({
      uniforms:{...map.uniforms,origin:{value:origin},normalPlane:{value:n},chart:{value:step},along:{value:tangent}},
      depthTest:false,depthWrite:false,blending:T.NoBlending,
      vertexShader:`
        varying vec3 vRelative;
        uniform vec3 along;
        void main(){
          vRelative=vec3(position.x,0.,0.)-along*position.y;
          gl_Position=vec4(position.xy,0.,1.);
        }`,
      fragmentShader:`
        uniform vec3 origin,normalPlane,along;
        uniform vec4 chart;
        ${ground?'#define GROUND_RECEIVER':''}
        ${shadowGLSL}
        ${groundReceiverGLSL}
        void main(){
          vec2 pt=chart.xy+chart.zw*gl_FragCoord.xy;
          vec3 wp=origin+vec3(pt.x,0.,0.)+along*pt.y;
          // Pass a slightly rotated smooth normal for shading. The shadow
          // projection must follow the true plane even when the smoothed
          // normal would be taken off-axis by a neighbouring survey cell.
          vec3 normal=${ground?'groundReceiver(normalize(normalPlane+.069*along))':'normalPlane'};
          float v=shadowVisibility(wp,normal);
          gl_FragColor=vec4(v,v,v,1.);
        }
      `
    });
    const mesh=new T.Mesh(geom,material);
    mesh.frustumCulled=false;
    return mesh;
  };
  try{
    for(const [quality,map] of atlas){
      const sheets=[make(false,map),make(true,map)];
      map.add(plane,{follow:true,defines:{GROUND_CASTER:1}});
      map.add(box,{follow:true});
      rig.set(10,0);
      key.value.set(0,2560,-5200);
      const cosines=[.012,.0135,.015,.017,.019,.021,.023,.025,.028,.052,.081,.119,.167,.235,.33,.48,.59,.785,.939];
      for(const h of [0,340])for(const cosine of cosines){
        origin.set(0,h,0);view.position.set(0,h+1.6,0);
        map.setTerrain(()=>h);
        sight.subVectors(key.value,origin);
        const tilt=Math.atan2(sight.y,-sight.z)-Math.asin(cosine);
        n.copy(up.set(0,1,0)).applyAxisAngle(axis,tilt);
        tangent.set(0,0,1).applyAxisAngle(axis,tilt);
        const lightY=sight.dot(n),lightZ=sight.dot(tangent);
        plane.position.copy(origin);
        plane.rotation.x=tilt-Math.PI/2;
        plane.updateMatrixWorld(true);
        for(const H of [.59,3.64]){
          const half=2.5,back=1.74;
          box.position.copy(origin).addScaledVector(n,H*.5);
          box.rotation.x=tilt;
          box.scale.set(2*half,H,2*back);
          box.updateMatrixWorld(true);
          map.update(view,true);
          const pixel=map.uniforms.sFoot.value.x*sight.length();
          // The ray leaving the top of the back face meets the plane here.
          // Work in local metres, independent of the shadow shaders.
          const throwM=H*(back-lightZ)/(lightY-H);
          step.set(-4.8,back+.002,9.6/width,throwM*1.36/height);
          for(const [k,sheet] of sheets.entries()){
            renderer.setRenderTarget(rt);renderer.render(sheet,camera);
            renderer.readRenderTargetPixels(rt,0,0,width,height,out);
            let lights=0,dark=0,leaks=0,blocked=0,centres=0,head=0,miss=0;
            for(let j=0;j<height;j++){
              const z=step.y+step.w*(j+.5);
              const t=(back-z)/(lightZ-z);
              // Exclude the filtered edge when judging full light or shade.
              const range=1.375*pixel,from=z-back,to=throwM-from;
              const inside=to*cosine>range;
              const clear=to*cosine< -range;
              const limitX=half/(1-t);
              const luma=out[4*(j*width+(width>>1))]/255;
              head+=1-luma;
              for(let i=0;i<width;i++){
                const x=Math.abs(step.x+step.z*(i+.5));
                const v=out[4*(j*width+i)]/255;
                if(x>limitX+range||clear){
                  lights++;dark+=1-v;
                }
                if(inside&&x<limitX-range){
                  blocked++;leaks+=v;
                  if(from<.1){centres++;miss+=v}
                }
              }
            }
            results.push({name:k===0?'general':'terrain',quality,h,cosine,H,pixel,throwM,
              dark:dark/lights,leak:blocked?leaks/blocked:null,contact:centres?miss/centres:null,
              shade:head*step.w/throwM,error:renderer.getContext().getError()});
          }
        }
      }
      for(const sheet of sheets)sheet.material.dispose();
    }
  }finally{
    renderer.setRenderTarget(previous);rt.dispose();geom.dispose();
    plane.geometry.dispose();box.geometry.dispose();paint.dispose();
    for(const map of atlas.values())map.target.dispose();
  }
  return results;
}
