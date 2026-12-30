import {box,cyl,turn,ring} from '../base/form.js';

const plinth=4.994,centre=5.15,deck=.291,risen=.345;

// The leaves move relative to their mounts. Keep these same transforms for
// the full-travel clearance test. Zero selects the pair beside the glazing.
export function galleryPlants(side){
  if(side===0)return [
    ['pachira',[-4.45,0,7.393],1.439,1.076],
    ['tomato',[-3.913,0,7.58],-1.047,.899]
  ];
  const x=plinth*side,east=side===1;
  return [
    // Turn the long shoot into the gallery and the vines clear of their neighbours.
    [east?'pachira':'calathea',[x,deck,5.218],east?-1.73:-1.3,east?.954:1.14],
    ['heart',[x,risen,4.728],east?.441:-2.166,.857]
  ];
}

// Keep the tile free beneath the drip edge. A sealed ash riser and a
// turned catch dish lift the smaller pot so its vines clear the curb.
export function planterStand(parent,m,side){
  const x=plinth*side;
  box(parent,m.powder,[x,.037,centre],[.601,.074,1.341],.006);
  box(parent,m.cinder,[x,.17,centre],[.658,.192,1.412],.011);
  box(parent,m.sable,[x,.271,centre],[.605,.010,1.352],.003);
  const mat=box(parent,m.resin,[x,.2835,centre],[.596,.015,1.339],.007);
  mat.geometry.userData.lmScale=1.65;
  const [,,z]=galleryPlants(side)[1][1];
  cyl(parent,m.ash,[x,deck+.021,z],.134,.042,68,.139);
  ring(parent,m.guard,[x,deck+.032,z],.1385,.00165,undefined,72);
  turn(parent,m.powder,[x,risen,z],[
    [0,-.012],[.143,-.012],[.152,-.01],[.161,-.002],[.166,.007],[.166,.013],
    [.164,.014],[.162,.013],[.16,.008],[.15,.002],[.141,0],[0,0]
  ],80);
}

export function galleryGuards(barriers,height){
  // Cover the 0.658 m slab and the narrow service gap behind each plinth.
  for(const side of [-1,1])
    barriers.box(side*(plinth+.043),centre,.8,1.47,height-.1,height+1.31);
  for(const [id,[x,,z]] of galleryPlants(0))
    barriers.post(x,z,id==='pachira'?.307:.216,height-.1,height+1.32);
}
