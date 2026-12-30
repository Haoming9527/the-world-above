// Rim flight, 30 fps. All subjects, moving light and weather are in the
// game. The sun moves through its normal schedule between successive
// exposures while the eye rises over the canal.
export function cuts(app,ease){
  return [
    {first:0,last:74,elapsed:154,when:t=>17.75+1.115*ease(-.3,2.9,t),
      pose(t){return [-10-2*t,4+3.6*t,-251+5*t,2.935+.025*t,.095-.03*t,1.62,53]}},
    {first:75,last:149,elapsed:177,hour:20.16,
      pose(t){return [-288+62*t,370+22*t,-236-20*t,-1.18+.075*t,-.42+.137*t,1.62,67]}},
    {first:150,last:224,elapsed:194,hour:6.69,
      pose(t){return [3478+.25*t,16.05+.21*t,-3070-1.1*t,-.27+.04*t,-.20+.112*t,1.62,55]}},
    {first:225,last:299,elapsed:214,hour:7.27,
      pose(t){return [-5178-72*t,478+27*t,6197+35*t,1.865+.07*t,-.284+.063*t,1.62,61]}},
  ];
}
