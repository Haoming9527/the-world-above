// The apartment and lift, immediately after the opening balcony shot.
export function cuts(app,ease){
  const {home,quay:{well:{motor}}}=app;
  const focus=(x,y,z,a,b,c,fov)=>[
    x,54,z,Math.atan2(x-a,z-c),Math.atan2(b-y,Math.hypot(a-x,c-z)),y,fov
  ];
  return [
    {first:0,last:74,hour:6.56,elapsed:28,pose(t){
      const u=ease(-.6,3.1,t);
      return focus(1.538+.136*u,1.056-.16*u,-1.43+.247*u,
        1.416+.163*u,.472,-1.082+.096*u,44-8*u);
    }},
    {first:75,last:111,hour:6.63,elapsed:32,pose(t){
      home.state.lamps=true;home.state.waterOn=t>.13;
      return focus(2.96+.051*t,1.45-.044*t,1.498+.19*t,
        3.87,.994,1.877,45.6);
    }},
    {first:112,last:149,hour:6.63,elapsed:44,pose(t){
      home.state.lamps=null;home.state.waterOn=false;
      home.state.door=t>0;
      const u=ease(-.1,1.72,t);
      return [.035+.175*u,54,2.233+2.67*u,Math.PI+.086-.086*u,-.103+.061*u,1.55,59];
    }},
    {first:150,last:224,hour:6.65,elapsed:58,pose(t,dt=0){
      // Seek the actual counterweighted drive's quintic profile. The edit
      // condenses the middle 9.5 seconds of motion to two and a half.
      motor.reset(1);motor.request(0);motor.advance(.3);
      motor.advance(4.16+3.8*t-dt);
      return [.02+.117*t,motor.h,9.03+.108*t,Math.PI-.057+.041*t,-.142+.015*t,1.62,63];
    }},
    {first:225,last:299,hour:6.66,elapsed:80,pose(t,dt=0){
      motor.reset(0);motor.request(0);motor.advance(t+.12-dt);
      const u=ease(.12,3.49,t);
      return [.32-.09*u,motor.h,10.019-1.88*u,.04-.053*u,-.094+.095*u,1.603,61-6*u];
    }}
  ];
}
