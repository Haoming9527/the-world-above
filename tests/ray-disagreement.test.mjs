import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {PerspectiveCamera,Matrix4,Vector4} from 'three';

test('Saved depth error in pixels matches exact projection of the two points on the ray',()=>{
  for(const reverse of [true,false])for(const [w,h] of [[499,1080],[1920,1080],[3840,2160]]){
    const eye=new PerspectiveCamera(58,w/h,.038,26000);
    eye._reversedDepth=reverse;
    eye.setViewOffset(w+80,h+90,34,20,w,h);
    eye.position.set(-.806,55.623,-3.522);
    eye.rotation.set(-.1,-.128,.001,'YXZ');
    eye.updateMatrixWorld();
    const proj=new Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    for(const turn of [0,.0027,-.032,.26])for(const shift of [0,.03,.18,-.22,2.1]){
      const other=eye.clone();
      other.rotateY(turn);other.rotateX(turn*.25);
      other.position.addScalar(shift);
      other.updateMatrixWorld();
      const m=proj.clone().multiply(other.matrixWorld);
      const e=m.elements;
      for(const ray of [[.35,.25],[-.2,.018],[.03,-.32]])for(const depth of [1.8,3.1,108,1500,17713]){
        for(const ratio of [.39,.97,.994,1,1.019,1.32,2]){
          const screen=z=>new Vector4(ray[0]*z,ray[1]*z,-z,1).applyMatrix4(m);
          const a=screen(depth),b=screen(depth*ratio);
          if(a.w<eye.near||b.w<eye.near)continue;
          const xx=a.x/a.w,yy=a.y/a.w;
          const direct=Math.hypot((xx-b.x/b.w)*w,(yy-b.y/b.w)*h)*.5;
          const baseline=Math.hypot((e[12]-xx*e[15])*w,(e[13]-yy*e[15])*h)*.5;
          const projected=baseline*Math.abs(b.w-a.w)/(Math.abs(a.w-e[15])*b.w);
          assert.ok(Math.abs(projected-direct)<.0000001);
          if(!shift||ratio===1)assert.ok(projected<.0000001);
        }
      }
    }
  }
});
