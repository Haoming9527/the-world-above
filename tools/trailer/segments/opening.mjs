export function cuts(app,ease){
    return [
      {first:0,last:299,hour:6.3,elapsed:1.625,pose(t){
        const stand=ease(1.65,3.24,t),travel=ease(2.05,7.43,t),turn=ease(.1,4.5,t);
        const tilt=ease(5.75,9.85,t);
        return [
          -2.028+.592*ease(-.4,3.15,t)+1.075*ease(2.1,5.85,t)+.074*tilt,
          54-.0095*ease(5.0,5.3,t),
          1.666-.466*ease(-.1,3.4,t)-7.19*travel,
          -.186-.102*ease(-1.5,2.5,t)+.252*ease(2.25,6.35,t)-.07*tilt-.085*(1-turn),
          -.142+.11*turn-.007*ease(4.2,6.0,t)+.314*tilt,
          .928+.075*ease(-.5,2.6,t)+.617*stand,
          58+8*ease(5.2,9.9,t)
        ];
      }},
      {first:300,last:374,hour:16.55,elapsed:93.84,pose(t){return [-11.05+.32*t,.119,-12.03-.9*t,-.438-.035*t,.036+.024*t,1.62,58]}},
      {first:375,last:449,hour:7.0,elapsed:100,pose(t){return [1230-131*t,380-14*t,-610-70*t,1.15-.103*t,-.38+.125*t,1.62,65]}},
      {first:450,last:524,hour:18.791,elapsed:119.62,pose(t){return [13.8-.84*t,-1.5,-139.18-.05*t,1.37-.16*t,.047+.016*t,1.62,58]}},
      {first:525,last:659,hour:6.35,elapsed:77,pose(t){return [-150+28*t,500+78*t,-165-138*t,-.061+.009*t,.146-.006*t+.011,1.62,70]}}
    ];
}
