// Architectural walk through the Quay. Heights are camera heights above
// the rim. Drift parallel to each elevation with its entrance held in view.
export function cuts(){
  const eye=1.62;
  function aim(s,h,z,x,y,l,fov){
    return [s,h-eye,z,Math.atan2(s-x,z-l),Math.atan2(y-h,Math.hypot(s-x,z-l)),eye,fov];
  }
  return [
    // Tamarind Terrace, balcony side
    {first:0,last:44,hour:7.72,elapsed:91,pose(t){
      return aim(47.4-5.7*t,25.7+3.2*t,-47.1-1.7*t,-1,30,0,66);
    }},
    // LOOP Wheel Works and Second Bloom
    {first:45,last:89,hour:7.48,elapsed:92,pose(t){
      return aim(-6.85+.59*t,1.87+.11*t,-37.34+1.67*t,-14,3.01,-28.93,55);
    }},
    // Quay Archive, the old arched reading room
    {first:90,last:134,hour:16.38,elapsed:92,pose(t){
      return aim(5.61+.21*t,1.65+.063*t,-26.39+1.42*t,13.95,2.1,-23.78,50);
    }},
    // Swift House, looking across the east court and the glasshouses
    {first:135,last:179,hour:8.1,elapsed:92,pose(t){
      return aim(-10.9-.51*t,10.6-.9*t,-107+3.04*t,-37.52,4.56,-91.67,56);
    }},
    // Pine Prospect, just beyond the surge tank
    {first:180,last:239,hour:7.96,elapsed:92,pose(t){
      return aim(-126.18-2.11*t,3.83+.93*t,99.05+.52*t,-134,8.06,117.2,59);
    }},
    // Moon Room, copper roof over the pear court
    {first:240,last:299,hour:16.25,elapsed:92,pose(t){
      return aim(49.92+.81*t,1.89-.116*t,-98.35-.69*t,52.91,1.87,-107.95,54);
    }}
  ];
}
