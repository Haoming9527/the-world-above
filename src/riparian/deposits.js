// Mooring faces are surveyed against the straight reach, in metres.
// The surface keeps a wet fringe behind the timbers after the wake
// drains away. Lay it out from the same positions as the piles.
export const fenders=[[-170.8,-163.2],[-100.32,-97.23],[16.72,20.83],[59.9,66.4]];
export const ladders=[-165.28,19.849];

const piles=fenders.map(([a,b])=>'vec3('+[a,(a+b)*.5,b].map(x=>x.toFixed(3)).join(',')+')');
export const deposits=/*glsl*/`
float pilingFoot(float u){
  vec3 d=abs(u-${piles[0]});
  ${piles.slice(1).map(p=>'d=min(d,abs(u-'+p+'));').join('\n  ')}
  return min(d.x,min(d.y,d.z));
}
vec3 tideMarks(vec3 mineral,vec2 metric,float h,float u,
    float wall,float wash,float rise,float pore,vec2 streak){
  float effect=wall*smoothstep(-282.,-231.,u)*(1.-smoothstep(186.,287.,u));
  if(effect<.001)return mineral;
  float line=h+2.5;
  vec2 run=alluvium(metric*vec2(.104,.37)+vec2(6.8,1.79));
  vec2 flake=alluvium(metric*vec2(1.171,1.917)+vec2(4.37,5.78));
  vec2 drip=alluvium(metric*vec2(3.78,.511)+vec2(1.04,.79));
  float rill=.68*pore+.55*drip.y+.29*flake.y+.67*run.y;
  float broom=rise+.43*run.x+.122*streak.y;
  // Old mortar and replacement runs have different porosity.
  float soaking=smoothstep(-.33,.63,broom+.34*rill);
  float splash=1.-smoothstep(.26,1.24,line-.886*soaking-.39*rill);
  float band=1.-smoothstep(.141,.529,line-.244*soaking-.14*rill);
  float lamina=1.-smoothstep(.262,.829,line-1.113*soaking-.52*run.x-.23*rill);
  float foot=pilingFoot(u);
  float stain=1.-smoothstep(.152,.594,foot-.071*rill);
  float silt=max(stain*.78,soaking*(.61+.39*wash));
  float growth=smoothstep(-.24,.12,flake.x+.73*drip.x+.21*rill);
  float algae=lamina*growth*(1.-.74*band);
  vec3 c=mineral*mix(vec3(1.),vec3(.426,.485,.384),silt);
  c*=mix(vec3(1.),vec3(.53,.594,.341),splash);
  c=mix(c,vec3(.061,.093,.027)*(.865+.63*streak.x+.36*flake.y),algae*.772);
  c*=1.-.358*stain;
  c*=1.-.256*band;
  return mix(mineral,c,effect);
}
`;

