// A broad search corridor along the west arm. This guide never supplies
// a height or a contour. The true waterline comes from the combined DEM.
const stations=[[450,-463],[580,-432],[868,-299],[971,-267],[1140,-243],[1260,-210],[1420,-146]];
const spans=stations.slice(1).map(([b,y],j)=>{
  const [a,x]=stations[j];
  return {a,b,x,rate:(y-x)/(b-a)};
});
export function reachS(u){
  const t=spans.find(t=>u<t.b)??spans.at(-1);
  return t.x+t.rate*(u-t.a);
}

export const floodplain=/*glsl*/`
float westArm(float u){
  ${spans.map(({a,b,x,rate},i)=>(i<spans.length-1?'if(u<'+b+'.)':'')+'return '+x+'.+'+rate.toFixed(8)+'*(u-'+a+'.);').join('\n  ')}
}
// Beyond the wooded spit the soil is alluvial right up to the lawns.
// Keep the wet toe at river level on every terrain tier. Finer sediment
// settles around root mats, pale shingle remains on exposed runs.
float westSoil(vec2 p,float h,float d,float pixel,inout vec3 base){
  if(p.x> -112.||p.x< -518.||p.y> -450.||p.y< -1420.||h>2.1||h< -3.75||d>2470.)return 0.;
  float inland=westArm(-p.y)-p.x;
  float reach=smoothstep(-11.,-5.,inland)*(1.-smoothstep(15.,38.,inland));
  reach*=smoothstep(450.,493.,-p.y)*(1.-smoothstep(1360.,1420.,-p.y));
  reach*=(1.-smoothstep(.42,2.1,h))*smoothstep(-3.75,-2.69,h)*(1.-smoothstep(1580.,2470.,d));
  if(reach<.001)return 0.;
  // The length of a gravel bar varies on a wider scale than the
  // scalloped line left by receding water around grass clumps.
  float segment=groundAge(p*vec2(.042,.051)+15.34);
  float clump=groundAge(p*.327+9.1);
  float fringe=.0;
  if(pixel<1.4)fringe=(groundAge(p*1.73)-.5)*(1.-smoothstep(.28,1.4,pixel));
  float bench=clamp(.5+1.81*(segment-.5)+.68*(clump-.5)+.17*fringe,0.,1.);
  float level=h+2.5-.214*(clump-.5)-.078*fringe;
  float wet=1.-smoothstep(.17,.56,level);
  float cap=.53+1.05*bench+.44*(clump-.5)+.22*fringe;
  float bare=1.-smoothstep(cap-.37,cap+.224,level);
  float life=smoothstep(.23,1.27,level)*(1.-smoothstep(1.77,2.57,level))*(1.-smoothstep(.22,.86,bench));
  vec3 mud=mix(vec3(.048,.04,.029),vec3(.074,.07,.055),bench);
  vec3 dry=mix(vec3(.118,.093,.064),vec3(.275,.243,.195),bench);
  vec3 grit=mix(dry,mud,wet);
  vec3 rush=mix(vec3(.039,.065,.029),vec3(.128,.153,.064),.27+.67*clump);
  vec3 bed=mix(rush,grit,bare*(1.-life));
  // Keep the resolved scan's luminance, soil normals and wet return
  // at foot distance. Retain only the broad contrasts beyond the scan.
  float closeUp=1.-smoothstep(76.,294.,d);
  float detail=clamp(dot(base,vec3(.2126,.7152,.0722))/.113,.39,1.86);
  vec3 grass=base*mix(vec3(.48,.68,.603),vec3(1.103,1.034,.967),bench);
  vec3 bank=mix(grass,bed,max(bare,life));
  bank*=mix(1.,detail,closeUp*.71*max(bare,life))*(.899+.202*clump+.092*fringe);
  float toe=1.-smoothstep(1.53,2.56,level+.31*bench);
  base=mix(base,bank,reach*max(max(bare,life),.41+.53*toe));
  return reach;
}
`;
