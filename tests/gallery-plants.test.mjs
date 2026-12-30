// Use the same floor, dish profile and decoded pot feet as the browser.
import {strict as assert} from 'node:assert';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {DoubleSide,Group,MeshStandardMaterial,Raycaster,Vector3} from 'three';
import {decodePlants} from '../src/botany/index.js';
import {galleryPlants,galleryGuards,planterStand} from '../src/quay/stands.js';
import {galleryPavers} from '../src/quay/gallery.js';
import {Barriers,BODY} from '../src/controls/physics.js';

await MeshoptDecoder.ready;
const file=readFileSync(new URL('../public/botany/botany.bin',import.meta.url));
const models=decodePlants(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
const m=new MeshStandardMaterial({side:DoubleSide});
const finish={powder:m,cinder:m,sable:m,resin:m,ash:m,guard:m};
const ray=new Raycaster();
const down=new Vector3(0,-1,0),origin=new Vector3();
const guards=new Barriers();
galleryGuards(guards,54);
const gapTolerance=.00005;

for(const side of [-1,1,0]){
  const group=new Group();
  if(side)planterStand(group,finish,side);
  else{
    galleryPavers(group,{tread:m});
    for(const tile of [...group.children])if(tile.position.x>-3.2||tile.position.z<6.55)group.remove(tile);
  }
  group.updateMatrixWorld(true);
  for(const [id,[x,y,z],angle,scale] of galleryPlants(side))test('Gallery '+side+' supports the '+id+' foot and guards its rim',()=>{
    const {position,garden}=models.get(id).geometry.attributes;
    const c=Math.cos(angle),s=Math.sin(angle);
    let feet=0,bearing=0,outer=0;
    for(let i=0;i<position.count;i++){
      if(garden.getX(i)||garden.getY(i)||garden.getZ(i))continue;
      const u=position.getX(i)*scale,v=position.getZ(i)*scale;
      const h=position.getY(i)*scale;
      outer=Math.max(outer,Math.hypot(u,v));
      if(h>.085)continue;
      origin.set(x+c*u+s*v,y+.1,z-s*u+c*v);
      ray.set(origin,down);
      const hit=ray.intersectObjects(group.children)[0];
      const d=y+h-(hit?.point.y??-.012);
      assert.ok(d>=-gapTolerance,'solid penetrates stand by '+(-d)+'m');
      if(h<.00001){
        feet++;
        if(d<=gapTolerance)bearing++;
        else if(side)assert.fail('gap at bearing ring '+d+'m');
      }
    }
    assert.ok(feet>=80);
    assert.ok(bearing>=.95*feet,'Only '+bearing+'/'+feet+' points on tile tops or stands');
    let clearance=1;
    for(let j=0;j<4096;j++){
      const a=j*Math.PI/2048;
      origin.set(x+Math.cos(a)*(BODY+outer-.0001),54,z+Math.sin(a)*(BODY+outer-.0001));
      guards.resolve(origin);
      clearance=Math.min(clearance,Math.hypot(origin.x-x,origin.z-z)-outer-BODY);
    }
    assert.ok(clearance>=.025,'body to rim '+clearance+'m');
    assert.ok(clearance<(side?.22:.035),'visitor cannot approach');
  });
  if(side)test('The gallery stand has no exposed ledge inside the walking envelope '+side,()=>{
    let checked=0;
    for(const mesh of group.children){
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const q=new Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
        for(const [u,v] of [[-side,0],[0,1],[0,-1]]){
          origin.set(q.x+.2*u,54,q.z+.2*v);
          guards.resolve(origin);
          assert.ok(Math.hypot(origin.x-q.x,origin.z-q.z)>=BODY+.022);
          checked++;
        }
      }
    }
    assert.ok(checked>2400);
  });
}
