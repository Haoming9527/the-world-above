import {Matrix4} from 'three';

// The passenger skinning clips place the soles at Y=0 and the seated
// contact patch at 0.449 m. Keep the actual cushion and carpet datums shared.
export const carpet=1.0245;
export const cushion=carpet+.451;
// The root of the seated pose lies ahead of the cushion centre. Allow
// the front hem of the longer coats to fall clear of the leading edge.
export const pan={centre:-.046,depth:.494,root:.108};
export const rowX=row=>-8.08+row*1.114;
export const rowZ=side=>1.423*side;

// [vessel, actor, row, side]. Separate rows keep the full aisle, the
// accessible vestibule and the whole forward observation deck clear.
export const manifest=[
  [0,3005,2,-1],[0,3002,4,1],[0,3006,9,1],[0,3003,11,-1],
  [2,3011,3,1],[2,3016,9,-1],[2,3020,10,1],
  [4,3021,2,1],[4,3023,10,-1],
  [5,3032,3,-1],[5,3039,9,1],[5,3042,11,-1],
  [7,3051,1,1],[7,3057,10,-1]
];

export function seatMatrix(row,side){
  // Seated people face local +Z. The ferry advances along its +X.
  return new Matrix4().makeRotationY(Math.PI*.5).setPosition(rowX(row)+pan.root,carpet,rowZ(side));
}

export function saloonPassengers(ships){
  const seats=manifest.map(([index,id,row,side])=>({
    body:ships[index].body,place:seatMatrix(row,side),
    actor:{id,seat:1,walk:0,matrix:new Matrix4()}
  }));
  const passengers=seats.map(s=>s.actor);
  function update(){
    for(const {body,place,actor} of seats)actor.matrix.multiplyMatrices(body.matrixWorld,place);
  }
  return {passengers,update};
}
