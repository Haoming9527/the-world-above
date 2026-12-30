import {CubeCamera,Color} from 'three';
import {drain} from '../view/pacing.js';

// The r188 generator exposes only a synchronous six-face capture. Use
// its own depth target, face orientation, full mip chain and GGX filter,
// pausing after each view on the very first capture. No animation loop
// is running yet. Fall back to the public API on another Three release.
export async function openingCube(renderer,scene,pmrem,position,progress){
  if(!['_setSize','_allocateTarget','_getSourceTarget','_applyPMREM'].every(k=>typeof pmrem[k]==='function'))
    return pmrem.fromScene(scene,0,.07,20000,{position,size:256});
  pmrem._setSize(256);
  const target=pmrem._allocateTarget(),source=pmrem._getSourceTarget(true);
  const camera=new CubeCamera(.07,20000,source);
  camera.position.copy(position);
  camera.updateMatrixWorld();
  camera.coordinateSystem=renderer.coordinateSystem;
  camera.updateCoordinateSystem();
  // From the studio probe the window is 2.84 m away, while the ceiling
  // and floor are both within 1.7 m. Neither vertical face can see out.
  // The positive Z face looks into the closed apartment entrance. Use the
  // apartment colour layer for these faces. Keep all real shadow casters.
  const before=renderer.getRenderTarget(),side=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
  const {background}=scene,clear=renderer.autoClear,mips=source.texture.mipmapsAutoUpdate;
  try{
    if(background===null)scene.background=renderer.getClearColor(new Color());
    renderer.autoClear=true;
    for(let i=0;i<6;i++){
      source.texture.mipmapsAutoUpdate=i===5&&mips;
      renderer.setRenderTarget(source,i);
      const face=camera.children[i];
      if(i===2||i===3||i===4)face.layers.set(9);
      else face.layers.set(0);
      renderer.render(scene,face);
      await drain(renderer);
      if(renderer.getContext().isContextLost())throw Error('Graphics connection interrupted');
      progress(i+1);
    }
  }catch(error){
    target.dispose();
    throw error;
  }finally{
    source.texture.mipmapsAutoUpdate=mips;
    renderer.setRenderTarget(before,side,level);
    scene.background=background;
    renderer.autoClear=clear;
  }
  source.texture.needsPMREMUpdate=true;
  pmrem._applyPMREM(target);
  await drain(renderer);
  return target;
}
