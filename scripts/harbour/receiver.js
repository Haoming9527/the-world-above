import {BufferGeometry,Float32BufferAttribute,Vector3,Ray,FrontSide,WebGLRenderTarget} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {shadowGLSL} from '../../src/light/blocks.js';
import {lightOnQuay} from '../../src/light/quay.js';
import {screenPass} from '../../src/view/film.js';
import {R,toXYZ,SUN_RADIUS,X} from '../../src/base/space.js';
import {COURT} from '../../src/quay/address.js';

// Isolate the actual solar pass for Pier 2. Compare its sampled light
// on the walking surface to independent ray intersections on the same
// opaque assemblies. Neither the reference nor the test uses a photo.
export function sampleLanding(app,{width=640,height=96,count=9,hours=[6.301185,8.77,12]}={}){
  const {shadows,camera,renderer,rig}=app;
  const group=app.harbour.group;
  const registry=shadows.scene.children;
  const linked=new Set(group.children.filter(x=>x.isInstancedMesh).map(x=>x.instanceMatrix));
  const available=registry.filter(item=>item.isInstancedMesh&&linked.has(item.instanceMatrix));
  const uniforms=shadows.uniforms;
  const frame=new WebGLRenderTarget(width,height,{depthBuffer:false});
  const sample=screenPass(uniforms,shadowGLSL+lightOnQuay+`
    void main(){
      float a=mix(-32.,64.,vT.x)/${R}.;
      vec3 up=vec3(-sin(a),cos(a),0.);
      vec3 p=vec3(0.,${R}.,mix(-131.55,-118.4,vT.y))-(${R}.-${COURT})*up;
      gl_FragColor=vec4(shadowVisibility(p,up),crossingLight(p,up),0.,1.);
    }
  `);
  const out=new Uint8Array(width*height*4);
  const pos=new Vector3(),dir=new Vector3(),rx=new Vector3(),ry=new Vector3(),ray=new Ray();
  const results=[];
  try{
    app.user.pose([-.811,54,-3.553],-.108,.099);
    app.draw(0);
    shadows.scene.children=available;
    const data=[];
    for(const item of available){
      if(!item.visible)continue;
      const idx=item.geometry.index,p=item.geometry.getAttribute('position');
      for(let i=0;i<item.count;i++){
        const local=item.matrix.clone();
        item.getMatrixAt(i,local);
        local.premultiply(item.matrixWorld);
        for(let j=0;j<(idx?idx.count:p.count);j++){
          pos.fromBufferAttribute(p,idx?idx.getX(j):j).applyMatrix4(local);
          data.push(pos.x,pos.y,pos.z);
        }
      }
    }
    const mesh=new BufferGeometry();
    mesh.setAttribute('position',new Float32BufferAttribute(data,3));
    const bvh=new MeshBVH(mesh);
    for(const h of hours){
      rig.set(h,h*60);shadows.update(camera,true);
      sample.draw(renderer,frame);
      renderer.readRenderTargetPixels(frame,0,0,width,height,out);
      const source=uniforms.sLight.value;
      const metrics=[0,1].map(()=>({mae:0,rms:0,inverse:0,energy:0}));
      let expected=0,agreeing=0;
      for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k+=4){
        const s=-32+96*(i+.5)/width,z=-131.55+(j+.5)*13.15/height;
        toXYZ(s,COURT,z,ray.origin);
        dir.subVectors(source,ray.origin).normalize();
        rx.crossVectors(dir,X).normalize();
        ry.crossVectors(dir,rx);
        let blocked=0;
        for(let t=0;t<count;t++){
          const phase=t*2.3999632297,r=SUN_RADIUS*Math.sqrt(t/count);
          ray.direction.copy(dir).addScaledVector(rx,Math.cos(phase)*r)
            .addScaledVector(ry,Math.sin(phase)*r).normalize();
          if(bvh.raycastFirst(ray,FrontSide,0,34))blocked++;
        }
        const e=1-blocked/count;
        expected+=1-e;
        for(let m=0;m<2;m++){
          const err=out[k+m]/255-e,stat=metrics[m];
          stat.rms+=err*err;
          stat.mae+=Math.abs(err);
          stat.inverse+=Math.abs(err)>.65;
          stat.energy+=1-out[k+m]/255;
        }
        if(Math.abs(out[k+1]/255-e)<.05)agreeing++;
      }
      const n=width*height;
      for(const stat of metrics){
        stat.mae/=n;stat.rms=Math.sqrt(stat.rms/n);stat.energy/=n;
      }
      results.push({h,n,rays:n*count,triangles:data.length/9,
        predictedShadow:expected/n,city:metrics[0],berth:metrics[1],agreeing});
    }
  }finally{
    shadows.scene.children=registry;
    rig.set(app.time.hour,app.time.elapsed);shadows.update(camera,true);
    renderer.setRenderTarget(null);
    frame.dispose();sample.mat.dispose();
  }
  return {results,error:renderer.getContext().getError()};
}

