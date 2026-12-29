import {R,clamp,mix} from '../base/space.js';
import {Frame} from '../quay/works.js';
import {COURT} from '../quay/address.js';

export const TIDE=-2.5, FLOOR=-1.50, BANK=-132, FLOAT=-141, INBOARD=-135.774;
export const FRONT=-140.954;
export const A=-4.632, B=27.349;
export const ramp={a:13.021,b:42.613,c:-135.774,d:-132.793,e:46.707,f:9.486};
export const stair={a:-1.824,b:2.761,z0:-132.367,z1:INBOARD,n:10};
export const half=Math.PI*.5,both=[-1,1];
export const title='Pier 2  ·  Reed Line';
export const height=(s,z)=>FLOOR+(COURT-FLOOR)*clamp((s-ramp.a)/(ramp.b-ramp.a),0,1);
export const descent=(s,z)=>COURT+(FLOOR-COURT)*clamp((stair.z0-z)/(stair.z0-stair.z1),0,1);
export function segments(a,b,limit,visit){
  const n=Math.ceil((b-a)/limit),l=(b-a)/n;
  for(let j=0;j<n;j++)visit(a+(j+.5)*l,l,j,n);
}
export const deck=(s,z,yaw=0,h=FLOOR)=>new Frame(s,h,z,yaw);
export const metric=h=>1-h/R;

export function dockAccess(access,barriers){
  const {a,b,c,d,e,f}=ramp;
  const step=stair;
  const cover=(x0,x1,z0,z1,h,mat='deck')=>access.rect(x0,x1,z0,z1,h,title,mat,5);
  cover(A,B,FLOAT,INBOARD+.002,FLOOR);
  cover(step.a,step.b,INBOARD,step.z0+.003,descent,'concrete');
  cover(step.a,step.b,step.z0,BANK+.067,COURT,'tile');
  cover(f,a+.001,c,d,FLOOR);
  // walkways() supplies the surveyed rigid chord over the centre span.
  cover(b-.001,e,c,BANK+.036,COURT,'tile');
  // Rail collision is a continuous fascia even between pickets. The gate
  // opens to the ship only during the fully supported boarding transition.
  const guard=(x0,x1,z,y=FLOOR)=>barriers.box((x0+x1)/2,z,x1-x0,.085,y-.236,y+1.231);
  const side=(x,z0,z1,y=FLOOR)=>barriers.box(x,(z0+z1)*.5,.085,z1-z0,y-.236,y+1.23);
  guard(A,B,FRONT);
  for(const x of [A+.08,B-.08])side(x,FLOAT,INBOARD);
  guard(A,step.a+.021,INBOARD-.116);
  guard(step.b-.021,f+.09,INBOARD-.116);
  guard(a-.021,B,INBOARD-.116);
  side(f+.079,c,d);
  guard(f,a,d-.067);
  side(e-.081,c,BANK+.016,COURT);
  side(b+.068,d-.035,BANK+.013,COURT);
  for(const x of [step.a+.128,step.b-.128])
    barriers.box(x,(INBOARD+BANK)*.5,.098,BANK-INBOARD,FLOOR-.118,COURT+1.238);
  // Follow the inclined gangway so the pavement below cannot be confused
  // with the space above the float where the platform passes underneath.
  for(const z of [c+.075,d-.074])segments(a,z<c+1?e:b,2.417,(x,l)=>{
    barriers.box(x,z,l+.016,.119,height(x)-.222,height(x)+1.314);
  });
}

