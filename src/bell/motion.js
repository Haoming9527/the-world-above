import {OMEGA,R,HOME,clamp} from '../base/space.js';

// Metres in the load path. The upper line ends at the knot in the bell
// crown. The last line ends at the paper eyelet. Angles are absolute.
export const pivot=.018, suspension=.410, tongue=.052, below=.0115, tether=.1125;
export const mouth=.024, radius=.010, limit=Math.asin((mouth-radius)/tongue);
export const width=.044, height=.223, eye=.009;
const gravity=OMEGA**2*(R-HOME-2.354);
const a=suspension,b=tongue,l=b+below,c=tether+height*.5-eye;
// Mass, centre and transverse inertia of the closed iron casting from
// its signed tetrahedra. The brass clapper is two thin spun hemispheres.
const shell=.2104,ball=.00207,leaf=.00185;
const centre=a+.025922;
const xx=shell*(centre*centre+.0005601)+(ball+leaf)*a*a;
const yy=ball*b*b+leaf*l*l+ball*radius*radius*(2/3);
const zz=leaf*(c*c+height*height/12);
const ab=(ball*b+leaf*l)*a,ac=leaf*a*c,bc=leaf*l*c;
const gx=(shell*centre+(ball+leaf)*a)*gravity;
const gy=(ball*b+leaf*l)*gravity,gz=leaf*c*gravity;
const {sin,cos,abs,max,min}=Math;

// A gust passing across the open loggia. The sign is positive toward the
// apartment. Use several periods for eddies within the slower envelope.
export function breeze(t){
  const gust=max(0,.65*sin(t*.471-1.9)+.37*sin(t*.817+1.2)+.31*sin(t*1.923+2.1)+.20);
  return .36+.31*sin(t*1.382)+.19*sin(t*3.751)+.1*sin(t*5.108)
    +min(2.08,1.25*gust**3)*(.86+.34*sin(6.19*t+.5));
}

export function pendulum(){
  const p={x:0,y:0,z:0,u:0,v:0,w:0,air:0,phase:0,twist:0,flutter:0};
  let quiet=0;
  function strike(){
    // A sideways tap at the bead, toward the side with most free travel.
    p.v=p.u+(p.y>p.x?-1:1)*(10.7+2.25*min(3,abs(p.air)));
    quiet=0;
  }
  function step(t,h,wind){
    const {x,y,z,u,v,w}=p;
    const d=x-y,e=x-z,f=y-z;
    const cd=cos(d),ce=cos(e),cf=cos(f);
    const xy=ab*cd,xz=ac*ce,yz=bc*cf;
    const air=clamp(wind,0,1.5)*breeze(t);
    p.air=air;
    // Relative normal speed. Drag both loads the clapper and damps the
    // paper as it sweeps through still air. The shell sees its own drag.
    const normal=air*cos(z)-a*u*ce-l*v*cf-c*w;
    const drag=.5*1.2*1.22*width*height*normal*abs(normal)*cos(p.twist)**2;
    const cross=air-centre*u*cos(x);
    const body=.5*1.2*.81*.0034*cross*abs(cross);
    // Three-link pendulum, with shell centre of mass below its inner knot
    // and the inertia of the long sheet about its centre of pressure.
    const sd=ab*sin(d),se=ac*sin(e),sf=bc*sin(f);
    const t0=-gx*sin(x)-v*v*sd-w*w*se+drag*a*ce+body*centre*cos(x)-xx*.76*u;
    const t1=-gy*sin(y)+u*u*sd-w*w*sf+drag*l*cf-yy*1.49*v;
    const t2=-gz*sin(z)+u*u*se+v*v*sf+drag*c-zz*.53*w;
    const A=yy*zz-yz*yz,B=xz*yz-xy*zz,C=xy*yz-xz*yy;
    const D=xx*zz-xz*xz,E=xy*xz-xx*yz,F=xx*yy-xy*xy;
    const k=h/(xx*A+xy*B+xz*C);
    p.u+=k*(A*t0+B*t1+C*t2);
    p.v+=k*(B*t0+D*t1+E*t2);
    p.w+=k*(C*t0+E*t1+F*t2);
    p.x+=h*p.u;p.y+=h*p.v;p.z+=h*p.w;
    p.phase+=h*(2.19+min(8,abs(normal)*5));
    p.twist+=h*5*(clamp(normal*.28,-.68,.68)*sin(1.04*p.phase)-p.twist);
    p.flutter+=h*8*(min(1,abs(normal)*.8)-p.flutter);

    quiet=max(0,quiet-h);
    if(abs(p.y-p.x)<limit)return 0;
    const sign=p.y>p.x?1:-1;
    p.y=p.x+sign*limit;
    // Collision impulse along the contact normal. The shell and paper
    // receive the reaction. Quiet sustained pressure makes no new sound.
    const speed=sign*(p.v-p.u);
    if(speed<=0)return 0;
    const impulse=-sign*1.41*speed/(A-2*B+D);
    p.u+=(B-A)*impulse;p.v+=(D-B)*impulse;p.w+=(E-C)*impulse;
    const impact=b*cos(limit)*speed;
    if(quiet>0||impact<.016)return 0;
    quiet=.135;
    return min(1,Math.sqrt(impact/.411));
  }
  function update(t,dt,wind=1){
    const frame=clamp(dt,0,.15);
    const n=Math.ceil(frame*360-1e-9);
    let strength=0;
    for(let i=0;i<n;i++)strength=max(strength,step(t-frame*(n-i-1)/n,frame/n,wind));
    return strength;
  }
  return {state:p,strike,update};
}
