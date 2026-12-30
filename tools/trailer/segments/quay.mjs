// Four live dolly moves, travelling from Second Bloom to the East Lido.
export function cuts(){
  return [
    // The pastry case fills the near left corner as we approach the counter.
    {first:0,last:74,hour:16.58,elapsed:97.2,pose(t){
      return [-11.48-.101*t,.119,-18.62-.622*t,1.056+.086*t,-.145+.052*t,1.371+.047*t,54];
    }},
    // Follow the clock over the flower sellers, with tulips close on the right.
    {first:75,last:149,hour:8.2,elapsed:99,pose(t){
      return [-27.21-1.336*t,.119,-93.15-.019*t,1.215+.097*t,.077-.066*t,1.491-.06*t,55];
    }},
    // The camera passes along the near edge of the pear walk.
    {first:150,last:224,hour:7.1,elapsed:102,pose(t){
      return [35.831+.915*t,.119,-87.675-.299*t,-.011+.137*t,-.132+.106*t,1.493+.072*t,56];
    }},
    // Lift from water level while the mosaic and rail bridge line up.
    {first:225,last:299,hour:7.31,elapsed:105.5,pose(t){
      return [143.46+1.288*t,.29,13.91-.666*t,.067+.134*t,-.117+.051*t,1.026+.336*t,60];
    }}
  ];
}
