// Public architecture. Positions and targets are in the rotating rim chart.
export function cuts(){
  const aim=(x,y,z,s,h,a,fov)=>[
    x,y-1.62,z,Math.atan2(x-s,z-a),Math.atan2(h-y,Math.hypot(x-s,z-a)),1.62,fov
  ];
  return [
    // Quay Works Nº 6. Track out past the branches toward the brass clock.
    {first:0,last:59,hour:7.83,elapsed:78,pose(t){
      return aim(-106.6-2.4*t,5.2-.55*t,-130+.98*t,-119,5.98-.12*t,-101,44);
    }},
    // East Lido. Align the two arches and central spring on the walk in.
    {first:60,last:119,hour:15,elapsed:81,pose(t){
      return aim(112.25+1.51*t,2.67-.28*t,4,133,4.14-.15*t,4,56);
    }},
    // Spindle Bridge, on foot above the ship channel.
    {first:120,last:179,hour:6.49,elapsed:80,pose(t){
      return aim(82.41,6.47+.078*t,-193.8-2.58*t,82.65,7.64+1.04*t,-252,62);
    }},
    // Houses and the high railway above North Strand.
    {first:180,last:239,hour:16.85,elapsed:88,pose(t){
      return aim(67.1-4.8*t,39+1.7*t,-350-8.8*t,74,25.45,-439,49);
    }},
    // R02 braking beneath the platform canopies at Tamarind.
    {first:240,last:299,hour:7.84,elapsed:114.7,pose(t){
      return aim(-31+2.91*t,12.89-.71*t,-73+1.11*t,-13+2.25*t,10.05+.17*t,-46,51);
    }}
  ];
}
