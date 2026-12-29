import {group,box,peg,cyl,turn,wire,ring} from '../base/form.js';
import {TURN,TOP,up,alongZ,tint,mark} from './fabrication.js';

export function light(root,m){
  const g=group(root,'Angle light · orchard issue',[.619,TOP,.177]);
  // Ballasted ceramic foot with a bronze rotary joint, wired within the tube.
  cyl(g,m.rubber,[0,.002,0],.088,.004,36);
  turn(g,m.shade,[0,.004,0],[
    [.002,0],[.095,0],[.101,.003],[.103,.009],[.102,.013],[.097,.018],
    [.069,.022],[.058,.022],[.023,.023],[.019,.026],[.019,.039],[.016,.04],[.001,.04]
  ],36);
  cyl(g,m.champagne,[0,.014,0],.1037,.0024,40);
  cyl(g,m.brass,[0,.048,0],.014,.009,24);
  cyl(g,m.oil,[0,.052,0],.013,.006,24);
  cyl(g,m.brass,[-.046,.027,.041],.008,.007,18);
  const arm=group(g,'Balanced hinge',[0,0,0],.546);
  for(const [x,y,R] of [[0,.061,.018],[.019,.391,.016],[-.273,.337,.013]]){
    cyl(arm,m.oil,[x,y,0],R,.038,22,R,alongZ);
    for(const s of [-1,1]){
      cyl(arm,m.champagne,[x,y,s*.021],R*.79,.004,20,R*.79,alongZ);
      cyl(arm,m.brass,[x,y,s*.024],R*.51,.003,16,R*.51,alongZ);
      box(arm,m.metal,[x,y,s*.02557],[R*.65,.0014,.0002],0,{rot:[0,0,.4]});
    }
  }
  peg(arm,m.oil,[0,.06,0],[.019,.391,0],.0094,16,.008);
  for(const s of [-1,1]){
    peg(arm,m.shade,[.019,.391,.013*s],[-.273,.337,.013*s],.0054,14);
    peg(arm,m.oiled,[.0044,.3883,.013*s],[-.2584,.3397,.013*s],.0062,14);
  }
  // Annular illumination. The open center leaves a clear line of sight from
  // above without pretending a flat pane can magnify the specimen below.
  const head=group(arm,'Inspection aperture',[-.273,.337,0]);head.rotation.z=-.13;
  peg(head,m.champagne,[0,0,0],[-.032,0,0],.008,14);
  const shade=group(head,'Enameled reflector',[-.12,0,0]);
  turn(shade,m.shade,[0,0,0],[
    [.067,-.013],[.091,-.013],[.093,-.01],[.093,.004],[.091,.008],
    [.081,.013],[.072,.014],[.063,.012],[.061,.009],[.061,-.01],[.063,-.013],[.067,-.013]
  ],42);
  // Open annuli for the diffuser and thin brass trim.
  // The glint strip is an annular band, never a solid lid.
  turn(shade,m.brass,[0,-.0098,0],[[.09284,-.0014],[.0936,-.0011],[.0936,.0011],[.09284,.0014]],42);
  turn(shade,m.lightbar,[0,-.014,0],[
    [.0675,.00121],[.068,0],[.086,0],[.087,.00121]
  ],40);
  return g;
}
