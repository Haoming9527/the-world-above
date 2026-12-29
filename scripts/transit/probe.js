import * as T from 'three';
import {probeField} from '../../src/tracks/radiance.js';
import {boreFrame,borePass} from '../../src/transit/bore.js';

// Evaluate the actual vertex shader against the periodic transport volume.
// Each point is one receiver. The untonemapped red and green components
// are the diffuse field and the direct wall-light term respectively.
export function tunnelProbe(renderer){
  const positions=[],normals=[],frames=[];
  const car=new T.Matrix4().makeRotationZ(.79).setPosition(-1801,399.1,9628.41);
  function point(pos,n,d,{lead=1,end=1,yaw=0,shift=[0,0,0]}={}){
    const part=new T.Matrix4().makeRotationY(yaw).setPosition(...shift);
    const local=part.clone().invert();
    positions.push(...new T.Vector3(...pos).applyMatrix4(local).toArray());
    normals.push(...new T.Vector3(...n).transformDirection(local).toArray());
    return frames.push([{matrix:car,boreDistance:d,lead,end},part.premultiply(car)])-1;
  }
  const compare=[],wrap=[],cycle=[],sealed=[],window=[],inverse=[],sweep=[];
  for(const lead of [-1,1]){
    const n=[-lead,0,0],d=lead===1?6:0,x=lead*.21;
    for(const dx of [.210,.229,.249]){
      const i=point([dx*lead,2.275,0],n,d,{lead});
      // The two adjacent lamps project to opaque jambs. Only the closest
      // lamp is visible. Integrate the two quadrature points analytically.
      const r=5.475-2.15+dx,rr=r*r+.26356**2+.004;
      const gain=.18+.82*Math.sqrt(1-.26356**2/rr);
      inverse.push([i,2*.859*1.86*r*gain/(rr**1.5)]);
    }
    // Receivers behind the closed portions of the side wall. The upper
    // test ray clears the penumbra of the window head by over 40 mm.
    for(const y of [1.277,3.573])sealed.push(point([-1.03*lead,y,0],n,d,{lead}));
    for(const end of [-1,1]){
      const z=7.968*end,light=d-z;
      const hit=cab=>point([x,2.275,z],n,light,{lead,end:cab});
      window.push([hit(end),hit(0),hit(-end)]);
    }
    for(const [p,normal] of [
      [[.031,1.759,8.01],[0,1,0]],[[.75,2.134,-.55],n],[[-.75,2.134,1.363],n],
      [[.68,1.56,1.45],[0,1,0]],[[1.21,1.97,6.21],[0,0,1]]
    ]){
      for(const phase of [0,6]){
        const at=phase-p[2];
        wrap.push([point(p,normal,at-.0002,{lead}),point(p,normal,at+.0002,{lead})]);
      }
      for(const at of [.192,2.09,4.338,7.912,10.037]){
        const i=point(p,normal,at,{lead});
        cycle.push([i,point(p,normal,at+12000,{lead})]);
        for(let j=0;j<4;j++)compare.push([i,point(p,normal,at,{lead,yaw:j*Math.PI*.5,shift:[.79,0,-1.46]})]);
      }
    }
    for(let j=0;j<120;j++)sweep.push(point([x,2.275,0],n,j*.1,{lead}));
  }
  const count=frames.length;
  const pack=new T.Int16BufferAttribute(new Int16Array(count*4),4,true);
  frames.forEach(([c,m],i)=>boreFrame(pack,i,c,m));
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setAttribute('movingFrame',pack);
  const field=probeField();
  const mat=new T.ShaderMaterial({
    uniforms:{tBounce:{value:field}},
    vertexShader:borePass+`
      varying vec2 response;
      void main(){
        response=rollingLight(position,normal);
        gl_Position=vec4((float(gl_VertexID)+.5)*(2./${count}.)-1.,0.,0.,1.);
        gl_PointSize=1.;
      }`,
    fragmentShader:`
      varying vec2 response;
      void main(){gl_FragColor=vec4(response,0.,1.);}`,
    depthTest:false,depthWrite:false
  });
  const points=new T.Points(geo,mat);points.frustumCulled=false;
  const target=new T.WebGLRenderTarget(count,1,{type:T.FloatType,depthBuffer:false});
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,1);
  const old=renderer.getRenderTarget();
  const data=new Float32Array(count*4);
  try{
    renderer.setRenderTarget(target);
    renderer.render(points,camera);
    renderer.readRenderTargetPixels(target,0,0,count,1,data);
  }finally{
    renderer.setRenderTarget(old);
    field.dispose();mat.dispose();geo.dispose();target.dispose();
  }
  const lamp=i=>data[i*4+1],bounce=i=>data[i*4];
  const maxDiff=(list,f)=>Math.max(...list.map(([a,b])=>Math.abs(f(a)-f(b))));
  return {
    count,
    inverseError:Math.max(...inverse.map(([i,e])=>Math.abs(lamp(i)-e))),
    sealed:Math.max(...sealed.map(lamp)),
    windshieldGain:Math.min(...window.map(([i,j,k])=>lamp(i)-Math.max(lamp(j),lamp(k)))),
    peak:Math.max(...sweep.map(lamp)),low:Math.min(...sweep.map(lamp)),
    minimumField:Math.min(...sweep.map(bounce)),
    phaseWrap:maxDiff(wrap,lamp),period:maxDiff(cycle,lamp),
    sourcePose:maxDiff(compare,lamp),fieldPose:maxDiff(compare,bounce)
  };
}
