import {DynamicDrawUsage} from 'three';

// A station's deck and canopy span over 100 metres. The bounding sphere
// can reach several storeys above the roof even when the entire structure
// is under the camera. Keep Three's sphere, then test the tighter extents
// in each eye, mirror, probe or shadow frustum independently.
export function platformBounds(root){
  root.updateWorldMatrix(true,true);
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.frustumCulled)return;
    const source=mesh.isInstancedMesh?mesh:mesh.geometry;
    if(!source.boundingBox)source.computeBoundingBox();
    const box=source.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    // Gates travel 866 mm from the initial closed pose. Moving cabins
    // are built separately after this survey and keep their own bounds.
    box.expandByScalar(mesh.instanceMatrix?.usage===DynamicDrawUsage?1:.125);
    mesh.intersectsFrustum=frustum=>frustum.intersectsObject(mesh)&&frustum.intersectsBox(box);
  });
}
