// Tamarind to East on R02, followed by Gannet on approach to Spindle Bridge.
export function cuts(app,ease){
  const {railtime,time,camera,fleet}=app;
  const R=2560,eye=1.62;
  const point=camera.position.clone(),look=point.clone();
  const rail={};
  // Return yaw and pitch measured against the local tangent of the cylinder.
  function tangent(p,d,fov){
    const a=Math.atan2(p.x,R-p.y),c=Math.cos(a),s=Math.sin(a);
    const x=d.x*c+d.y*s,y=d.y*c-d.x*s;
    return [R*a,R-Math.hypot(p.x,R-p.y)-eye,p.z,Math.atan2(-x,-d.z),Math.atan2(y,Math.hypot(x,d.z)),eye,fov];
  }
  function car(index){
    return railtime.train('R02',time.elapsed,rail).cars[index].matrix;
  }
  return [
    {first:0,last:74,hour:15.63,elapsed:126.99,pose(t){
      return [26.95-.6*ease(-.7,2.38,t),10.1,-41.432-.444*t-.81*ease(1,3,t),.115-.11*ease(-.4,2.42,t),-.105+.073*ease(-.7,2.44,t),1.57,56];
    }},
    {first:75,last:149,hour:15.63,elapsed:166.25,pose(t){
      const m=car(2);
      point.set(.056-.042*t,2.55,4.37+.893*t).applyMatrix4(m);
      look.set(.029-.017*t,-.025+.018*t,1).transformDirection(m);
      return tangent(point,look,64);
    }},
    {first:150,last:224,hour:16.19,elapsed:171.74,pose(t){
      const m=car(2);
      point.set(-25+1.64*t,10.3+1.65*t,27-4*t).applyMatrix4(m);
      look.set(0,3.4,-4).applyMatrix4(m).sub(point);
      return tangent(point,look,56);
    }},
    {first:225,last:299,hour:17.53,elapsed:64.43,
      prepare(){fleet.reset();fleet.depart(30)},
      pose(t){
        // A tracking camera follows the departure, offset to starboard.
        fleet.update(time.elapsed,camera);
        const m=fleet.group.children[0].matrixWorld;
        point.set(-25.4+1.77*t,9.7-.65*t,17.4-1.53*t).applyMatrix4(m);
        look.set(2,2.6,0).applyMatrix4(m).sub(point);
        return tangent(point,look,52);
      },
      finish(){fleet.reset()}
    }
  ];
}
