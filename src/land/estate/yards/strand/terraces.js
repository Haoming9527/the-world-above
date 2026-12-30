import {servicePads} from './conduit.js';
import {cutting,scarp} from './scarp.js';
import {estate} from '../../plans.js';

// The land below the Express is a series of benches cut through the
// hillside. Local chainage (u,v) runs at 45 degrees to the band axis,
// as in service.js. Positive offset falls towards the river.
const chalk=1,brick=2,grit=2.5,flags=3;
export function terraces(survey,ribbon,panel,lines){
  const lane=(name,material,width,path)=>ribbon(material,width,path,'terrace '+name);
  function porch(id,width,depth,kind=brick,offset=0){
    const {x,z,yaw,sw,sd,door}=estate(survey,id);
    const a=yaw+door*Math.PI*.5;
    const c=Math.cos(a),s=Math.sin(a),d=(door&1?sw:sd)*.5;
    const spot=(i,j)=>[x+i*c+(j+d)*s,z-i*s+(j+d)*c];
    panel(kind,...spot(offset,depth*.5-.351),width,depth,a,.44);
    return spot(0,1.181);
  }
  // Carry the stone shoulder of the flared bridge to the cycle shelter
  // and the quay tables. Its crown is still the independent raised apron.
  panel(brick,80.44,-344.61,31.88,16.59,0,1.32);
  panel(flags,62.34,-344.31,16.64,8.36,-.178,1.352);
  panel(flags,96.359,-343.24,11.895,9.07,-.251,1.19);
  lane('shelter',chalk,3.474,[[59.55,-347.478],[62.52,-347.433],[64.014,-344.593],[68.043,-343.37],[73.412,-343.056]]);
  lane('jetty',chalk,3.918,[[90.365,-345.344],[93.947,-346.523],[97.667,-346]]);
  panel(chalk,82.667,-347.456,16.668,10.68,0,.234);
  // Two diagonals keep the public crossing clear of the plane trees.
  const fork=[102.304,-368.178],join=[142.195,-368.995];
  lane('green',chalk,5.016,[[92.082,-349.754],[92.87,-356.891],[93.123,-362.203],[95.969,-365.61],fork,
    [126.16,-368.251],join]);
  panel(brick,100.55,-367.969,15.801,8.918,.138,1.814);
  lane('bowling',grit,3.725,[fork,[108.416,-372.446],[116.132,-381.638],[125.796,-391.767],[135.014,-396.5],[145.667,-399]]);
  panel(brick,143.296,-369.714,10.813,14.773,.152,1.695);
  lane('avenue',chalk,4.413,[[145.333,-340.333],[145,-355],[143,-368],[141.667,-378.33],[142,-382.333],
    [142.667,-388.333],[143.667,-392.667],[145.667,-399],[147.667,-405]]);
  // The river curve is a sequence of landing places. Turn the aprons
  // along the bank, keeping the crowns of the bends on their old lines
  // and the turf between them, including on the river side of the walk.
  const shoulder=(name,material,width,first=0,last)=>ribbon(material,width,
    lines.find(l=>l.name===name).points.slice(first,last));
  panel(brick,186.69,-335.744,20.866,9.522,-.218,.614);
  panel(flags,196.964,-330.22,10.863,8.541,-.282,.518);
  panel(chalk,204.463,-327.319,12.841,6.562,-.298,.632);
  shoulder('elms',chalk,4.683);
  shoulder('slot',chalk,4.56);
  panel(brick,174.724,-346.863,9.528,8.471,.288,.725);
  panel(brick,204.871,-354.532,8.88,6.416,-.052,.573);
  panel(flags,214.449,-327.198,12.25,7.819,-.289,.41);
  // Outside the grocer and sail loft, continue the warm brickwork to
  // the promenade and cut an unbroken stone aisle through the middle.
  panel(brick,231.654,-319.992,19.876,9.573,-.442,.575);
  panel(chalk,237.886,-316.677,9.821,8.775,-.442,.388);
  panel(brick,244.431,-312.384,11.144,10.423,-.538,.916);
  shoulder('workshop',chalk,4.654);
  panel(flags,250.451,-325.48,8.516,8.325,.28,.571);
  panel(brick,252.136,-355.441,10.226,8.331,.531,1.024);
  panel(brick,278.085,-352.686,11.651,6.25,-.445,.631);
  // A separate reading terrace below the school, turning the corner
  // up to the entrance court. Keep the gap in the row of trees.
  panel(brick,280.144,-288.043,12.54,9.257,-.561,.482);
  panel(chalk,285.099,-285.996,10.478,9.865,-.511,.94);
  shoulder('school',chalk,5.143,0,6);
  panel(flags,298.82,-285.857,10.776,9.421,.629,.819);
  panel(brick,308.94,-289.951,12.419,7.399,.252,.771);

  // Independent deliveries to the long terrace, then the two houses
  // around the return of the street. Leave the tarred lane continuous.
  lane('long house',flags,4.408,[porch(28536,16.32,4.815),[176.333,-397.667]]);
  const elbow=[204.024,-392.668];
  lane('north gate',chalk,3.586,[porch(17758,6.135,4.145),elbow,[203.333,-398.667]]);
  lane('behind',flags,3.025,[porch(23108,5.373,3.77),elbow]);

  // Join the lower stair and the return ramp to one access lane. Doors
  // 15277 and 6863 used to approach on separate narrow desire lines.
  const bottom=[250.333,-431.667],foot=[271.765,-393.432],bend=[278.862,-370.892];
  lane('incline',chalk,4.734,[bottom,[259.171,-415.405],[267.283,-400.484],[270.85,-393.793],[271.391,-391.541],[277.786,-382.364],[279.862,-375.676],bend]);
  lane('return',flags,2.941,[foot,[271.391,-391.541]]);
  lane('ramp',brick,3.108,[[251.001,-434.27],bottom]);
  lane('corner house',flags,3.116,[porch(15277,10.711,5.47),[258.834,-407.131],bottom]);
  panel(flags,260.92,-406.84,7.613,3.85,-1.182,.277);
  lane('depot',flags,4.012,[porch(1599,10.483,5.11),[238,-448.667]]);
  panel(brick,272.546,-392.311,9.721,7.814,-.496,1.026);
  panel(grit,277.265,-372.151,8.425,5.747,-.638,.626);
  // Upper shelf. Keep each entrance in its own house frame, down to
  // the three gaps in the old wall at the head of the stairs.
  lane('upper stair',brick,3.807,[[301.465,-477.744],cutting(-33.831,-56.93)]);
  for(const [id,u,v,w,d] of [[6495,-47.483,-56.712,7.831,5.567],[24150,-26.386,-56.941,8.476,4.11],
     [9166,-5.89,-57.27,6.613,6.105],[32222,27.57,-54.91,7.781,5.818]]){
    lane(String(id),flags,3.678,[porch(id,w,d),cutting(u,v)]);
  }
  const end=[353,-429.667],split=cutting(42.18,-42.66),elm=cutting(45.01,-37);
  lane('recess',chalk,4.167,[end,split,elm,porch(32067,9.54,5.615,flags)]);
  lane('yard',flags,2.94,[porch(25453,7.953,4.727),elm]);
  lane('villages',brick,3.647,[split,cutting(76.118,-36.652),porch(10708,9.5,5.831)]);
  lane('ridge',chalk,4.179,[end,cutting(68.637,-49.575),cutting(92.332,-45.625),porch(25461,6.829,5.317,flags)]);
  scarp(ribbon,panel);
  servicePads(survey,ribbon,panel);
}
