import * as T from 'three';
import {lightRig} from '../../src/base/day.js';
import {solar} from '../../src/light/solar.js';
import {streetShadow} from '../../src/light/blocks.js';
import {civicLight} from '../../src/light/civic.js';
import {softenShadows} from '../../src/light/penumbra.js';
import {getRenderer,film} from '../../src/view/film.js';
import {createFieldSurfaces} from '../../src/fieldmats/index.js';
import {createCivic,civicFrame} from '../../src/civic/index.js';

export async function makeStudy(){
  const params=new URLSearchParams(location.search);
  const compact=params.has('mobile'),tier=compact?1:3;
  const manager=new T.LoadingManager(),loader=new T.TextureLoader(manager);
  const loaded=new Promise((resolve,reject)=>{manager.onLoad=resolve;manager.onError=reject;});
  manager.itemStart('study');
  const canvas=document.querySelector('canvas');
  const renderer=getRenderer(canvas),scene=new T.Scene();
  const camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,.038,26000);
  const rig=lightRig(),sun=solar(scene,renderer,rig,tier);
  const shadows=streetShadow(renderer,rig,tier),light=civicLight(scene,rig,shadows,renderer,sun,tier);
  const view=film(renderer,scene,camera,rig,tier);
  softenShadows(tier);
  const empty=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);
  empty.needsUpdate=true;
  view.clouds={render:()=>empty};view.resize(innerWidth,innerHeight);
  const field=createFieldSurfaces(loader,{compact});
  const street=new T.Group();
  scene.add(street);
  const surface=field('paving');
  const plane=new T.PlaneGeometry(240,150),uv=plane.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)-.5)*240,(uv.getY(i)-.5)*150);
  const paver=new T.Mesh(plane,surface);
  paver.rotation.x=-Math.PI/2;paver.position.z=-59;paver.receiveShadow=true;street.add(paver);
  const kinds=(params.get('kinds')||'bicycle,rack').split(',');
  const sites=kinds.map((kind,i)=>({kind,s:0,z:-38-i*4.18,h:0,yaw:Math.PI*.5,
    seed:37+i*59,managed:true,load:true,vehicles:[0,null,3]}));
  const start=performance.now();
  const civic=await createCivic({depot:{loader,manager,compact},scene,camera,settings:{tier},quay:{light}},{sites});
  const build=performance.now()-start;
  light.decorate(street);
  manager.itemEnd('study');await loaded;
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const device=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  function pose([kind,eye,target,fov=45,hour=8.4,flow=0],sky=true){
    const site=sites[kinds.indexOf(kind)],m=civicFrame(site);
    camera.position.copy(m.point(...eye));
    camera.fov=fov;camera.updateProjectionMatrix();
    camera.lookAt(m.point(...target));camera.updateMatrixWorld(true);
    rig.set(hour,0);sun.update(camera.position);
    scene.background=rig.uniforms.uAir.value.clone().multiplyScalar(.84);
    if(flow){civic.update(camera,5);civic.pour(site);}
    civic.update(camera,flow||5);
    scene.updateMatrixWorld(true);
    light.update({motor:{h:54}});
    shadows.update(camera,true);
    if(sky)light.next(camera,true);
    view.render(.016,true,true);
    return {error:gl.getError(),stats:civic.stats,triangles:renderer.info.render.triangles,
      calls:renderer.info.render.calls,exposure:view.u.uGain.value};
  }
  function capture(data){
    const meta=pose(data);
    return {...meta,image:canvas.toDataURL('image/png').split(',')[1]};
  }
  pose([kinds[0],[1.98,1.499,2.7],[0,.59,0]]);
  window.stage={T,depot:{manager,loader,compact},scene,view,sun,rig,renderer,gl,light,shadows,camera,civic,sites,pose,capture};
  return {device,build,width:innerWidth,height:innerHeight,compact,assets:renderer.info.memory.textures};
}
