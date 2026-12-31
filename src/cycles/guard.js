import {F} from './workshop.js';

// Each mould fits the original 96 / 24 vertex slot in the cycle and
// freight skeletons. Continuous rings replace the six flat box faces.
function sides(g,base,n,flip=false){
  for(let i=0;i<n;i++){
    const a=base+i,b=base+(i+1)%n;
    g.triangle(a,a+n,b,flip);
    g.triangle(b,a+n,b+n,flip);
  }
}

// Section through a flexible rubber tongue. The two exposed shoulders
// wrap a 4 mm sheet. The short upper end is tucked inside the steel lip.
const full=[[-1,0,-1,0],[-.977,.711,-.707,.707],[-.91,1,0,1],
  [0,1,0,1],[.91,1,0,1],[.977,.711,.707,.707]];
const simple=[[-1,0,-1,0],[-.94,1,0,1],[.94,1,0,1]];
export function mudflap(g,z,angle){
  const row=g.near?full:simple,n=row.length*2;
  const stations=g.near?[0,.018,.27,.67,.89,.951,.984,1]:[0,.32,.94,1];
  const c=Math.cos(angle),s=Math.sin(angle);
  for(const t of stations){
    const start=g.count;
    // A shallow transverse crown stiffens the flap. The free end
    // flares away from the tread, curling out at the moulded bead.
    const w=.024+.005*t*t;
    const bead=Math.max(0,(t-.89)/.11);
    for(let i=0;i<n;i++){
      const sign=i<row.length?1:-1;
      const [a,b,h,k]=row[i%row.length];
      const x=w*a*sign;
      const r=.3665+.004*t*t+.0016*bead*bead-.0029*a*a+
        sign*b*(.002+.00052*Math.sin(Math.PI*bead));
      const l=-.043+.086*t-.0051*t**4*a**4;
      const nx=sign*h+.0058*a*k/w,ny=k*sign;
      const nz=-ny*(.008*t+.029*bead)/.086+(t===1?.77:t===0?-.77:0);
      const m=1/Math.hypot(nx,ny,nz);
      g.point(F.rubber,x,.35+c*r-s*l,z+s*r+c*l,
        nx*m,(c*ny-s*nz)*m,(s*ny+c*nz)*m,.5+.5*a*sign,t,
        .85+.15*t+.15*bead);
    }
    if(t>0)sides(g,start-n,n);
    // Seal each cut across the thickness, not across the concave side.
    if(t===0||t===1)for(let i=0;i<row.length;i++){
      if(i)g.triangle(start+i,start+i+1,start+n-i,t===1);
      if(i+1<row.length)g.triangle(start+i+1,start+n-i-1,start+(n-i)%n,t===1);
    }
  }
}

// Local depth, inset from the outside, radial and axial normal, tint.
// A raised sealing rim protects the recessed optic from a sliding load.
const profile=[[-1,.0016,.48,-.878,.39],[-.71,0,1,0,.53],
  [.53,0,1,0,.72],[1,.0014,.45,.89,1],[1,.00235,-.13,.99,.84],
  [.844,.0031,0,1,1]];
const medium=[[-1,0,1,0,.5],[.64,0,.97,.25,.73],[.94,.002,0,1,1]];
export function rearLens(g,origin,angle,lit){
  const w=lit?.049:.018,h=lit?.0115:.0255,d=lit?.006:.0035;
  const c=Math.cos(angle),s=Math.sin(angle),radius=lit?.0054:.0047;
  const path=g.near?profile:medium,steps=g.near?4:2,n=steps*4;
  for(const [depth,inset,nr,nz,shade] of path){
    const start=g.count;
    for(let i=0;i<n;i++){
      const arc=(Math.floor(i/steps)+(i%steps)/(steps-1))*Math.PI/2;
      const dx=Math.cos(arc),dy=Math.sin(arc);
      const x=(i<steps||i>=3*steps?1:-1)*(w-radius)+(radius-inset)*dx;
      const y=(i<2*steps?1:-1)*(h-radius)+(radius-inset)*dy;
      const m=1/Math.hypot(nr,nz);
      g.point(lit?F.tail:F.reflector,x,origin[1]+s*y+c*d*depth,origin[2]-c*y+s*d*depth,
        dx*nr*m,(s*dy*nr+c*nz)*m,(-c*dy*nr+s*nz)*m,
        .5+.5*x/w,.5+.5*y/h,shade);
    }
    if(depth>-1)sides(g,start-n,n,true);
    if(depth===-1||depth===path.at(-1)[0])
      for(let i=1;i<n-1;i++)g.triangle(start,start+i,start+i+1,depth===-1);
  }
}
