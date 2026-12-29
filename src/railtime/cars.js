import { Vector3, Matrix4 } from 'three';
import { railcar } from '../transit/form.js';

const z=new Vector3(),x=new Vector3(),y=new Vector3(),p=new Vector3();
const minus=new Vector3(),plus=new Vector3(),aux=new Vector3();
const bogieGap=railcar.bogieZ[1]-railcar.bogieZ[0];

function placeCar(path,u,car) {
  const [a,b]=car.bogies;
  let half=bogieGap/2;
  // Solve chord length, not arc length, between the two bogie pivots. The
  // rigid car remains on its bolster centres even on the tightest curves.
  for (let iteration=0; iteration<3; iteration++) {
    path.matrix(u-half,a);
    path.matrix(u+half,b);
    minus.setFromMatrixPosition(a);
    plus.setFromMatrixPosition(b);
    z.subVectors(plus,minus);
    const len=z.length();
    z.multiplyScalar(1/len);
    if (Math.abs(len-bogieGap)<0.000002) break;
    aux.setFromMatrixColumn(a,2);
    x.setFromMatrixColumn(b,2);
    half+=(bogieGap-len)/z.dot(x.add(aux));
  }
  p.lerpVectors(minus,plus,0.5);
  y.setFromMatrixColumn(a,1).add(aux.setFromMatrixColumn(b,1));
  x.crossVectors(y,z).normalize();
  y.crossVectors(z,x);
  car.matrix.makeBasis(x,y,z).setPosition(p);
}

export function populateCars(path,state) {
  const count=state.line==='local'?3:5;
  const cars=state.cars??=[];
  cars.length=count;
  for (let i=0;i<count;i++) {
    const c=cars[i]??={
      matrix:new Matrix4(),bogies:[new Matrix4(),new Matrix4()],index:i,
      end:i===0?-1:i===count-1?1:0
    };
    if (c.trainId!==state.id) {
      c.trainId=state.id;
      c.id=state.id+'-'+(i+1);
      c.route=state.route;
      c.line=state.line;
    }
    c.end=i===0?-1:i===count-1?1:0;
    c.lead=state.dir;
    c.meters=state.meters;
    c.speed=state.speed;
    c.doors=state.doors;
    const u=state.u+(i-(count-1)/2)*railcar.pitch;
    placeCar(path,u,c);
  }
  return state;
}
